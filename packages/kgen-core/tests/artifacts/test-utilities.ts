/**
 * Comprehensive Test Utilities for Artifact Testing
 * 
 * Shared utilities, helpers, and test fixtures for all artifact testing suites.
 * Provides consistent testing infrastructure across generation, validation, and verification tests.
 */

import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import os from 'os'

/**
 * Test Environment Management
 */
export class TestEnvironment {
  public tempDir: string = ''
  public templatesDir: string = ''
  public outputDir: string = ''
  public ontologyDir: string = ''
  public fixturesDir: string = ''

  async setup(testName: string = 'artifact-test'): Promise<void> {
    this.tempDir = await fs.mkdtemp(path.join(os.tmpdir(), `kgen-${testName}-`))
    this.templatesDir = path.join(this.tempDir, 'templates')
    this.outputDir = path.join(this.tempDir, 'output')
    this.ontologyDir = path.join(this.tempDir, 'ontologies')
    this.fixturesDir = path.join(this.tempDir, 'fixtures')
    
    await Promise.all([
      fs.mkdir(this.templatesDir, { recursive: true }),
      fs.mkdir(this.outputDir, { recursive: true }),
      fs.mkdir(this.ontologyDir, { recursive: true }),
      fs.mkdir(this.fixturesDir, { recursive: true })
    ])
  }

  async cleanup(): Promise<void> {
    if (this.tempDir) {
      try {
        await fs.rm(this.tempDir, { recursive: true, force: true })
      } catch (error) {
        console.warn(`Failed to cleanup test environment: ${error}`)
      }
    }
  }

  async createFixture(name: string, content: string): Promise<string> {
    const fixturePath = path.join(this.fixturesDir, name)
    await fs.writeFile(fixturePath, content, 'utf8')
    return fixturePath
  }

  async createTemplate(name: string, content: string): Promise<string> {
    const templatePath = path.join(this.templatesDir, name)
    await fs.writeFile(templatePath, content, 'utf8')
    return templatePath
  }

  async createOntology(name: string, content: string): Promise<string> {
    const ontologyPath = path.join(this.ontologyDir, name)
    await fs.writeFile(ontologyPath, content, 'utf8')
    return ontologyPath
  }

  getOutputPath(filename: string): string {
    return path.join(this.outputDir, filename)
  }
}

/**
 * Test Data Generators
 */
export class TestDataGenerator {
  static generateDeterministicContent(seed: string, size: number = 1000): string {
    const hash = crypto.createHash('md5').update(seed).digest('hex')
    let content = `# Generated Test Content\n\nSeed: ${seed}\nHash: ${hash}\nGenerated: 2024-01-01T00:00:00.000Z\n\n`
    
    // Generate deterministic content based on seed
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 \n'
    let remainingSize = size - content.length
    
    let charIndex = 0
    for (let i = 0; i < remainingSize; i++) {
      content += chars[charIndex % chars.length]
      charIndex = (charIndex + hash.charCodeAt(i % hash.length)) % chars.length
    }
    
    return content
  }

  static generateKnowledgeGraph(entities: string[], properties: string[] = []): string {
    const prefixes = `@prefix : <http://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`
    
    let graph = prefixes
    
    // Generate entity definitions
    entities.forEach(entity => {
      graph += `:${entity} a owl:Class ;\n`
      graph += `    rdfs:label "${entity}" ;\n`
      graph += `    rdfs:comment "Generated class for ${entity}" .\n\n`
    })
    
    // Generate property definitions
    properties.forEach(property => {
      graph += `:${property} a owl:DatatypeProperty ;\n`
      graph += `    rdfs:label "${property}" ;\n`
      graph += `    rdfs:range xsd:string .\n\n`
    })
    
    return graph
  }

  static generateTemplateWithVariables(variables: Record<string, string>): string {
    const frontmatter = Object.keys(variables).length > 0 
      ? `---\nvariables:\n${Object.entries(variables).map(([key, desc]) => `  ${key}: ${desc}`).join('\n')}\n---\n`
      : ''
    
    const content = Object.keys(variables).map(varName => 
      `{{ ${varName} }}`
    ).join(' ')
    
    return `${frontmatter}# Test Template\n\nGenerated: {{ timestamp }}\nVariables: ${content}`
  }

