import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

describe('GITVAN CLI Commands', () => {
  let testDir;
  let gitvanBin;

  beforeEach(() => {
    // Create temporary test directory
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitvan-test-'));
    process.chdir(testDir);
    
    // Path to GITVAN CLI binary
    gitvanBin = path.resolve(import.meta.dirname, '../bin/gitvan');
    
    // Initialize git repo
    execSync('git init', { cwd: testDir });
    execSync('git config user.name "Test User"', { cwd: testDir });
    execSync('git config user.email "test@example.com"', { cwd: testDir });
  });

  afterEach(() => {
    // Clean up test directory
    if (testDir && fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe('repo commands', () => {
    it('should initialize a GITVAN repository', () => {
      const result = execSync(`node "${gitvanBin}" repo init`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('GITVAN repository initialized');
      expect(fs.existsSync(path.join(testDir, '.git'))).toBe(true);
    });

    it('should verify repository configuration', () => {
      // First initialize
      execSync(`node "${gitvanBin}" repo init`, { cwd: testDir });
      
      // Then verify
      const result = execSync(`node "${gitvanBin}" repo verify`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('Repository verification complete');
    });

    it('should diagnose repository issues', () => {
      // Initialize first
      execSync(`node "${gitvanBin}" repo init`, { cwd: testDir });
      
      const result = execSync(`node "${gitvanBin}" repo diagnose`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('GITVAN Configuration');
      expect(result).toContain('Diagnostics');
    });
  });

  describe('recipe commands', () => {
    beforeEach(() => {
      // Initialize GITVAN repo for recipe tests
      execSync(`node "${gitvanBin}" repo init`, { cwd: testDir });
    });

    it('should add a recipe from file', () => {
      // Create a test recipe file
      const recipeContent = {
        kind: 'gitvan-recipe',
        name: 'test-recipe',
        desc: 'A test recipe',
        version: 'v1.0.0',
        tags: ['test'],
        steps: [
          {
            id: 'test-step',
            kind: 'sequence',
            args: { msg: 'Test message' }
          }
        ]
      };
      
      const recipeFile = path.join(testDir, 'test-recipe.json');
      fs.writeFileSync(recipeFile, JSON.stringify(recipeContent, null, 2));
      
      const result = execSync(`node "${gitvanBin}" recipe add test-recipe.json`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('Added recipe: test-recipe');
    });

    it('should list available recipes', () => {
      // Add a recipe first
      const recipeContent = {
        kind: 'gitvan-recipe',
        name: 'list-test-recipe',
        desc: 'A recipe for list testing',
        version: 'v1.0.0',
        steps: [{ id: 'step1', kind: 'sequence' }]
      };
      
      const recipeFile = path.join(testDir, 'list-test.json');
      fs.writeFileSync(recipeFile, JSON.stringify(recipeContent, null, 2));
      execSync(`node "${gitvanBin}" recipe add list-test.json`, { cwd: testDir });
      
      const result = execSync(`node "${gitvanBin}" recipe list`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('Available recipes');
      expect(result).toContain('list-test-recipe');
    });
  });

  describe('cookbook commands', () => {
    beforeEach(() => {
      execSync(`node "${gitvanBin}" repo init`, { cwd: testDir });
    });

    it('should list cookbook recipes', () => {
      const result = execSync(`node "${gitvanBin}" cookbook install --list`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('Available cookbook recipes');
    });
  });

  describe('daemon commands', () => {
    beforeEach(() => {
      execSync(`node "${gitvanBin}" repo init`, { cwd: testDir });
    });

    it('should run daemon once', () => {
      const result = execSync(`node "${gitvanBin}" daemon once`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('Running daemon once');
      expect(result).toContain('Daemon tick completed');
    });

    it('should handle dry run mode', () => {
      const result = execSync(`node "${gitvanBin}" daemon once --dry-run`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('Dry run: true');
    });
  });

  describe('llm commands', () => {
    beforeEach(() => {
      execSync(`node "${gitvanBin}" repo init`, { cwd: testDir });
    });

    it('should handle LLM call command structure', () => {
      // This test just checks the command structure, not actual LLM calls
      // since Ollama might not be available in test environment
      
      try {
        execSync(`node "${gitvanBin}" llm call "test prompt"`, { 
          encoding: 'utf8',
          cwd: testDir,
          timeout: 5000
        });
      } catch (error) {
        // Expected to fail if Ollama not running, but command should be recognized
        expect(error.stdout || error.message).not.toContain('Unknown command');
      }
    });
  });

  describe('CLI structure validation', () => {
    it('should have all expected commands', () => {
      const result = execSync(`node "${gitvanBin}" --help`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('repo');
      expect(result).toContain('recipe');
      expect(result).toContain('cookbook');
      expect(result).toContain('daemon');
      expect(result).toContain('llm');
    });

    it('should show help for subcommands', () => {
      const result = execSync(`node "${gitvanBin}" repo --help`, { 
        encoding: 'utf8',
        cwd: testDir 
      });
      
      expect(result).toContain('init');
      expect(result).toContain('verify');
      expect(result).toContain('diagnose');
    });
  });
});
