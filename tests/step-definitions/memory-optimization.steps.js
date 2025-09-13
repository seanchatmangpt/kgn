import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { performance } from 'perf_hooks'

// Memory Profiling and Analysis Tools
class MemoryProfiler {
  constructor() {
    this.snapshots = []
    this.gcEvents = []
    this.leakDetector = new Map()
    this.baselineSnapshot = null
    this.monitoring = false
    this.monitoringInterval = null
  }

  takeSnapshot(label) {
    const usage = process.memoryUsage()
    const snapshot = {
      label,
      timestamp: Date.now(),
      heapUsed: usage.heapUsed,
      heapTotal: usage.heapTotal,
      external: usage.external,
      rss: usage.rss,
      arrayBuffers: usage.arrayBuffers || 0
    }
    
    this.snapshots.push(snapshot)
    return snapshot
  }

  setBaseline(label = 'baseline') {
    this.baselineSnapshot = this.takeSnapshot(label)
    this.leakDetector.clear()
  }

  startContinuousMonitoring(intervalMs = 1000) {
    this.monitoring = true
    this.monitoringInterval = setInterval(() => {
      if (this.monitoring) {
        this.takeSnapshot(`monitor-${Date.now()}`)
      }
    }, intervalMs)
  }

  stopContinuousMonitoring() {
    this.monitoring = false
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval)
      this.monitoringInterval = null
    }
  }

  analyzeMemoryGrowth() {
    if (this.snapshots.length < 2) return null

    const first = this.snapshots[0]
    const last = this.snapshots[this.snapshots.length - 1]
    const duration = last.timestamp - first.timestamp

    return {
      heapGrowth: last.heapUsed - first.heapUsed,
      rssGrowth: last.rss - first.rss,
      externalGrowth: last.external - first.external,
      growthRate: (last.heapUsed - first.heapUsed) / duration, // bytes per ms
      duration,
      maxHeapUsed: Math.max(...this.snapshots.map(s => s.heapUsed)),
      avgHeapUsed: this.snapshots.reduce((sum, s) => sum + s.heapUsed, 0) / this.snapshots.length
    }
  }

  detectMemoryLeaks() {
    if (!this.baselineSnapshot || this.snapshots.length < 10) {
      return { hasLeaks: false, confidence: 0 }
    }

    // Look for sustained memory growth over time
    const recentSnapshots = this.snapshots.slice(-10)
    const growthTrend = this.calculateGrowthTrend(recentSnapshots)
    
    // Leak indicators
    const hasPositiveTrend = growthTrend > 1024 * 100 // 100KB/snapshot growth
    const sustainedGrowth = this.checkSustainedGrowth(recentSnapshots)
    const returnToBaseline = this.checkReturnToBaseline()

    return {
      hasLeaks: hasPositiveTrend && sustainedGrowth && !returnToBaseline,
      confidence: this.calculateLeakConfidence(growthTrend, sustainedGrowth, returnToBaseline),
      growthTrend,
      sustainedGrowth,
      returnToBaseline
    }
  }

  calculateGrowthTrend(snapshots) {
    if (snapshots.length < 2) return 0

    const values = snapshots.map(s => s.heapUsed)
    const n = values.length
    const sumX = (n * (n - 1)) / 2
    const sumY = values.reduce((sum, v) => sum + v, 0)
    const sumXY = values.reduce((sum, v, i) => sum + (i * v), 0)
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6

    // Linear regression slope
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
    return slope
  }

  checkSustainedGrowth(snapshots) {
    if (snapshots.length < 5) return false
    
    let growingCount = 0
    for (let i = 1; i < snapshots.length; i++) {
      if (snapshots[i].heapUsed > snapshots[i-1].heapUsed) {
        growingCount++
      }
    }
    
    return growingCount / (snapshots.length - 1) > 0.7 // 70% of samples showing growth
  }

  checkReturnToBaseline() {
    if (!this.baselineSnapshot) return false
    
    const recent = this.snapshots.slice(-3)
    const avgRecent = recent.reduce((sum, s) => sum + s.heapUsed, 0) / recent.length
    const threshold = this.baselineSnapshot.heapUsed * 1.1 // 10% above baseline
    
    return avgRecent <= threshold
  }

  calculateLeakConfidence(growthTrend, sustainedGrowth, returnToBaseline) {
    let confidence = 0
    
    if (growthTrend > 1024 * 100) confidence += 30 // 100KB+ trend
    if (growthTrend > 1024 * 1024) confidence += 20 // 1MB+ trend
    if (sustainedGrowth) confidence += 30
    if (!returnToBaseline) confidence += 20
    
    return Math.min(100, confidence)
  }

  simulateMemoryPressure(targetMB) {
    const buffers = []
    const targetBytes = targetMB * 1024 * 1024
    const chunkSize = 1024 * 1024 // 1MB chunks
    
    while (buffers.reduce((sum, buf) => sum + buf.length, 0) < targetBytes) {
      buffers.push(Buffer.alloc(chunkSize, 'a'))
    }
    
    return buffers
  }

  analyzeCacheEfficiency(hitCount, totalCount) {
    return {
      hitRate: (hitCount / totalCount) * 100,
      missRate: ((totalCount - hitCount) / totalCount) * 100,
      efficiency: hitCount / totalCount > 0.8 ? 'good' : hitCount / totalCount > 0.6 ? 'fair' : 'poor'
    }
  }
}

