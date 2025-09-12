/**
 * TestWorld - Cucumber World Context for KGEN Tests
 * 
 * Provides shared state and utilities across cucumber step definitions.
 * This class maintains test context, file system state, and provides
 * utilities for KGEN CLI testing.
 */

import { promises as fs } from 'fs'
import { join, resolve } from 'path'
import { tmpdir } from 'os'
import { execSync, spawn } from 'child_process'
import { createHash } from 'crypto'

export interface TestArtifact {
  path: string
  content: string | Buffer
  hash: string
  timestamp: Date
}

export interface TestProject {
  name: string
  path: string
  configPath: string
  knowledgeGraphPath: string
  shaclRulesPath: string
  templatesPath: string
}

export interface CommandResult {
  stdout: string
  stderr: string
  exitCode: number
  duration: number
  command: string
}

export class TestWorld {
  public tempDir: string
  public currentProject: TestProject | null = null
  public generatedArtifacts: Map<string, TestArtifact> = new Map()
  public commandHistory: CommandResult[] = []
  public lastCommandResult: CommandResult | null = null
  public context: Map<string, any> = new Map()

  constructor() {
    this.tempDir = join(tmpdir(), `kgen-test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`)
  }

  /**
   * Reset the world state for a new test scenario
   */
  async reset(): Promise<void> {
    this.currentProject = null
    this.generatedArtifacts.clear()
    this.commandHistory = []
    this.lastCommandResult = null
    this.context.clear()
    
    // Create fresh temp directory
    await this.ensureTempDir()
  }

  /**
   * Clean up world state and temporary files
   */
  async cleanup(): Promise<void> {
    try {
      if (await this.pathExists(this.tempDir)) {
        await fs.rm(this.tempDir, { recursive: true, force: true })
      }
    } catch (error) {
      console.warn(`Failed to cleanup temp directory: ${error}`)
    }
  }

  /**
   * Ensure temporary directory exists
   */
  async ensureTempDir(): Promise<void> {
    try {
      await fs.mkdir(this.tempDir, { recursive: true })
    } catch (error) {
      if ((error as any).code !== 'EEXIST') {
        throw error
      }
    }
  }

  /**
   * Create a test project with the specified structure
   */
  async createProject(name: string): Promise<TestProject> {
    const projectPath = join(this.tempDir, name)
    await fs.mkdir(projectPath, { recursive: true })

    // Create project structure
    await fs.mkdir(join(projectPath, 'knowledge'), { recursive: true })
    await fs.mkdir(join(projectPath, 'rules'), { recursive: true })
    await fs.mkdir(join(projectPath, '_templates'), { recursive: true })
    await fs.mkdir(join(projectPath, 'generated'), { recursive: true })

    const project: TestProject = {
      name,
      path: projectPath,
      configPath: join(projectPath, 'kgen.config.js'),
      knowledgeGraphPath: join(projectPath, 'knowledge', 'project-data.ttl'),
      shaclRulesPath: join(projectPath, 'rules', 'project-gates.ttl'),
      templatesPath: join(projectPath, '_templates'),
    }

    this.currentProject = project
    return project
  }

  /**
   * Write a file to the current project or temp directory
   */
  async writeFile(relativePath: string, content: string): Promise<string> {
    const fullPath = this.currentProject 
      ? join(this.currentProject.path, relativePath)
      : join(this.tempDir, relativePath)
    
    const dir = join(fullPath, '..')
    await fs.mkdir(dir, { recursive: true })
    await fs.writeFile(fullPath, content, 'utf-8')
    
    return fullPath
  }

  /**
   * Read a file from the current project or temp directory
   */
  async readFile(relativePath: string): Promise<string> {
    const fullPath = this.currentProject 
      ? join(this.currentProject.path, relativePath)
      : join(this.tempDir, relativePath)
    
    return await fs.readFile(fullPath, 'utf-8')
  }

  /**
   * Check if a path exists
   */
  async pathExists(path: string): Promise<boolean> {
    try {
      await fs.access(path)
      return true
    } catch {
      return false
    }
  }

