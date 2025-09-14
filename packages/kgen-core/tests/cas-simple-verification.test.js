/**
 * Simple verification test for CAS system
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { ImmutableCAS } from '../src/cas/storage.js'
import { AppendOnlyLog } from '../src/cas/append-only-log.js'
import { ConcurrencyHandler } from '../src/cas/concurrency-handler.js'

describe('Immutable CAS System Verification', () => {
  let cas = null
  let testDir = null

  beforeAll(async () => {
    testDir = join(process.cwd(), 'test-cas-verification')

    // Clean up any existing test directory
    try {
      await fs.rm(testDir, { recursive: true, force: true })
    } catch {}

    cas = new ImmutableCAS({
      storageDir: join(testDir, 'storage'),
      logDir: join(testDir, 'logs')
    })

    await cas.init()
  })

  afterAll(async () => {
    if (cas) {
      await cas.shutdown()
    }

    // Clean up test directory
    try {
      await fs.rm(testDir, { recursive: true, force: true })
    } catch {}
  })

  it('should initialize CAS system', () => {
    expect(cas.initialized).toBe(true)
  })

  it('should store content immutably', async () => {
    const content = 'Hello, immutable world!'
    const result = await cas.store('test-key', content)

    expect(result.hash).toBeDefined()
    expect(result.hash).toMatch(/^[a-f0-9]{64}$/) // SHA-256 hash
    expect(result.existed).toBe(false) // First time storing
  })

  it('should retrieve content by key', async () => {
    const content = 'Test content for retrieval'
    await cas.store('retrieve-test', content)

    const retrieved = await cas.retrieve('retrieve-test')
    expect(retrieved).toBeDefined()
    expect(retrieved.content).toBe(content)
    expect(retrieved.hash).toBeDefined()
  })

  it('should deduplicate identical content', async () => {
    const content = 'Shared content'

    const result1 = await cas.store('copy-1', content)
    const result2 = await cas.store('copy-2', content)

    expect(result1.hash).toBe(result2.hash)
    expect(result1.existed).toBe(false) // First copy
    expect(result2.existed).toBe(true)  // Deduplicated
  })

  it('should generate diffs as immutable artifacts', async () => {
    const content1 = 'Version 1 content'
    const content2 = 'Version 2 content'

    const result1 = await cas.store('v1', content1)
    const result2 = await cas.store('v2', content2)

    const diffResult = await cas.generateDiff(result1.hash, result2.hash)

    expect(diffResult.diffHash).toBeDefined()
    expect(diffResult.diffHash).not.toBe(result1.hash)
    expect(diffResult.diffHash).not.toBe(result2.hash)
    expect(diffResult.size).toBeGreaterThan(0)

    // Verify diff exists as first-class artifact
    const diffExists = await cas.has(diffResult.diffHash)
    expect(diffExists).toBe(true)
  })

  it('should maintain content integrity', async () => {
    cas.options.enableIntegrityChecks = true

    const content = 'Content for integrity check'
    const result = await cas.store('integrity-test', content)

    const retrieved = await cas.retrieve('integrity-test')
    expect(retrieved.content).toBe(content)
    expect(retrieved.hash).toBe(result.hash)
  })

  it('should provide accurate statistics', async () => {
    const stats = await cas.getStats()

    expect(stats.totalChunks).toBeGreaterThan(0)
    expect(stats.totalSize).toBeGreaterThan(0)
    expect(stats.totalWrites).toBeGreaterThan(0)
    expect(stats.uptime).toBeGreaterThan(0)
  })
})

describe('Append-Only Log Verification', () => {
  let log = null
  let testDir = null

  beforeAll(async () => {
    testDir = join(process.cwd(), 'test-log-verification')

    try {
      await fs.rm(testDir, { recursive: true, force: true })
    } catch {}

    log = new AppendOnlyLog({
      logDir: testDir
    })

    await log.init()
  })

  afterAll(async () => {
    if (log) {
      await log.shutdown()
    }

    try {
      await fs.rm(testDir, { recursive: true, force: true })
    } catch {}
  })

  it('should initialize log system', () => {
    expect(log.initialized).toBe(true)
  })

  it('should append log entries', async () => {
    const result = await log.append({
      level: 'info',
      operation: 'test',
      message: 'Test log entry'
    })

    expect(result.sequenceId).toBeGreaterThan(0)
    expect(result.timestamp).toBeGreaterThan(0)
  })

  it('should provide log statistics', async () => {
    const stats = await log.getStats()

    expect(stats.totalEntries).toBeGreaterThan(0)
    expect(stats.uptime).toBeGreaterThan(0)
  })
})

describe('Concurrency Handler Verification', () => {
  let handler = null

  beforeAll(() => {
    handler = new ConcurrencyHandler({
      maxConcurrentOps: 3
    })
  })

  it('should handle concurrent operations', async () => {
    const operations = Array.from({ length: 5 }, (_, i) =>
      async () => {
        await new Promise(resolve => setTimeout(resolve, 10))
        return `result-${i}`
      }
    )

    const results = await Promise.all(
      operations.map(op => handler.execute(op))
    )

    expect(results).toHaveLength(5)
    results.forEach((result, i) => {
      expect(result).toBe(`result-${i}`)
    })
  })

  it('should provide concurrency metrics', () => {
    const metrics = handler.getMetrics()

    expect(metrics.totalOperations).toBeGreaterThan(0)
    expect(metrics.completedOperations).toBeGreaterThan(0)
    expect(metrics.uptime).toBeGreaterThan(0)
  })
})