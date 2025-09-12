/**
 * Database Test Utilities
 * 
 * Provides utilities for setting up and managing test databases,
 * including SQLite for testing, data seeding, and cleanup.
 */

import { promises as fs } from 'fs'
import { join } from 'path'
import { pathExists, ensureDir } from './filesystem'

export interface TestDatabase {
  path: string
  connection: any
  isConnected: boolean
}

/**
 * Initialize test database
 */
export async function initializeTestDatabase(dbPath: string): Promise<TestDatabase> {
  const dbDir = join(dbPath, '..')
  await ensureDir(dbDir)
  
  // For now, we'll use a simple file-based approach
  // In a real implementation, you might use SQLite or another database
  const testDb: TestDatabase = {
    path: dbPath,
    connection: null,
    isConnected: false,
  }
  
  // Create empty database file
  await fs.writeFile(dbPath, JSON.stringify({}), 'utf-8')
  testDb.isConnected = true
  
  console.log(`📊 Test database initialized at: ${dbPath}`)
  
  return testDb
}

/**
 * Close test database connection
 */
export async function closeTestDatabase(db: TestDatabase): Promise<void> {
  if (db.connection && db.connection.close) {
    await db.connection.close()
  }
  db.isConnected = false
}

/**
 * Clean test database
 */
export async function cleanTestDatabase(db: TestDatabase): Promise<void> {
  if (await pathExists(db.path)) {
    await fs.writeFile(db.path, JSON.stringify({}), 'utf-8')
  }
}

/**
 * Seed test database with data
 */
export async function seedTestDatabase(db: TestDatabase, data: any): Promise<void> {
  await fs.writeFile(db.path, JSON.stringify(data, null, 2), 'utf-8')
}

/**
 * Read data from test database
 */
export async function readFromTestDatabase(db: TestDatabase): Promise<any> {
  if (await pathExists(db.path)) {
    const content = await fs.readFile(db.path, 'utf-8')
    return JSON.parse(content)
  }
  return {}
}

/**
 * Write data to test database
 */
export async function writeToTestDatabase(db: TestDatabase, data: any): Promise<void> {
  await fs.writeFile(db.path, JSON.stringify(data, null, 2), 'utf-8')
}

/**
 * Create test database transaction
 */
export async function createTransaction(db: TestDatabase): Promise<any> {
  // For file-based testing, we'll implement a simple backup/restore mechanism
  const backupPath = `${db.path}.backup`
  await fs.copyFile(db.path, backupPath)
  
  return {
    commit: async () => {
      if (await pathExists(backupPath)) {
        await fs.unlink(backupPath)
      }
    },
    rollback: async () => {
      if (await pathExists(backupPath)) {
        await fs.copyFile(backupPath, db.path)
        await fs.unlink(backupPath)
      }
    }
  }
}

/**
 * Test data fixtures
 */
export const TEST_DATA_FIXTURES = {
  emptyProject: {},
  
  sampleProject: {
    name: 'test-project',
    version: '1.0.0',
    artifacts: [],
    knowledgeGraphs: [],
    templates: [],
  },
  
  sampleKnowledgeGraph: {
    '@context': {
      'rdfs': 'http://www.w3.org/2000/01/rdf-schema#',
      'dct': 'http://purl.org/dc/terms/',
      'kgen': 'http://example.org/kgen#'
    },
    '@graph': [
      {
        '@id': 'kgen:TestProject',
        '@type': 'kgen:Project',
        'dct:title': 'Test Project',
        'dct:description': 'A test project for KGEN'
      }
    ]
  },
  
  sampleTemplate: {
    name: 'test-template',
    path: '_templates/test/sample.njk',
    content: 'Hello {{ name }}!',
    frontmatter: {
      output: 'generated/hello.txt'
    }
  },
  
  sampleArtifact: {
    path: 'generated/hello.txt',
    content: 'Hello World!',
    hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    generated: new Date().toISOString()
  }
}

/**
 * Generate test data with variations
 */
export function generateTestData(template: any, variations: any): any[] {
  if (!Array.isArray(variations)) {
    variations = [variations]
  }
  
  return variations.map((variation: any) => ({
    ...template,
    ...variation,
    id: `${template.name || 'test'}-${Math.random().toString(36).substr(2, 9)}`
  }))
}

/**
 * Validate test data structure
 */
export function validateTestData(data: any, schema: any): boolean {
  // Simple validation - in a real implementation, you might use JSON Schema
  for (const key in schema) {
    if (schema[key].required && !data.hasOwnProperty(key)) {
      return false
    }
    
    if (data[key] && schema[key].type && typeof data[key] !== schema[key].type) {
      return false
    }
  }
  
  return true
}

/**
 * Create test data builder
 */
export class TestDataBuilder {
  private data: any = {}
  
  constructor(template?: any) {
    if (template) {
      this.data = { ...template }
    }
  }
  
  with(key: string, value: any): TestDataBuilder {
    this.data[key] = value
    return this
  }
  
  withId(id: string): TestDataBuilder {
    this.data.id = id
    return this
  }
  
  withName(name: string): TestDataBuilder {
    this.data.name = name
    return this
  }
  
  build(): any {
    return { ...this.data }
  }
  
  buildMany(count: number): any[] {
    const results = []
    for (let i = 0; i < count; i++) {
      results.push({
        ...this.data,
        id: `${this.data.id || 'test'}-${i}`,
        name: `${this.data.name || 'test'}-${i}`
      })
    }
    return results
  }
}