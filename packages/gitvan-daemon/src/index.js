import { git, NOTES_REF, RESULTS_REF, EXECUTIONS_REF } from '@kgen/gitvan-core';
import * as llm from '@kgen/gitvan-llm';
import { evaluatePredicates } from './predicates.js';
import { executeAction, trackExecution } from './execution.js';

// Daemon configuration
let config = {
  verbose: false,
  dryRun: false,
  intervalMs: 1500,
  maxCommits: 300
};

export function configure(newConfig) {
  config = { ...config, ...newConfig };
}

export function getConfiguration() {
  return { ...config };
}

// Main daemon loop
export async function loop({ intervalMs = config.intervalMs } = {}) {
  if (config.verbose) {
    console.log(`GITVAN daemon started with ${intervalMs}ms interval`);
  }
  
  let running = true;
  
  // Handle graceful shutdown
  const shutdown = () => {
    running = false;
    if (config.verbose) {
      console.log('GITVAN daemon stopping...');
    }
  };
  
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  
  while (running) {
    try {
      await tick();
    } catch (error) {
      console.error('Daemon tick error:', error.message);
      if (config.verbose) {
        console.error(error.stack);
      }
    }
    
    if (running) {
      await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
  }
}

// Single daemon tick
export async function tick() {
  const results = {
    processed: 0,
    executed: 0,
    skipped: 0,
    errors: 0,
    actions: []
  };
  
  try {
    // Get recent commits
    const commits = await git.recentCommits(config.maxCommits);
    
    if (config.verbose) {
      console.log(`Checking ${commits.length} recent commits for workflow notes`);
    }
    
    // Process each commit's notes
    for (const sha of commits) {
      const notes = await readNotesFromCommit(sha);
      
      for (const note of notes) {
        results.processed++;
        
        try {
          const actionResult = await processWorkflowNote(note, sha);
          
          if (actionResult.executed) {
            results.executed++;
          } else if (actionResult.skipped) {
            results.skipped++;
          }
          
          results.actions.push(actionResult);
        } catch (error) {
          results.errors++;
          results.actions.push({
            id: note.id,
            error: error.message,
            executed: false,
            skipped: false
          });
          
          if (config.verbose) {
            console.error(`Error processing note ${note.id}:`, error.message);
          }
        }
      }
    }
    
    if (config.verbose && results.processed > 0) {
      console.log(`Processed ${results.processed} notes: ${results.executed} executed, ${results.skipped} skipped, ${results.errors} errors`);
    }
  } catch (error) {
    console.error('Daemon tick failed:', error.message);
    throw error;
  }
  
  return results;
}

// Read and parse workflow notes from a commit
async function readNotesFromCommit(sha) {
  const notes = [];
  
  try {
    const raw = await git.showNote(sha, NOTES_REF);
    if (!raw) return notes;
    
    // Parse note content
    const data = JSON.parse(raw);
    
    // Handle both single notes and arrays
    const noteArray = Array.isArray(data) ? data : [data];
    
    for (const note of noteArray) {
      if (isWorkflowNote(note)) {
        notes.push({ ...note, commit: sha });
      }
    }
  } catch (error) {
    if (config.verbose) {
      console.log(`No valid workflow notes in commit ${sha}`);
    }
  }
  
  return notes;
}

// Check if a note is a workflow note
function isWorkflowNote(note) {
  return note && (
    note.wf === 'event' ||
    note.wf === 'cron' ||
    note.wf === 'timer' ||
    note.kind === 'llm-call' ||
    note.kind === 'cli-call' ||
    (note.run && (note.run.type === 'js' || note.run.type === 'cli'))
  );
}

// Process a single workflow note
async function processWorkflowNote(note, sha) {
  const result = {
    id: note.id || `${sha.slice(0, 8)}-${Date.now()}`,
    commit: sha,
    executed: false,
    skipped: false,
    error: null,
    output: null
  };
  
  try {
    // Check if already executed (idempotency)
    const alreadyExecuted = await checkAlreadyExecuted(result.id);
    
    if (alreadyExecuted) {
      result.skipped = true;
      if (config.verbose) {
        console.log(`Skipping already executed: ${result.id}`);
      }
      return result;
    }
    
    // Evaluate predicates if present
    if (note.on) {
      const predicatesMatch = await evaluatePredicates(note.on, sha);
      if (!predicatesMatch) {
        result.skipped = true;
        if (config.verbose) {
          console.log(`Predicates don't match for: ${result.id}`);
        }
        return result;
      }
    }
    
    // Check cron/timer conditions
    if (note.wf === 'cron' && note.cron) {
      const shouldRun = await evaluateCronExpression(note.cron);
      if (!shouldRun) {
        result.skipped = true;
        return result;
      }
    }
    
    if (note.wf === 'timer' && note.at) {
      const shouldRun = await evaluateTimerCondition(note.at);
      if (!shouldRun) {
        result.skipped = true;
        return result;
      }
    }
    
    if (config.dryRun) {
      console.log(`[DRY RUN] Would execute: ${result.id}`);
      if (note.run) {
        console.log(`  Type: ${note.run.type}`);
        console.log(`  Details:`, JSON.stringify(note.run, null, 2));
      }
      result.skipped = true;
      return result;
    }
    
    // Track execution start
    await trackExecution(result.id, 'started', sha);
    
    // Execute the action
    result.output = await executeAction(note, sha);
    result.executed = true;
    
    // Track execution completion
    await trackExecution(result.id, 'completed', sha, result.output);
    
    // Store result
    await storeResult(result, note);
    
    if (config.verbose) {
      console.log(`Executed: ${result.id}`);
    }
  } catch (error) {
    result.error = error.message;
    
    // Track execution failure
    await trackExecution(result.id, 'failed', sha, null, error.message);
    
    if (config.verbose) {
      console.error(`Failed to execute ${result.id}:`, error.message);
    }
  }
  
  return result;
}

// Check if an action has already been executed
async function checkAlreadyExecuted(id) {
  try {
    // Check if execution ref exists
    await git.exec(`show-ref refs/workflow/executions/${id}`);
    return true;
  } catch {
    return false;
  }
}

// Store execution result in notes
async function storeResult(result, note) {
  const resultData = {
    kind: 'workflow-receipt',
    id: result.id,
    commit: result.commit,
    status: result.executed ? 'OK' : 'FAILED',
    timestamp: new Date().toISOString(),
    action: note.run?.type || note.kind || 'unknown',
    error: result.error,
    output: result.output
  };
  
  await git.note(JSON.stringify(resultData), RESULTS_REF);
}

// Evaluate cron expression (simplified)
async function evaluateCronExpression(cronExpr) {
  // This is a simplified implementation
  // In a full implementation, you'd use a proper cron parser
  const now = new Date();
  const minute = now.getMinutes();
  
  // Handle simple cases like "*/5 * * * *" (every 5 minutes)
  if (cronExpr.startsWith('*/')) {
    const interval = parseInt(cronExpr.split(' ')[0].slice(2));
    return minute % interval === 0;
  }
  
  // For other cron expressions, always return true for now
  return true;
}

// Evaluate timer condition (ISO 8601)
async function evaluateTimerCondition(isoTime) {
  try {
    const targetTime = new Date(isoTime);
    const now = new Date();
    
    // Allow a 1-minute window for execution
    const timeDiff = Math.abs(now - targetTime);
    return timeDiff < 60000; // 1 minute in milliseconds
  } catch {
    return false;
  }
}

// Graceful shutdown
export async function shutdown() {
  if (config.verbose) {
    console.log('GITVAN daemon shutdown complete');
  }
}
