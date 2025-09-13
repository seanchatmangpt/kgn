import { World, IWorldOptions } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import * as fs from 'fs-extra';
import * as path from 'path';
import { execSync } from 'child_process';

/**
 * KGEN v1 Test World Object
 * 
 * Provides shared context and utilities for BDD step definitions
 * including file system operations, CLI execution, and validation helpers.
 */
export interface KgenTestContext {
  // CLI execution context
  lastCommand?: string;
  lastOutput?: string;
  lastError?: string;
  lastExitCode?: number;
  kgenCliPath?: string;
  
  // File system context
  workingDirectory?: string;
  tempDirectory?: string;
  generatedFiles?: string[];
  
  // Template context
  templateName?: string;
  templateVariables?: Record<string, any>;
  
  // Validation context
  attestationFile?: string;
  lockFile?: string;
  gitCommit?: string;
  validationResult?: {
    command: string;
    exitCode: number;
    output: string;
    success: boolean;
  };
  
  // KGEN-specific operation results
  initResult?: {
    command: string;
    exitCode: number;
    output: string;
    success: boolean;
  };
  driftResult?: {
    command: string;
    exitCode: number;
    output: string;
    success: boolean;
  };
  
  // RDF/SPARQL context
  rdfGraph?: string;
  sparqlQuery?: string;
  queryResults?: any[];
  
  // Performance metrics
  executionTime?: number;
  memoryUsage?: number;
}

export class KgenWorld extends World<KgenTestContext> {
  constructor(options: IWorldOptions) {
    super(options);
  }

  /**
   * Execute KGEN CLI command with proper error handling
   */
  async executeCommand(command: string, options: { cwd?: string; timeout?: number } = {}): Promise<void> {
    const { cwd = process.cwd(), timeout = 10000 } = options;
    
    try {
      const startTime = Date.now();
      const result = execSync(command, {
        cwd,
        encoding: 'utf8',
        timeout,
        stdio: 'pipe'
      });
      
      this.context.lastCommand = command;
      this.context.lastOutput = result.toString();
      this.context.lastError = '';
      this.context.lastExitCode = 0;
      this.context.executionTime = Date.now() - startTime;
    } catch (error: any) {
      this.context.lastCommand = command;
      this.context.lastOutput = error.stdout?.toString() || '';
      this.context.lastError = error.stderr?.toString() || error.message;
      this.context.lastExitCode = error.status || 1;
      this.context.executionTime = Date.now() - Date.now();
    }
  }

  /**
   * Set up temporary working directory for test isolation
   */
  async setupTempDirectory(): Promise<string> {
    const tempDir = path.join(process.cwd(), 'test-temp', `kgen-${Date.now()}`);
    await fs.ensureDir(tempDir);
    this.context.tempDirectory = tempDir;
    this.context.workingDirectory = tempDir;
    return tempDir;
  }

  /**
   * Clean up temporary files and directories
   */
  async cleanup(): Promise<void> {
    if (this.context.tempDirectory) {
      await fs.remove(this.context.tempDirectory);
    }
    
    // Reset context
    this.context.generatedFiles = [];
    this.context.templateVariables = {};
    this.context.lastOutput = '';
    this.context.lastError = '';
  }

  /**
   * Validate that generated files exist and have expected content
   */
  async validateGeneratedFiles(expectedFiles: string[]): Promise<void> {
    for (const filePath of expectedFiles) {
      const fullPath = path.resolve(this.context.workingDirectory || process.cwd(), filePath);
      const exists = await fs.pathExists(fullPath);
      expect(exists, `File should exist: ${filePath}`).toBe(true);
      
      if (!this.context.generatedFiles) {
        this.context.generatedFiles = [];
      }
      this.context.generatedFiles.push(filePath);
    }
  }

  /**
   * Validate CLI output contains expected patterns
   */
  validateOutput(expectedPattern: string | RegExp): void {
    const output = this.context.lastOutput || '';
    if (typeof expectedPattern === 'string') {
      expect(output, `Output should contain: ${expectedPattern}`).toContain(expectedPattern);
    } else {
      expect(output, `Output should match pattern: ${expectedPattern}`).toMatch(expectedPattern);
    }
  }

  /**
   * Validate CLI execution was successful
   */
  validateSuccess(): void {
    expect(this.context.lastExitCode, 'Command should succeed').toBe(0);
    expect(this.context.lastError, 'Should not have errors').toBe('');
  }

  /**
   * Validate CLI execution failed with expected error
   */
  validateFailure(expectedError?: string): void {
    expect(this.context.lastExitCode, 'Command should fail').not.toBe(0);
    if (expectedError) {
      expect(this.context.lastError, `Should contain error: ${expectedError}`).toContain(expectedError);
    }
  }

  /**
   * Load and parse JSON file (for attestations, lock files, etc.)
   */
  async loadJsonFile(filePath: string): Promise<any> {
    const fullPath = path.resolve(this.context.workingDirectory || process.cwd(), filePath);
    const content = await fs.readFile(fullPath, 'utf8');
    return JSON.parse(content);
  }

  /**
   * Load text file content
   */
  async loadFile(filePath: string): Promise<string> {
    const fullPath = path.resolve(this.context.workingDirectory || process.cwd(), filePath);
    return await fs.readFile(fullPath, 'utf8');
  }

  /**
   * Create file with content for test scenarios
   */
  async createFile(filePath: string, content: string): Promise<void> {
    const fullPath = path.resolve(this.context.workingDirectory || process.cwd(), filePath);
    await fs.ensureDir(path.dirname(fullPath));
    await fs.writeFile(fullPath, content, 'utf8');
  }

  /**
   * Set template variables for generation scenarios
   */
  setTemplateVariables(variables: Record<string, any>): void {
    this.context.templateVariables = { ...this.context.templateVariables, ...variables };
  }

  /**
   * Get formatted CLI arguments from template variables
   */
  getCliArguments(): string {
    if (!this.context.templateVariables) return '';
    
    return Object.entries(this.context.templateVariables)
      .map(([key, value]) => `--${key} "${value}"`)
      .join(' ');
  }

  /**
   * Parse JSON output from KGEN CLI, filtering out trace messages
   */
  parseKgenOutput(output: string): any {
    if (!output) return null;
    
    // KGEN CLI outputs trace messages to stdout, filter them out
    const lines = output.split('\n');
    const jsonLine = lines.find(line => {
      const trimmed = line.trim();
      return trimmed.startsWith('{') && trimmed.endsWith('}');
    });
    
    if (jsonLine) {
      try {
        return JSON.parse(jsonLine);
      } catch (err) {
        return null;
      }
    }
    
    return null;
  }
}

export default KgenWorld;