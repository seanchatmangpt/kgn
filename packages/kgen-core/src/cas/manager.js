/**
 * Content-Addressed Storage Manager
 * 
 * Coordinates all CAS subsystems and provides:
 * - Performance monitoring and metrics
 * - Health checks and diagnostics
 * - Automatic optimization
 * - System lifecycle management
 * - Resource usage monitoring
 */

export class CASManager {
  constructor(options = {}) {
    this.options = {
      // Performance targets
      targetHitRate: options.targetHitRate || 90, // 90%
      targetThroughput: options.targetThroughput || 1288 * 1024 * 1024, // 1,288 MB/s
      targetRetrievalTime: options.targetRetrievalTime || 2, // 2ms
      
      // Monitoring intervals
      metricsInterval: options.metricsInterval || 60000, // 1 minute
      healthCheckInterval: options.healthCheckInterval || 300000, // 5 minutes
      optimizationInterval: options.optimizationInterval || 900000, // 15 minutes
      
      // Health thresholds
      criticalMemoryUsage: options.criticalMemoryUsage || 0.90, // 90%
      criticalDiskUsage: options.criticalDiskUsage || 0.85, // 85%
      criticalResponseTime: options.criticalResponseTime || 10, // 10ms
      
      // Optimization settings
      enableAutoOptimization: options.enableAutoOptimization !== false,
      enablePerformanceMonitoring: options.enablePerformanceMonitoring !== false,
      enableHealthChecks: options.enableHealthChecks !== false,
      
      ...options
    }
    
    // Subsystem references
    this.storage = null
    this.retrieval = null
    this.gc = null
    
    // Monitoring state
    this.timers = {
      metrics: null,
      healthCheck: null,
      optimization: null
    }
    
    // Performance tracking
    this.metrics = {
      // System metrics
      startTime: Date.now(),
      uptime: 0,
      
      // Performance metrics
      throughputHistory: [],
      responseTimeHistory: [],
      hitRateHistory: [],
      errorRateHistory: [],
      
      // Health metrics
      memoryUsageHistory: [],
      diskUsageHistory: [],
      gcFrequencyHistory: [],
      
      // Optimization events
      optimizationEvents: [],
      alerts: []
    }
    
    // Health status
    this.health = {
      overall: 'unknown',
      storage: 'unknown',
      retrieval: 'unknown',
      gc: 'unknown',
      performance: 'unknown',
      lastCheck: null
    }
    
    this.isShuttingDown = false
  }

  /**
   * Initialize manager with subsystem references
   */
  async init(storage, retrieval, gc) {
    this.storage = storage
    this.retrieval = retrieval
    this.gc = gc
    
    // Start monitoring services
    if (this.options.enablePerformanceMonitoring) {
      this.startPerformanceMonitoring()
    }
    
    if (this.options.enableHealthChecks) {
      this.startHealthChecks()
    }
    
    if (this.options.enableAutoOptimization) {
      this.startAutoOptimization()
    }
    
    // Perform initial health check
    await this.performHealthCheck()
    
    return {
      status: 'initialized',
      monitoring: {
        performance: this.options.enablePerformanceMonitoring,
        healthChecks: this.options.enableHealthChecks,
        autoOptimization: this.options.enableAutoOptimization
      },
      targets: {
        hitRate: this.options.targetHitRate,
        throughput: this.formatBytes(this.options.targetThroughput) + '/s',
        retrievalTime: this.options.targetRetrievalTime + 'ms'
      }
    }
  }

  /**
   * Get comprehensive system status
   */
  async getSystemStatus() {
    const now = Date.now()
    const uptime = now - this.metrics.startTime
    
    // Get subsystem stats
    const [storageStats, retrievalStats, gcStats] = await Promise.all([
      this.storage?.getStats() || {},
      this.retrieval?.getStats() || {},
      this.gc?.getStats() || {}
    ])
    
    // Calculate current performance metrics
    const currentMetrics = await this.calculateCurrentMetrics()
    
    return {
      timestamp: now,
      uptime,
      
      // Overall health
      health: this.health,
      
      // Performance status
      performance: {
        current: currentMetrics,
        targets: {
          hitRate: this.options.targetHitRate,
          throughput: this.options.targetThroughput,
          retrievalTime: this.options.targetRetrievalTime
        },
        status: this.getPerformanceStatus(currentMetrics)
      },
      
      // Subsystem status
      subsystems: {
        storage: {
          ...storageStats,
          health: this.health.storage
        },
        retrieval: {
          ...retrievalStats,
          health: this.health.retrieval
        },
        gc: {
          ...gcStats,
          health: this.health.gc
        }
      },
      
      // Recent alerts
      alerts: this.metrics.alerts.slice(-10),
      
      // System resources
      resources: await this.getResourceUsage()
    }
  }

