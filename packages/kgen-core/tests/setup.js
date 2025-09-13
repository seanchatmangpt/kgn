/**
 * Test setup for kgen-core package
 * Configures core engine test environment
 */

import { beforeAll, afterAll, afterEach } from 'vitest'
import { resolve } from 'path'
import fs from 'fs-extra'

// Core engine test globals
globalThis.KGEN_CORE_TEST_DIR = resolve(process.cwd(), 'tests/temp')
globalThis.KGEN_CORE_FIXTURES = resolve(process.cwd(), 'tests/fixtures')
globalThis.KGEN_CORE_ONTOLOGIES = resolve(process.cwd(), 'tests/ontologies')

// Set up core test environment
beforeAll(async () => {
  await fs.ensureDir(globalThis.KGEN_CORE_TEST_DIR)
  await fs.ensureDir(globalThis.KGEN_CORE_FIXTURES)
  await fs.ensureDir(globalThis.KGEN_CORE_ONTOLOGIES)

  // Core-specific environment variables
  process.env.KGEN_CORE_TEST_MODE = 'true'
  process.env.KGEN_CORE_LOG_LEVEL = process.env.KGEN_CORE_LOG_LEVEL || 'silent'
  process.env.KGEN_CORE_CACHE_DIR = globalThis.KGEN_CORE_TEST_DIR
})

// Clean up after each test
afterEach(async () => {
  try {
    if (await fs.pathExists(globalThis.KGEN_CORE_TEST_DIR)) {
      await fs.emptyDir(globalThis.KGEN_CORE_TEST_DIR)
    }
  } catch (error) {
    console.warn('Core test cleanup warning:', error.message)
  }
})

// Final cleanup
afterAll(async () => {
  try {
    if (await fs.pathExists(globalThis.KGEN_CORE_TEST_DIR)) {
      await fs.remove(globalThis.KGEN_CORE_TEST_DIR)
    }
  } catch (error) {
    console.warn('Core test final cleanup warning:', error.message)
  }
})

// Export core test utilities
export const coreTestUtils = {
  getTempDir: () => globalThis.KGEN_CORE_TEST_DIR,
  getFixturesDir: () => globalThis.KGEN_CORE_FIXTURES,
  getOntologiesDir: () => globalThis.KGEN_CORE_ONTOLOGIES,

  // Create a test RDF graph
  async createTestGraph(name, triples = []) {
    const graphPath = resolve(globalThis.KGEN_CORE_TEST_DIR, `${name}.ttl`)
    const defaultPrefixes = `
@prefix : <http://example.org/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .

`
    const content = defaultPrefixes + triples.join('\n')
    await fs.writeFile(graphPath, content, 'utf8')
    return graphPath
  },

  // Create a test SHACL shape
  async createTestShape(name, shapeContent) {
    const shapePath = resolve(globalThis.KGEN_CORE_TEST_DIR, `${name}-shape.ttl`)
    const prefixes = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .

`
    await fs.writeFile(shapePath, prefixes + shapeContent, 'utf8')
    return shapePath
  }
}
