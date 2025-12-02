import fs from 'node:fs';
import path from 'node:path';
import { git, getConfiguration, NOTES_REF } from './index.js';

export async function verifyRepository() {
  const config = getConfiguration();
  const status = {
    isGitRepo: false,
    isConfigured: false,
    notesRefExists: false,
    patternsAvailable: 0,
    warnings: []
  };
  
  try {
    // Check if it's a Git repository
    const gitDir = path.join(config.dir, '.git');
    status.isGitRepo = fs.existsSync(gitDir);
    
    if (!status.isGitRepo) {
      status.warnings.push('Not a Git repository');
      return status;
    }
    
    // Check GITVAN configuration
    status.isConfigured = config.notesRef === NOTES_REF;
    
    // Check if notes ref exists
    try {
      await git.listNotes(NOTES_REF);
      status.notesRefExists = true;
    } catch {
      status.notesRefExists = false;
      status.warnings.push('Notes ref does not exist yet');
    }
    
    // Count available patterns (workflow functions)
    status.patternsAvailable = 43; // van der Aalst 43 patterns
    
    // Check signing configuration
    if (config.signing?.require) {
      try {
        const gpgConfig = await git.exec('config --get user.signingkey');
        if (!gpgConfig) {
          status.warnings.push('Signing required but no signing key configured');
        }
      } catch {
        status.warnings.push('Signing required but GPG not configured');
      }
    }
    
  } catch (error) {
    status.warnings.push(`Verification error: ${error.message}`);
  }
  
  return status;
}

export async function diagnoseRepository() {
  const config = getConfiguration();
  const diagnostics = {
    checks: [],
    suggestions: []
  };
  
  // Check Git repository
  const gitDir = path.join(config.dir, '.git');
  diagnostics.checks.push({
    name: 'Git Repository',
    passed: fs.existsSync(gitDir),
    message: fs.existsSync(gitDir) ? 'Valid Git repository' : 'Not a Git repository'
  });
  
  // Check Git configuration
  try {
    const userName = await git.exec('config --get user.name');
    const userEmail = await git.exec('config --get user.email');
    
    diagnostics.checks.push({
      name: 'Git User Configuration',
      passed: !!(userName && userEmail),
      message: (userName && userEmail) 
        ? `Configured as ${userName} <${userEmail}>`
        : 'User name and/or email not configured'
    });
    
    if (!userName || !userEmail) {
      diagnostics.suggestions.push('Run: git config user.name "Your Name" && git config user.email "your@email.com"');
    }
  } catch {
    diagnostics.checks.push({
      name: 'Git User Configuration',
      passed: false,
      message: 'Cannot read Git configuration'
    });
  }
  
  // Check current branch
  try {
    const currentBranch = await git.getCurrentBranch();
    diagnostics.checks.push({
      name: 'Current Branch',
      passed: !!currentBranch,
      message: currentBranch ? `On branch: ${currentBranch}` : 'No current branch'
    });
    
    if (currentBranch !== config.defaultBranch) {
      diagnostics.suggestions.push(`Consider switching to default branch: ${config.defaultBranch}`);
    }
  } catch {
    diagnostics.checks.push({
      name: 'Current Branch',
      passed: false,
      message: 'Cannot determine current branch'
    });
  }
  
  // Check notes ref
  try {
    const notes = await git.listNotes(NOTES_REF);
    diagnostics.checks.push({
      name: 'GITVAN Notes',
      passed: true,
      message: `Found ${notes.length} workflow notes`
    });
  } catch {
    diagnostics.checks.push({
      name: 'GITVAN Notes',
      passed: false,
      message: 'No workflow notes found'
    });
    
    diagnostics.suggestions.push('Add your first recipe or run a workflow command to create notes');
  }
  
  // Check signing configuration if required
  if (config.signing?.require) {
    try {
      const signingKey = await git.exec('config --get user.signingkey');
      diagnostics.checks.push({
        name: 'GPG Signing',
        passed: !!signingKey,
        message: signingKey ? `Signing key: ${signingKey}` : 'No signing key configured'
      });
      
      if (!signingKey) {
        diagnostics.suggestions.push('Configure GPG signing: git config user.signingkey <key-id>');
      }
    } catch {
      diagnostics.checks.push({
        name: 'GPG Signing',
        passed: false,
        message: 'Cannot check signing configuration'
      });
    }
  }
  
  // Check Node.js version
  const nodeVersion = process.version;
  const nodeMajor = parseInt(nodeVersion.slice(1).split('.')[0]);
  diagnostics.checks.push({
    name: 'Node.js Version',
    passed: nodeMajor >= 18,
    message: `Node.js ${nodeVersion} (minimum: 18.0.0)`
  });
  
  if (nodeMajor < 18) {
    diagnostics.suggestions.push('Upgrade to Node.js 18 or later for full compatibility');
  }
  
  // Check Git version
  try {
    const gitVersion = await git.exec('--version');
    const versionMatch = gitVersion.match(/git version (\d+)\.(\d+)/);
    const gitMajor = versionMatch ? parseInt(versionMatch[1]) : 0;
    const gitMinor = versionMatch ? parseInt(versionMatch[2]) : 0;
    
    const isValidVersion = gitMajor > 2 || (gitMajor === 2 && gitMinor >= 30);
    
    diagnostics.checks.push({
      name: 'Git Version',
      passed: isValidVersion,
      message: `${gitVersion} (minimum: 2.30.0)`
    });
    
    if (!isValidVersion) {
      diagnostics.suggestions.push('Upgrade Git to version 2.30 or later for full compatibility');
    }
  } catch {
    diagnostics.checks.push({
      name: 'Git Version',
      passed: false,
      message: 'Cannot determine Git version'
    });
  }
  
  // Check workspace cleanliness
  try {
    const status = await git.exec('status --porcelain');
    diagnostics.checks.push({
      name: 'Working Directory',
      passed: !status.trim(),
      message: status.trim() ? 'Has uncommitted changes' : 'Clean working directory'
    });
    
    if (status.trim()) {
      diagnostics.suggestions.push('Consider committing or stashing changes before running workflows');
    }
  } catch {
    diagnostics.checks.push({
      name: 'Working Directory',
      passed: false,
      message: 'Cannot check working directory status'
    });
  }
  
  return diagnostics;
}