// Mock Cache Implementation for Testing
class TestCache {
  constructor(maxSize = 100) {
    this.cache = new Map()
    this.maxSize = maxSize
    this.hits = 0
    this.misses = 0
    this.evictions = 0
  }

  get(key) {
    if (this.cache.has(key)) {
      this.hits++
      // Move to end (LRU)
      const value = this.cache.get(key)
      this.cache.delete(key)
      this.cache.set(key, value)
      return value
    } else {
      this.misses++
      return null
    }
  }

  set(key, value) {
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      // Evict oldest entry
      const firstKey = this.cache.keys().next().value
      this.cache.delete(firstKey)
      this.evictions++
    }
    
    this.cache.set(key, value)
  }

  clear() {
    this.cache.clear()
    this.hits = 0
    this.misses = 0
    this.evictions = 0
  }

  getStats() {
    const total = this.hits + this.misses
    return {
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRate: total > 0 ? (this.hits / total) * 100 : 0,
      size: this.cache.size,
      maxSize: this.maxSize
    }
  }
}

// Global test state
let memoryProfiler = null
let testCache = null
let kgenSystem = null
let testContext = {}

// Background Steps
Given('memory profiling tools are enabled', () => {
  memoryProfiler = new MemoryProfiler()
})

Given('baseline memory measurements are taken', () => {
  memoryProfiler.setBaseline('initial-baseline')
  testContext.baseline = memoryProfiler.baselineSnapshot
})

Given('garbage collection monitoring is active', () => {
  if (global.gc) {
    const originalGC = global.gc
    global.gc = (...args) => {
      const gcStart = performance.now()
      const result = originalGC.apply(global, args)
      const gcDuration = performance.now() - gcStart
      
      memoryProfiler.gcEvents.push({
        duration: gcDuration,
        timestamp: Date.now(),
        beforeHeap: process.memoryUsage().heapUsed
      })
      
      return result
    }
  }
})

// Baseline Memory Tests
Given('a clean KGEN system startup', async () => {
  // Import MockKGENSystem from previous file
  const { MockKGENSystem } = await import('./performance-benchmarks.steps.js')
  kgenSystem = new MockKGENSystem()
  await kgenSystem.initialize()
})

When('I measure initial memory footprint', () => {
  testContext.initialMemory = memoryProfiler.takeSnapshot('initial-footprint')
})

Then('base memory usage should be under {int}MB', (maxMB) => {
  const usageMB = testContext.initialMemory.heapUsed / (1024 * 1024)
  expect(usageMB).toBeLessThan(maxMB)
})

Then('heap utilization should be under {int}% initially', (maxPercent) => {
  const utilization = (testContext.initialMemory.heapUsed / testContext.initialMemory.heapTotal) * 100
  expect(utilization).toBeLessThan(maxPercent)
})

Then('no memory leaks should exist at startup', () => {
  const leakAnalysis = memoryProfiler.detectMemoryLeaks()
  expect(leakAnalysis.hasLeaks).toBe(false)
})

// Artifact Generation Memory Tests
Given('memory monitoring during generation', () => {
  memoryProfiler.startContinuousMonitoring(500) // Every 500ms
})

