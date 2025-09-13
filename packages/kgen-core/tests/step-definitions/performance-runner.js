import { performance } from 'perf_hooks'
import { Worker } from 'worker_threads'
import cluster from 'cluster'
import os from 'os'

/**
 * Performance Test Runner and Orchestrator
 * Provides utilities for running comprehensive performance tests
 */
export class PerformanceTestRunner {
  constructor(options = {}) {
    this.options = {
      maxConcurrency: options.maxConcurrency || os.cpus().length,
      defaultTimeout: options.defaultTimeout || 300000, // 5 minutes
      reportingInterval: options.reportingInterval || 10000, // 10 seconds
      memoryThreshold: options.memoryThreshold || 512 * 1024 * 1024, // 512MB
      ...options
    }
    
    this.activeTests = new Map()
    this.results = new Map()
    this.metrics = {
      testsRun: 0,
      testsPassed: 0,
      testsFailed: 0,
      totalDuration: 0,
      avgMemoryUsage: 0,
      peakMemoryUsage: 0
    }
  }

  async runPerformanceTest(testName, testFunction, options = {}) {
    const testOptions = { ...this.options, ...options }
    const startTime = performance.now()
    const startMemory = process.memoryUsage()

    console.log(`🚀 Starting performance test: ${testName}`)

    try {
      // Setup monitoring
      const monitor = this.setupMonitoring(testName, testOptions)
      
      // Run the test
      const result = await Promise.race([
        testFunction(),
        this.createTimeoutPromise(testOptions.defaultTimeout)
      ])

      // Stop monitoring and collect results
      const finalMetrics = this.stopMonitoring(monitor)
      const endTime = performance.now()
      const endMemory = process.memoryUsage()

      const testResult = {
        name: testName,
        success: true,
        duration: endTime - startTime,
        memoryDelta: endMemory.heapUsed - startMemory.heapUsed,
        peakMemory: finalMetrics.peakMemory,
        result,
        metrics: finalMetrics
      }

      this.recordTestResult(testResult)
      console.log(`✅ Performance test passed: ${testName} (${(testResult.duration).toFixed(2)}ms)`)
      
      return testResult

    } catch (error) {
      const endTime = performance.now()
      const testResult = {
        name: testName,
        success: false,
        duration: endTime - startTime,
        error: error.message,
        stack: error.stack
      }

      this.recordTestResult(testResult)
      console.log(`❌ Performance test failed: ${testName} - ${error.message}`)
      
      throw error
    }
  }

  setupMonitoring(testName, options) {
    const monitor = {
      testName,
      startTime: Date.now(),
      memorySnapshots: [],
      cpuSnapshots: [],
      interval: null,
      peakMemory: 0
    }

    monitor.interval = setInterval(() => {
      const memUsage = process.memoryUsage()
      const cpuUsage = process.cpuUsage()
      
      monitor.memorySnapshots.push({
        timestamp: Date.now(),
        heapUsed: memUsage.heapUsed,
        heapTotal: memUsage.heapTotal,
        rss: memUsage.rss
      })
      
      monitor.cpuSnapshots.push({
        timestamp: Date.now(),
        user: cpuUsage.user,
        system: cpuUsage.system
      })

      if (memUsage.heapUsed > monitor.peakMemory) {
        monitor.peakMemory = memUsage.heapUsed
      }

      // Check memory threshold
      if (memUsage.heapUsed > options.memoryThreshold) {
        console.warn(`⚠️  Memory usage exceeded threshold in test ${testName}: ${(memUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`)
      }
    }, options.reportingInterval)

    this.activeTests.set(testName, monitor)
    return monitor
  }

  stopMonitoring(monitor) {
    if (monitor.interval) {
      clearInterval(monitor.interval)
    }

    this.activeTests.delete(monitor.testName)

    const memoryValues = monitor.memorySnapshots.map(s => s.heapUsed)
    const avgMemory = memoryValues.reduce((sum, v) => sum + v, 0) / memoryValues.length

    return {
      duration: Date.now() - monitor.startTime,
      peakMemory: monitor.peakMemory,
      avgMemory: avgMemory,
      memoryGrowth: memoryValues.length > 1 ? memoryValues[memoryValues.length - 1] - memoryValues[0] : 0,
      samplesCount: monitor.memorySnapshots.length
    }
  }

