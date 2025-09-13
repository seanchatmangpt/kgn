/**
 * Test setup for kgen-rules package
 * Configures N3.js rules engine test environment
 */

import { beforeAll, afterAll, afterEach } from 'vitest'
import { resolve } from 'path'
import fs from 'fs-extra'

// Rules engine test globals
globalThis.KGEN_RULES_TEST_DIR = resolve(process.cwd(), 'tests/temp')
globalThis.KGEN_RULES_FIXTURES = resolve(process.cwd(), 'tests/fixtures')
globalThis.KGEN_RULES_FILES = resolve(process.cwd(), 'tests/rules')

// Set up rules test environment
beforeAll(async () => {
  await fs.ensureDir(globalThis.KGEN_RULES_TEST_DIR)
  await fs.ensureDir(globalThis.KGEN_RULES_FIXTURES)
  await fs.ensureDir(globalThis.KGEN_RULES_FILES)

  // Rules-specific environment variables
  process.env.KGEN_RULES_TEST_MODE = 'true'
  process.env.KGEN_RULES_LOG_LEVEL = process.env.KGEN_RULES_LOG_LEVEL || 'silent'
  process.env.KGEN_RULES_CACHE_DIR = globalThis.KGEN_RULES_TEST_DIR
})

// Clean up after each test
afterEach(async () => {
  try {
    if (await fs.pathExists(globalThis.KGEN_RULES_TEST_DIR)) {
      await fs.emptyDir(globalThis.KGEN_RULES_TEST_DIR)
    }
  } catch (error) {
    console.warn('Rules test cleanup warning:', error.message)
  }
})

// Final cleanup
afterAll(async () => {
  try {
    if (await fs.pathExists(globalThis.KGEN_RULES_TEST_DIR)) {
      await fs.remove(globalThis.KGEN_RULES_TEST_DIR)
    }
  } catch (error) {
    console.warn('Rules test final cleanup warning:', error.message)
  }
})

// Export rules test utilities
export const rulesTestUtils = {
  getTempDir: () => globalThis.KGEN_RULES_TEST_DIR,
  getFixturesDir: () => globalThis.KGEN_RULES_FIXTURES,
  getRulesDir: () => globalThis.KGEN_RULES_FILES,

  // Create a test N3 rule
  async createTestRule(name, ruleContent) {
    const rulePath = resolve(globalThis.KGEN_RULES_TEST_DIR, `${name}.n3`)
    const prefixes = `
@prefix : <http://example.org/> .
@prefix log: <http://www.w3.org/2000/10/swap/log#> .
@prefix math: <http://www.w3.org/2000/10/swap/math#> .
@prefix list: <http://www.w3.org/2000/10/swap/list#> .

`
    await fs.writeFile(rulePath, prefixes + ruleContent, 'utf8')
    return rulePath
  },

  // Create test data for rules
  async createTestData(name, facts = []) {
    const dataPath = resolve(globalThis.KGEN_RULES_TEST_DIR, `${name}-data.ttl`)
    const prefixes = `
@prefix : <http://example.org/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

`
    const content = prefixes + facts.join('\n')
    await fs.writeFile(dataPath, content, 'utf8')
    return dataPath
  }
}