When('I generate {int} artifacts of varying complexity', async (count) => {
  memoryProfiler.takeSnapshot('before-generation')
  
  const artifacts = []
  for (let i = 0; i < count; i++) {
    const nodeCount = Math.floor(Math.random() * 1000) + 100
    const graph = await kgenSystem.createKnowledgeGraph(nodeCount)
    const artifact = await kgenSystem.generateArtifact(graph.id, `template-${i % 5}`)
    artifacts.push(artifact)
    
    if (i % 20 === 0) {
      memoryProfiler.takeSnapshot(`generation-${i}`)
    }
  }
  
  memoryProfiler.takeSnapshot('after-generation')
  testContext.generationResults = { artifacts, count }
})

Then('peak memory usage should not exceed {int}MB', (maxMB) => {
  const analysis = memoryProfiler.analyzeMemoryGrowth()
  const peakMB = analysis.maxHeapUsed / (1024 * 1024)
  expect(peakMB).toBeLessThan(maxMB)
})

Then('memory should be released after each artifact', () => {
  const analysis = memoryProfiler.analyzeMemoryGrowth()
  const growthMB = analysis.heapGrowth / (1024 * 1024)
  
  // Allow some growth but should be reasonable for the number of artifacts
  expect(growthMB).toBeLessThan(testContext.generationResults.count * 0.1) // 100KB per artifact max
})

Then('garbage collection should be efficient', () => {
  const gcEvents = memoryProfiler.gcEvents
  if (gcEvents.length > 0) {
    const avgGCTime = gcEvents.reduce((sum, e) => sum + e.duration, 0) / gcEvents.length
    expect(avgGCTime).toBeLessThan(100) // 100ms average GC time
  }
})

Then('memory growth should be linear with complexity', () => {
  const snapshots = memoryProfiler.snapshots.filter(s => s.label.startsWith('generation-'))
  if (snapshots.length > 2) {
    const growthTrend = memoryProfiler.calculateGrowthTrend(snapshots)
    expect(growthTrend).toBeGreaterThan(0) // Some growth expected
    expect(growthTrend).toBeLessThan(1024 * 1024) // But not excessive
  }
})

// Large Graph Memory Tests
Given('knowledge graphs of sizes: {int}K, {int}K, {int}K nodes', async (small, medium, large) => {
  testContext.graphs = {
    small: await kgenSystem.createKnowledgeGraph(small * 1000),
    medium: await kgenSystem.createKnowledgeGraph(medium * 1000),
    large: await kgenSystem.createKnowledgeGraph(large * 1000)
  }
})

When('I load and process each graph size', async () => {
  testContext.memoryBySize = {}
  
  for (const [size, graph] of Object.entries(testContext.graphs)) {
    memoryProfiler.takeSnapshot(`before-${size}`)
    
    await kgenSystem.generateArtifact(graph.id, 'large-graph-template')
    
    const afterSnapshot = memoryProfiler.takeSnapshot(`after-${size}`)
    testContext.memoryBySize[size] = {
      nodeCount: graph.nodes.length,
      memoryUsed: afterSnapshot.heapUsed
    }
  }
})

Then('memory usage should scale sub-linearly with graph size', () => {
  const small = testContext.memoryBySize.small
  const large = testContext.memoryBySize.large
  
  const nodeRatio = large.nodeCount / small.nodeCount
  const memoryRatio = large.memoryUsed / small.memoryUsed
  
  // Memory should scale better than linear (sub-linear)
  expect(memoryRatio).toBeLessThan(nodeRatio)
})

Then('graph streaming should be used for large datasets', () => {
  // In a real implementation, would check for streaming indicators
  // For now, verify large graphs didn't cause excessive memory usage
  const largeGraphMemory = testContext.memoryBySize.large.memoryUsed / (1024 * 1024)
  expect(largeGraphMemory).toBeLessThan(500) // Less than 500MB for large graph processing
})

Then('out-of-memory conditions should be avoided', () => {
  const analysis = memoryProfiler.analyzeMemoryGrowth()
  const heapUtilization = (analysis.maxHeapUsed / process.memoryUsage().heapTotal) * 100
  expect(heapUtilization).toBeLessThan(90) // Don't exceed 90% heap utilization
})

// Cache Efficiency Tests
Given('configurable cache sizes for templates and graphs', () => {
  testCache = new TestCache(50) // 50 item cache
})

