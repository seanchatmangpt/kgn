import { execSync, spawn } from 'child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { createHash } from 'crypto';

/**
 * CLI Test Utilities for KGEN Cucumber Tests
 * Provides utilities for executing CLI commands, validating outputs,
 * and managing test data for BDD scenarios.
 */

export class KgenCliTestRunner {
  constructor(testDir = './test-workspace') {
    this.testDir = resolve(testDir);
    this.cliPath = resolve('./packages/kgen-cli/bin/kgen.js');
    this.lastResult = null;
    this.lastExitCode = null;
    this.commandHistory = [];
    
    this.ensureTestDir();
  }
  
  ensureTestDir() {
    if (!existsSync(this.testDir)) {
      mkdirSync(this.testDir, { recursive: true });
    }
  }
  
  /**
   * Execute a KGEN CLI command
   * @param {string} command - The command to execute (without 'kgen')
   * @param {Object} options - Execution options
   * @returns {Object} - Result object with stdout, stderr, exitCode
   */
  async executeCommand(command, options = {}) {
    const fullCommand = `node "${this.cliPath}" ${command}`;
    const startTime = Date.now();
    
    try {
      const result = execSync(fullCommand, {
        cwd: this.testDir,
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: options.timeout || 30000,
        ...options
      });
      
      this.lastExitCode = 0;
      this.lastResult = {
        stdout: result,
        stderr: '',
        exitCode: 0,
        command: fullCommand,
        duration: Date.now() - startTime
      };
      
    } catch (error) {
      this.lastExitCode = error.status || 1;
      this.lastResult = {
        stdout: error.stdout || '',
        stderr: error.stderr || error.message,
        exitCode: error.status || 1,
        command: fullCommand,
        duration: Date.now() - startTime,
        error: error
      };
    }
    
    this.commandHistory.push(this.lastResult);
    return this.lastResult;
  }
  
  /**
   * Execute multiple commands in sequence
   * @param {Array} commands - Array of commands to execute
   * @returns {Array} - Array of results
   */
  async executeCommandChain(commands) {
    const results = [];
    
    for (const command of commands) {
      const result = await this.executeCommand(command);
      results.push(result);
      
      // Stop on first failure unless told otherwise
      if (result.exitCode !== 0 && !command.continueOnError) {
        break;
      }
    }
    
    return results;
  }
  
  /**
   * Execute a command asynchronously using spawn
   * @param {string} command - Command to execute
   * @param {Object} options - Spawn options
   * @returns {Promise} - Promise that resolves with result
   */
  async executeCommandAsync(command, options = {}) {
    return new Promise((resolve, reject) => {
      const args = command.split(' ');
      const child = spawn('node', [this.cliPath, ...args], {
        cwd: this.testDir,
        stdio: 'pipe',
        ...options
      });
      
      let stdout = '';
      let stderr = '';
      const startTime = Date.now();
      
      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });
      
      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });
      
      child.on('close', (code) => {
        const result = {
          stdout,
          stderr,
          exitCode: code,
          command: `node ${this.cliPath} ${command}`,
          duration: Date.now() - startTime
        };
        
        this.lastResult = result;
        this.lastExitCode = code;
        this.commandHistory.push(result);
        
        resolve(result);
      });
      
      child.on('error', (error) => {
        reject(error);
      });
      
      // Set timeout
      const timeout = options.timeout || 30000;
      setTimeout(() => {
        child.kill('SIGTERM');
        reject(new Error(`Command timed out after ${timeout}ms`));
      }, timeout);
    });
  }
  
  /**
   * Get the last command result
   * @returns {Object} - Last command result
   */
  getLastResult() {
    return this.lastResult;
  }
  
  /**
   * Get the last command exit code
   * @returns {number} - Last exit code
   */
  getLastExitCode() {
    return this.lastExitCode;
  }
  
  /**
   * Get command history
   * @returns {Array} - Array of command results
   */
  getCommandHistory() {
    return this.commandHistory;
  }
  
  /**
   * Clear command history
   */
  clearHistory() {
    this.commandHistory = [];
  }
  
  /**
   * Create a test file in the workspace
   * @param {string} filename - File name
   * @param {string} content - File content
   * @returns {string} - Full path to created file
   */
  createTestFile(filename, content) {
    const filePath = join(this.testDir, filename);
    const dirPath = join(filePath, '..');
    
    if (!existsSync(dirPath)) {
      mkdirSync(dirPath, { recursive: true });
    }
    
    writeFileSync(filePath, content);
    return filePath;
  }
  
  /**
   * Read a test file from the workspace
   * @param {string} filename - File name
   * @returns {string} - File content
   */
  readTestFile(filename) {
    const filePath = join(this.testDir, filename);
    return readFileSync(filePath, 'utf8');
  }
  
  /**
   * Check if a file exists in the workspace
   * @param {string} filename - File name
   * @returns {boolean} - True if file exists
   */
  fileExists(filename) {
    return existsSync(join(this.testDir, filename));
  }
  
  /**
   * Get file stats
   * @param {string} filename - File name
   * @returns {Object} - File stats
   */
  getFileStats(filename) {
    const filePath = join(this.testDir, filename);
    return statSync(filePath);
  }
  
  /**
   * Calculate file hash
   * @param {string} filename - File name
   * @param {string} algorithm - Hash algorithm (default: sha256)
   * @returns {string} - File hash
   */
  calculateFileHash(filename, algorithm = 'sha256') {
    const content = this.readTestFile(filename);
    return createHash(algorithm).update(content).digest('hex');
  }
  
  /**
   * Compare two files for equality
   * @param {string} file1 - First file
   * @param {string} file2 - Second file
   * @returns {boolean} - True if files are identical
   */
  compareFiles(file1, file2) {
    try {
      const hash1 = this.calculateFileHash(file1);
      const hash2 = this.calculateFileHash(file2);
      return hash1 === hash2;
    } catch (error) {
      return false;
    }
  }
  
  /**
   * Validate command output against expected patterns
   * @param {Array|Object} expectations - Validation expectations
   * @returns {Object} - Validation result
   */
  validateOutput(expectations) {
    const result = this.getLastResult();
    const validation = {
      passed: true,
      failures: [],
      checks: 0
    };
    
    if (!result) {
      validation.passed = false;
      validation.failures.push('No command result available');
      return validation;
    }
    
    // Convert single expectation to array
    const expects = Array.isArray(expectations) ? expectations : [expectations];
    
    for (const expect of expects) {
      validation.checks++;
      
      // Exit code validation
      if (expect.exitCode !== undefined) {
        if (result.exitCode !== expect.exitCode) {
          validation.passed = false;
          validation.failures.push(
            `Expected exit code ${expect.exitCode}, got ${result.exitCode}`
          );
        }
      }
      
      // Output contains validation
      if (expect.contains) {
        const output = result.stdout + result.stderr;
        if (!output.includes(expect.contains)) {
          validation.passed = false;
          validation.failures.push(
            `Expected output to contain "${expect.contains}"`
          );
        }
      }
      
      // Output matches regex validation
      if (expect.matches) {
        const regex = new RegExp(expect.matches);
        const output = result.stdout + result.stderr;
        if (!regex.test(output)) {
          validation.passed = false;
          validation.failures.push(
            `Expected output to match pattern "${expect.matches}"`
          );
        }
      }
      
      // File existence validation
      if (expect.fileExists) {
        if (!this.fileExists(expect.fileExists)) {
          validation.passed = false;
          validation.failures.push(
            `Expected file "${expect.fileExists}" to exist`
          );
        }
      }
      
      // Performance validation
      if (expect.maxDuration) {
        if (result.duration > expect.maxDuration) {
          validation.passed = false;
          validation.failures.push(
            `Expected duration <= ${expect.maxDuration}ms, got ${result.duration}ms`
          );
        }
      }
    }
    
    return validation;
  }
}

