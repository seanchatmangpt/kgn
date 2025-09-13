/**
 * Test setup for kgen-cli package
 * Configures CLI-specific test environment
 */

import { beforeAll, afterAll, afterEach } from 'vitest'
import { resolve } from 'path'
import fs from 'fs-extra'

// CLI-specific test globals
globalThis.KGEN_CLI_TEST_DIR = resolve(process.cwd(), 'tests/temp')
globalThis.KGEN_CLI_FIXTURES = resolve(process.cwd(), 'tests/fixtures')

// Set up CLI test environment
beforeAll(async () => {
  await fs.ensureDir(globalThis.KGEN_CLI_TEST_DIR)
  await fs.ensureDir(globalThis.KGEN_CLI_FIXTURES)

  // CLI-specific environment variables
  process.env.KGEN_CLI_TEST_MODE = 'true'
  process.env.KGEN_CLI_LOG_LEVEL = process.env.KGEN_CLI_LOG_LEVEL || 'silent'
  process.env.KGEN_CLI_CONFIG_DIR = globalThis.KGEN_CLI_TEST_DIR
})

// Clean up after each test
afterEach(async () => {
  try {
    if (await fs.pathExists(globalThis.KGEN_CLI_TEST_DIR)) {
      await fs.emptyDir(globalThis.KGEN_CLI_TEST_DIR)
    }
  } catch (error) {
    console.warn('CLI test cleanup warning:', error.message)
  }
})

// Final cleanup
afterAll(async () => {
  try {
    if (await fs.pathExists(globalThis.KGEN_CLI_TEST_DIR)) {
      await fs.remove(globalThis.KGEN_CLI_TEST_DIR)
    }
  } catch (error) {
    console.warn('CLI test final cleanup warning:', error.message)
  }
})

// Export CLI test utilities
export const cliTestUtils = {
  getTempDir: () => globalThis.KGEN_CLI_TEST_DIR,
  getFixturesDir: () => globalThis.KGEN_CLI_FIXTURES,

  // Create a mock CLI config
  async createMockConfig(config = {}) {
    const configPath = resolve(globalThis.KGEN_CLI_TEST_DIR, 'kgen.config.js')
    const defaultConfig = {
      version: '1.0.0',
      outputDir: './generated',
      templatesDir: './templates',
      ...config
    }
    await fs.writeFile(configPath, `export default ${JSON.stringify(defaultConfig, null, 2)}`, 'utf8')
    return configPath
  },

  // Create a temporary ontology file
  async createTempOntology(name, content) {
    const ontologyPath = resolve(globalThis.KGEN_CLI_TEST_DIR, `${name}.ttl`)
    await fs.writeFile(ontologyPath, content, 'utf8')
    return ontologyPath
  }
}
