import { spawn } from 'node:child_process';
import { git, EXECUTIONS_REF } from '@kgen/gitvan-core';
import * as llm from '@kgen/gitvan-llm';

// Execute a workflow action
export async function executeAction(note, sha) {
  const env = createDeterministicEnv(note, sha);
  
  if (note.run?.type === 'js') {
    return await executeJsModule(note.run, env);
  }
  
  if (note.run?.type === 'cli' || note.kind === 'cli-call') {
    return await executeCliCommand(note.run || note, env);
  }
  
  if (note.kind === 'llm-call') {
    return await executeLlmCall(note, env);
  }
  
  throw new Error(`Unknown action type: ${note.run?.type || note.kind}`);
}

// Create deterministic environment
function createDeterministicEnv(note, sha) {
  return {
    ...process.env,
    // Deterministic environment variables
    TZ: 'UTC',
    LANG: 'C',
    LC_ALL: 'C',
    // Workflow-specific variables
    WF_COMMIT: sha,
    WF_ID: note.id || `${sha.slice(0, 8)}-${Date.now()}`,
    WF_KIND: note.wf || note.kind || 'unknown',
    WF_AT: note.at || new Date().toISOString(),
    WF_CRON: note.cron || '',
    // Additional context
    WF_NOTE: JSON.stringify(note)
  };
}

// Execute JavaScript module
export async function executeJsModule(runConfig, env) {
  const { module: modulePath, export: exportName = 'default', input = {} } = runConfig;
  
  if (!modulePath) {
    throw new Error('JS execution requires module path');
  }
  
  try {
    // Dynamic import with proper path resolution
    const resolvedPath = modulePath.startsWith('.') 
      ? new URL(modulePath, `file://${process.cwd()}/`).href
      : modulePath;
    
    const module = await import(resolvedPath);
    const fn = module[exportName];
    
    if (typeof fn !== 'function') {
      throw new Error(`Export '${exportName}' is not a function in ${modulePath}`);
    }
    
    // Set up environment
    const originalEnv = { ...process.env };
    Object.assign(process.env, env);
    
    try {
      // Execute the function with input data
      const result = await fn(input);
      return result;
    } finally {
      // Restore original environment
      process.env = originalEnv;
    }
  } catch (error) {
    throw new Error(`JS execution failed: ${error.message}`);
  }
}

// Execute CLI command
export async function executeCliCommand(runConfig, env) {
  const { cmd, args = [] } = runConfig;
  
  if (!cmd) {
    throw new Error('CLI execution requires cmd');
  }
  
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env,
      cwd: process.cwd()
    });
    
    let stdout = '';
    let stderr = '';
    
    child.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    child.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    child.on('close', (code) => {
      if (code === 0) {
        resolve({
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: code
        });
      } else {
        reject(new Error(`Command failed with exit code ${code}: ${stderr.trim() || stdout.trim()}`));
      }
    });
    
    child.on('error', (error) => {
      reject(new Error(`Command execution failed: ${error.message}`));
    });
  });
}

// Execute LLM call
export async function executeLlmCall(note, env) {
  const { model = 'llama3.2', prompt, options = {} } = note;
  
  if (!prompt) {
    throw new Error('LLM call requires prompt');
  }
  
  try {
    const response = await llm.generate({
      model,
      prompt,
      options
    });
    
    return {
      model,
      prompt,
      response,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    throw new Error(`LLM call failed: ${error.message}`);
  }
}

// Track execution state for idempotency
export async function trackExecution(id, status, sha, output = null, error = null) {
  const timestamp = new Date().toISOString();
  const executionData = {
    id,
    status,
    commit: sha,
    timestamp,
    output,
    error
  };
  
  try {
    // Create execution ref for idempotency
    if (status === 'started') {
      await git.exec(`update-ref refs/workflow/executions/${id} ${sha}`);
    }
    
    // Store execution record in notes
    await git.note(JSON.stringify(executionData), 'refs/notes/executions');
  } catch (error) {
    console.warn(`Failed to track execution ${id}:`, error.message);
  }
}

// Check execution history
export async function getExecutionHistory(id) {
  try {
    const notes = await git.listNotes('refs/notes/executions');
    const history = [];
    
    for (const noteRef of notes) {
      const sha = noteRef.split(' ')[0];
      const raw = await git.showNote(sha, 'refs/notes/executions');
      
      if (raw) {
        try {
          const data = JSON.parse(raw);
          if (data.id === id) {
            history.push(data);
          }
        } catch {
          // Ignore malformed execution notes
        }
      }
    }
    
    return history.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  } catch {
    return [];
  }
}

// Clean up old execution refs (garbage collection)
export async function cleanupExecutions(olderThanDays = 30) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
  const cutoffTimestamp = cutoffDate.getTime();
  
  try {
    const refs = await git.exec('for-each-ref refs/workflow/executions --format="%(refname) %(creatordate:unix)"');
    const lines = refs.split('\n').filter(Boolean);
    
    let cleaned = 0;
    
    for (const line of lines) {
      const [refName, timestamp] = line.split(' ');
      const refTimestamp = parseInt(timestamp) * 1000;
      
      if (refTimestamp < cutoffTimestamp) {
        await git.exec(`update-ref -d ${refName}`);
        cleaned++;
      }
    }
    
    return cleaned;
  } catch (error) {
    console.warn('Failed to cleanup executions:', error.message);
    return 0;
  }
}
