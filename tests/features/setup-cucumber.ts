/**
 * KGEN Vitest-Cucumber Setup
 * Global setup and utilities for BDD testing
 */

import { beforeAll, afterAll, beforeEach, afterEach } from 'vitest'
import { execSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import os from 'os'

// Global test configuration
export interface KgenTestContext {
  projectDir: string
  tempDir: string
  kgenBin: string
  testStartTime: number
  artifacts: Map<string, string>
  hashes: Map<string, string>
}

// Global test context
let testContext: KgenTestContext

beforeAll(async () => {
  console.log('🧪 Setting up KGEN BDD Test Environment')
  
  // Initialize test context
  testContext = {
    projectDir: process.cwd(),
    tempDir: fs.mkdtempSync(path.join(os.tmpdir(), 'kgen-test-')),
    kgenBin: path.resolve('./packages/kgen-cli/bin/kgen'),
    testStartTime: Date.now(),
    artifacts: new Map(),
    hashes: new Map()
  }
  
  // Ensure KGEN CLI is built and available
  console.log('📦 Building KGEN CLI for testing')
  try {
    execSync('npm run build', { cwd: './packages/kgen-cli', stdio: 'pipe' })
  } catch (error) {
    console.warn('⚠️  Build step skipped (likely ES modules)')
  }
  
  // Verify KGEN CLI is executable
  try {
    execSync(`node ${testContext.kgenBin} --version`, { stdio: 'pipe' })
    console.log('✅ KGEN CLI is ready for testing')
  } catch (error) {
    console.error('❌ KGEN CLI is not executable:', error)
    throw new Error('KGEN CLI setup failed')
  }
  
  // Setup test fixtures directory
  const fixturesDir = path.join(testContext.tempDir, 'fixtures')
  fs.mkdirSync(fixturesDir, { recursive: true })
  
  console.log(`🗂️  Test environment ready at: ${testContext.tempDir}`)
})

afterAll(async () => {
  console.log('🧹 Cleaning up KGEN BDD Test Environment')
  
  // Cleanup temporary directories
  if (testContext?.tempDir && fs.existsSync(testContext.tempDir)) {
    fs.rmSync(testContext.tempDir, { recursive: true, force: true })
  }
  
  const testDuration = Date.now() - testContext?.testStartTime || 0
  console.log(`⏱️  Total test duration: ${testDuration}ms`)
  console.log('✅ BDD Test Environment cleaned up')
})

beforeEach(async () => {
  // Reset per-test state
  testContext.artifacts.clear()
  testContext.hashes.clear()
})

afterEach(async () => {
  // Optional per-test cleanup
})

/**
 * Global test utilities available to all feature files
 */

export function getTestContext(): KgenTestContext {
  return testContext
}

export function createTestProject(name: string): string {
  const projectPath = path.join(testContext.tempDir, name)
  fs.mkdirSync(projectPath, { recursive: true })
  
  // Create basic KGEN project structure
  const dirs = ['knowledge', 'rules', '_templates', 'generated']
  dirs.forEach(dir => {
    fs.mkdirSync(path.join(projectPath, dir), { recursive: true })
  })
  
  // Create basic kgen.config.js
  const configContent = `
export default {
  knowledge: './knowledge',
  templates: './_templates',
  output: './generated',
  rules: './rules'
}
`
  fs.writeFileSync(path.join(projectPath, 'kgen.config.js'), configContent.trim())
  
  return projectPath
}

export function createKnowledgeGraph(projectPath: string, filename: string, content: string): string {
  const filePath = path.join(projectPath, 'knowledge', filename)
  fs.writeFileSync(filePath, content)
  return filePath
}

export function createTemplate(projectPath: string, templatePath: string, content: string): string {
  const fullPath = path.join(projectPath, '_templates', templatePath)
  fs.mkdirSync(path.dirname(fullPath), { recursive: true })
  fs.writeFileSync(fullPath, content)
  return fullPath
}

export function createShaclShapes(projectPath: string, filename: string, content: string): string {
  const filePath = path.join(projectPath, 'rules', filename)
  fs.writeFileSync(filePath, content)
  return filePath
}

export function runKgenCommand(command: string, cwd?: string): { 
  stdout: string, 
  stderr: string, 
  exitCode: number 
} {
  const workingDir = cwd || testContext.tempDir
  
  try {
    const stdout = execSync(`node ${testContext.kgenBin} ${command}`, {
      cwd: workingDir,
      encoding: 'utf8',
      stdio: 'pipe'
    })
    return { stdout: stdout.toString(), stderr: '', exitCode: 0 }
  } catch (error: any) {
    return {
      stdout: error.stdout?.toString() || '',
      stderr: error.stderr?.toString() || '',
      exitCode: error.status || 1
    }
  }
}

export function calculateFileHash(filePath: string): string {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`)
  }
  
  const fileContent = fs.readFileSync(filePath)
  return crypto.createHash('sha256').update(fileContent).digest('hex')
}

export function storeArtifactHash(artifactPath: string, hash: string): void {
  testContext.artifacts.set(artifactPath, hash)
  testContext.hashes.set(artifactPath, hash)
}

export function getStoredHash(artifactPath: string): string | undefined {
  return testContext.hashes.get(artifactPath)
}

export function fileExists(filePath: string): boolean {
  return fs.existsSync(filePath)
}

export function fileIsEmpty(filePath: string): boolean {
  if (!fs.existsSync(filePath)) return true
  const stats = fs.statSync(filePath)
  return stats.size === 0
}

export function readFile(filePath: string): string {
  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`)
  }
  return fs.readFileSync(filePath, 'utf8')
}

export function writeFile(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content)
}

export function validateJson(jsonString: string): boolean {
  try {
    JSON.parse(jsonString)
    return true
  } catch {
    return false
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Export for global use in feature files
declare global {
  var kgenTestUtils: {
    getTestContext: () => KgenTestContext
    createTestProject: (name: string) => string
    createKnowledgeGraph: (projectPath: string, filename: string, content: string) => string
    createTemplate: (projectPath: string, templatePath: string, content: string) => string
    createShaclShapes: (projectPath: string, filename: string, content: string) => string
    runKgenCommand: (command: string, cwd?: string) => { stdout: string, stderr: string, exitCode: number }
    calculateFileHash: (filePath: string) => string
    storeArtifactHash: (artifactPath: string, hash: string) => void
    getStoredHash: (artifactPath: string) => string | undefined
    fileExists: (filePath: string) => boolean
    fileIsEmpty: (filePath: string) => boolean
    readFile: (filePath: string) => string
    writeFile: (filePath: string, content: string) => void
    validateJson: (jsonString: string) => boolean
    sleep: (ms: number) => Promise<void>
  }
}

globalThis.kgenTestUtils = {
  getTestContext,
  createTestProject,
  createKnowledgeGraph,
  createTemplate,
  createShaclShapes,
  runKgenCommand,
  calculateFileHash,
  storeArtifactHash,
  getStoredHash,
  fileExists,
  fileIsEmpty,
  readFile,
  writeFile,
  validateJson,
  sleep
}