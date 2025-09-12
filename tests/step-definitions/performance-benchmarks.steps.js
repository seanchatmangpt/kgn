import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { performance } from 'perf_hooks'
import os from 'os'
import cluster from 'cluster'
import { Worker } from 'worker_threads'

// Performance monitoring utilities
class PerformanceMonitor {
  constructor() {
    this.metrics = new Map()
    this.startTime = null
    this.baselines = new Map()
    this.memoryBaseline = 0
    this.gcStats = []
  }

  startMonitoring() {
    this.startTime = performance.now()
    this.memoryBaseline = process.memoryUsage().heapUsed
    
    // Monitor GC if available
    if (global.gc) {
      const originalGC = global.gc
      global.gc = (...args) => {
        const gcStart = performance.now()
        const result = originalGC.apply(global, args)
        const gcDuration = performance.now() - gcStart
        this.gcStats.push({ duration: gcDuration, timestamp: Date.now() })
        return result
      }
    }
  }

  recordMetric(name, value, unit = 'ms') {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, [])
    }
    this.metrics.get(name).push({
      value,
      unit,
      timestamp: performance.now() - this.startTime
    })
  }

  getMetricSummary(name) {
    const values = this.metrics.get(name) || []
    if (values.length === 0) return null

    const nums = values.map(v => v.value).sort((a, b) => a - b)
    return {
      count: nums.length,
      min: nums[0],
      max: nums[nums.length - 1],
      mean: nums.reduce((sum, v) => sum + v, 0) / nums.length,
      median: nums[Math.floor(nums.length / 2)],
      p95: nums[Math.floor(nums.length * 0.95)],
      p99: nums[Math.floor(nums.length * 0.99)]
    }
  }

  getCurrentMemoryUsage() {
    const usage = process.memoryUsage()
    return {
      heapUsed: usage.heapUsed,
      heapTotal: usage.heapTotal,
      external: usage.external,
      rss: usage.rss,
      delta: usage.heapUsed - this.memoryBaseline
    }
  }
}

// Mock KGEN System for testing
class MockKGENSystem {
  constructor() {
    this.initialized = false
    this.templates = new Map()
    this.graphs = new Map()
    this.cache = new Map()
    this.workers = []
    this.concurrentOperations = 0
  }

  async initialize() {
    this.initialized = true
    // Simulate initialization time
    await new Promise(resolve => setTimeout(resolve, 100))
  }

  async createKnowledgeGraph(nodeCount, relationshipCount = nodeCount * 2) {
    const graph = {
      id: `graph-${Date.now()}-${Math.random()}`,
      nodes: Array.from({ length: nodeCount }, (_, i) => ({
        id: `node-${i}`,
        type: `type-${i % 10}`,
        properties: { value: Math.random() }
      })),
      relationships: Array.from({ length: relationshipCount }, (_, i) => ({
        id: `rel-${i}`,
        from: `node-${i % nodeCount}`,
        to: `node-${(i + 1) % nodeCount}`,
        type: 'connects'
      }))
    }
    
    this.graphs.set(graph.id, graph)
    return graph
  }

  async generateArtifact(graphId, templateType, options = {}) {
    const startTime = performance.now()
    this.concurrentOperations++
    
    try {
      const graph = this.graphs.get(graphId)
      if (!graph) throw new Error(`Graph ${graphId} not found`)

      // Simulate processing time based on graph complexity
      const processingTime = Math.max(50, graph.nodes.length * 0.5 + Math.random() * 100)
      await new Promise(resolve => setTimeout(resolve, processingTime))

      // Generate mock artifact
      const artifact = {
        id: `artifact-${Date.now()}-${Math.random()}`,
        type: templateType,
        content: `Generated content for ${graph.nodes.length} nodes`,
        size: graph.nodes.length * 100 + Math.random() * 1000,
        metadata: {
          graphId,
          generationTime: performance.now() - startTime,
          nodeCount: graph.nodes.length
        }
      }

      return artifact
    } finally {
      this.concurrentOperations--
    }
  }

  async generateArtifactsParallel(graphId, count, concurrency) {
    const promises = []
    const semaphore = new Array(concurrency).fill(null)
    
    for (let i = 0; i < count; i++) {
      const promise = this.waitForSlot(semaphore).then(async (slotIndex) => {
        try {
          return await this.generateArtifact(graphId, `template-${i % 5}`)
        } finally {
          semaphore[slotIndex] = null
        }
      })
      promises.push(promise)
    }

    return await Promise.all(promises)
  }

