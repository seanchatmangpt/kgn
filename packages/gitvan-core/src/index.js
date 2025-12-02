import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const NOTES_REF = 'refs/notes/gitvan';
export const RESULTS_REF = 'refs/notes/gitvan/results';
export const EXECUTIONS_REF = 'refs/workflow/executions';

// Global configuration
let config = {
  dir: process.cwd(),
  defaultBranch: 'main',
  signing: { require: false },
  notesRef: NOTES_REF,
  resultsRef: RESULTS_REF
};

export function configure(newConfig) {
  config = { ...config, ...newConfig };
}

export function getConfiguration() {
  return { ...config };
}

// Git wrapper with proper error handling
function sh(cmd, options = {}) {
  try {
    const cwd = options.cwd || config.dir;
    const result = execSync(`git -C "${cwd}" ${cmd}`, {
      stdio: ['ignore', 'pipe', 'inherit'],
      encoding: 'utf8',
      ...options
    });
    return result.toString().trim();
  } catch (error) {
    throw new Error(`Git command failed: ${cmd}\n${error.message}`);
  }
}

export const git = {
  async init({ dir = config.dir } = {}) {
    if (!fs.existsSync(path.join(dir, '.git'))) {
      sh('init', { cwd: dir });
    }
    return true;
  },

  async exec(cmd, options = {}) {
    return sh(cmd, options);
  },

  async checkout(ref) {
    sh(`checkout ${ref}`);
    return true;
  },

  async branch(name) {
    sh(`checkout -b ${name}`);
    return true;
  },

  async merge(ref, msg) {
    const message = msg || `merge ${ref}`;
    sh(`merge --no-ff -m "${message}" ${ref}`);
    return true;
  },

  async tag(name, msg, options = {}) {
    const message = msg || name;
    const signFlag = (options.sign || config.signing?.require) ? '-s' : '-a';
    sh(`tag ${signFlag} ${name} -m "${message}"`);
    return true;
  },

  async revert(ref) {
    sh(`revert --no-edit ${ref}`);
    return true;
  },

  async resetHard(ref) {
    sh(`reset --hard ${ref}`);
    return true;
  },

  async note(message, ref = config.notesRef) {
    const escapedMessage = message.replace(/'/g, "'\\''")
    sh(`notes --ref=${ref} add -m '${escapedMessage}'`);
    return true;
  },

  async lastMessage() {
    return sh('log -1 --pretty=%B');
  },

  async configUser(name, email) {
    sh(`config user.name "${name}"`);
    sh(`config user.email "${email}"`);
    return true;
  },

  async getCurrentBranch() {
    return sh('branch --show-current');
  },

  async getCommitHash(ref = 'HEAD') {
    return sh(`rev-parse ${ref}`);
  },

  async listNotes(ref = config.notesRef) {
    try {
      const output = sh(`notes --ref=${ref} list`);
      return output ? output.split('\n').filter(Boolean) : [];
    } catch {
      return [];
    }
  },

  async showNote(sha, ref = config.notesRef) {
    try {
      return sh(`notes --ref=${ref} show ${sha}`);
    } catch {
      return null;
    }
  },

  async recentCommits(count = 300) {
    const output = sh(`log --pretty=%H -n ${count} --no-show-signature`);
    return output ? output.split('\n').filter(Boolean) : [];
  }
};

// Re-export from other modules
export { workflow } from './workflow.js';
export { 
  applyRecipe, 
  applyRecipeId, 
  findRecipe, 
  listRecipes 
} from './recipes.js';
export { 
  verifyRepository, 
  diagnoseRepository 
} from './diagnostics.js';
