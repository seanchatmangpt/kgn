/**
 * Environment Setup and Teardown Utilities
 * 
 * Provides utilities for setting up and tearing down the test environment,
 * including temporary directories, test databases, and configuration.
 */

import { promises as fs } from 'fs'
import { join, resolve } from 'path'
import { tmpdir } from 'os'
import { pathExists } from './filesystem'

export interface TestEnvironmentConfig {
  tempDir: string
  testDbPath: string
  mockServices: any
  parallel: boolean
  kgenCliPath: string
  testDataPath: string
  fixturesPath: string
}

/**
 * Setup the test environment
 */
export async function setupTestEnvironment(): Promise<TestEnvironmentConfig> {
  const tempDir = join(tmpdir(), `kgen-test-env-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`)
  
  // Create test directory structure
  await fs.mkdir(tempDir, { recursive: true })
  await fs.mkdir(join(tempDir, 'projects'), { recursive: true })
  await fs.mkdir(join(tempDir, 'artifacts'), { recursive: true })
  await fs.mkdir(join(tempDir, 'db'), { recursive: true })
  
  const config: TestEnvironmentConfig = {
    tempDir,
    testDbPath: join(tempDir, 'db', 'test.db'),
    mockServices: {},
    parallel: true,
    kgenCliPath: resolve(process.cwd(), 'packages/kgen-cli/bin/kgen'),
    testDataPath: join(tempDir, 'test-data'),
    fixturesPath: resolve(process.cwd(), 'tests/support/fixtures'),
  }
  
  // Create test data directory
  await fs.mkdir(config.testDataPath, { recursive: true })
  
  console.log(`📁 Test environment created at: ${tempDir}`)
  
  return config
}

/**
 * Cleanup the test environment
 */
export async function cleanupTestEnvironment(config: TestEnvironmentConfig): Promise<void> {
  try {
    if (await pathExists(config.tempDir)) {
      await fs.rm(config.tempDir, { recursive: true, force: true })
      console.log(`🗑️  Test environment cleaned up: ${config.tempDir}`)
    }
  } catch (error) {
    console.warn(`⚠️  Failed to cleanup test environment: ${error}`)
  }
}

/**
 * Reset test environment between tests
 */
export async function resetTestEnvironment(config: TestEnvironmentConfig): Promise<void> {
  // Clear test data directory
  const testDataPath = config.testDataPath
  if (await pathExists(testDataPath)) {
    await fs.rm(testDataPath, { recursive: true })
    await fs.mkdir(testDataPath, { recursive: true })
  }
  
  // Clear artifacts directory
  const artifactsPath = join(config.tempDir, 'artifacts')
  if (await pathExists(artifactsPath)) {
    await fs.rm(artifactsPath, { recursive: true })
    await fs.mkdir(artifactsPath, { recursive: true })
  }
}

/**
 * Create a test project directory
 */
export async function createTestProject(config: TestEnvironmentConfig, projectName: string): Promise<string> {
  const projectPath = join(config.tempDir, 'projects', projectName)
  
  await fs.mkdir(projectPath, { recursive: true })
  await fs.mkdir(join(projectPath, 'knowledge'), { recursive: true })
  await fs.mkdir(join(projectPath, 'rules'), { recursive: true })
  await fs.mkdir(join(projectPath, '_templates'), { recursive: true })
  await fs.mkdir(join(projectPath, 'generated'), { recursive: true })
  
  return projectPath
}

/**
 * Setup environment variables for testing
 */
export function setupTestEnvVars(): void {
  // Set NODE_ENV to test
  process.env.NODE_ENV = 'test'
  
  // Disable colors in CLI output for consistent testing
  process.env.NO_COLOR = '1'
  
  // Set test-specific configuration
  process.env.KGEN_TEST_MODE = 'true'
  process.env.KGEN_LOG_LEVEL = 'silent'
  
  // Disable telemetry and analytics
  process.env.KGEN_TELEMETRY_DISABLED = 'true'
}

/**
 * Restore original environment variables
 */
export function restoreEnvVars(): void {
  delete process.env.KGEN_TEST_MODE
  delete process.env.KGEN_LOG_LEVEL
  delete process.env.KGEN_TELEMETRY_DISABLED
  delete process.env.NO_COLOR
}