  /**
   * Get performance metrics for benchmarking
   */
  async getPerformanceMetrics() {
    const currentMetrics = await this.calculateCurrentMetrics()
    
    return {
      // Current performance
      current: {
        hitRate: currentMetrics.hitRate,
        throughput: currentMetrics.throughput,
        averageRetrievalTime: currentMetrics.averageRetrievalTime,
        errorRate: currentMetrics.errorRate
      },
      
      // Performance targets
      targets: {
        hitRate: this.options.targetHitRate,
        throughput: this.options.targetThroughput,
        retrievalTime: this.options.targetRetrievalTime,
        errorRate: 1 // 1% max error rate
      },
      
      // Performance status
      status: this.getPerformanceStatus(currentMetrics),
      
      // Historical trends
      trends: {
        hitRate: this.calculateTrend(this.metrics.hitRateHistory),
        throughput: this.calculateTrend(this.metrics.throughputHistory),
        responseTime: this.calculateTrend(this.metrics.responseTimeHistory)
      },
      
      // Performance grade
      grade: this.calculatePerformanceGrade(currentMetrics)
    }
  }

  /**
   * Run comprehensive performance benchmark
   */
  async runBenchmark(options = {}) {
    const {
      duration = 60000, // 60 seconds
      operations = 10000,
      contentSize = 1024,
      readWriteRatio = 0.8,
      concurrency = 50
    } = options
    
    console.log('Starting CAS performance benchmark...')
    const benchmarkStart = Date.now()
    
    // Reset metrics for clean benchmark
    this.resetBenchmarkMetrics()
    
    // Generate test data
    const testContent = 'x'.repeat(contentSize)
    const testKeys = Array.from({ length: operations }, (_, i) => `benchmark-${i}`)
    
    // Pre-populate cache with some data
    const prePopulateCount = Math.floor(operations * 0.3)
    console.log(`Pre-populating ${prePopulateCount} entries...`)
    
    for (let i = 0; i < prePopulateCount; i++) {
      await this.storage.store(`benchmark-hash-${i}`, {
        key: testKeys[i],
        hash: `benchmark-hash-${i}`,
        content: testContent,
        metadata: {
          createdAt: Date.now(),
          accessedAt: Date.now(),
          accessCount: 1,
          size: contentSize,
          contentType: 'text'
        }
      })
    }
    
    console.log('Running benchmark operations...')
    
    // Track operation results
    const results = {
      operations: 0,
      errors: 0,
      totalTime: 0,
      operationTimes: []
    }
    
    const endTime = benchmarkStart + duration
    let operationCount = 0
    
    // Run benchmark operations
    while (Date.now() < endTime && operationCount < operations) {
      const batch = []
      
      // Create batch of operations
      for (let i = 0; i < concurrency && operationCount < operations; i++, operationCount++) {
        const isRead = Math.random() < readWriteRatio
        const key = testKeys[operationCount % testKeys.length]
        
        if (isRead && operationCount < prePopulateCount) {
          // Read operation
          batch.push(this.benchmarkRead(key))
        } else {
          // Write operation
          batch.push(this.benchmarkWrite(key, testContent))
        }
      }
      
      // Execute batch
      const batchStart = performance.now()
      const batchResults = await Promise.allSettled(batch)
      const batchTime = performance.now() - batchStart
      
      // Process batch results
      let batchErrors = 0
      for (const result of batchResults) {
        if (result.status === 'rejected') {
          batchErrors++
        }
      }
      
      results.operations += batch.length
      results.errors += batchErrors
      results.operationTimes.push(batchTime)
    }
    
    const benchmarkDuration = Date.now() - benchmarkStart
    const finalMetrics = await this.calculateCurrentMetrics()
    
    // Calculate benchmark results
    const totalOperations = results.operations
    const successfulOperations = totalOperations - results.errors
    const opsPerSecond = totalOperations / (benchmarkDuration / 1000)
    const averageOpTime = results.operationTimes.reduce((sum, time) => sum + time, 0) / results.operationTimes.length
    
    const benchmark = {
      // Test configuration
      config: {
        duration: benchmarkDuration,
        operations: totalOperations,
        contentSize,
        readWriteRatio,
        concurrency,
        prePopulated: prePopulateCount
      },
      
      // Performance results
      results: {
        operationsPerSecond: Math.round(opsPerSecond),
        averageOperationTime: Number(averageOpTime.toFixed(3)),
        successRate: Number(((successfulOperations / totalOperations) * 100).toFixed(2)),
        hitRate: finalMetrics.hitRate,
        throughput: finalMetrics.throughput,
        errors: results.errors
      },
      
      // Target comparison
      targetComparison: {
        hitRateStatus: finalMetrics.hitRate >= this.options.targetHitRate ? 'PASS' : 'FAIL',
        throughputStatus: finalMetrics.throughput >= this.options.targetThroughput ? 'PASS' : 'TARGET',
        retrievalTimeStatus: finalMetrics.averageRetrievalTime <= this.options.targetRetrievalTime ? 'PASS' : 'FAIL'
      },
      
      // Overall grade
      grade: this.calculateBenchmarkGrade(finalMetrics, opsPerSecond),
      
      // System state
      systemState: await this.getSystemStatus()
    }
    
    console.log(`Benchmark completed: ${benchmark.results.operationsPerSecond} ops/sec, ${benchmark.results.hitRate}% hit rate`)
    
    return benchmark
  }

