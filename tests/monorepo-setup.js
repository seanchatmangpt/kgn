/**
 * Monorepo-specific Vitest setup
 * Configures shared test utilities and environment for all packages
 */

import { beforeAll, afterAll, afterEach } from 'vitest'
import { resolve } from 'path'
import fs from 'fs-extra'

// Global test configuration
globalThis.KGEN_TEST_ROOT = resolve(process.cwd())
globalThis.KGEN_TEST_PACKAGES = resolve(process.cwd(), 'packages')
globalThis.KGEN_TEST_TEMP = resolve(process.cwd(), 'tests/temp')

// Ensure test directories exist
beforeAll(async () => {
  await fs.ensureDir(globalThis.KGEN_TEST_TEMP)

  // Set up test environment variables
  process.env.KGEN_TEST_MODE = process.env.KGEN_TEST_MODE || 'unit'
  process.env.KGEN_ROOT_DIR = globalThis.KGEN_TEST_ROOT
  process.env.NODE_ENV = 'test'

  // Disable logging during tests unless explicitly enabled
  if (!process.env.KGEN_TEST_VERBOSE) {
    process.env.KGEN_LOG_LEVEL = 'silent'
  }
})

// Clean up after each test
afterEach(async () => {
  // Clean up any temporary test files created during tests
  try {
    const tempDir = globalThis.KGEN_TEST_TEMP
    if (await fs.pathExists(tempDir)) {
      await fs.emptyDir(tempDir)
    }
  } catch (error) {
    // Don't fail tests due to cleanup issues
    console.warn('Test cleanup warning:', error.message)
  }
})

// Final cleanup
afterAll(async () => {
  try {
    const tempDir = globalThis.KGEN_TEST_TEMP
    if (await fs.pathExists(tempDir)) {
      await fs.remove(tempDir)
    }
  } catch (error) {
    // Don't fail tests due to cleanup issues
    console.warn('Final cleanup warning:', error.message)
  }
})

// Export test utilities for use in tests
export const testUtils = {
  getTempDir: () => globalThis.KGEN_TEST_TEMP,
  getPackagesDir: () => globalThis.KGEN_TEST_PACKAGES,
  getRootDir: () => globalThis.KGEN_TEST_ROOT,

  // Create a temporary test file
  async createTempFile(filename, content = '') {
    const filePath = resolve(globalThis.KGEN_TEST_TEMP, filename)
    await fs.ensureDir(resolve(filePath, '..'))
    await fs.writeFile(filePath, content, 'utf8')
    return filePath
  },

  // Create a temporary test directory
  async createTempDir(dirname) {
    const dirPath = resolve(globalThis.KGEN_TEST_TEMP, dirname)
    await fs.ensureDir(dirPath)
    return dirPath
  }
}