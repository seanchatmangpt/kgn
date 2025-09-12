import { execSync, spawn } from 'child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, statSync } from 'fs';
import { join, dirname, basename, extname } from 'path';
import { createHash } from 'crypto';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Common utilities for KGEN step definitions
 */
export class KGENTestUtils {
  constructor() {
    this.testContext = {
      workingDir: null,
      commandOutputs: [],
      generatedFiles: [],
      hashes: [],
      errors: [],
      exitCodes: []
    };
  }

  /**
   * Reset test context for new scenario
   */
  resetContext() {
    if (this.testContext.workingDir && existsSync(this.testContext.workingDir)) {
      rmSync(this.testContext.workingDir, { recursive: true, force: true });
    }
    
    this.testContext = {
      workingDir: null,
      commandOutputs: [],
      generatedFiles: [],
      hashes: [],
      errors: [],
      exitCodes: []
    };
  }

  /**
   * Create a clean test project directory
   */
  createTestProject(projectName = 'kgen-test-project') {
    const testDir = join(tmpdir(), `kgen-test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
    const projectDir = join(testDir, projectName);
    
    mkdirSync(projectDir, { recursive: true });
    this.testContext.workingDir = projectDir;
    
    return projectDir;
  }

  /**
   * Create directory structure
   */
  createDirectories(directories) {
    if (!this.testContext.workingDir) {
      throw new Error('Working directory not set. Call createTestProject first.');
    }
    
    directories.forEach(dir => {
      const fullPath = join(this.testContext.workingDir, dir);
      mkdirSync(fullPath, { recursive: true });
    });
  }

  /**
   * Create a file with content
   */
  createFile(relativePath, content) {
    if (!this.testContext.workingDir) {
      throw new Error('Working directory not set. Call createTestProject first.');
    }
    
    const fullPath = join(this.testContext.workingDir, relativePath);
    const dir = dirname(fullPath);
    
    mkdirSync(dir, { recursive: true });
    writeFileSync(fullPath, content, 'utf8');
    
    return fullPath;
  }

  /**
   * Check if file exists
   */
  fileExists(relativePath) {
    if (!this.testContext.workingDir) {
      throw new Error('Working directory not set');
    }
    
    const fullPath = join(this.testContext.workingDir, relativePath);
    return existsSync(fullPath);
  }

  /**
   * Read file content
   */
  readFile(relativePath) {
    if (!this.testContext.workingDir) {
      throw new Error('Working directory not set');
    }
    
    const fullPath = join(this.testContext.workingDir, relativePath);
    return readFileSync(fullPath, 'utf8');
  }

  /**
   * Calculate SHA256 hash of file
   */
  calculateFileHash(relativePath) {
    if (!this.testContext.workingDir) {
      throw new Error('Working directory not set');
    }
    
    const fullPath = join(this.testContext.workingDir, relativePath);
    const content = readFileSync(fullPath);
    const hash = createHash('sha256').update(content).digest('hex');
    
    this.testContext.hashes.push(hash);
    return hash;
  }

  /**
   * Execute KGEN command
   */
  async executeKGENCommand(command, options = {}) {
    if (!this.testContext.workingDir) {
      throw new Error('Working directory not set');
    }

    const kgenBin = join(__dirname, '../../packages/kgen-cli/bin/kgen.js');
    const fullCommand = `node ${kgenBin} ${command}`;
    
    try {
      const result = execSync(fullCommand, {
        cwd: this.testContext.workingDir,
        encoding: 'utf8',
        stdio: options.capture !== false ? 'pipe' : 'inherit',
        ...options
      });
      
      this.testContext.commandOutputs.push(result);
      this.testContext.exitCodes.push(0);
      
      return {
        stdout: result,
        stderr: '',
        exitCode: 0
      };
    } catch (error) {
      this.testContext.errors.push(error);
      this.testContext.exitCodes.push(error.status || 1);
      
      return {
        stdout: error.stdout || '',
        stderr: error.stderr || error.message,
        exitCode: error.status || 1
      };
    }
  }

  /**
   * Execute command and expect it to fail
   */
  async executeKGENCommandExpectingFailure(command, expectedExitCode = null) {
    const result = await this.executeKGENCommand(command);
    
    if (result.exitCode === 0) {
      throw new Error(`Expected command to fail, but it succeeded: ${command}`);
    }
    
    if (expectedExitCode !== null && result.exitCode !== expectedExitCode) {
      throw new Error(`Expected exit code ${expectedExitCode}, got ${result.exitCode}`);
    }
    
    return result;
  }

  /**
   * Find generated files by pattern
   */
  findGeneratedFiles(pattern = '**/*') {
    if (!this.testContext.workingDir) {
      throw new Error('Working directory not set');
    }

    const glob = require('glob');
    const files = glob.sync(pattern, { 
      cwd: this.testContext.workingDir,
      ignore: ['node_modules/**', '.git/**']
    });
    
    this.testContext.generatedFiles = files;
    return files;
  }

  /**
   * Validate JSON file
   */
  validateJSONFile(relativePath) {
    const content = this.readFile(relativePath);
    
    try {
      return JSON.parse(content);
    } catch (error) {
      throw new Error(`Invalid JSON in file ${relativePath}: ${error.message}`);
    }
  }

  /**
   * Check if file is not empty
   */
  isFileNotEmpty(relativePath) {
    if (!this.fileExists(relativePath)) {
      return false;
    }
    
    const fullPath = join(this.testContext.workingDir, relativePath);
    const stats = statSync(fullPath);
    return stats.size > 0;
  }

  /**
   * Wait for file to exist
   */
  async waitForFile(relativePath, timeoutMs = 5000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeoutMs) {
      if (this.fileExists(relativePath)) {
        return true;
      }
      
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    throw new Error(`File ${relativePath} did not exist within ${timeoutMs}ms`);
  }

  /**
   * Get last command output
   */
  getLastCommandOutput() {
    return this.testContext.commandOutputs[this.testContext.commandOutputs.length - 1] || '';
  }

  /**
   * Get last exit code
   */
  getLastExitCode() {
    return this.testContext.exitCodes[this.testContext.exitCodes.length - 1] || 0;
  }

  /**
   * Get last recorded hash
   */
  getLastHash() {
    return this.testContext.hashes[this.testContext.hashes.length - 1];
  }

  /**
   * Compare two hashes
   */
  compareHashes(hash1, hash2) {
    return hash1 === hash2;
  }

  /**
   * Get current working directory
   */
  getWorkingDir() {
    return this.testContext.workingDir;
  }

  /**
   * Cleanup test environment
   */
  cleanup() {
    this.resetContext();
  }
}

// Global test utilities instance
export const testUtils = new KGENTestUtils();

// Export assertion helpers
export function assertFileExists(relativePath, message = null) {
  if (!testUtils.fileExists(relativePath)) {
    throw new Error(message || `Expected file to exist: ${relativePath}`);
  }
}

export function assertFileNotEmpty(relativePath, message = null) {
  if (!testUtils.isFileNotEmpty(relativePath)) {
    throw new Error(message || `Expected file to not be empty: ${relativePath}`);
  }
}

export function assertCommandSucceeded(message = null) {
  const exitCode = testUtils.getLastExitCode();
  if (exitCode !== 0) {
    throw new Error(message || `Expected command to succeed, but got exit code: ${exitCode}`);
  }
}

export function assertCommandFailed(expectedExitCode = null, message = null) {
  const exitCode = testUtils.getLastExitCode();
  
  if (exitCode === 0) {
    throw new Error(message || 'Expected command to fail, but it succeeded');
  }
  
  if (expectedExitCode !== null && exitCode !== expectedExitCode) {
    throw new Error(message || `Expected exit code ${expectedExitCode}, got ${exitCode}`);
  }
}

export function assertHashesMatch(hash1, hash2, message = null) {
  if (hash1 !== hash2) {
    throw new Error(message || `Expected hashes to match: ${hash1} !== ${hash2}`);
  }
}