  static generateLargeDataset(size: number): Array<Record<string, unknown>> {
    const items = []
    for (let i = 0; i < size; i++) {
      items.push({
        id: i,
        name: `Item ${String(i).padStart(4, '0')}`,
        value: (i * 37) % 1000, // Deterministic values
        category: ['A', 'B', 'C'][i % 3],
        timestamp: '2024-01-01T00:00:00.000Z',
        hash: crypto.createHash('md5').update(`item-${i}`).digest('hex').substring(0, 8)
      })
    }
    return items
  }

  static generateBinaryData(size: number, seed: string = 'binary'): Buffer {
    const hash = crypto.createHash('md5').update(seed).digest('hex')
    const data = Buffer.alloc(size)
    
    for (let i = 0; i < size; i++) {
      data[i] = (hash.charCodeAt(i % hash.length) + i) % 256
    }
    
    return data
  }
}

/**
 * Hash and Comparison Utilities
 */
export class HashUtils {
  static async calculateFileHash(filePath: string, algorithm: string = 'sha256'): Promise<string> {
    const content = await fs.readFile(filePath)
    return crypto.createHash(algorithm).update(content).digest('hex')
  }

  static calculateContentHash(content: string | Buffer, algorithm: string = 'sha256'): string {
    return crypto.createHash(algorithm).update(content).digest('hex')
  }

  static async verifyFileIntegrity(filePath: string, expectedHash: string, algorithm: string = 'sha256'): Promise<{
    valid: boolean
    actualHash: string
    expectedHash: string
  }> {
    const actualHash = await this.calculateFileHash(filePath, algorithm)
    return {
      valid: actualHash === expectedHash,
      actualHash,
      expectedHash
    }
  }

  static compareHashes(hash1: string, hash2: string): {
    identical: boolean
    hammingDistance: number
    similarity: number
  } {
    const identical = hash1 === hash2
    
    if (hash1.length !== hash2.length) {
      return { identical: false, hammingDistance: -1, similarity: 0 }
    }
    
    let hammingDistance = 0
    for (let i = 0; i < hash1.length; i++) {
      if (hash1[i] !== hash2[i]) {
        hammingDistance++
      }
    }
    
    const similarity = 1 - (hammingDistance / hash1.length)
    
    return { identical, hammingDistance, similarity }
  }

  static generateHashChain(inputs: string[]): {
    hashes: string[]
    chainHash: string
    merkleRoot?: string
  } {
    const hashes = inputs.map(input => this.calculateContentHash(input))
    const chainContent = hashes.join('')
    const chainHash = this.calculateContentHash(chainContent)
    
    // Simple Merkle tree root calculation
    let merkleRoot: string | undefined
    if (hashes.length > 1) {
      let currentLevel = [...hashes]
      while (currentLevel.length > 1) {
        const nextLevel: string[] = []
        for (let i = 0; i < currentLevel.length; i += 2) {
          const left = currentLevel[i]
          const right = currentLevel[i + 1] || left // Duplicate last if odd
          nextLevel.push(this.calculateContentHash(left + right))
        }
        currentLevel = nextLevel
      }
      merkleRoot = currentLevel[0]
    }
    
    return { hashes, chainHash, merkleRoot }
  }
}

/**
 * Performance Testing Utilities
 */
export class PerformanceUtils {
  static async measureExecutionTime<T>(
    operation: () => Promise<T>,
    iterations: number = 1
  ): Promise<{
    result: T
    averageTime: number
    totalTime: number
    minTime: number
    maxTime: number
    iterations: number
  }> {
    const times: number[] = []
    let lastResult: T
    
    for (let i = 0; i < iterations; i++) {
      const start = performance.now()
      lastResult = await operation()
      const end = performance.now()
      times.push(end - start)
    }
    
    const totalTime = times.reduce((sum, time) => sum + time, 0)
    const averageTime = totalTime / iterations
    const minTime = Math.min(...times)
    const maxTime = Math.max(...times)
    
    return {
      result: lastResult!,
      averageTime,
      totalTime,
      minTime,
      maxTime,
      iterations
    }
  }

