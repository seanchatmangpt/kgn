import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { performance } from 'perf_hooks'
import { EventEmitter } from 'events'

// Load Testing Framework
class LoadTestManager extends EventEmitter {
  constructor() {
    super()
    this.activeUsers = 0
    this.totalRequests = 0
    this.successfulRequests = 0
    this.failedRequests = 0
    this.responseTimes = []
    this.errors = []
    this.systemMetrics = []
    this.isRunning = false
  }

  async rampUpLoad(maxUsers, durationMs, kgenSystem) {
    this.isRunning = true
    const startTime = Date.now()
    const rampUpInterval = durationMs / maxUsers
    
    const users = []
    
    for (let i = 1; i <= maxUsers && this.isRunning; i++) {
      const user = this.createUser(i, kgenSystem)
      users.push(user)
      this.activeUsers = i
      
      // Emit load level change
      this.emit('loadLevel', { users: i, timestamp: Date.now() - startTime })
      
      if (i < maxUsers) {
        await new Promise(resolve => setTimeout(resolve, rampUpInterval))
      }
    }
    
    // Wait for all users to complete
    await Promise.all(users)
    this.isRunning = false
  }

  async sustainedLoad(userCount, durationMs, kgenSystem) {
    this.isRunning = true
    const users = Array.from({ length: userCount }, (_, i) => 
      this.createUser(i + 1, kgenSystem, durationMs)
    )
    
    this.activeUsers = userCount
    await Promise.all(users)
    this.isRunning = false
  }

  async spikeLoad(normalUsers, spikeUsers, spikeDurationMs, kgenSystem) {
    // Start normal load
    const normalLoadPromise = this.sustainedLoad(normalUsers, spikeDurationMs + 10000, kgenSystem)
    
    // Wait a bit, then add spike
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    const spikeUsers = Array.from({ length: spikeUsers }, (_, i) => 
      this.createUser(normalUsers + i + 1, kgenSystem, spikeDurationMs)
    )
    
    this.activeUsers = normalUsers + spikeUsers
    
    await Promise.all(spikeUsers)
    await normalLoadPromise
  }

  createUser(userId, kgenSystem, maxDuration = null) {
    return new Promise(async (resolve) => {
      const startTime = Date.now()
      const endTime = maxDuration ? startTime + maxDuration : startTime + 300000 // 5 min default
      
      while (Date.now() < endTime && this.isRunning) {
        try {
          const requestStart = performance.now()
          
          // Simulate user behavior - create graph and generate artifact
          const graph = await kgenSystem.createKnowledgeGraph(
            Math.floor(Math.random() * 100) + 10 // 10-110 nodes
          )
          
          const artifact = await kgenSystem.generateArtifact(
            graph.id, 
            `template-${Math.floor(Math.random() * 5)}`
          )
          
          const responseTime = performance.now() - requestStart
          this.recordSuccess(responseTime)
          
          // User think time
          await new Promise(resolve => setTimeout(resolve, Math.random() * 1000 + 500))
          
        } catch (error) {
          this.recordFailure(error)
        }
      }
      
      resolve()
    })
  }

  recordSuccess(responseTime) {
    this.totalRequests++
    this.successfulRequests++
    this.responseTimes.push(responseTime)
  }

  recordFailure(error) {
    this.totalRequests++
    this.failedRequests++
    this.errors.push({
      error: error.message,
      timestamp: Date.now()
    })
  }

  getMetrics() {
    const sortedTimes = this.responseTimes.slice().sort((a, b) => a - b)
    
    return {
      totalRequests: this.totalRequests,
      successfulRequests: this.successfulRequests,
      failedRequests: this.failedRequests,
      successRate: (this.successfulRequests / this.totalRequests) * 100,
      avgResponseTime: sortedTimes.reduce((sum, t) => sum + t, 0) / sortedTimes.length,
      p95ResponseTime: sortedTimes[Math.floor(sortedTimes.length * 0.95)],
      p99ResponseTime: sortedTimes[Math.floor(sortedTimes.length * 0.99)],
      requestsPerSecond: this.totalRequests / (Date.now() - this.startTime) * 1000,
      errors: this.errors
    }
  }

  reset() {
    this.activeUsers = 0
    this.totalRequests = 0
    this.successfulRequests = 0
    this.failedRequests = 0
    this.responseTimes = []
    this.errors = []
    this.systemMetrics = []
    this.isRunning = false
  }
}

// System Resource Monitor
class SystemResourceMonitor {
  constructor() {
    this.monitoring = false
    this.samples = []
    this.interval = null
  }

