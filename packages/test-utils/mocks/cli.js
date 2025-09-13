/**
 * Mock CLI Runner
 * 
 * Provides mock implementations for CLI command execution
 */

import { vi } from 'vitest';

export class MockCLIRunner {
  constructor() {
    this.commands = new Map();
    this.execHistory = [];
    this.mocks = {};
  }

  async initialize() {
    this.mocks.exec = vi.fn(async (command, options = {}) => {
      this.execHistory.push({ command, options, timestamp: new Date() });
      
      if (this.commands.has(command)) {
        const result = this.commands.get(command);
        if (typeof result === 'function') {
          return await result(command, options);
        }
        return result;
      }
      
      // Default successful response
      return {
        stdout: '',
        stderr: '',
        exitCode: 0
      };
    });

    this.mocks.spawn = vi.fn(async (command, args = [], options = {}) => {
      const fullCommand = `${command} ${args.join(' ')}`;
      return this.mocks.exec(fullCommand, options);
    });
  }

  // Set expected command results
  setCommandResult(command, result) {
    this.commands.set(command, result);
  }

  // Set command to return error
  setCommandError(command, error, exitCode = 1) {
    this.commands.set(command, {
      stdout: '',
      stderr: error.message || error,
      exitCode,
      error
    });
  }

  // Set async command result
  setAsyncCommandResult(command, resultFunction) {
    this.commands.set(command, resultFunction);
  }

  // Common KGEN command mocks
  mockKgenGenerate(result = { artifacts: [], generated: 5 }) {
    this.setCommandResult('kgen generate', {
      stdout: JSON.stringify(result),
      stderr: '',
      exitCode: 0
    });
  }

  mockKgenValidate(valid = true, errors = []) {
    this.setCommandResult('kgen validate', {
      stdout: JSON.stringify({ valid, errors }),
      stderr: '',
      exitCode: valid ? 0 : 1
    });
  }

  mockKgenAttest(attestation = {}) {
    this.setCommandResult('kgen project attest', {
      stdout: JSON.stringify(attestation),
      stderr: '',
      exitCode: 0
    });
  }

  mockKgenDrift(hasDrift = false) {
    this.setCommandResult('kgen artifact drift', {
      stdout: hasDrift ? 'Drift detected' : 'No drift detected',
      stderr: '',
      exitCode: hasDrift ? 1 : 0
    });
  }

  // Mock npm commands
  mockNpmInstall(success = true) {
    this.setCommandResult('npm install', {
      stdout: success ? 'packages installed' : '',
      stderr: success ? '' : 'Installation failed',
      exitCode: success ? 0 : 1
    });
  }

  mockNpmTest(success = true, testResults = {}) {
    this.setCommandResult('npm test', {
      stdout: JSON.stringify(testResults),
      stderr: success ? '' : 'Tests failed',
      exitCode: success ? 0 : 1
    });
  }

  mockNpmBuild(success = true) {
    this.setCommandResult('npm run build', {
      stdout: success ? 'Build completed' : '',
      stderr: success ? '' : 'Build failed',
      exitCode: success ? 0 : 1
    });
  }

  // Mock git commands
  mockGitStatus(status = 'clean') {
    const statusOutput = {
      clean: 'nothing to commit, working tree clean',
      dirty: 'Changes not staged for commit',
      staged: 'Changes to be committed'
    };
    
    this.setCommandResult('git status --porcelain', {
      stdout: statusOutput[status] || status,
      stderr: '',
      exitCode: 0
    });
  }

  mockGitCommit(success = true, hash = 'abc123') {
    this.setCommandResult('git commit', {
      stdout: success ? `[main ${hash}] Test commit` : '',
      stderr: success ? '' : 'Commit failed',
      exitCode: success ? 0 : 1
    });
  }

  // Utility methods
  getExecHistory() {
    return this.execHistory;
  }

  getLastCommand() {
    return this.execHistory[this.execHistory.length - 1];
  }

  wasCommandExecuted(command) {
    return this.execHistory.some(entry => entry.command.includes(command));
  }

  getCommandCount(command) {
    return this.execHistory.filter(entry => entry.command.includes(command)).length;
  }

  clearHistory() {
    this.execHistory = [];
  }

  async reset() {
    this.commands.clear();
    this.execHistory = [];
    
    // Reset mock implementations
    Object.values(this.mocks).forEach(mock => {
      if (mock.mockClear) {
        mock.mockClear();
      }
    });
  }

  async cleanup() {
    this.commands.clear();
    this.execHistory = [];
    
    Object.values(this.mocks).forEach(mock => {
      if (mock.mockRestore) {
        mock.mockRestore();
      }
    });
  }
}