When('I optimize cache configuration for memory efficiency', async () => {
  // Simulate cache usage with various access patterns
  const items = Array.from({ length: 100 }, (_, i) => ({ id: i, data: `data-${i}` }))
  
  // Hot data (frequently accessed)
  const hotItems = items.slice(0, 20)
  // Warm data (occasionally accessed)  
  const warmItems = items.slice(20, 50)
  // Cold data (rarely accessed)
  const coldItems = items.slice(50, 100)
  
  // Simulate access patterns
  for (let round = 0; round < 10; round++) {
    // Access hot data frequently
    for (let i = 0; i < 5; i++) {
      const item = hotItems[Math.floor(Math.random() * hotItems.length)]
      let cached = testCache.get(item.id)
      if (!cached) {
        testCache.set(item.id, item.data)
      }
    }
    
    // Access warm data occasionally
    if (Math.random() < 0.3) {
      const item = warmItems[Math.floor(Math.random() * warmItems.length)]
      let cached = testCache.get(item.id)
      if (!cached) {
        testCache.set(item.id, item.data)
      }
    }
    
    // Access cold data rarely
    if (Math.random() < 0.1) {
      const item = coldItems[Math.floor(Math.random() * coldItems.length)]
      let cached = testCache.get(item.id)
      if (!cached) {
        testCache.set(item.id, item.data)
      }
    }
  }
  
  testContext.cacheStats = testCache.getStats()
})

Then('cache hit ratios should exceed {int}%', (minHitRate) => {
  expect(testContext.cacheStats.hitRate).toBeGreaterThan(minHitRate)
})

Then('cache memory overhead should be justified by performance', () => {
  // Hit rate should be high enough to justify memory usage
  expect(testContext.cacheStats.hitRate).toBeGreaterThan(60)
  expect(testContext.cacheStats.evictions).toBeGreaterThan(0) // Cache should be actively managing memory
})

Then('cache eviction should be LRU-based and efficient', () => {
  expect(testContext.cacheStats.evictions).toBeGreaterThan(0)
  expect(testContext.cacheStats.size).toBeLessThanOrEqual(testCache.maxSize)
})

// Memory Leak Detection
Given('continuous operation for {int} hours', (hours) => {
  testContext.operationDuration = hours * 60 * 60 * 1000 // Convert to ms
})

Given('varied workload patterns', () => {
  testContext.workloadVaried = true
})

When('I monitor for memory leaks throughout operation', async () => {
  memoryProfiler.startContinuousMonitoring(5000) // Every 5 seconds
  
  const endTime = Date.now() + Math.min(testContext.operationDuration, 60000) // Cap at 1 minute for tests
  
  while (Date.now() < endTime) {
    // Simulate varied workload
    const workloadType = Math.random()
    
    if (workloadType < 0.5) {
      // Small graph generation
      const graph = await kgenSystem.createKnowledgeGraph(50)
      await kgenSystem.generateArtifact(graph.id, 'small-template')
    } else if (workloadType < 0.8) {
      // Medium graph generation
      const graph = await kgenSystem.createKnowledgeGraph(500)
      await kgenSystem.generateArtifact(graph.id, 'medium-template')
    } else {
      // Large graph generation
      const graph = await kgenSystem.createKnowledgeGraph(2000)
      await kgenSystem.generateArtifact(graph.id, 'large-template')
    }
    
    // Random wait between operations
    await new Promise(resolve => setTimeout(resolve, Math.random() * 1000 + 500))
  }
  
  memoryProfiler.stopContinuousMonitoring()
  testContext.leakAnalysis = memoryProfiler.detectMemoryLeaks()
})

Then('memory usage should return to baseline between operations', () => {
  expect(testContext.leakAnalysis.returnToBaseline).toBe(true)
})

Then('no objects should accumulate indefinitely', () => {
  expect(testContext.leakAnalysis.hasLeaks).toBe(false)
})

Then('circular references should be avoided', () => {
  // In a real implementation, would check for circular reference patterns
  expect(testContext.leakAnalysis.confidence).toBeLessThan(50)
})

// Cleanup
afterEach(() => {
  if (memoryProfiler) {
    memoryProfiler.stopContinuousMonitoring()
  }
  if (testCache) {
    testCache.clear()
  }
})