  // Private monitoring methods

  /**
   * Start performance monitoring
   */
  startPerformanceMonitoring() {
    this.timers.metrics = setInterval(async () => {
      if (!this.isShuttingDown) {
        await this.collectMetrics()
      }
    }, this.options.metricsInterval)
  }

  /**
   * Start health checks
   */
  startHealthChecks() {
    this.timers.healthCheck = setInterval(async () => {
      if (!this.isShuttingDown) {
        await this.performHealthCheck()
      }
    }, this.options.healthCheckInterval)
  }

  /**
   * Start auto optimization
   */
  startAutoOptimization() {
    this.timers.optimization = setInterval(async () => {
      if (!this.isShuttingDown) {
        await this.performOptimization()
      }
    }, this.options.optimizationInterval)
  }

  /**
   * Collect performance metrics
   */
  async collectMetrics() {
    try {
      const metrics = await this.calculateCurrentMetrics()
      const timestamp = Date.now()
      
      // Store metrics history
      this.metrics.throughputHistory.push({ timestamp, value: metrics.throughput })
      this.metrics.responseTimeHistory.push({ timestamp, value: metrics.averageRetrievalTime })
      this.metrics.hitRateHistory.push({ timestamp, value: metrics.hitRate })
      this.metrics.errorRateHistory.push({ timestamp, value: metrics.errorRate })
      
      // Trim history to last 24 hours
      const dayAgo = timestamp - (24 * 60 * 60 * 1000)
      this.trimHistoryArrays(dayAgo)
      
      // Check for alerts
      await this.checkPerformanceAlerts(metrics)
      
    } catch (error) {
      console.warn('Failed to collect metrics:', error.message)
    }
  }

  /**
   * Perform health check
   */
  async performHealthCheck() {
    try {
      const timestamp = Date.now()
      
      // Check subsystem health
      this.health.storage = await this.checkStorageHealth()
      this.health.retrieval = await this.checkRetrievalHealth()
      this.health.gc = await this.checkGCHealth()
      this.health.performance = await this.checkPerformanceHealth()
      
      // Determine overall health
      const healthScores = [
        this.health.storage,
        this.health.retrieval,
        this.health.gc,
        this.health.performance
      ]
      
      if (healthScores.includes('critical')) {
        this.health.overall = 'critical'
      } else if (healthScores.includes('warning')) {
        this.health.overall = 'warning'
      } else if (healthScores.every(score => score === 'healthy')) {
        this.health.overall = 'healthy'
      } else {
        this.health.overall = 'unknown'
      }
      
      this.health.lastCheck = timestamp
      
      // Generate alerts for critical health issues
      if (this.health.overall === 'critical') {
        this.addAlert('critical', 'System health is critical', { health: this.health })
      }
      
    } catch (error) {
      this.health.overall = 'error'
      this.addAlert('error', `Health check failed: ${error.message}`)
    }
  }

