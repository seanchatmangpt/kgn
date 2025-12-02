import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { evaluatePredicates, evaluateSinglePredicate } from '../src/predicates.js';
import { configure } from '@kgen/gitvan-core';

describe('GITVAN Daemon Predicates', () => {
  let testDir;
  let originalCwd;

  beforeEach(() => {
    originalCwd = process.cwd();
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitvan-predicate-test-'));
    process.chdir(testDir);
    
    // Configure GITVAN for test
    configure({ dir: testDir });
    
    // Initialize git repo
    execSync('git init', { cwd: testDir });
    execSync('git config user.name "Test User"', { cwd: testDir });
    execSync('git config user.email "test@example.com"', { cwd: testDir });
    
    // Create initial commit
    fs.writeFileSync(path.join(testDir, 'README.md'), '# Test Repository');
    execSync('git add README.md', { cwd: testDir });
    execSync('git commit -m "Initial commit"', { cwd: testDir });
  });

  afterEach(() => {
    process.chdir(originalCwd);
    if (testDir && fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe('path change predicates', () => {
    it('should detect when specified paths change', async () => {
      // Create and commit a file change
      fs.writeFileSync(path.join(testDir, 'src', 'app.js'), 'console.log("hello");');
      fs.mkdirSync(path.join(testDir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(testDir, 'src', 'app.js'), 'console.log("hello");');
      execSync('git add src/app.js', { cwd: testDir });
      execSync('git commit -m "Add app.js"', { cwd: testDir });
      
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ pathChanged: 'src/**' }, sha);
      expect(result).toBe(true);
    });

    it('should not trigger when paths do not match', async () => {
      // Create and commit a file that doesn't match pattern
      fs.writeFileSync(path.join(testDir, 'docs', 'readme.txt'), 'Documentation');
      fs.mkdirSync(path.join(testDir, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(testDir, 'docs', 'readme.txt'), 'Documentation');
      execSync('git add docs/readme.txt', { cwd: testDir });
      execSync('git commit -m "Add documentation"', { cwd: testDir });
      
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ pathChanged: 'src/**' }, sha);
      expect(result).toBe(false);
    });
  });

  describe('branch predicates', () => {
    it('should detect when commit is on specified branch', async () => {
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ branch: 'main' }, sha);
      expect(result).toBe(true);
    });

    it('should support wildcard branch patterns', async () => {
      // Create feature branch
      execSync('git checkout -b feature/test-branch', { cwd: testDir });
      execSync('git commit --allow-empty -m "Feature work"', { cwd: testDir });
      
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ branch: 'feature/*' }, sha);
      expect(result).toBe(true);
    });
  });

  describe('author predicates', () => {
    it('should match commit author', async () => {
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ author: 'Test User' }, sha);
      expect(result).toBe(true);
    });

    it('should support wildcard author patterns', async () => {
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ author: 'Test*' }, sha);
      expect(result).toBe(true);
    });
  });

  describe('message predicates', () => {
    it('should match commit message patterns', async () => {
      execSync('git commit --allow-empty -m "fix: resolve authentication bug"', { cwd: testDir });
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ message: 'fix:.*' }, sha);
      expect(result).toBe(true);
    });

    it('should not match when pattern does not match', async () => {
      execSync('git commit --allow-empty -m "docs: update readme"', { cwd: testDir });
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ message: 'fix:.*' }, sha);
      expect(result).toBe(false);
    });
  });

  describe('file count predicates', () => {
    it('should match exact file count', async () => {
      // Create commit with exactly 2 files
      fs.writeFileSync(path.join(testDir, 'file1.txt'), 'content1');
      fs.writeFileSync(path.join(testDir, 'file2.txt'), 'content2');
      execSync('git add file1.txt file2.txt', { cwd: testDir });
      execSync('git commit -m "Add two files"', { cwd: testDir });
      
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ fileCount: 2 }, sha);
      expect(result).toBe(true);
    });

    it('should support file count ranges', async () => {
      // Create commit with 3 files
      fs.writeFileSync(path.join(testDir, 'a.txt'), 'a');
      fs.writeFileSync(path.join(testDir, 'b.txt'), 'b');
      fs.writeFileSync(path.join(testDir, 'c.txt'), 'c');
      execSync('git add a.txt b.txt c.txt', { cwd: testDir });
      execSync('git commit -m "Add three files"', { cwd: testDir });
      
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ 
        fileCount: { min: 2, max: 5 } 
      }, sha);
      expect(result).toBe(true);
    });
  });

  describe('complex predicate logic', () => {
    it('should evaluate "any" logic correctly', async () => {
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const predicates = {
        any: [
          { branch: 'nonexistent' },
          { author: 'Test User' }  // This should match
        ]
      };
      
      const result = await evaluatePredicates(predicates, sha);
      expect(result).toBe(true);
    });

    it('should evaluate "all" logic correctly', async () => {
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const predicates = {
        all: [
          { branch: 'main' },      // This should match
          { author: 'Test User' }  // This should match
        ]
      };
      
      const result = await evaluatePredicates(predicates, sha);
      expect(result).toBe(true);
    });

    it('should fail "all" logic when one predicate fails', async () => {
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const predicates = {
        all: [
          { branch: 'main' },        // This should match
          { author: 'Wrong User' }   // This should not match
        ]
      };
      
      const result = await evaluatePredicates(predicates, sha);
      expect(result).toBe(false);
    });

    it('should handle nested predicate logic', async () => {
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const predicates = {
        any: [
          {
            all: [
              { branch: 'nonexistent' },
              { author: 'Test User' }
            ]
          },
          { message: 'Initial.*' }  // This should match
        ]
      };
      
      const result = await evaluatePredicates(predicates, sha);
      expect(result).toBe(true);
    });
  });

  describe('merge predicates', () => {
    it('should detect merge commits', async () => {
      // Create a feature branch and merge it
      execSync('git checkout -b feature/merge-test', { cwd: testDir });
      execSync('git commit --allow-empty -m "Feature commit"', { cwd: testDir });
      execSync('git checkout main', { cwd: testDir });
      execSync('git merge --no-ff feature/merge-test -m "Merge feature"', { cwd: testDir });
      
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ mergeTo: 'main' }, sha);
      expect(result).toBe(true);
    });
  });

  describe('tag predicates', () => {
    it('should detect when tags are created', async () => {
      // Create a tag
      execSync('git tag v1.0.0 -m "Version 1.0.0"', { cwd: testDir });
      
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ tagCreate: 'v*' }, sha);
      expect(result).toBe(true);
    });

    it('should support exact tag matching', async () => {
      execSync('git tag release-1.0 -m "Release 1.0"', { cwd: testDir });
      
      const sha = execSync('git rev-parse HEAD', { encoding: 'utf8', cwd: testDir }).trim();
      
      const result = await evaluateSinglePredicate({ tagCreate: 'release-1.0' }, sha);
      expect(result).toBe(true);
    });
  });
});