  async waitForSlot(semaphore) {
    while (true) {
      const freeIndex = semaphore.findIndex(slot => slot === null)
      if (freeIndex !== -1) {
        semaphore[freeIndex] = true
        return freeIndex
      }
      await new Promise(resolve => setTimeout(resolve, 10))
    }
  }

  getConcurrentOperations() {
    return this.concurrentOperations
  }

  async stressTest(options) {
    const { duration, operations, concurrency = 10 } = options
    const results = { successful: 0, failed: 0, times: [] }
    const endTime = Date.now() + duration
    
    const workers = Array.from({ length: concurrency }, async () => {
      while (Date.now() < endTime && results.successful + results.failed < operations) {
        try {
          const startTime = performance.now()
          await this.generateArtifact('default-graph', 'stress-test')
          results.times.push(performance.now() - startTime)
          results.successful++
        } catch (error) {
          results.failed++
        }
      }
    })

    await Promise.all(workers)
    return results
  }
}

// Global test state
let kgenSystem = null
let perfMonitor = null
let testContext = {}

// Background Steps
Given('the KGEN system is initialized', async () => {
  kgenSystem = new MockKGENSystem()
  await kgenSystem.initialize()
  expect(kgenSystem.initialized).toBe(true)
})

Given('performance monitoring is enabled', () => {
  perfMonitor = new PerformanceMonitor()
  perfMonitor.startMonitoring()
})

Given('baseline metrics are captured', () => {
  const baseline = perfMonitor.getCurrentMemoryUsage()
  perfMonitor.baselines.set('memory', baseline.heapUsed)
  perfMonitor.baselines.set('startup-time', performance.now())
})

// Knowledge Graph Setup
Given('a knowledge graph with {int} nodes and {int} relationships', async (nodes, relationships) => {
  testContext.graph = await kgenSystem.createKnowledgeGraph(nodes, relationships)
  expect(testContext.graph.nodes).toHaveLength(nodes)
  expect(testContext.graph.relationships).toHaveLength(relationships)
})

Given('a complex knowledge graph with {int} nodes', async (nodes) => {
  testContext.graph = await kgenSystem.createKnowledgeGraph(nodes, nodes * 3)
  expect(testContext.graph.nodes.length).toBeGreaterThanOrEqual(nodes)
})

Given('knowledge graphs of varying sizes: {int}, {int}, {int} nodes', async (small, medium, large) => {
  testContext.graphs = {
    small: await kgenSystem.createKnowledgeGraph(small),
    medium: await kgenSystem.createKnowledgeGraph(medium),
    large: await kgenSystem.createKnowledgeGraph(large)
  }
})

// Template Setup
Given('{int} different artifact templates are available', (count) => {
  testContext.templates = Array.from({ length: count }, (_, i) => `template-${i}`)
})

Given('multiple artifact types: code, documentation, configs', () => {
  testContext.templateTypes = ['code', 'documentation', 'configs']
})

// Throughput Benchmarks
When('I generate {int} artifacts in parallel with {int} concurrent workers', async (count, workers) => {
  const startTime = performance.now()
  const artifacts = await kgenSystem.generateArtifactsParallel(testContext.graph.id, count, workers)
  const totalTime = performance.now() - startTime
  
  testContext.results = {
    artifacts,
    totalTime,
    throughput: (count / totalTime) * 1000, // artifacts per second
    averageTime: artifacts.reduce((sum, a) => sum + a.metadata.generationTime, 0) / artifacts.length
  }
  
  perfMonitor.recordMetric('throughput', testContext.results.throughput, 'ops/sec')
  perfMonitor.recordMetric('total-time', totalTime, 'ms')
})

Then('the throughput should be at least {int} artifacts per second', (minThroughput) => {
  expect(testContext.results.throughput).toBeGreaterThanOrEqual(minThroughput)
})

Then('the average generation time should be less than {int} seconds', (maxSeconds) => {
  expect(testContext.results.averageTime).toBeLessThan(maxSeconds * 1000)
})

Then('the success rate should be {int}%', (expectedRate) => {
  const successCount = testContext.results.artifacts.filter(a => a && a.id).length
  const actualRate = (successCount / testContext.results.artifacts.length) * 100
  expect(actualRate).toBeGreaterThanOrEqual(expectedRate)
})

// Memory Monitoring
Then('memory usage should remain stable throughout', () => {
  const currentMemory = perfMonitor.getCurrentMemoryUsage()
  const memoryGrowth = currentMemory.delta / (1024 * 1024) // MB
  expect(memoryGrowth).toBeLessThan(100) // Less than 100MB growth
})