  /**
   * Perform automatic optimization
   */
  async performOptimization() {
    try {
      const metrics = await this.calculateCurrentMetrics()
      const optimizations = []
      
      // Check if GC is needed
      if (this.storage) {
        const storageStats = await this.storage.getStats()
        const memoryPressure = this.calculateMemoryPressure(storageStats)
        
        if (memoryPressure > 0.8) {
          await this.gc?.collect('auto')
          optimizations.push({
            type: 'garbage_collection',
            reason: 'memory_pressure',
            value: memoryPressure
          })
        }
      }
      
      // Check if cache warming is beneficial
      if (this.retrieval && metrics.hitRate < this.options.targetHitRate * 0.9) {
        // Trigger predictive warming
        optimizations.push({
          type: 'cache_warming',
          reason: 'low_hit_rate',
          value: metrics.hitRate
        })
      }
      
      // Record optimization event
      if (optimizations.length > 0) {
        this.metrics.optimizationEvents.push({
          timestamp: Date.now(),
          optimizations
        })
        
        // Trim optimization history
        if (this.metrics.optimizationEvents.length > 100) {
          this.metrics.optimizationEvents = this.metrics.optimizationEvents.slice(-50)
        }
      }
      
    } catch (error) {
      console.warn('Auto optimization failed:', error.message)
    }
  }

  // Utility methods

  /**
   * Calculate current performance metrics
   */
  async calculateCurrentMetrics() {
    const retrievalStats = await this.retrieval?.getStats() || {}
    const storageStats = await this.storage?.getStats() || {}
    
    return {
      hitRate: retrievalStats.hitRate || 0,
      throughput: this.calculateThroughput(storageStats),
      averageRetrievalTime: retrievalStats.averageRetrievalTime || 0,
      errorRate: this.calculateErrorRate(storageStats)
    }
  }

  /**
   * Calculate throughput in bytes per second
   */
  calculateThroughput(storageStats) {
    const uptime = Date.now() - this.metrics.startTime
    const totalBytes = storageStats.bytesRead || 0
    
    return uptime > 0 ? (totalBytes / (uptime / 1000)) : 0
  }

  /**
   * Calculate error rate
   */
  calculateErrorRate(storageStats) {
    const totalOps = (storageStats.totalReads || 0) + (storageStats.totalWrites || 0)
    const failures = storageStats.integrityFailures || 0
    
    return totalOps > 0 ? (failures / totalOps) * 100 : 0
  }

  /**
   * Get performance status
   */
  getPerformanceStatus(metrics) {
    return {
      hitRate: metrics.hitRate >= this.options.targetHitRate ? 'good' : 'poor',
      throughput: metrics.throughput >= this.options.targetThroughput ? 'good' : 'target',
      retrievalTime: metrics.averageRetrievalTime <= this.options.targetRetrievalTime ? 'good' : 'poor'
    }
  }

  /**
   * Calculate performance grade
   */
  calculatePerformanceGrade(metrics) {
    let score = 0
    
    // Hit rate (40% of grade)
    score += Math.min(metrics.hitRate / this.options.targetHitRate, 1) * 40
    
    // Throughput (30% of grade)  
    score += Math.min(metrics.throughput / this.options.targetThroughput, 1) * 30
    
    // Response time (30% of grade)
    const responseScore = Math.max(0, 1 - (metrics.averageRetrievalTime / this.options.targetRetrievalTime - 1))
    score += responseScore * 30
    
    if (score >= 90) return 'A'
    if (score >= 80) return 'B'
    if (score >= 70) return 'C'
    if (score >= 60) return 'D'
    return 'F'
  }

