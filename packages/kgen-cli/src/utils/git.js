/**
 * Git Utilities - Git Operations via simple-git
 *
 * Provides Git operations for notes, tags, and repository management
 * without shelling out to git commands.
 */

import simpleGit from 'simple-git';
import path from 'path';
import os from 'os';
import { promises as fs } from 'fs';

/**
 * Create simple-git instance
 * @param {string} cwd - Working directory
 * @returns {import('simple-git').SimpleGit} Git instance
 */
function git(cwd = process.cwd()) {
  return simpleGit({
    baseDir: cwd,
    binary: 'git',
    maxConcurrentProcesses: 6,
    trimmed: false
  });
}

/**
 * Ensure we're in a git repository
 * @param {string} cwd - Working directory
 * @returns {Promise<import('simple-git').SimpleGit>} Git instance
 */
export async function ensureRepo(cwd = process.cwd()) {
  const g = git(cwd);
  const isRepo = await g.checkIsRepo();

  if (!isRepo) {
    throw new Error('Not in a git repository');
  }

  return g;
}

/**
 * Get commit SHA for a reference
 * @param {string} ref - Git reference (commit, branch, tag)
 * @param {string} cwd - Working directory
 * @returns {Promise<string>} Full commit SHA
 */
export async function revParse(ref = 'HEAD', cwd = process.cwd()) {
  const g = await ensureRepo(cwd);
  const sha = await g.revparse([ref]);
  return sha.trim();
}

/**
 * Add a note to a commit
 * @param {object} options - Options
 * @param {string} options.namespace - Notes namespace
 * @param {string} options.commit - Commit SHA
 * @param {string|object} options.content - Note content
 * @param {string} options.cwd - Working directory
 */
export async function addNote({
  namespace = 'refs/notes/kpack',
  commit,
  content,
  cwd = process.cwd()
}) {
  const g = await ensureRepo(cwd);

  // Write content to temporary file
  const tmpFile = path.join(os.tmpdir(), `kpack-note-${Date.now()}.json`);
  const noteContent = typeof content === 'string'
    ? content
    : JSON.stringify(content, null, 2);

  await fs.writeFile(tmpFile, noteContent);

  try {
    // Add note using git notes command
    await g.raw(['notes', `--ref=${namespace}`, 'add', '-F', tmpFile, commit]);
  } finally {
    // Clean up temp file
    await fs.unlink(tmpFile).catch(() => {});
  }
}

/**
 * Show note for a commit
 * @param {object} options - Options
 * @param {string} options.namespace - Notes namespace
 * @param {string} options.commit - Commit SHA
 * @param {string} options.cwd - Working directory
 * @returns {Promise<string|null>} Note content or null
 */
export async function showNote({
  namespace = 'refs/notes/kpack',
  commit,
  cwd = process.cwd()
}) {
  const g = await ensureRepo(cwd);

  try {
    const content = await g.raw(['notes', `--ref=${namespace}`, 'show', commit]);
    return content;
  } catch {
    // Note doesn't exist
    return null;
  }
}

/**
 * List all notes in namespace
 * @param {object} options - Options
 * @param {string} options.namespace - Notes namespace
 * @param {string} options.cwd - Working directory
 * @returns {Promise<Array<{note: string, commit: string}>>} Notes list
 */
export async function listNotes({
  namespace = 'refs/notes/kpack',
  cwd = process.cwd()
}) {
  const g = await ensureRepo(cwd);

  try {
    const output = await g.raw(['notes', `--ref=${namespace}`, 'list']);
    const lines = output.trim().split('\n').filter(Boolean);

    return lines.map(line => {
      const [noteSha, commitSha] = line.split(/\s+/);
      return { note: noteSha, commit: commitSha };
    });
  } catch {
    // No notes found
    return [];
  }
}

/**
 * Push notes to remote
 * @param {object} options - Options
 * @param {string} options.namespace - Notes namespace
 * @param {string} options.remote - Remote name
 * @param {string} options.tag - Optional tag to push
 * @param {string} options.cwd - Working directory
 */
export async function pushNotes({
  namespace = 'refs/notes/kpack',
  remote = 'origin',
  tag,
  cwd = process.cwd()
}) {
  const g = await ensureRepo(cwd);

  // Push notes
  await g.push(remote, namespace);

  // Push tag if provided
  if (tag) {
    await g.pushTags(remote, tag);
  }
}

/**
 * Create annotated tag
 * @param {object} options - Options
 * @param {string} options.name - Tag name
 * @param {string} options.message - Tag message
 * @param {string} options.commit - Commit to tag
 * @param {string} options.cwd - Working directory
 * @returns {Promise<string>} Tag name
 */