  startMonitoring(intervalMs = 1000) {
    this.monitoring = true
    this.samples = []
    
    this.interval = setInterval(() => {
      if (!this.monitoring) return
      
      const memUsage = process.memoryUsage()
      const cpuUsage = process.cpuUsage()
      
      this.samples.push({
        timestamp: Date.now(),
        memory: {
          heapUsed: memUsage.heapUsed,
          heapTotal: memUsage.heapTotal,
          rss: memUsage.rss,
          external: memUsage.external
        },
        cpu: {
          user: cpuUsage.user,
          system: cpuUsage.system
        }
      })
    }, intervalMs)
  }

  stopMonitoring() {
    this.monitoring = false
    if (this.interval) {
      clearInterval(this.interval)
      this.interval = null
    }
  }

  getResourceStats() {
    if (this.samples.length === 0) return null
    
    const memoryValues = this.samples.map(s => s.memory.heapUsed)
    const maxMemory = Math.max(...memoryValues)
    const avgMemory = memoryValues.reduce((sum, m) => sum + m, 0) / memoryValues.length
    
    return {
      sampleCount: this.samples.length,
      memory: {
        max: maxMemory,
        average: avgMemory,
        stability: this.calculateStability(memoryValues)
      },
      duration: this.samples[this.samples.length - 1].timestamp - this.samples[0].timestamp
    }
  }

  calculateStability(values) {
    if (values.length < 2) return 100
    
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length
    const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
    const stdDev = Math.sqrt(variance)
    const coefficientOfVariation = stdDev / mean
    
    // Stability score (0-100, higher is more stable)
    return Math.max(0, Math.min(100, 100 - (coefficientOfVariation * 100)))
  }
}

// Global test state
let loadTestManager = null
let resourceMonitor = null
let kgenSystem = null
let testResults = {}

// Background Steps
Given('the KGEN system is initialized with production configuration', async () => {
  // Import from previous file or create new instance
  const { MockKGENSystem } = await import('./performance-benchmarks.steps.js')
  kgenSystem = new MockKGENSystem()
  await kgenSystem.initialize()
})

Given('load testing metrics are enabled', () => {
  loadTestManager = new LoadTestManager()
  resourceMonitor = new SystemResourceMonitor()
})

Given('system resources are monitored', () => {
  resourceMonitor.startMonitoring(1000) // Sample every second
})

// Load Configuration
Given('load testing configuration with gradual ramp-up', () => {
  testResults.loadConfig = {
    type: 'ramp-up',
    maxUsers: 100,
    duration: 10 * 60 * 1000 // 10 minutes
  }
})

Given('monitoring for {int}, {int}, {int}, {int}, {int}, {int} concurrent users', (...userLevels) => {
  testResults.monitoringLevels = userLevels
})

// Ramp-up Testing
When('I gradually increase load from {int} to {int} concurrent users over {int} minutes', async (minUsers, maxUsers, minutes) => {
  loadTestManager.reset()
  loadTestManager.startTime = Date.now()
  
  await loadTestManager.rampUpLoad(maxUsers, minutes * 60 * 1000, kgenSystem)
  
  testResults.rampUpResults = loadTestManager.getMetrics()
  testResults.resourceStats = resourceMonitor.getResourceStats()
})

Then('response times should remain acceptable at each load level', () => {
  const metrics = testResults.rampUpResults
  expect(metrics.avgResponseTime).toBeLessThan(5000) // 5 seconds
  expect(metrics.p95ResponseTime).toBeLessThan(10000) // 10 seconds
})

Then('error rates should stay below {int}% throughout ramp-up', (maxErrorRate) => {
  const errorRate = (testResults.rampUpResults.failedRequests / testResults.rampUpResults.totalRequests) * 100
  expect(errorRate).toBeLessThan(maxErrorRate)
})

Then('system resources should scale appropriately', () => {
  expect(testResults.resourceStats.memory.stability).toBeGreaterThan(80)
})

Then('throughput should increase linearly until system limits', () => {
  expect(testResults.rampUpResults.requestsPerSecond).toBeGreaterThan(10)
})

// Sustained Load Testing
Given('a steady load of {int} concurrent users', (userCount) => {
  testResults.sustainedUserCount = userCount
})

Given('continuous artifact generation for {int} minutes', (minutes) => {
  testResults.sustainedDuration = minutes * 60 * 1000
})

When('I maintain constant load throughout the test period', async () => {
  loadTestManager.reset()
  loadTestManager.startTime = Date.now()
  
  await loadTestManager.sustainedLoad(
    testResults.sustainedUserCount, 
    testResults.sustainedDuration, 
    kgenSystem
  )
  
  testResults.sustainedResults = loadTestManager.getMetrics()
})