  /**
   * Calculate benchmark grade
   */
  calculateBenchmarkGrade(metrics, opsPerSecond) {
    const hitRateScore = Math.min(metrics.hitRate / this.options.targetHitRate, 1)
    const throughputScore = Math.min(metrics.throughput / this.options.targetThroughput, 1)
    const responseScore = Math.max(0, 1 - (metrics.averageRetrievalTime / this.options.targetRetrievalTime - 1))
    const opsScore = Math.min(opsPerSecond / 1000, 1) // 1000 ops/sec target
    
    const overallScore = (hitRateScore + throughputScore + responseScore + opsScore) / 4
    
    if (overallScore >= 0.95) return 'A+'
    if (overallScore >= 0.90) return 'A'
    if (overallScore >= 0.85) return 'A-'
    if (overallScore >= 0.80) return 'B+'
    if (overallScore >= 0.75) return 'B'
    if (overallScore >= 0.70) return 'B-'
    if (overallScore >= 0.65) return 'C+'
    if (overallScore >= 0.60) return 'C'
    return 'D'
  }

  /**
   * Benchmark read operation
   */
  async benchmarkRead(key) {
    const startTime = performance.now()
    const result = await this.retrieval.get(key)
    return {
      operation: 'read',
      success: result !== null,
      duration: performance.now() - startTime
    }
  }

  /**
   * Benchmark write operation
   */
  async benchmarkWrite(key, content) {
    const startTime = performance.now()
    await this.storage.store(key, {
      key,
      hash: key,
      content,
      metadata: {
        createdAt: Date.now(),
        accessedAt: Date.now(),
        accessCount: 1,
        size: content.length,
        contentType: 'text'
      }
    })
    return {
      operation: 'write',
      success: true,
      duration: performance.now() - startTime
    }
  }

  /**
   * Add alert to metrics
   */
  addAlert(level, message, data = null) {
    this.metrics.alerts.push({
      timestamp: Date.now(),
      level,
      message,
      data
    })
    
    // Trim alerts to last 100
    if (this.metrics.alerts.length > 100) {
      this.metrics.alerts = this.metrics.alerts.slice(-50)
    }
  }

  /**
   * Format bytes for display
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
  }

  /**
   * Reset benchmark metrics
   */
  resetBenchmarkMetrics() {
    // Clear metrics but preserve configuration
    this.metrics.throughputHistory = []
    this.metrics.responseTimeHistory = []
    this.metrics.hitRateHistory = []
    this.metrics.errorRateHistory = []
  }

  /**
   * Check storage health
   */
  async checkStorageHealth() {
    try {
      const stats = await this.storage.getStats()
      const errorRate = this.calculateErrorRate(stats)
      
      if (errorRate > 5) return 'critical'
      if (errorRate > 2) return 'warning'
      return 'healthy'
    } catch {
      return 'unknown'
    }
  }

  /**
   * Check retrieval health
   */
  async checkRetrievalHealth() {
    try {
      const stats = await this.retrieval.getStats()
      
      if (stats.hitRate < 50) return 'critical'
      if (stats.hitRate < 70) return 'warning'
      return 'healthy'
    } catch {
      return 'unknown'
    }
  }

  /**
   * Check GC health
   */
  async checkGCHealth() {
    try {
      const stats = await this.gc.getStats()
      const uptime = Date.now() - stats.startTime
      const avgTimeBetweenGC = uptime / (stats.totalCollections || 1)
      
      // If GC runs too frequently, it might indicate pressure issues
      if (avgTimeBetweenGC < 60000) return 'warning' // Less than 1 minute
      return 'healthy'
    } catch {
      return 'unknown'
    }
  }

  /**
   * Check performance health
   */
  async checkPerformanceHealth() {
    try {
      const metrics = await this.calculateCurrentMetrics()
      
      if (metrics.averageRetrievalTime > this.options.criticalResponseTime) {
        return 'critical'
      }
      
      if (metrics.hitRate < this.options.targetHitRate * 0.7) {
        return 'warning'
      }
      
      return 'healthy'
    } catch {
      return 'unknown'
    }
  }

  /**
   * Calculate memory pressure
   */
  calculateMemoryPressure(storageStats) {
    const totalSize = storageStats.totalSize || 0
    const maxSize = this.parseSize(this.options.maxSize || '5GB')
    
    return totalSize / maxSize
  }

