/**
 * Basic unit tests for GITVAN workflow patterns
 * Verify core functionality works correctly
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import { execSync } from 'child_process';

// Import GITVAN workflow engine
import {
  quickStart,
  workflow,
  git,
  guards,
  configure
} from '../src/gitvan/index.js';

describe('GITVAN Workflow Engine', () => {
  let tempDir;
  let originalCwd;

  beforeEach(async () => {
    // Store original working directory
    originalCwd = process.cwd();

    // Create temporary directory for each test
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'gitvan-test-'));
    process.chdir(tempDir);

    // Initialize Git repository
    execSync('git init');
    execSync('git config user.name "GITVAN Test"');
    execSync('git config user.email "test@gitvan.local"');
    execSync('git commit --allow-empty -m "Initial commit"');

    // Configure GITVAN
    await quickStart({
      dir: tempDir,
      defaultBranch: 'main',
      signing: { require: false }
    });
  });

  afterEach(async () => {
    // Restore original working directory
    process.chdir(originalCwd);

    // Clean up temporary directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  describe('Basic Git Operations', () => {
    it('should initialize and configure Git repository', async () => {
      const currentBranch = await git.currentBranch();
      expect(currentBranch).toBe('main');

      const commit = await git.currentCommit();
      expect(commit).toMatch(/^[a-f0-9]{40}$/);
    });

    it('should create empty commits', async () => {
      await git.emptyCommit('Test commit');
      const message = await git.lastMessage();
      expect(message).toBe('Test commit');
    });

    it('should create and checkout branches', async () => {
      await git.branch('test-branch');
      await git.checkout('test-branch');
      const currentBranch = await git.currentBranch();
      expect(currentBranch).toBe('test-branch');
    });
  });

  describe('P1: Sequence Pattern', () => {
    it('should execute sequence pattern successfully', async () => {
      const result = await workflow.sequence('Test sequence step');

      expect(result).toBeTruthy();
      expect(result.success || result.pattern).toBeTruthy();

      const lastMessage = await git.lastMessage();
      expect(lastMessage).toBe('SEQ: Test sequence step');
    });

    it('should be idempotent', async () => {
      // First execution
      const result1 = await workflow.sequence('Idempotent test');
      expect(result1.success || result1.pattern).toBeTruthy();

      // Second execution should be skipped
      const result2 = await workflow.sequence('Idempotent test');
      expect(result2.skipped).toBe(true);
      expect(result2.reason).toBe('Already executed');
    });
  });

  describe('P2: Parallel Split Pattern', () => {
    it('should create parallel branches', async () => {
      const branches = ['feature-A', 'feature-B', 'feature-C'];
      const result = await workflow.parallelSplit(branches);

      expect(result.pattern).toBe('P2:ParallelSplit');
      expect(result.branches).toEqual(branches);

      // Verify branches were created
      const allBranches = await git.listBranches();
      branches.forEach(branch => {
        expect(allBranches).toContain(branch);
      });

      // Verify we're back on main
      const currentBranch = await git.currentBranch();
      expect(currentBranch).toBe('main');
    });
  });

  describe('P3: Synchronization Pattern', () => {
    it('should merge parallel branches', async () => {
      // Create parallel branches with work
      const branches = ['sync-A', 'sync-B'];

      for (const branch of branches) {
        await git.branch(branch);
        await git.checkout(branch);
        await git.emptyCommit(`Work done on ${branch}`);
      }

      await git.checkout('main');

      // Synchronize branches
      const result = await workflow.synchronization(branches);

      expect(result.pattern).toBe('P3:Synchronization');
      expect(result.target).toBe('main');

      // Verify merge commits were created
      const log = await git.exec('log --oneline -n 10');
      branches.forEach(branch => {
        expect(log).toContain(`SYNC: Merge ${branch}`);
      });
    });
  });

  describe('P18: Milestone Pattern', () => {
    it('should create milestone tags', async () => {
      const result = await workflow.milestone('v1.0', 'First release');

      expect(result.pattern).toBe('P18:Milestone');
      expect(result.created).toBe(true);
      expect(result.tag).toBe('milestone_v1.0');

      // Verify tag was created
      const tags = await git.listTags();
      expect(tags).toContain('milestone_v1.0');
    });

    it('should be idempotent for duplicate milestones', async () => {
      // First milestone creation
      const result1 = await workflow.milestone('duplicate-test', 'Test milestone');
      expect(result1.created).toBe(true);

      // Second attempt should skip
      const result2 = await workflow.milestone('duplicate-test', 'Test milestone');
      expect(result2.created).toBe(false);
      expect(result2.reason).toBe('Tag already exists');
    });
  });

  describe('P25: Task Data Pattern', () => {
    it('should store task data in notes', async () => {
      const result = await workflow.taskData('priority', 'high', 'task-123');

      expect(result.pattern).toBe('P25:TaskData');
      expect(result.stored).toBe(true);
      expect(result.key).toBe('priority');
      expect(result.value).toBe('high');
      expect(result.taskId).toBe('task-123');
    });
  });

  describe('P41: Role-based Allocation Pattern', () => {
    it('should allocate tasks to roles', async () => {
      const result = await workflow.roleBasedAllocation('code-review', 'senior-developer');

      expect(result.pattern).toBe('P41:RoleBasedAllocation');
      expect(result.allocated).toBe(true);
      expect(result.taskId).toBe('code-review');
      expect(result.role).toBe('senior-developer');
      expect(result.allocationBranch).toContain('allocation_senior-developer_code-review');
    });
  });

  describe('Idempotency Guards', () => {
    it('should prevent duplicate executions', async () => {
      const executionId = guards.generateExecutionId('test', 'step1', { data: 'test' });

      expect(executionId).toMatch(/^exec_[a-z0-9]+$/);

      // Check not executed initially
      const isComplete1 = await guards.isExecutionComplete(executionId);
      expect(isComplete1).toBe(false);

      // Mark as complete
      await guards.markExecutionComplete(executionId, { result: 'success' });

      // Check is now complete
      const isComplete2 = await guards.isExecutionComplete(executionId);
      expect(isComplete2).toBe(true);
    });

    it('should wrap operations with idempotent execution', async () => {
      let executionCount = 0;
      const operation = async () => {
        executionCount++;
        return { data: 'test-result' };
      };

      const executionId = 'test-idempotent-op';

      // First execution
      const result1 = await guards.idempotent(executionId, operation);
      expect(result1.success).toBe(true);
      expect(result1.result.data).toBe('test-result');
      expect(executionCount).toBe(1);

      // Second execution should skip
      const result2 = await guards.idempotent(executionId, operation);
      expect(result2.skipped).toBe(true);
      expect(result2.reason).toBe('Already executed');
      expect(executionCount).toBe(1); // Should not increment
    });
  });

  describe('Configuration', () => {
    it('should configure GITVAN settings', () => {
      const config = configure({
        dir: '/test/path',
        defaultBranch: 'develop',
        signing: { require: true }
      });

      expect(config.dir).toBe('/test/path');
      expect(config.defaultBranch).toBe('develop');
      expect(config.signing.require).toBe(true);
    });
  });

  describe('Pattern Validation', () => {
    it('should validate known patterns', async () => {
      // Import the validation function
      const { validatePattern } = await import('../src/gitvan/index.js');

      expect(() => validatePattern('sequence')).not.toThrow();
      expect(() => validatePattern('parallelSplit')).not.toThrow();
      expect(() => validatePattern('milestone')).not.toThrow();
    });

    it('should reject unknown patterns', async () => {
      const { validatePattern } = await import('../src/gitvan/index.js');

      expect(() => validatePattern('unknownPattern')).toThrow('Unknown pattern: unknownPattern');
    });
  });
});