/**
 * Sample data generators for testing
 */
export class KgenTestDataGenerator {
  static createSampleOntology(options = {}) {
    const {
      namespace = 'https://kgen.io/test#',
      classes = ['TestClass'],
      properties = ['testProperty'],
      valid = true
    } = options;
    
    if (!valid) {
      return `@prefix invalid syntax here
broken:triple without proper termination
`;
    }
    
    let content = `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix test: <${namespace}> .

`;
    
    // Add classes
    for (const className of classes) {
      content += `test:${className} rdf:type rdfs:Class ;
    rdfs:label "${className}" ;
    rdfs:comment "Test class for ${className}" .

`;
    }
    
    // Add properties
    for (const propName of properties) {
      content += `test:${propName} rdf:type rdf:Property ;
    rdfs:label "${propName}" ;
    rdfs:comment "Test property for ${propName}" .

`;
    }
    
    return content;
  }
  
  static createSampleSHACL(options = {}) {
    const {
      namespace = 'https://kgen.io/test#',
      shapes = [{ class: 'TestClass', properties: ['testProperty'] }]
    } = options;
    
    let content = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix test: <${namespace}> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

`;
    
    for (const shape of shapes) {
      content += `test:${shape.class}Shape
    a sh:NodeShape ;
    sh:targetClass test:${shape.class} ;
`;
      
      for (const prop of shape.properties || []) {
        content += `    sh:property [
        sh:path test:${prop} ;
        sh:datatype rdfs:Literal ;
        sh:minCount 1 ;
    ] ;
`;
      }
      
      content += ` .

`;
    }
    
    return content;
  }
  
  static createKgenConfig(options = {}) {
    const config = {
      version: '1.0.0',
      ontologies: [],
      templates: [],
      output: './generated',
      ...options
    };
    
    return `export default ${JSON.stringify(config, null, 2)};`;
  }
}

/**
 * CLI validation utilities
 */
export class KgenCliValidator {
  static validateExitCode(actual, expected) {
    return actual === expected;
  }
  
  static validateOutputContains(output, expectedText) {
    return output.includes(expectedText);
  }
  
  static validateOutputMatches(output, pattern) {
    const regex = new RegExp(pattern);
    return regex.test(output);
  }
  
  static validateFileExists(filePath) {
    return existsSync(filePath);
  }
  
  static validateFileContent(filePath, expectedContent) {
    try {
      const content = readFileSync(filePath, 'utf8');
      return content === expectedContent;
    } catch (error) {
      return false;
    }
  }
  
  static validateFileHash(filePath, expectedHash) {
    try {
      const content = readFileSync(filePath, 'utf8');
      const hash = createHash('sha256').update(content).digest('hex');
      return hash === expectedHash;
    } catch (error) {
      return false;
    }
  }
  
  static validateJsonOutput(output) {
    try {
      JSON.parse(output);
      return true;
    } catch (error) {
      return false;
    }
  }
  
  static validateRdfSyntax(content) {
    // Basic RDF syntax validation
    // In a real implementation, this would use an RDF parser
    return content.includes('@prefix') && content.includes('.');
  }
}

// Export default instance for convenience
export default new KgenCliTestRunner();
