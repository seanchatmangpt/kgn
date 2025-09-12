/**
 * Mock CLI Runner
 * 
 * Provides mock implementations for CLI command execution and process spawning
 * used in KGEN testing.
 */

import { vi } from 'vitest'

export interface MockCommandResult {
  stdout: string
  stderr: string
  exitCode: number
  signal?: string
  duration: number
}

export interface MockCommandOptions {
  cwd?: string
  env?: Record<string, string>
  timeout?: number
  input?: string
}

export class MockCLIRunner {
  private commandResults: Map<string, MockCommandResult> = new Map()
  private commandHistory: Array<{ command: string; args: string[]; options: MockCommandOptions }> = []
  private mocks: any[] = []

  async initialize(): Promise<void> {
    // Mock child_process functions
    this.mocks = [
      vi.mock('child_process', () => ({
        spawn: vi.fn(this.mockSpawn.bind(this)),
        exec: vi.fn(this.mockExec.bind(this)),
        execSync: vi.fn(this.mockExecSync.bind(this)),
      })),
    ]
  }

  async reset(): Promise<void> {
    this.commandResults.clear()
    this.commandHistory = []
  }

  async cleanup(): Promise<void> {
    this.mocks.forEach(mock => mock.mockRestore?.())
    this.mocks = []
  }

  /**
   * Set expected result for a command
   */
  setCommandResult(command: string, result: Partial<MockCommandResult>): void {
    const fullResult: MockCommandResult = {
      stdout: '',
      stderr: '',
      exitCode: 0,
      duration: 100,
      ...result,
    }
    
    this.commandResults.set(command, fullResult)
  }

  /**
   * Set multiple command results
   */
  setCommandResults(results: Record<string, Partial<MockCommandResult>>): void {
    Object.entries(results).forEach(([command, result]) => {
      this.setCommandResult(command, result)
    })
  }

  /**
   * Get command history
   */
  getCommandHistory(): Array<{ command: string; args: string[]; options: MockCommandOptions }> {
    return [...this.commandHistory]
  }

  /**
   * Check if command was called
   */
  wasCommandCalled(command: string, args?: string[]): boolean {
    return this.commandHistory.some(entry => {
      if (entry.command !== command) return false
      if (args && JSON.stringify(entry.args) !== JSON.stringify(args)) return false
      return true
    })
  }

  /**
   * Get number of times command was called
   */
  getCommandCallCount(command: string): number {
    return this.commandHistory.filter(entry => entry.command === command).length
  }

  /**
   * Mock spawn function
   */
  private mockSpawn(command: string, args: string[] = [], options: any = {}) {
    const fullCommand = `${command} ${args.join(' ')}`
    
    this.commandHistory.push({ command, args, options })
    
    const result = this.commandResults.get(fullCommand) || this.commandResults.get(command) || {
      stdout: '',
      stderr: '',
      exitCode: 0,
      duration: 100,
    }

    // Create mock child process
    const mockChild = {
      stdout: {
        on: vi.fn((event: string, callback: Function) => {
          if (event === 'data' && result.stdout) {
            setTimeout(() => callback(Buffer.from(result.stdout)), 10)
          }
        }),
      },
      stderr: {
        on: vi.fn((event: string, callback: Function) => {
          if (event === 'data' && result.stderr) {
            setTimeout(() => callback(Buffer.from(result.stderr)), 10)
          }
        }),
      },
      on: vi.fn((event: string, callback: Function) => {
        if (event === 'close') {
          setTimeout(() => callback(result.exitCode, result.signal), result.duration)
        } else if (event === 'error' && result.exitCode !== 0) {
          const error = new Error(result.stderr || 'Command failed')
          setTimeout(() => callback(error), result.duration)
        }
      }),
      stdin: {
        write: vi.fn(),
        end: vi.fn(),
      },
      kill: vi.fn(),
      pid: Math.floor(Math.random() * 10000) + 1000,
    }

    return mockChild
  }

  /**
   * Mock exec function
   */
  private mockExec(command: string, options: any, callback?: Function) {
    if (typeof options === 'function') {
      callback = options
      options = {}
    }

    const [cmd, ...args] = command.split(' ')
    this.commandHistory.push({ command: cmd, args, options })
    
    const result = this.commandResults.get(command) || this.commandResults.get(cmd) || {
      stdout: '',
      stderr: '',
      exitCode: 0,
      duration: 100,
    }

    if (callback) {
      setTimeout(() => {
        const error = result.exitCode !== 0 ? new Error(result.stderr) : null
        callback(error, result.stdout, result.stderr)
      }, result.duration)
    }

    return null
  }

  /**
   * Mock execSync function
   */
  private mockExecSync(command: string, options: any = {}) {
    const [cmd, ...args] = command.split(' ')
    this.commandHistory.push({ command: cmd, args, options })
    
    const result = this.commandResults.get(command) || this.commandResults.get(cmd) || {
      stdout: '',
      stderr: '',
      exitCode: 0,
      duration: 100,
    }

    if (result.exitCode !== 0) {
      const error = new Error(result.stderr) as any
      error.status = result.exitCode
      error.signal = result.signal
      error.output = [null, Buffer.from(result.stdout), Buffer.from(result.stderr)]
      error.stdout = Buffer.from(result.stdout)
      error.stderr = Buffer.from(result.stderr)
      throw error
    }

    return Buffer.from(result.stdout)
  }

  /**
   * Setup common KGEN CLI command results
   */
  setupKgenCommands(): void {
    this.setCommandResults({
      'kgen --version': { stdout: '1.0.0', exitCode: 0 },
      'kgen --help': { stdout: 'KGEN CLI Help...', exitCode: 0 },
      'kgen validate graph': { stdout: 'Validation passed', exitCode: 0 },
      'kgen artifact generate': { stdout: 'Artifact generated', exitCode: 0 },
      'kgen artifact drift': { stdout: 'No drift detected', exitCode: 0 },
      'kgen project attest': { stdout: 'Attestation created', exitCode: 0 },
    })
  }

  /**
   * Setup failing command results for testing error cases
   */
  setupFailingCommands(): void {
    this.setCommandResults({
      'kgen validate graph --fail': { 
        stderr: 'Validation failed: Missing required property', 
        exitCode: 1 
      },
      'kgen artifact drift --fail': { 
        stderr: 'Semantic drift detected', 
        exitCode: 3 
      },
      'kgen artifact generate --fail': { 
        stderr: 'Template not found', 
        exitCode: 1 
      },
    })
  }

  /**
   * Create a mock CLI session with interactive input/output
   */
  createInteractiveSession(command: string): MockCLISession {
    return new MockCLISession(command, this)
  }
}

export class MockCLISession {
  private inputs: string[] = []
  private outputs: string[] = []
  private prompts: Array<{ question: string; answer: string }> = []

  constructor(private command: string, private runner: MockCLIRunner) {}

  /**
   * Add input to the session
   */
  input(text: string): MockCLISession {
    this.inputs.push(text)
    return this
  }

  /**
   * Add expected output from the session
   */
  expectOutput(text: string): MockCLISession {
    this.outputs.push(text)
    return this
  }

  /**
   * Add prompt/response pair
   */
  prompt(question: string, answer: string): MockCLISession {
    this.prompts.push({ question, answer })
    return this
  }

  /**
   * Execute the interactive session
   */
  async execute(): Promise<MockCommandResult> {
    const result = {
      stdout: this.outputs.join('\n'),
      stderr: '',
      exitCode: 0,
      duration: 200,
    }

    this.runner.setCommandResult(this.command, result)
    return result
  }
}