  static async measureMemoryUsage<T>(
    operation: () => Promise<T>
  ): Promise<{
    result: T
    memoryBefore: NodeJS.MemoryUsage
    memoryAfter: NodeJS.MemoryUsage
    memoryDelta: {
      heapUsed: number
      heapTotal: number
      external: number
    }
  }> {
    // Force garbage collection if available
    if (global.gc) {
      global.gc()
    }
    
    const memoryBefore = process.memoryUsage()
    const result = await operation()
    const memoryAfter = process.memoryUsage()
    
    const memoryDelta = {
      heapUsed: memoryAfter.heapUsed - memoryBefore.heapUsed,
      heapTotal: memoryAfter.heapTotal - memoryBefore.heapTotal,
      external: memoryAfter.external - memoryBefore.external
    }
    
    return {
      result,
      memoryBefore,
      memoryAfter,
      memoryDelta
    }
  }

  static createPerformanceBenchmark(name: string) {
    const metrics = {
      operations: 0,
      totalTime: 0,
      errors: 0,
      startTime: 0
    }
    
    return {
      start() {
        metrics.startTime = performance.now()
        return this
      },
      
      async measure<T>(operation: () => Promise<T>): Promise<T> {
        const opStart = performance.now()
        try {
          const result = await operation()
          const opEnd = performance.now()
          
          metrics.operations++
          metrics.totalTime += (opEnd - opStart)
          
          return result
        } catch (error) {
          metrics.errors++
          throw error
        }
      },
      
      getStats() {
        const elapsed = performance.now() - metrics.startTime
        return {
          name,
          operations: metrics.operations,
          totalTime: metrics.totalTime,
          averageTime: metrics.operations > 0 ? metrics.totalTime / metrics.operations : 0,
          operationsPerSecond: metrics.operations > 0 ? (metrics.operations / elapsed) * 1000 : 0,
          errors: metrics.errors,
          errorRate: metrics.operations > 0 ? metrics.errors / metrics.operations : 0
        }
      }
    }
  }
}

/**
 * Validation and Assertion Utilities
 */
export class ValidationUtils {
  static validateDeterministicOutput(outputs: string[]): {
    identical: boolean
    inconsistencies: string[]
    firstDifferenceAt?: number
  } {
    if (outputs.length < 2) {
      return { identical: true, inconsistencies: [] }
    }
    
    const firstOutput = outputs[0]
    const inconsistencies: string[] = []
    let firstDifferenceAt: number | undefined
    
    for (let i = 1; i < outputs.length; i++) {
      if (outputs[i] !== firstOutput) {
        inconsistencies.push(`Output ${i} differs from baseline`)
        if (firstDifferenceAt === undefined) {
          // Find first character difference
          for (let j = 0; j < Math.min(firstOutput.length, outputs[i].length); j++) {
            if (firstOutput[j] !== outputs[i][j]) {
              firstDifferenceAt = j
              break
            }
          }
          if (firstDifferenceAt === undefined) {
            firstDifferenceAt = Math.min(firstOutput.length, outputs[i].length)
          }
        }
      }
    }
    
    return {
      identical: inconsistencies.length === 0,
      inconsistencies,
      firstDifferenceAt
    }
  }

  static validateTimestamp(timestamp: string, expectedFormat: 'iso' | 'deterministic' = 'iso'): {
    valid: boolean
    format: string
    isDeterministic: boolean
    error?: string
  } {
    if (expectedFormat === 'deterministic' && timestamp === '2024-01-01T00:00:00.000Z') {
      return {
        valid: true,
        format: 'deterministic',
        isDeterministic: true
      }
    }
    
    const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
    const isValidISO = isoRegex.test(timestamp)
    
    if (!isValidISO) {
      return {
        valid: false,
        format: 'unknown',
        isDeterministic: false,
        error: 'Invalid ISO 8601 format'
      }
    }
    
    const isDeterministic = timestamp === '2024-01-01T00:00:00.000Z'
    
    return {
      valid: true,
      format: 'iso',
      isDeterministic
    }
  }

