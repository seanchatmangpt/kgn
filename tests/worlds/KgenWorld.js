/**
 * KGEN World - BDD World implementation for Cucumber tests
 * Provides context and utilities for BDD scenarios
 */

import { promises as fs } from 'fs';
import { join, resolve, dirname } from 'path';
import { createHash } from 'crypto';
import { execSync } from 'child_process';

export class KgenWorld {
  constructor() {
    this.context = {
      templateVariables: {},
      generatedFiles: [],
      testResults: {},
      executionContext: {}
    };

    this.tempDir = process.env.KGEN_CUCUMBER_TEMP_DIR || '/tmp/kgen-cucumber';
    this.fixturesDir = process.env.KGEN_CUCUMBER_FEATURES_DIR || './tests/fixtures';
    this.workingDirectory = this.tempDir;

    // Initialize directories
    this.initializeDirectories();
  }

  async initializeDirectories() {
    try {
      await fs.mkdir(this.tempDir, { recursive: true });
      await fs.mkdir(this.fixturesDir, { recursive: true });
    } catch (error) {
      console.warn('Directory initialization warning:', error.message);
    }
  }

  /**
   * Reset world state between scenarios
   */
  async reset() {
    this.context = {
      templateVariables: {},
      generatedFiles: [],
      testResults: {},
      executionContext: {}
    };

    // Clean temp directory
    try {
      await fs.rm(this.tempDir, { recursive: true, force: true });
      await fs.mkdir(this.tempDir, { recursive: true });
    } catch (error) {
      console.warn('Reset warning:', error.message);
    }
  }

  /**
   * Cleanup world resources
   */
  async cleanup() {
    try {
      // Clean up temp files
      await fs.rm(this.tempDir, { recursive: true, force: true });
    } catch (error) {
      console.warn('Cleanup warning:', error.message);
    }
  }

  /**
   * Create a file with content
   */
  async createFile(relativePath, content = '') {
    const fullPath = join(this.tempDir, relativePath);
    const dirPath = dirname(fullPath);

    // Ensure directory exists
    await fs.mkdir(dirPath, { recursive: true });

    // Write file
    await fs.writeFile(fullPath, content, 'utf8');

    // Track in generated files
    if (!this.context.generatedFiles.includes(relativePath)) {
      this.context.generatedFiles.push(relativePath);
    }

    return fullPath;
  }

  /**
   * Read a file
   */
  async readFile(relativePath) {
    const fullPath = join(this.tempDir, relativePath);
    try {
      return await fs.readFile(fullPath, 'utf8');
    } catch (error) {
      throw new Error(`Failed to read file ${relativePath}: ${error.message}`);
    }
  }

  /**
   * Check if file exists
   */
  async fileExists(relativePath) {
    const fullPath = join(this.tempDir, relativePath);
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Execute a command
   */
  async executeCommand(command, options = {}) {
    try {
      const result = execSync(command, {
        cwd: this.tempDir,
        encoding: 'utf8',
        ...options
      });

      this.context.executionContext.lastCommand = command;
      this.context.executionContext.lastResult = result;
      this.context.executionContext.lastExitCode = 0;

      return result;
    } catch (error) {
      this.context.executionContext.lastCommand = command;
      this.context.executionContext.lastError = error.message;
      this.context.executionContext.lastExitCode = error.status || 1;

      throw error;
    }
  }

  /**
   * Set context variable
   */
  setContext(key, value) {
    this.context[key] = value;
  }

  /**
   * Get context variable
   */
  getContext(key) {
    return this.context[key];
  }

  /**
   * Calculate file hash
   */
  async calculateFileHash(filePath) {
    try {
      const content = await fs.readFile(filePath);
      return createHash('sha256').update(content).digest('hex');
    } catch (error) {
      throw new Error(`Failed to calculate hash for ${filePath}: ${error.message}`);
    }
  }

  /**
   * Load fixture file
   */
  async loadFixture(fixtureName) {
    const fixturePath = join(this.fixturesDir, fixtureName);
    try {
      return await fs.readFile(fixturePath, 'utf8');
    } catch (error) {
      throw new Error(`Fixture not found: ${fixtureName}`);
    }
  }

  /**
   * Get generated files list
   */
  getGeneratedFiles() {
    return [...this.context.generatedFiles];
  }

  /**
   * Get working directory
   */
  getWorkingDirectory() {
    return this.workingDirectory;
  }

  /**
   * Set template variables
   */
  setTemplateVariables(variables) {
    this.context.templateVariables = { ...this.context.templateVariables, ...variables };
  }

  /**
   * Get template variables
   */
  getTemplateVariables() {
    return { ...this.context.templateVariables };
  }

  /**
   * Add test result
   */
  addTestResult(testName, result) {
    this.context.testResults[testName] = result;
  }

  /**
   * Get test results
   */
  getTestResults() {
    return { ...this.context.testResults };
  }
}

export default KgenWorld;