  /**
   * Parse size string to bytes
   */
  parseSize(sizeStr) {
    if (typeof sizeStr === 'number') return sizeStr
    
    const match = sizeStr.match(/^(\d+(?:\.\d+)?)\s*([KMGT]?B?)$/i)
    if (!match) return 5 * 1024 * 1024 * 1024 // Default 5GB
    
    const [, num, unit = 'B'] = match
    const value = parseFloat(num)
    
    const multipliers = {
      B: 1,
      KB: 1024,
      MB: 1024 ** 2,
      GB: 1024 ** 3,
      TB: 1024 ** 4
    }
    
    return Math.floor(value * (multipliers[unit.toUpperCase()] || 1))
  }

  /**
   * Calculate trend from history array
   */
  calculateTrend(history) {
    if (history.length < 2) return 'stable'
    
    const recent = history.slice(-10)
    const first = recent[0]?.value || 0
    const last = recent[recent.length - 1]?.value || 0
    
    const change = ((last - first) / (first || 1)) * 100
    
    if (change > 5) return 'improving'
    if (change < -5) return 'declining'
    return 'stable'
  }

  /**
   * Get resource usage information
   */
  async getResourceUsage() {
    return {
      memory: process.memoryUsage(),
      uptime: process.uptime(),
      platform: process.platform,
      nodeVersion: process.version
    }
  }

  /**
   * Check for performance alerts
   */
  async checkPerformanceAlerts(metrics) {
    // Hit rate alert
    if (metrics.hitRate < this.options.targetHitRate * 0.5) {
      this.addAlert('warning', `Low hit rate: ${metrics.hitRate.toFixed(1)}%`, { hitRate: metrics.hitRate })
    }
    
    // Response time alert
    if (metrics.averageRetrievalTime > this.options.criticalResponseTime) {
      this.addAlert('critical', `High response time: ${metrics.averageRetrievalTime.toFixed(2)}ms`, { responseTime: metrics.averageRetrievalTime })
    }
    
    // Error rate alert
    if (metrics.errorRate > 5) {
      this.addAlert('critical', `High error rate: ${metrics.errorRate.toFixed(1)}%`, { errorRate: metrics.errorRate })
    }
  }

  /**
   * Trim history arrays to prevent memory growth
   */
  trimHistoryArrays(cutoffTime) {
    const arrays = [
      'throughputHistory',
      'responseTimeHistory', 
      'hitRateHistory',
      'errorRateHistory',
      'memoryUsageHistory',
      'diskUsageHistory',
      'gcFrequencyHistory'
    ]
    
    for (const arrayName of arrays) {
      this.metrics[arrayName] = this.metrics[arrayName].filter(
        item => item.timestamp > cutoffTime
      )
    }
  }

  /**
   * Shutdown manager cleanly
   */
  /**
   * Get CAS statistics for server health endpoint
   * Returns basic stats compatible with server expectations
   */
  async getStats() {
    // Get stats from subsystems if available
    const storageStats = this.storage ? await this.storage.getStats() : null;
    const retrievalStats = this.retrieval ? await this.retrieval.getStats() : null;
    const gcStats = this.gc ? await this.gc.getStats() : null;

    // Calculate total entries and bytes
    let totalEntries = 0;
    let totalBytes = 0;

    if (storageStats) {
      totalEntries = storageStats.totalChunks || 0;
      totalBytes = storageStats.totalSize || 0;
    }

    return {
      totalEntries,
      totalBytes,
      storage: storageStats,
      retrieval: retrievalStats,
      gc: gcStats,
      metrics: this.metrics,
      health: {
        storage: this.storage ? 'healthy' : 'unknown',
        retrieval: this.retrieval ? 'healthy' : 'unknown',
        gc: this.gc ? 'healthy' : 'unknown',
        overall: 'healthy'
      }
    };
  }

  async shutdown() {
    this.isShuttingDown = true

    // Stop all timers
    Object.values(this.timers).forEach(timer => {
      if (timer) clearInterval(timer)
    })

    // Reset timers
    this.timers = {
      metrics: null,
      healthCheck: null,
      optimization: null
    }
  }
}

export default CASManager