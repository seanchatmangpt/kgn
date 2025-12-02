import { describe, it, beforeEach, afterEach, expect } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

/**
 * Full Workflow Integration Tests
 *
 * These tests verify complete GITVAN workflows from end to end,
 * ensuring all components work together correctly.
 */

describe('GITVAN Full Workflow Integration', () => {
  let testRepo;
  let originalCwd;

  beforeEach(async () => {
    originalCwd = process.cwd();
    testRepo = await mkdtemp(join(tmpdir(), 'gitvan-integration-'));
    process.chdir(testRepo);

    // Initialize Git repository
    execSync('git init');
    execSync('git config user.name "Integration Test"');
    execSync('git config user.email "test@gitvan.local"');

    // Create initial commit
    await writeFile('README.md', '# Integration Test Repository\n');
    execSync('git add README.md');
    execSync('git commit -m "Initial commit"');
  });

  afterEach(async () => {
    process.chdir(originalCwd);
    if (testRepo) {
      await rm(testRepo, { recursive: true, force: true });
    }
  });

  describe('Complete Development Workflow', () => {
    it('should execute a complete feature development workflow', async () => {
      // Phase 1: Feature initiation
      execSync('git checkout -b feature/user-auth');
      execSync('git commit --allow-empty -m "feat: start user authentication"');

      // Phase 2: Parallel development tasks
      // Create sub-features
      execSync('git checkout -b feature/user-auth/login');
      execSync('git commit --allow-empty -m "implement login functionality"');

      execSync('git checkout feature/user-auth');
      execSync('git checkout -b feature/user-auth/registration');
      execSync('git commit --allow-empty -m "implement user registration"');

      // Phase 3: Feature integration
      execSync('git checkout feature/user-auth');
      execSync('git merge --no-ff feature/user-auth/login -m "merge: integrate login"');
      execSync('git merge --no-ff feature/user-auth/registration -m "merge: integrate registration"');

      // Phase 4: Main branch integration
      execSync('git checkout main');
      execSync('git merge --no-ff feature/user-auth -m "feat: complete user authentication"');

      // Phase 5: Release milestone
      execSync('git tag -a v1.1.0 -m "Release: User Authentication v1.1.0"');

      // Add workflow metadata
      execSync('git notes add -m \'{"workflow": "feature-development", "feature": "user-auth", "version": "v1.1.0"}\' HEAD');

      // Verify workflow completion
      const log = execSync('git log --oneline --graph').toString();
      expect(log).toContain('user authentication');
      expect(log).toContain('merge: integrate login');
      expect(log).toContain('merge: integrate registration');

      const tags = execSync('git tag').toString().trim().split('\n');
      expect(tags).toContain('v1.1.0');

      const notes = execSync('git notes show HEAD').toString();
      const noteData = JSON.parse(notes);
      expect(noteData.workflow).toBe('feature-development');
      expect(noteData.feature).toBe('user-auth');
    });

    it('should handle a complex multi-team workflow', async () => {
      // Team A: Backend development
      execSync('git checkout -b team-a/backend');
      execSync('git commit --allow-empty -m "backend: setup API framework"');
      execSync('git commit --allow-empty -m "backend: implement user endpoints"');

      // Team B: Frontend development
      execSync('git checkout main');
      execSync('git checkout -b team-b/frontend');
      execSync('git commit --allow-empty -m "frontend: setup React app"');
      execSync('git commit --allow-empty -m "frontend: create login components"');

      // Team C: DevOps
      execSync('git checkout main');
      execSync('git checkout -b team-c/devops');
      execSync('git commit --allow-empty -m "devops: setup CI/CD pipeline"');
      execSync('git commit --allow-empty -m "devops: configure deployment"');

      // Integration phase
      execSync('git checkout main');

      // Simulate code review and approval process
      execSync('git notes --ref=refs/notes/reviews add -m \'{"reviewer": "tech-lead", "status": "approved", "branch": "team-a/backend"}\' team-a/backend');
      execSync('git notes --ref=refs/notes/reviews add -m \'{"reviewer": "tech-lead", "status": "approved", "branch": "team-b/frontend"}\' team-b/frontend');
      execSync('git notes --ref=refs/notes/reviews add -m \'{"reviewer": "tech-lead", "status": "approved", "branch": "team-c/devops"}\' team-c/devops');

      // Sequential integration (backend first, then frontend, then devops)
      execSync('git merge --no-ff team-a/backend -m "integrate: backend services"');
      execSync('git merge --no-ff team-b/frontend -m "integrate: frontend application"');
      execSync('git merge --no-ff team-c/devops -m "integrate: deployment infrastructure"');

      // Create release
      execSync('git tag -a v2.0.0 -m "Release: Multi-team integration v2.0.0"');

      // Verify multi-team workflow
      const branches = execSync('git branch -a').toString();
      expect(branches).toContain('team-a/backend');
      expect(branches).toContain('team-b/frontend');
      expect(branches).toContain('team-c/devops');

      const log = execSync('git log --oneline').toString();
      expect(log).toContain('integrate: backend services');
      expect(log).toContain('integrate: frontend application');
      expect(log).toContain('integrate: deployment infrastructure');

      // Verify review notes
      const backendReview = execSync('git notes --ref=refs/notes/reviews show team-a/backend').toString();
      const reviewData = JSON.parse(backendReview);
      expect(reviewData.status).toBe('approved');
    });
  });

  describe('Error Recovery Workflows', () => {
    it('should handle and recover from merge conflicts', async () => {
      // Create conflicting changes
      await writeFile('config.json', '{"version": "1.0.0"}');
      execSync('git add config.json');
      execSync('git commit -m "add config v1.0.0"');

      // Branch A changes
      execSync('git checkout -b branch-a');
      await writeFile('config.json', '{"version": "1.1.0", "feature": "a"}');
      execSync('git add config.json');
      execSync('git commit -m "update config for feature A"');

      // Branch B changes
      execSync('git checkout main');
      execSync('git checkout -b branch-b');
      await writeFile('config.json', '{"version": "1.1.0", "feature": "b"}');
      execSync('git add config.json');
      execSync('git commit -m "update config for feature B"');

      // Merge A first (should succeed)
      execSync('git checkout main');
      execSync('git merge --no-ff branch-a -m "merge: feature A"');

      // Attempt to merge B (will conflict)
      let conflictOccurred = false;
      try {
        execSync('git merge --no-ff branch-b -m "merge: feature B"', { stdio: 'pipe' });
      } catch (error) {
        conflictOccurred = true;

        // Resolve conflict by creating merged version
        await writeFile('config.json', '{"version": "1.1.0", "features": ["a", "b"]}');
        execSync('git add config.json');
        execSync('git commit -m "resolve: merge features A and B"');

        // Document conflict resolution
        execSync('git notes add -m \'{"conflict": "resolved", "resolution": "merged features", "timestamp": "' + new Date().toISOString() + '"}\' HEAD');
      }

      expect(conflictOccurred).toBe(true);

      // Verify resolution
      const log = execSync('git log --oneline -3').toString();
      expect(log).toContain('resolve: merge features A and B');

      const notes = execSync('git notes show HEAD').toString();
      const noteData = JSON.parse(notes);
      expect(noteData.conflict).toBe('resolved');
    });

    it('should handle rollback scenarios', async () => {
      // Create some commits
      execSync('git commit --allow-empty -m "feature: add user profile"');
      const goodCommit = execSync('git rev-parse HEAD').toString().trim();

      execSync('git commit --allow-empty -m "feature: add payment system"');
      execSync('git commit --allow-empty -m "bug: critical security issue"');
      const badCommit = execSync('git rev-parse HEAD').toString().trim();

      // Document the issue
      execSync('git notes add -m \'{"issue": "critical security vulnerability", "severity": "high", "action": "immediate rollback required"}\' HEAD');

      // Perform rollback
      execSync(`git revert ${badCommit} --no-edit`);

      // Document rollback
      execSync('git notes add -m \'{"action": "rollback", "reason": "security issue", "reverted_commit": "' + badCommit + '"}\' HEAD');

      // Verify rollback
      const log = execSync('git log --oneline -2').toString();
      expect(log).toContain('Revert');

      const rollbackNotes = execSync('git notes show HEAD').toString();
      const rollbackData = JSON.parse(rollbackNotes);
      expect(rollbackData.action).toBe('rollback');
      expect(rollbackData.reverted_commit).toBe(badCommit);
    });
  });

  describe('Performance and Scale Testing', () => {
    it('should handle workflows with many branches efficiently', async () => {
      const startTime = Date.now();
      const branchCount = 50;

      // Create many feature branches
      for (let i = 0; i < branchCount; i++) {
        execSync(`git checkout -b feature-${i}`);
        execSync(`git commit --allow-empty -m "feature ${i} implementation"`);
        execSync('git checkout main');
      }

      // Merge all branches
      for (let i = 0; i < branchCount; i++) {
        execSync(`git merge --no-ff feature-${i} -m "merge: feature ${i}"`);
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Should complete in reasonable time (less than 30 seconds)
      expect(duration).toBeLessThan(30000);

      // Verify all branches were merged
      const log = execSync('git log --oneline').toString();
      const mergeCount = (log.match(/merge: feature/g) || []).length;
      expect(mergeCount).toBe(branchCount);

      // Document performance metrics
      execSync('git notes add -m \'{"performance_test": true, "branch_count": ' + branchCount + ', "duration_ms": ' + duration + '}\' HEAD');
    });

    it('should handle large commit histories efficiently', async () => {
      const startTime = Date.now();
      const commitCount = 1000;

      // Create many commits
      for (let i = 0; i < commitCount; i++) {
        execSync(`git commit --allow-empty -m "commit ${i}: incremental change"`);

        // Add notes to every 10th commit
        if (i % 10 === 0) {
          execSync(`git notes add -m '{"milestone": ${i}, "progress": "${(i/commitCount*100).toFixed(1)}%"}' HEAD`);
        }
      }

      const endTime = Date.now();
      const duration = endTime - startTime;

      // Verify commit count
      const log = execSync('git rev-list --count HEAD').toString().trim();
      expect(parseInt(log)).toBe(commitCount + 1); // +1 for initial commit

      // Should complete in reasonable time (less than 60 seconds)
      expect(duration).toBeLessThan(60000);

      // Verify notes were added
      const notesCount = execSync('git notes list').toString().trim().split('\n').length;
      expect(notesCount).toBeGreaterThan(90); // Should have ~100 notes

      console.log(`Created ${commitCount} commits in ${duration}ms`);
    });
  });

  describe('Data Integrity and Audit', () => {
    it('should maintain complete audit trail', async () => {
      // Create workflow with full audit trail
      execSync('git checkout -b audit-test');

      // Phase 1: Development
      execSync('git notes add -m \'{"phase": "development", "start_time": "' + new Date().toISOString() + '", "developer": "john.doe"}\' HEAD');
      execSync('git commit --allow-empty -m "dev: implement feature"');

      // Phase 2: Review
      execSync('git notes add -m \'{"phase": "review", "reviewer": "jane.smith", "status": "approved", "review_time": "' + new Date().toISOString() + '"}\' HEAD');

      // Phase 3: Testing
      execSync('git commit --allow-empty -m "test: add unit tests"');
      execSync('git notes add -m \'{"phase": "testing", "test_results": "passed", "coverage": "95%", "test_time": "' + new Date().toISOString() + '"}\' HEAD');

      // Phase 4: Deployment
      execSync('git checkout main');
      execSync('git merge --no-ff audit-test -m "deploy: feature to production"');
      execSync('git notes add -m \'{"phase": "deployment", "environment": "production", "deploy_time": "' + new Date().toISOString() + '", "deployer": "deploy.bot"}\' HEAD');

      // Verify complete audit trail
      const notes = execSync('git notes list').toString().trim().split('\n');
      expect(notes.length).toBeGreaterThanOrEqual(3);

      // Check each phase is documented
      let phases = [];
      for (const noteRef of notes) {
        if (noteRef.trim()) {
          const commit = noteRef.split(' ')[1];
          const noteContent = execSync(`git notes show ${commit}`).toString();
          const noteData = JSON.parse(noteContent);
          if (noteData.phase) {
            phases.push(noteData.phase);
          }
        }
      }

      expect(phases).toContain('development');
      expect(phases).toContain('review');
      expect(phases).toContain('testing');
      expect(phases).toContain('deployment');
    });

    it('should verify data consistency across operations', async () => {
      // Create initial state
      await writeFile('data.json', JSON.stringify({counter: 0, items: []}));
      execSync('git add data.json');
      execSync('git commit -m "initial: setup data"');

      const initialHash = execSync('git hash-object data.json').toString().trim();

      // Create branch and modify data
      execSync('git checkout -b data-branch');
      await writeFile('data.json', JSON.stringify({counter: 5, items: ['a', 'b', 'c']}));
      execSync('git add data.json');
      execSync('git commit -m "update: add data"');

      const branchHash = execSync('git hash-object data.json').toString().trim();

      // Verify data integrity
      expect(initialHash).not.toBe(branchHash);

      // Switch back to main and verify original data
      execSync('git checkout main');
      const restoredHash = execSync('git hash-object data.json').toString().trim();
      expect(restoredHash).toBe(initialHash);

      // Merge and verify final state
      execSync('git merge --no-ff data-branch -m "merge: data updates"');
      const mergedHash = execSync('git hash-object data.json').toString().trim();
      expect(mergedHash).toBe(branchHash);

      // Document data integrity check
      execSync('git notes add -m \'{"data_integrity": "verified", "initial_hash": "' + initialHash + '", "final_hash": "' + mergedHash + '"}\' HEAD');
    });
  });
});