  createTimeoutPromise(timeout) {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Test timed out after ${timeout}ms`))
      }, timeout)
    })
  }

  recordTestResult(result) {
    this.results.set(result.name, result)
    this.metrics.testsRun++
    
    if (result.success) {
      this.metrics.testsPassed++
    } else {
      this.metrics.testsFailed++
    }
    
    this.metrics.totalDuration += result.duration
    
    if (result.peakMemory > this.metrics.peakMemoryUsage) {
      this.metrics.peakMemoryUsage = result.peakMemory
    }
  }

  async runConcurrentTests(tests, maxConcurrency = null) {
    const concurrency = maxConcurrency || this.options.maxConcurrency
    const results = []
    const executing = []

    for (const test of tests) {
      const promise = this.runPerformanceTest(test.name, test.fn, test.options).then(result => {
        executing.splice(executing.indexOf(promise), 1)
        return result
      })

      results.push(promise)
      executing.push(promise)

      if (executing.length >= concurrency) {
        await Promise.race(executing)
      }
    }

    return await Promise.all(results)
  }

  async benchmarkFunction(fn, iterations = 1000, warmupIterations = 100) {
    console.log(`🔥 Warming up function (${warmupIterations} iterations)...`)
    
    // Warmup
    for (let i = 0; i < warmupIterations; i++) {
      await fn()
    }

    console.log(`📊 Benchmarking function (${iterations} iterations)...`)
    
    const times = []
    const startTime = performance.now()

    for (let i = 0; i < iterations; i++) {
      const iterStart = performance.now()
      await fn()
      times.push(performance.now() - iterStart)
    }

    const totalTime = performance.now() - startTime
    times.sort((a, b) => a - b)

    return {
      iterations,
      totalTime,
      avgTime: times.reduce((sum, t) => sum + t, 0) / times.length,
      minTime: times[0],
      maxTime: times[times.length - 1],
      medianTime: times[Math.floor(times.length / 2)],
      p95Time: times[Math.floor(times.length * 0.95)],
      p99Time: times[Math.floor(times.length * 0.99)],
      operationsPerSecond: iterations / (totalTime / 1000),
      times: times
    }
  }

  async stressTest(fn, options = {}) {
    const {
      duration = 60000, // 1 minute
      rampUpTime = 10000, // 10 seconds
      maxConcurrency = this.options.maxConcurrency,
      targetOpsPerSecond = null
    } = options

    console.log(`🏋️  Starting stress test (${duration / 1000}s duration, max ${maxConcurrency} concurrent)`)

    const results = {
      startTime: Date.now(),
      operations: [],
      errors: [],
      concurrencyLevels: []
    }

    const endTime = Date.now() + duration
    let currentConcurrency = 1
    let activeOperations = 0

    const rampUpInterval = setInterval(() => {
      if (currentConcurrency < maxConcurrency && Date.now() - results.startTime < rampUpTime) {
        currentConcurrency++
        console.log(`📈 Ramping up to ${currentConcurrency} concurrent operations`)
      }
    }, rampUpTime / maxConcurrency)

    const executeOperation = async () => {
      activeOperations++
      const operationStart = performance.now()
      
      try {
        await fn()
        results.operations.push({
          success: true,
          duration: performance.now() - operationStart,
          timestamp: Date.now()
        })
      } catch (error) {
        results.errors.push({
          error: error.message,
          duration: performance.now() - operationStart,
          timestamp: Date.now()
        })
      } finally {
        activeOperations--
      }
    }

    const monitoringInterval = setInterval(() => {
      results.concurrencyLevels.push({
        timestamp: Date.now(),
        active: activeOperations,
        target: currentConcurrency
      })
    }, 1000)

    // Main stress test loop
    while (Date.now() < endTime) {
      while (activeOperations < currentConcurrency && Date.now() < endTime) {
        executeOperation()
        
        if (targetOpsPerSecond) {
          const delayMs = 1000 / targetOpsPerSecond
          await new Promise(resolve => setTimeout(resolve, delayMs))
        }
      }
      
      await new Promise(resolve => setTimeout(resolve, 50)) // Small delay to prevent busy waiting
    }

    // Wait for remaining operations to complete
    while (activeOperations > 0) {
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    clearInterval(rampUpInterval)
    clearInterval(monitoringInterval)

    // Analyze results
    const totalDuration = Date.now() - results.startTime
    const successfulOps = results.operations.length
    const failedOps = results.errors.length
    const totalOps = successfulOps + failedOps

    const operationTimes = results.operations.map(op => op.duration).sort((a, b) => a - b)

    return {
      ...results,
      summary: {
        duration: totalDuration,
        totalOperations: totalOps,
        successfulOperations: successfulOps,
        failedOperations: failedOps,
        successRate: (successfulOps / totalOps) * 100,
        operationsPerSecond: (totalOps / totalDuration) * 1000,
        avgOperationTime: operationTimes.reduce((sum, t) => sum + t, 0) / operationTimes.length,
        p95OperationTime: operationTimes[Math.floor(operationTimes.length * 0.95)],
        p99OperationTime: operationTimes[Math.floor(operationTimes.length * 0.99)],
        maxConcurrencyReached: Math.max(...results.concurrencyLevels.map(c => c.active))
      }
    }
  }

  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      summary: { ...this.metrics },
      tests: Array.from(this.results.values()),
      systemInfo: {
        platform: os.platform(),
        arch: os.arch(),
        cpus: os.cpus().length,
        totalMemory: os.totalmem(),
        freeMemory: os.freemem(),
        nodeVersion: process.version
      }
    }

    console.log('\n📊 Performance Test Report')
    console.log('========================')
    console.log(`Tests run: ${report.summary.testsRun}`)
    console.log(`Tests passed: ${report.summary.testsPassed}`)
    console.log(`Tests failed: ${report.summary.testsFailed}`)
    console.log(`Total duration: ${(report.summary.totalDuration / 1000).toFixed(2)}s`)
    console.log(`Peak memory usage: ${(report.summary.peakMemoryUsage / 1024 / 1024).toFixed(2)}MB`)

    if (report.summary.testsFailed > 0) {
      console.log('\n❌ Failed tests:')
      report.tests.filter(t => !t.success).forEach(test => {
        console.log(`  - ${test.name}: ${test.error}`)
      })
    }

    console.log('\n✅ Performance test suite completed')
    
    return report
  }

  reset() {
    this.activeTests.clear()
    this.results.clear()
    this.metrics = {
      testsRun: 0,
      testsPassed: 0,
      testsFailed: 0,
      totalDuration: 0,
      avgMemoryUsage: 0,
      peakMemoryUsage: 0
    }
  }
}

// Export singleton instance
export const performanceRunner = new PerformanceTestRunner()

// Utility functions for common performance patterns
export const performanceUtils = {
  async measureAsync(fn, label = 'operation') {
    const start = performance.now()
    const result = await fn()
    const duration = performance.now() - start
    console.log(`⏱️  ${label} took ${duration.toFixed(2)}ms`)
    return { result, duration }
  },

  measureSync(fn, label = 'operation') {
    const start = performance.now()
    const result = fn()
    const duration = performance.now() - start
    console.log(`⏱️  ${label} took ${duration.toFixed(2)}ms`)
    return { result, duration }
  },

  createThrottledFunction(fn, maxCallsPerSecond) {
    let lastCall = 0
    const interval = 1000 / maxCallsPerSecond

    return async (...args) => {
      const now = Date.now()
      const timeSinceLastCall = now - lastCall

      if (timeSinceLastCall < interval) {
        await new Promise(resolve => setTimeout(resolve, interval - timeSinceLastCall))
      }

      lastCall = Date.now()
      return fn(...args)
    }
  },

  async waitForCondition(condition, timeout = 10000, checkInterval = 100) {
    const start = Date.now()
    
    while (Date.now() - start < timeout) {
      if (await condition()) {
        return true
      }
      await new Promise(resolve => setTimeout(resolve, checkInterval))
    }
    
    throw new Error(`Condition not met within ${timeout}ms`)
  }
}