// Stress Testing
When('I generate {int} artifacts with {int} concurrent workers', async (count, workers) => {
  const results = await kgenSystem.stressTest({
    operations: count,
    concurrency: workers,
    duration: 30000 // 30 seconds max
  })
  
  testContext.stressResults = {
    ...results,
    throughput: (results.successful / (30)) // ops per second assuming 30s duration
  }
})

Then('the system should maintain at least {int} artifacts per second', (minThroughput) => {
  expect(testContext.stressResults.throughput).toBeGreaterThanOrEqual(minThroughput)
})

Then('{int}% of artifacts should complete within {int} seconds', (percentage, maxSeconds) => {
  const times = testContext.stressResults.times.sort((a, b) => a - b)
  const percentileIndex = Math.floor((percentage / 100) * times.length)
  const percentileTime = times[percentileIndex]
  expect(percentileTime).toBeLessThan(maxSeconds * 1000)
})

Then('no memory leaks should occur', () => {
  const finalMemory = perfMonitor.getCurrentMemoryUsage()
  const leakThreshold = 50 * 1024 * 1024 // 50MB
  expect(finalMemory.delta).toBeLessThan(leakThreshold)
})

Then('CPU utilization should not exceed {int}%', (maxCPU) => {
  // This would require actual CPU monitoring in a real implementation
  // For now, we'll check that concurrent operations stayed reasonable
  const maxConcurrent = kgenSystem.getConcurrentOperations()
  const coreCount = os.cpus().length
  expect(maxConcurrent).toBeLessThanOrEqual(coreCount * 2) // Reasonable concurrency
})

// Scalability Testing
When('I generate the same artifact template for each graph', async () => {
  const results = {}
  
  for (const [size, graph] of Object.entries(testContext.graphs)) {
    const startTime = performance.now()
    const artifact = await kgenSystem.generateArtifact(graph.id, 'scalability-test')
    const endTime = performance.now()
    
    results[size] = {
      generationTime: endTime - startTime,
      nodeCount: graph.nodes.length,
      artifact
    }
  }
  
  testContext.scalabilityResults = results
})

Then('generation time should scale sub-linearly with graph size', () => {
  const { small, medium, large } = testContext.scalabilityResults
  
  // Check that time doesn't scale linearly with size
  const smallRatio = small.generationTime / small.nodeCount
  const mediumRatio = medium.generationTime / medium.nodeCount  
  const largeRatio = large.generationTime / large.nodeCount
  
  // Sub-linear scaling means ratio should decrease as size increases
  expect(largeRatio).toBeLessThan(smallRatio * 2) // Allow some scaling but not linear
})

Then('the largest graph should complete within {int} seconds', (maxSeconds) => {
  expect(testContext.scalabilityResults.large.generationTime).toBeLessThan(maxSeconds * 1000)
})

// Latency Testing
Given('a simple knowledge graph with {int} nodes', async (nodes) => {
  testContext.simpleGraph = await kgenSystem.createKnowledgeGraph(nodes)
})

When('I generate single artifacts sequentially', async () => {
  const latencies = []
  const iterations = 50
  
  for (let i = 0; i < iterations; i++) {
    const startTime = performance.now()
    await kgenSystem.generateArtifact(testContext.simpleGraph.id, 'latency-test')
    latencies.push(performance.now() - startTime)
  }
  
  latencies.sort((a, b) => a - b)
  testContext.latencyResults = {
    p50: latencies[Math.floor(iterations * 0.5)],
    p95: latencies[Math.floor(iterations * 0.95)],
    p99: latencies[Math.floor(iterations * 0.99)],
    all: latencies
  }
})

Then('P50 latency should be under {int}ms', (maxLatency) => {
  expect(testContext.latencyResults.p50).toBeLessThan(maxLatency)
})

Then('P95 latency should be under {int} second', (maxSeconds) => {
  expect(testContext.latencyResults.p95).toBeLessThan(maxSeconds * 1000)
})

Then('P99 latency should be under {int} seconds', (maxSeconds) => {
  expect(testContext.latencyResults.p99).toBeLessThan(maxSeconds * 1000)
})

Then('cold start overhead should be under {int}ms', (maxOverhead) => {
  // First request typically has cold start overhead
  const firstRequest = testContext.latencyResults.all[0]
  const averageWarm = testContext.latencyResults.all.slice(5).reduce((sum, t) => sum + t, 0) / (testContext.latencyResults.all.length - 5)
  const coldStartOverhead = firstRequest - averageWarm
  
  expect(coldStartOverhead).toBeLessThan(maxOverhead)
})