  static validateContentStructure(content: string, expectedPatterns: Array<{
    pattern: string | RegExp
    required: boolean
    description: string
  }>): {
    valid: boolean
    matches: Array<{ pattern: string; matched: boolean; description: string }>
    missingRequired: string[]
  } {
    const matches: Array<{ pattern: string; matched: boolean; description: string }> = []
    const missingRequired: string[] = []
    
    expectedPatterns.forEach(({ pattern, required, description }) => {
      const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern
      const matched = regex.test(content)
      
      matches.push({
        pattern: pattern.toString(),
        matched,
        description
      })
      
      if (required && !matched) {
        missingRequired.push(description)
      }
    })
    
    return {
      valid: missingRequired.length === 0,
      matches,
      missingRequired
    }
  }

  static validateFileFormat(filePath: string, expectedFormats: string[]): {
    valid: boolean
    detectedFormat: string
    expectedFormats: string[]
  } {
    const extension = path.extname(filePath).toLowerCase().substring(1)
    const detectedFormat = extension || 'unknown'
    const valid = expectedFormats.includes(detectedFormat)
    
    return {
      valid,
      detectedFormat,
      expectedFormats
    }
  }
}

/**
 * Mock and Stub Utilities
 */
export class MockUtils {
  static createMockKgenCore() {
    return {
      generate: jest.fn(),
      validate: jest.fn(),
      createAttestation: jest.fn()
    }
  }

  static createMockTemplateEngine() {
    return {
      render: jest.fn(),
      analyzeTemplate: jest.fn(),
      getStats: jest.fn()
    }
  }

  static createMockFileSystem() {
    const files = new Map<string, string>()
    
    return {
      files,
      async writeFile(path: string, content: string) {
        files.set(path, content)
      },
      async readFile(path: string): Promise<string> {
        const content = files.get(path)
        if (content === undefined) {
          throw new Error(`ENOENT: no such file or directory, open '${path}'`)
        }
        return content
      },
      async exists(path: string): Promise<boolean> {
        return files.has(path)
      },
      clear() {
        files.clear()
      }
    }
  }

  static withTemporaryEnvironmentVariable<T>(
    name: string,
    value: string,
    operation: () => T | Promise<T>
  ): T | Promise<T> {
    const originalValue = process.env[name]
    process.env[name] = value
    
    try {
      const result = operation()
      
      if (result instanceof Promise) {
        return result.finally(() => {
          if (originalValue !== undefined) {
            process.env[name] = originalValue
          } else {
            delete process.env[name]
          }
        })
      } else {
        if (originalValue !== undefined) {
          process.env[name] = originalValue
        } else {
          delete process.env[name]
        }
        return result
      }
    } catch (error) {
      if (originalValue !== undefined) {
        process.env[name] = originalValue
      } else {
        delete process.env[name]
      }
      throw error
    }
  }
}

/**
 * Test Fixtures and Sample Data
 */