  /**
   * Calculate SHA256 hash of a file
   */
  async calculateFileHash(filePath: string): Promise<string> {
    const content = await fs.readFile(filePath)
    return createHash('sha256').update(content).digest('hex')
  }

  /**
   * Execute a KGEN command and capture results
   */
  async executeCommand(command: string, args: string[] = [], options: { cwd?: string; timeout?: number } = {}): Promise<CommandResult> {
    const startTime = Date.now()
    const fullCommand = `${command} ${args.join(' ')}`
    const cwd = options.cwd || this.currentProject?.path || this.tempDir

    return new Promise((resolve, reject) => {
      const child = spawn(command, args, {
        cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: options.timeout || 10000,
      })

      let stdout = ''
      let stderr = ''

      child.stdout?.on('data', (data) => {
        stdout += data.toString()
      })

      child.stderr?.on('data', (data) => {
        stderr += data.toString()
      })

      child.on('close', (code) => {
        const result: CommandResult = {
          stdout: stdout.trim(),
          stderr: stderr.trim(),
          exitCode: code || 0,
          duration: Date.now() - startTime,
          command: fullCommand,
        }

        this.lastCommandResult = result
        this.commandHistory.push(result)
        resolve(result)
      })

      child.on('error', (error) => {
        const result: CommandResult = {
          stdout: stdout.trim(),
          stderr: error.message,
          exitCode: -1,
          duration: Date.now() - startTime,
          command: fullCommand,
        }

        this.lastCommandResult = result
        this.commandHistory.push(result)
        resolve(result) // Don't reject, let tests handle the exit code
      })
    })
  }

  /**
   * Execute a KGEN CLI command
   */
  async executeKgenCommand(subcommand: string, options: string[] = []): Promise<CommandResult> {
    const kgenPath = resolve(process.cwd(), 'packages/kgen-cli/bin/kgen')
    return this.executeCommand('node', [kgenPath, subcommand, ...options])
  }

  /**
   * Record a generated artifact
   */
  async recordArtifact(path: string): Promise<TestArtifact> {
    const content = await fs.readFile(path)
    const hash = createHash('sha256').update(content).digest('hex')
    
    const artifact: TestArtifact = {
      path,
      content,
      hash,
      timestamp: new Date(),
    }

    this.generatedArtifacts.set(path, artifact)
    return artifact
  }

  /**
   * Get a recorded artifact
   */
  getArtifact(path: string): TestArtifact | undefined {
    return this.generatedArtifacts.get(path)
  }

  /**
   * Set context data
   */
  setContext(key: string, value: any): void {
    this.context.set(key, value)
  }

  /**
   * Get context data
   */
  getContext(key: string): any {
    return this.context.get(key)
  }

  /**
   * List files in a directory
   */
  async listFiles(dirPath: string): Promise<string[]> {
    const fullPath = this.currentProject 
      ? join(this.currentProject.path, dirPath)
      : join(this.tempDir, dirPath)
    
    try {
      const entries = await fs.readdir(fullPath, { withFileTypes: true })
      return entries
        .filter(entry => entry.isFile())
        .map(entry => entry.name)
    } catch {
      return []
    }
  }

  /**
   * Find files matching a pattern
   */
  async findFiles(pattern: string, searchPath?: string): Promise<string[]> {
    const basePath = searchPath 
      ? (this.currentProject ? join(this.currentProject.path, searchPath) : join(this.tempDir, searchPath))
      : (this.currentProject?.path || this.tempDir)
    
    const glob = await import('fast-glob')
    return await glob.default(pattern, { cwd: basePath, absolute: true })
  }

  /**
   * Wait for a file to exist
   */
  async waitForFile(filePath: string, timeout: number = 5000): Promise<boolean> {
    const startTime = Date.now()
    const fullPath = this.currentProject 
      ? join(this.currentProject.path, filePath)
      : join(this.tempDir, filePath)
    
    while (Date.now() - startTime < timeout) {
      if (await this.pathExists(fullPath)) {
        return true
      }
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    
    return false
  }
}