export async function createAnnotatedTag({
  name,
  message,
  commit,
  cwd = process.cwd()
}) {
  const g = await ensureRepo(cwd);

  if (commit) {
    // Tag specific commit
    await g.tag(['-a', name, '-m', message, commit]);
  } else {
    // Tag current HEAD
    await g.addAnnotatedTag(name, message);
  }

  return name;
}

/**
 * Get commit info
 * @param {string} commit - Commit SHA
 * @param {string} cwd - Working directory
 * @returns {Promise<object>} Commit info
 */
export async function getCommitInfo(commit, cwd = process.cwd()) {
  const g = await ensureRepo(cwd);

  const log = await g.log({
    from: commit,
    to: commit,
    format: {
      hash: '%H',
      abbrevHash: '%h',
      subject: '%s',
      authorName: '%an',
      authorEmail: '%ae',
      authorDate: '%ai',
      committerName: '%cn',
      committerEmail: '%ce',
      committerDate: '%ci'
    }
  });

  return log.latest;
}

/**
 * Get remote URL
 * @param {string} remote - Remote name
 * @param {string} cwd - Working directory
 * @returns {Promise<string|null>} Remote URL or null
 */
export async function getRemoteUrl(remote = 'origin', cwd = process.cwd()) {
  const g = await ensureRepo(cwd);
  const remotes = await g.getRemotes(true);
  const r = remotes.find(r => r.name === remote);
  return r ? r.refs.fetch : null;
}

/**
 * Check if we have uncommitted changes
 * @param {string} cwd - Working directory
 * @returns {Promise<boolean>} True if there are uncommitted changes
 */
export async function hasUncommittedChanges(cwd = process.cwd()) {
  const g = await ensureRepo(cwd);
  const status = await g.status();
  return !status.isClean();
}

/**
 * Get current branch name
 * @param {string} cwd - Working directory
 * @returns {Promise<string>} Branch name
 */
export async function getCurrentBranch(cwd = process.cwd()) {
  const g = await ensureRepo(cwd);
  const status = await g.status();
  return status.current || 'HEAD';
}

// Aliases and additional functions for compatibility

/**
 * Get commit hash (alias for revParse)
 * @param {string} ref - Git reference
 * @param {string} cwd - Working directory
 * @returns {Promise<string>} Commit SHA
 */
export async function getCommitHash(ref = 'HEAD', cwd = process.cwd()) {
  return revParse(ref, cwd);
}

/**
 * Get note (alias for showNote)
 * @param {object} options - Options
 * @returns {Promise<object|null>} Parsed note content or null
 */
export async function getNote(options) {
  const content = await showNote(options);
  if (!content) return null;

  try {
    return JSON.parse(content);
  } catch {
    return content;
  }
}

/**
 * Create tag (simplified version of createAnnotatedTag)
 * @param {object} options - Options
 * @returns {Promise<string>} Tag name
 */
export async function createTag(options) {
  const { name, message, commit, signingKey, cwd = process.cwd() } = options;
  const g = await ensureRepo(cwd);

  const args = ['-a', name, '-m', message];
  if (signingKey) {
    args.push('-s', '-u', signingKey);
  }
  if (commit) {
    args.push(commit);
  }

  await g.tag(args);
  return name;
}

/**
 * Get branch (alias for getCurrentBranch)
 * @param {string} cwd - Working directory
 * @returns {Promise<string>} Branch name
 */
export async function getBranch(cwd = process.cwd()) {
  return getCurrentBranch(cwd);
}

/**
 * Stage files
 * @param {string[]} files - Files to stage
 * @param {string} cwd - Working directory
 */
export async function stageFiles(files, cwd = process.cwd()) {
  const g = await ensureRepo(cwd);
  await g.add(files);
}

/**
 * Create commit
 * @param {string} message - Commit message
 * @param {string} cwd - Working directory
 */
export async function createCommit(message, cwd = process.cwd()) {
  const g = await ensureRepo(cwd);
  await g.commit(message);
}

/**
 * Create signed commit
 * @param {string} message - Commit message
 * @param {string} signingKey - GPG key ID
 * @param {string} cwd - Working directory
 */
export async function createSignedCommit(message, signingKey, cwd = process.cwd()) {
  const g = await ensureRepo(cwd);
  await g.commit(message, { '--gpg-sign': signingKey });
}

/**
 * Verify commit signature
 * @param {string} commit - Commit SHA
 * @param {string} cwd - Working directory
 * @returns {Promise<boolean>} True if signature is valid
 */
export async function verifyCommit(commit, cwd = process.cwd()) {
  const g = await ensureRepo(cwd);

  try {
    await g.raw(['verify-commit', commit]);
    return true;
  } catch {
    return false;
  }
}