export const TestFixtures = {
  /**
   * Sample templates for various testing scenarios
   */
  TEMPLATES: {
    SIMPLE_MARKDOWN: `---\nname: Simple Template\nvariables:\n  title: Document title\n  content: Main content\n---\n# {{ title }}\n\n{{ content }}\n\nGenerated: {{ timestamp }}`,
    
    DETERMINISTIC_JSON: `{\n  "name": "{{ name }}",\n  "version": "{{ version }}",\n  "timestamp": "{{ timestamp }}",\n  "hash": "{{ (name + version) | hash }}"\n}`,
    
    OFFICE_DOCUMENT: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">\n  <w:body>\n    <w:p><w:r><w:t>{{ title }}</w:t></w:r></w:p>\n    <w:p><w:r><w:t>{{ content }}</w:t></w:r></w:p>\n  </w:body>\n</w:document>`,
    
    LATEX_DOCUMENT: `\\documentclass{article}\n\\title{{ "{" }}{{ title }}{{ "}" }}\n\\author{{ "{" }}{{ author }}{{ "}" }}\n\\date{{ "{" }}{{ timestamp | formatDate }}{{ "}" }}\n\\begin{document}\n\\maketitle\n{{ content }}\n\\end{document}`,
    
    COMPLEX_TEMPLATE: `---\nname: Complex Template\nvariables:\n  data: Complex data structure\n  config: Configuration object\n---\n# {{ data.title }}\n\n{% for section in data.sections %}\n## {{ section.title }}\n{{ section.content }}\n{% endfor %}\n\n## Configuration\n{% for key, value in config %}\n- {{ key }}: {{ value }}\n{% endfor %}\n\nGenerated: {{ timestamp }}\nChecksum: {{ data | string | hash | shortHash(12) }}`
  },
  
  /**
   * Sample knowledge graphs
   */
  ONTOLOGIES: {
    SIMPLE_PERSON: `@prefix : <http://example.org/> .\n@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .\n@prefix owl: <http://www.w3.org/2002/07/owl#> .\n\n:Person a owl:Class ;\n    rdfs:label "Person" .\n\n:hasName a owl:DatatypeProperty ;\n    rdfs:domain :Person ;\n    rdfs:range <http://www.w3.org/2001/XMLSchema#string> .`,
    
    SOFTWARE_PROJECT: `@prefix proj: <http://example.org/project/> .\n@prefix dc: <http://purl.org/dc/terms/> .\n\nproj:SoftwareProject a proj:Project ;\n    dc:title "KGEN" ;\n    dc:description "Knowledge Graph Enhanced Code Generation" ;\n    proj:version "1.0.0" ;\n    dc:creator "KGEN Team" .`,
    
    API_SPECIFICATION: `@prefix api: <http://example.org/api/> .\n@prefix http: <http://www.w3.org/2011/http#> .\n\napi:getUserEndpoint a api:Endpoint ;\n    http:methodName "GET" ;\n    api:path "/users/{id}" ;\n    api:returns api:User .\n\napi:User a api:ResourceType ;\n    api:hasProperty api:id, api:name, api:email .`
  },
  
  /**
   * Sample test data
   */
  DATA: {
    SIMPLE_USER: {
      id: 1,
      name: 'John Doe',
      email: 'john@example.com',
      created: '2024-01-01T00:00:00.000Z'
    },
    
    PROJECT_CONFIG: {
      name: 'kgen-test',
      version: '1.0.0',
      description: 'Test project for KGEN',
      author: 'Test Suite',
      license: 'MIT',
      dependencies: {
        'test-lib': '^1.0.0'
      }
    },
    
    LARGE_DATASET: TestDataGenerator.generateLargeDataset(1000)
  }
}

/**
 * Export all utilities for easy importing
 */
export {
  TestEnvironment,
  TestDataGenerator,
  HashUtils,
  PerformanceUtils,
  ValidationUtils,
  MockUtils
}

/**
 * Common test assertion helpers
 */
export const testAssertions = {
  /**
   * Assert that content is deterministic (contains static timestamp)
   */
  assertDeterministic(content: string, message?: string) {
    const isDeterministic = content.includes('2024-01-01T00:00:00.000Z')
    if (!isDeterministic) {
      throw new Error(message || 'Content is not deterministic - missing static timestamp')
    }
  },
  
  /**
   * Assert that hash is valid SHA-256
   */
  assertValidHash(hash: string, message?: string) {
    const isValidHash = /^[a-f0-9]{64}$/.test(hash)
    if (!isValidHash) {
      throw new Error(message || `Invalid SHA-256 hash format: ${hash}`)
    }
  },
  
  /**
   * Assert that file exists and has expected properties
   */
  async assertFileExists(filePath: string, expectedSize?: number) {
    try {
      const stats = await fs.stat(filePath)
      if (expectedSize !== undefined && stats.size !== expectedSize) {
        throw new Error(`File size mismatch: expected ${expectedSize}, got ${stats.size}`)
      }
    } catch (error) {
      throw new Error(`File does not exist or is not accessible: ${filePath}`)
    }
  },
  
  /**
   * Assert that drift score is within expected range
   */
  assertDriftScore(score: number, min: number, max: number, message?: string) {
    if (score < min || score > max) {
      throw new Error(message || `Drift score ${score} is not within range [${min}, ${max}]`)
    }
  }
}