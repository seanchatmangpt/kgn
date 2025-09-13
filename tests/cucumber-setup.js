/**
 * Cucumber-specific Vitest setup
 * Configures BDD testing environment for KGEN monorepo
 */

import { beforeAll, afterAll, beforeEach, afterEach } from 'vitest'
import { resolve } from 'path'
import fs from 'fs-extra'

// Cucumber-specific globals
globalThis.KGEN_CUCUMBER_FEATURES = resolve(process.cwd(), 'tests/features')
globalThis.KGEN_CUCUMBER_TEMP = resolve(process.cwd(), 'tests/temp/cucumber')
globalThis.KGEN_CUCUMBER_FIXTURES = resolve(process.cwd(), 'tests/fixtures')

// Set up cucumber environment
beforeAll(async () => {
  await fs.ensureDir(globalThis.KGEN_CUCUMBER_TEMP)
  await fs.ensureDir(globalThis.KGEN_CUCUMBER_FIXTURES)

  // Cucumber-specific environment variables
  process.env.KGEN_TEST_MODE = 'cucumber'
  process.env.KGEN_CUCUMBER_TEMP_DIR = globalThis.KGEN_CUCUMBER_TEMP
  process.env.KGEN_CUCUMBER_FEATURES_DIR = globalThis.KGEN_CUCUMBER_FEATURES

  // Set up test data directory
  const testDataDir = resolve(process.cwd(), 'tests/test-data')
  await fs.ensureDir(testDataDir)
  process.env.KGEN_TEST_DATA_DIR = testDataDir

  // Disable verbose logging unless explicitly enabled
  if (!process.env.KGEN_CUCUMBER_VERBOSE) {
    process.env.KGEN_LOG_LEVEL = 'silent'
  }
})

// Clean up between scenarios
beforeEach(async () => {
  // Reset cucumber temp directory for each scenario
  if (await fs.pathExists(globalThis.KGEN_CUCUMBER_TEMP)) {
    await fs.emptyDir(globalThis.KGEN_CUCUMBER_TEMP)
  }
})

// Cleanup after each scenario
afterEach(async () => {
  // Clean up any test artifacts
  try {
    const tempDir = globalThis.KGEN_CUCUMBER_TEMP
    if (await fs.pathExists(tempDir)) {
      await fs.emptyDir(tempDir)
    }
  } catch (error) {
    console.warn('Cucumber cleanup warning:', error.message)
  }
})

// Final cleanup
afterAll(async () => {
  try {
    if (await fs.pathExists(globalThis.KGEN_CUCUMBER_TEMP)) {
      await fs.remove(globalThis.KGEN_CUCUMBER_TEMP)
    }
  } catch (error) {
    console.warn('Cucumber final cleanup warning:', error.message)
  }
})

// Export cucumber test utilities
export const cucumberUtils = {
  getFeaturesDir: () => globalThis.KGEN_CUCUMBER_FEATURES,
  getTempDir: () => globalThis.KGEN_CUCUMBER_TEMP,
  getFixturesDir: () => globalThis.KGEN_CUCUMBER_FIXTURES,

  // Create scenario-specific temp directory
  async createScenarioTempDir(scenarioName) {
    const sanitizedName = scenarioName.replace(/[^a-zA-Z0-9-_]/g, '_')
    const dirPath = resolve(globalThis.KGEN_CUCUMBER_TEMP, sanitizedName)
    await fs.ensureDir(dirPath)
    return dirPath
  },

  // Load test fixture
  async loadFixture(fixtureName) {
    const fixturePath = resolve(globalThis.KGEN_CUCUMBER_FIXTURES, fixtureName)
    if (await fs.pathExists(fixturePath)) {
      return await fs.readFile(fixturePath, 'utf8')
    }
    throw new Error(`Fixture not found: ${fixtureName}`)
  },

  // Save scenario artifact
  async saveScenarioArtifact(scenarioName, filename, content) {
    const scenarioDir = await this.createScenarioTempDir(scenarioName)
    const filePath = resolve(scenarioDir, filename)
    await fs.writeFile(filePath, content, 'utf8')
    return filePath
  }
}