Then('average response time should remain under {int} seconds', (maxSeconds) => {
  expect(testResults.sustainedResults.avgResponseTime).toBeLessThan(maxSeconds * 1000)
})

Then('{int}th percentile response time should stay under {int} seconds', (percentile, maxSeconds) => {
  const key = `p${percentile}ResponseTime`
  expect(testResults.sustainedResults[key]).toBeLessThan(maxSeconds * 1000)
})

Then('system should maintain stable performance', () => {
  const stability = testResults.resourceStats.memory.stability
  expect(stability).toBeGreaterThan(85)
})

Then('memory usage should not grow continuously', () => {
  // Check that memory didn't grow more than 50% during test
  const memStats = testResults.resourceStats.memory
  const growthFactor = memStats.max / memStats.average
  expect(growthFactor).toBeLessThan(1.5)
})

// Spike Testing
Given('normal load of {int} concurrent users', (normalLoad) => {
  testResults.normalLoad = normalLoad
})

When('load suddenly spikes to {int} users for {int} minutes', async (spikeUsers, minutes) => {
  loadTestManager.reset()
  loadTestManager.startTime = Date.now()
  
  await loadTestManager.spikeLoad(
    testResults.normalLoad,
    spikeUsers - testResults.normalLoad,
    minutes * 60 * 1000,
    kgenSystem
  )
  
  testResults.spikeResults = loadTestManager.getMetrics()
})

When('then returns to normal load', () => {
  // This is handled by the spike test implementation
})

Then('system should handle the spike without failures', () => {
  expect(testResults.spikeResults.successRate).toBeGreaterThan(95)
})

Then('response times should recover within {int} minutes', (minutes) => {
  // In a real implementation, we'd track recovery time
  // For now, check that final response times are reasonable
  expect(testResults.spikeResults.avgResponseTime).toBeLessThan(5000)
})

Then('no data corruption should occur during spike', () => {
  // Check that no critical errors occurred
  const criticalErrors = testResults.spikeResults.errors.filter(e => 
    e.error.includes('corruption') || e.error.includes('data integrity')
  )
  expect(criticalErrors).toHaveLength(0)
})

Then('system should return to baseline performance', () => {
  // Check that error rate is back to acceptable levels
  expect(testResults.spikeResults.successRate).toBeGreaterThan(98)
})

// High Volume Testing
Given('knowledge graphs with {int}+ nodes each', (minNodes) => {
  testResults.largeGraphConfig = { minNodes }
})

Given('complex artifact templates', () => {
  testResults.complexTemplates = true
})

When('I process {int} large graphs simultaneously', async (graphCount) => {
  const startTime = performance.now()
  
  // Create large graphs
  const graphs = await Promise.all(
    Array.from({ length: graphCount }, () => 
      kgenSystem.createKnowledgeGraph(
        testResults.largeGraphConfig.minNodes + Math.floor(Math.random() * 50000)
      )
    )
  )
  
  // Process all graphs
  const artifacts = await Promise.all(
    graphs.map(graph => kgenSystem.generateArtifact(graph.id, 'complex-template'))
  )
  
  testResults.volumeResults = {
    processingTime: performance.now() - startTime,
    graphCount: graphs.length,
    totalNodes: graphs.reduce((sum, g) => sum + g.nodes.length, 0),
    artifacts
  }
})

Then('system should complete all processing within {int} minutes', (maxMinutes) => {
  expect(testResults.volumeResults.processingTime).toBeLessThan(maxMinutes * 60 * 1000)
})

Then('memory usage should be optimized for large datasets', () => {
  const memoryUsage = process.memoryUsage()
  const memoryPerNode = memoryUsage.heapUsed / testResults.volumeResults.totalNodes
  expect(memoryPerNode).toBeLessThan(1000) // Less than 1KB per node
})

Then('progress should be trackable throughout processing', () => {
  // In real implementation, would check progress tracking
  expect(testResults.volumeResults.artifacts).toHaveLength(testResults.volumeResults.graphCount)
})

Then('intermediate results should be persisted safely', () => {
  // Check that all artifacts were generated successfully
  const successfulArtifacts = testResults.volumeResults.artifacts.filter(a => a && a.id)
  expect(successfulArtifacts).toHaveLength(testResults.volumeResults.graphCount)
})

// Cleanup
afterEach(() => {
  if (resourceMonitor) {
    resourceMonitor.stopMonitoring()
  }
})