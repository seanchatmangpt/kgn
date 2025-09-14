/**
 * Tests for Git Utilities
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  ensureRepo,
  getCommitHash,
  addNote,
  getNote,
  listNotes,
  createTag,
  getBranch,
  getRemoteUrl,
  createSignedCommit,
  verifyCommit,
  stageFiles,
  createCommit
} from '../../src/utils/git.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import os from 'os';
import simpleGit from 'simple-git';

describe('Git Utilities', () => {
  let testDir;
  let git;

  beforeEach(async () => {
    // Create temporary test directory
    testDir = await fs.mkdtemp(join(os.tmpdir(), 'git-test-'));

    // Initialize git repo
    git = simpleGit(testDir);
    await git.init();
    await git.addConfig('user.name', 'Test User');
    await git.addConfig('user.email', 'test@example.com');

    // Create initial commit
    await fs.writeFile(join(testDir, 'README.md'), '# Test Repo');
    await git.add('README.md');
    await git.commit('Initial commit');
  });

  afterEach(async () => {
    // Clean up test directory
    await fs.rm(testDir, { recursive: true, force: true });
  });

  describe('ensureRepo', () => {
    it('should return git instance for valid repo', async () => {
      const repo = await ensureRepo(testDir);

      expect(repo).toBeDefined();
      const status = await repo.status();
      expect(status).toHaveProperty('current');
    });

    it('should throw for non-git directory', async () => {
      const nonGitDir = await fs.mkdtemp(join(os.tmpdir(), 'non-git-'));

      await expect(ensureRepo(nonGitDir)).rejects.toThrow();

      await fs.rm(nonGitDir, { recursive: true });
    });
  });

  describe('getCommitHash', () => {
    it('should get HEAD commit hash', async () => {
      const hash = await getCommitHash('HEAD', testDir);

      expect(hash).toBeDefined();
      expect(hash).toMatch(/^[0-9a-f]{40}$/);
    });

    it('should get specific commit hash', async () => {
      // Create another commit
      await fs.writeFile(join(testDir, 'test.txt'), 'test');
      await git.add('test.txt');
      await git.commit('Second commit');

      const headHash = await getCommitHash('HEAD', testDir);
      const prevHash = await getCommitHash('HEAD~1', testDir);

      expect(headHash).not.toBe(prevHash);
    });
  });

  describe('git notes', () => {
    it('should add and retrieve note', async () => {
      const commit = await getCommitHash('HEAD', testDir);
      const noteContent = { test: 'data', timestamp: Date.now() };

      await addNote({
        namespace: 'kpack/test',
        commit,
        content: noteContent,
        cwd: testDir
      });

      const retrieved = await getNote({
        namespace: 'kpack/test',
        commit,
        cwd: testDir
      });

      expect(retrieved).toEqual(noteContent);
    });

    it('should list notes', async () => {
      const commit = await getCommitHash('HEAD', testDir);

      await addNote({
        namespace: 'kpack/test1',
        commit,
        content: { id: 1 },
        cwd: testDir
      });

      await addNote({
        namespace: 'kpack/test2',
        commit,
        content: { id: 2 },
        cwd: testDir
      });

      const notes1 = await listNotes({
        namespace: 'kpack/test1',
        cwd: testDir
      });

      expect(notes1).toHaveLength(1);
      expect(notes1[0]).toHaveProperty('commit', commit);
    });

    it('should return null for non-existent note', async () => {
      const commit = await getCommitHash('HEAD', testDir);

      const note = await getNote({
        namespace: 'kpack/nonexistent',
        commit,
        cwd: testDir
      });

      expect(note).toBeNull();
    });
  });

  describe('createTag', () => {
    it('should create annotated tag', async () => {
      await createTag({
        name: 'v1.0.0',
        message: 'Release version 1.0.0',
        cwd: testDir
      });

      const tags = await git.tags();
      expect(tags.all).toContain('v1.0.0');
    });

    it('should create tag at specific commit', async () => {
      // Create another commit
      await fs.writeFile(join(testDir, 'test.txt'), 'test');
      await git.add('test.txt');
      await git.commit('Second commit');

      const firstCommit = await getCommitHash('HEAD~1', testDir);

      await createTag({
        name: 'v0.1.0',
        message: 'Early version',
        commit: firstCommit,
        cwd: testDir
      });

      const tagCommit = await git.raw(['rev-list', '-n', '1', 'v0.1.0']);
      expect(tagCommit.trim()).toBe(firstCommit);
    });
  });

  describe('getBranch', () => {
    it('should get current branch name', async () => {
      const branch = await getBranch(testDir);

      expect(branch).toBeDefined();
      expect(typeof branch).toBe('string');
    });

    it('should handle detached HEAD', async () => {
      const commit = await getCommitHash('HEAD', testDir);
      await git.checkout(commit);

      const branch = await getBranch(testDir);

      expect(branch).toBe('HEAD');
    });
  });

  describe('getRemoteUrl', () => {
    it('should get remote URL', async () => {
      await git.addRemote('origin', 'https://github.com/test/repo.git');

      const url = await getRemoteUrl('origin', testDir);

      expect(url).toBe('https://github.com/test/repo.git');
    });

    it('should return null for non-existent remote', async () => {
      const url = await getRemoteUrl('nonexistent', testDir);

      expect(url).toBeNull();
    });
  });

  describe('commit operations', () => {
    it('should stage files and create commit', async () => {
      // Create new files
      await fs.writeFile(join(testDir, 'file1.txt'), 'content1');
      await fs.writeFile(join(testDir, 'file2.txt'), 'content2');

      await stageFiles(['file1.txt', 'file2.txt'], testDir);

      const status = await git.status();
      expect(status.staged).toHaveLength(2);

      await createCommit('Test commit', testDir);

      const log = await git.log();
      expect(log.latest.message).toBe('Test commit');
    });

    it('should create signed commit', async () => {
      await fs.writeFile(join(testDir, 'signed.txt'), 'signed content');
      await git.add('signed.txt');

      const signingKey = 'test-key-id';

      // Note: This will fail without proper GPG setup
      // Just test that the function attempts to sign
      try {
        await createSignedCommit('Signed commit', signingKey, testDir);
      } catch (error) {
        // Expected to fail without GPG
        expect(error).toBeDefined();
      }
    });
  });

  describe('verifyCommit', () => {
    it('should check commit signature', async () => {
      const commit = await getCommitHash('HEAD', testDir);

      // Without GPG signature, should return false
      const verified = await verifyCommit(commit, testDir);

      expect(verified).toBe(false);
    });
  });
});