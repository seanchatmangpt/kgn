/**
 * Git Operations Mock Factory
 * London School TDD: Mock-driven git operations to eliminate test flakiness
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { londonSchoolUtils } from '../london-school-setup.js';

describe('Git Operations Mock Factory', () => {
  let testWorld;

  beforeEach(() => {
    testWorld = londonSchoolUtils.getTestWorld();
  });

  describe('Git Repository Mocking', () => {
    it('should create reliable git repository mock', () => {
      // Given a git repository contract
      const gitContract = {
        init: vi.fn().mockResolvedValue({ success: true }),
        clone: vi.fn().mockResolvedValue({ path: '/cloned/repo' }),
        add: vi.fn().mockResolvedValue({ staged: ['file1.js', 'file2.js'] }),
        commit: vi.fn().mockResolvedValue({ hash: 'abc123', message: 'Initial commit' }),
        push: vi.fn().mockResolvedValue({ success: true }),
        pull: vi.fn().mockResolvedValue({ changes: 3 }),
        status: vi.fn().mockResolvedValue({ clean: true, staged: [], modified: [] }),
        log: vi.fn().mockResolvedValue([{ hash: 'abc123', message: 'commit message' }]),
        branch: vi.fn().mockResolvedValue({ current: 'main', all: ['main', 'develop'] }),
        checkout: vi.fn().mockResolvedValue({ branch: 'feature/new' }),
        merge: vi.fn().mockResolvedValue({ conflicts: [], success: true }),
        diff: vi.fn().mockResolvedValue({ files: ['file1.js'], changes: 5 }),
        tag: vi.fn().mockResolvedValue({ tag: 'v1.0.0' }),
        remote: vi.fn().mockResolvedValue({ url: 'https://github.com/user/repo.git' })
      };

      // When creating a git mock
      const gitMock = testWorld.createMock('gitRepository', gitContract);

      // Then all git operations should be mockable
      expect(gitMock.init).toBeDefined();
      expect(gitMock.clone).toBeDefined();
      expect(gitMock.add).toBeDefined();
      expect(gitMock.commit).toBeDefined();
      expect(gitMock.push).toBeDefined();
      expect(gitMock.pull).toBeDefined();
      expect(gitMock.status).toBeDefined();
      expect(gitMock.log).toBeDefined();
      expect(gitMock.branch).toBeDefined();
      expect(gitMock.checkout).toBeDefined();
      expect(gitMock.merge).toBeDefined();
      expect(gitMock.diff).toBeDefined();
      expect(gitMock.tag).toBeDefined();
      expect(gitMock.remote).toBeDefined();
    });

    it('should verify git workflow interactions', async () => {
      // Given a git workflow mock
      const gitMock = testWorld.createMock('gitWorkflow', {
        init: vi.fn().mockResolvedValue({ success: true }),
        add: vi.fn().mockResolvedValue({ staged: ['kgen.config.js'] }),
        commit: vi.fn().mockResolvedValue({ hash: 'def456' }),
        push: vi.fn().mockResolvedValue({ success: true })
      });

      // When executing a git workflow
      await gitMock.init();
      await gitMock.add(['kgen.config.js']);
      await gitMock.commit('feat: add kgen configuration');
      await gitMock.push('origin', 'main');

      // Then verify the git interaction sequence
      const expectedSequence = [
        { mock: 'gitWorkflow', method: 'init' },
        { mock: 'gitWorkflow', method: 'add' },
        { mock: 'gitWorkflow', method: 'commit' },
        { mock: 'gitWorkflow', method: 'push' }
      ];

      testWorld.verifyCollaborationSequence(expectedSequence);

      // Verify specific git interactions
      testWorld.verifyInteraction('gitWorkflow', 'init', []);
      testWorld.verifyInteraction('gitWorkflow', 'add', [['kgen.config.js']]);
      testWorld.verifyInteraction('gitWorkflow', 'commit', ['feat: add kgen configuration']);
      testWorld.verifyInteraction('gitWorkflow', 'push', ['origin', 'main']);
    });
  });

  describe('Git Command Execution Mocking', () => {
    it('should mock git command execution reliably', async () => {
      // Given a git command executor mock
      const gitCmdMock = testWorld.createMock('gitCommands', {
        exec: vi.fn().mockImplementation((cmd) => {
          const commandMap = {
            'git status --porcelain': Promise.resolve({ stdout: '', stderr: '', exitCode: 0 }),
            'git add .': Promise.resolve({ stdout: '', stderr: '', exitCode: 0 }),
            'git commit -m "test commit"': Promise.resolve({ 
              stdout: '[main abc123] test commit\n 1 file changed, 5 insertions(+)\n', 
              stderr: '', 
              exitCode: 0 
            }),
            'git push origin main': Promise.resolve({ stdout: 'Everything up-to-date\n', stderr: '', exitCode: 0 }),
            'git log --oneline -5': Promise.resolve({ 
              stdout: 'abc123 test commit\ndef456 initial commit\n', 
              stderr: '', 
              exitCode: 0 
            })
          };
          return commandMap[cmd] || Promise.resolve({ stdout: '', stderr: 'Command not found', exitCode: 1 });
        })
      });

      // When executing git commands
      const statusResult = await gitCmdMock.exec('git status --porcelain');
      const addResult = await gitCmdMock.exec('git add .');
      const commitResult = await gitCmdMock.exec('git commit -m "test commit"');
      const pushResult = await gitCmdMock.exec('git push origin main');
      const logResult = await gitCmdMock.exec('git log --oneline -5');

      // Then verify realistic git command responses
      expect(statusResult.exitCode).toBe(0);
      expect(addResult.exitCode).toBe(0);
      expect(commitResult.stdout).toContain('test commit');
      expect(commitResult.stdout).toContain('1 file changed');
      expect(pushResult.stdout).toContain('Everything up-to-date');
      expect(logResult.stdout).toContain('abc123 test commit');

      // Verify command execution interactions
      testWorld.verifyInteraction('gitCommands', 'exec', ['git status --porcelain']);
      testWorld.verifyInteraction('gitCommands', 'exec', ['git add .']);
      testWorld.verifyInteraction('gitCommands', 'exec', ['git commit -m "test commit"']);
      testWorld.verifyInteraction('gitCommands', 'exec', ['git push origin main']);
      testWorld.verifyInteraction('gitCommands', 'exec', ['git log --oneline -5']);
    });

    it('should handle git error scenarios predictably', async () => {
      // Given a git mock that simulates errors
      const gitErrorMock = testWorld.createMock('gitErrors', {
        exec: vi.fn().mockImplementation((cmd) => {
          const errorMap = {
            'git push origin main': Promise.resolve({ 
              stdout: '', 
              stderr: 'error: failed to push some refs to origin', 
              exitCode: 1 
            }),
            'git merge feature-branch': Promise.resolve({ 
              stdout: '', 
              stderr: 'CONFLICT (content): Merge conflict in file.js', 
              exitCode: 1 
            }),
            'git commit -m "empty"': Promise.resolve({ 
              stdout: '', 
              stderr: 'nothing to commit, working tree clean', 
              exitCode: 1 
            })
          };
          return errorMap[cmd] || Promise.resolve({ stdout: 'success', stderr: '', exitCode: 0 });
        })
      });

      // When git operations fail
      const pushError = await gitErrorMock.exec('git push origin main');
      const mergeError = await gitErrorMock.exec('git merge feature-branch');
      const commitError = await gitErrorMock.exec('git commit -m "empty"');

      // Then error scenarios should be handled predictably
      expect(pushError.exitCode).toBe(1);
      expect(pushError.stderr).toContain('failed to push');
      
      expect(mergeError.exitCode).toBe(1);
      expect(mergeError.stderr).toContain('CONFLICT');
      
      expect(commitError.exitCode).toBe(1);
      expect(commitError.stderr).toContain('nothing to commit');

      // Verify error handling interactions
      testWorld.verifyInteraction('gitErrors', 'exec', ['git push origin main']);
      testWorld.verifyInteraction('gitErrors', 'exec', ['git merge feature-branch']);
      testWorld.verifyInteraction('gitErrors', 'exec', ['git commit -m "empty"']);
    });
  });

  describe('Git State Management Mocking', () => {
    it('should manage git repository state consistently', () => {
      // Given a stateful git repository mock
      let repoState = {
        initialized: false,
        files: [],
        staged: [],
        commits: [],
        currentBranch: 'main',
        remotes: []
      };

      const statefulGitMock = testWorld.createMock('statefulGit', {
        init: vi.fn().mockImplementation(() => {
          repoState.initialized = true;
          return Promise.resolve({ success: true });
        }),
        add: vi.fn().mockImplementation((files) => {
          repoState.staged.push(...files);
          return Promise.resolve({ staged: repoState.staged });
        }),
        commit: vi.fn().mockImplementation((message) => {
          const commit = { hash: `commit-${Date.now()}`, message, files: [...repoState.staged] };
          repoState.commits.push(commit);
          repoState.staged = [];
          return Promise.resolve(commit);
        }),
        status: vi.fn().mockImplementation(() => {
          return Promise.resolve({
            clean: repoState.staged.length === 0,
            staged: repoState.staged,
            commits: repoState.commits.length
          });
        }),
        getState: vi.fn().mockImplementation(() => ({ ...repoState }))
      });

      // When performing git operations that change state
      statefulGitMock.init();
      statefulGitMock.add(['file1.js', 'file2.js']);
      const status1 = statefulGitMock.status();
      statefulGitMock.commit('Add initial files');
      const status2 = statefulGitMock.status();

      // Then state should be managed consistently
      expect(repoState.initialized).toBe(true);
      expect(repoState.commits).toHaveLength(1);
      expect(repoState.staged).toHaveLength(0); // Cleared after commit
      expect(repoState.commits[0].message).toBe('Add initial files');
      expect(repoState.commits[0].files).toEqual(['file1.js', 'file2.js']);
    });
  });

  describe('Git Integration Test Patterns', () => {
    it('should provide isolated git test environments', async () => {
      // Given isolated git environments for parallel tests
      const createIsolatedGitMock = (testId) => {
        return testWorld.createMock(`git-${testId}`, {
          workdir: `/tmp/test-${testId}`,
          init: vi.fn().mockResolvedValue({ workdir: `/tmp/test-${testId}` }),
          cleanup: vi.fn().mockResolvedValue({ removed: true })
        });
      };

      // When creating multiple isolated environments
      const git1 = createIsolatedGitMock('test-1');
      const git2 = createIsolatedGitMock('test-2');
      const git3 = createIsolatedGitMock('test-3');

      await git1.init();
      await git2.init();
      await git3.init();

      // Then each should have isolated working directories
      expect(git1.workdir).toBe('/tmp/test-test-1');
      expect(git2.workdir).toBe('/tmp/test-test-2');
      expect(git3.workdir).toBe('/tmp/test-test-3');

      // Verify isolation interactions
      testWorld.verifyInteraction('git-test-1', 'init', []);
      testWorld.verifyInteraction('git-test-2', 'init', []);
      testWorld.verifyInteraction('git-test-3', 'init', []);
    });
  });
});
