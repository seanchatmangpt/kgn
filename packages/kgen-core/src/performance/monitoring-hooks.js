/**
 * Performance Monitoring Hooks for KGEN Backend
 *
 * Provides real-time performance monitoring and optimization hooks
 * for the KGEN engine backend operations.
 */

export class PerformanceMonitor {
  constructor(options = {}) {
    this.enabled = options.enabled !== false
    this.metrics = new Map()
    this.thresholds = {
      slowOperation: options.slowOperation || 1000, // 1 second
      memoryWarning: options.memoryWarning || 500 * 1024 * 1024, // 500MB
      ...options.thresholds
    }
    this.listeners = new Map()
    this.operationStack = []
  }

  /**
   * Start monitoring an operation
   */
  startOperation(name, details = {}) {
    if (!this.enabled) return null

    const operation = {
      name,
      details,
      startTime: performance.now(),
      memoryStart: this._getMemoryUsage(),
      id: `${name}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    }

    this.operationStack.push(operation)
    this._emit('operation:start', operation)

    return operation.id
  }

  /**
   * End monitoring an operation
   */
  endOperation(operationId, result = {}) {
    if (!this.enabled || !operationId) return

    const operationIndex = this.operationStack.findIndex(op => op.id === operationId)
    if (operationIndex === -1) return

    const operation = this.operationStack.splice(operationIndex, 1)[0]
    const endTime = performance.now()
    const duration = endTime - operation.startTime
    const memoryEnd = this._getMemoryUsage()
    const memoryDelta = memoryEnd - operation.memoryStart

    const completedOperation = {
      ...operation,
      endTime,
      duration,
      memoryEnd,
      memoryDelta,
      result: result || {}
    }

    // Store metrics
    this._recordMetric(operation.name, completedOperation)

    // Check for performance issues
    this._checkPerformanceThresholds(completedOperation)

    this._emit('operation:end', completedOperation)

    return completedOperation
  }

  /**
   * Record a metric value
   */
  recordMetric(name, value, tags = {}) {
    if (!this.enabled) return

    const metric = {
      name,
      value,
      tags,
      timestamp: Date.now()
    }

    if (!this.metrics.has(name)) {
      this.metrics.set(name, [])
    }

    const values = this.metrics.get(name)
    values.push(metric)

    // Keep only last 1000 entries per metric
    if (values.length > 1000) {
      values.splice(0, values.length - 1000)
    }

    this._emit('metric:recorded', metric)
  }

  /**
   * Get performance statistics
   */
  getStats() {
    const stats = {
      currentOperations: this.operationStack.length,
      totalMetrics: this.metrics.size,
      memoryUsage: this._getMemoryUsage(),
      uptime: process.uptime() * 1000
    }

    // Calculate operation statistics
    const operationStats = {}
    for (const [name, values] of this.metrics.entries()) {
      const durations = values
        .filter(v => v.name === name && v.duration !== undefined)
        .map(v => v.duration)

      if (durations.length > 0) {
        operationStats[name] = {
          count: durations.length,
          avg: durations.reduce((a, b) => a + b, 0) / durations.length,
          min: Math.min(...durations),
          max: Math.max(...durations),
          recent: durations.slice(-10) // Last 10 operations
        }
      }
    }

    stats.operations = operationStats
    return stats
  }

  /**
   * Add performance listener
   */
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, [])
    }
    this.listeners.get(event).push(callback)
  }

  /**
   * Remove performance listener
   */
  off(event, callback) {
    const listeners = this.listeners.get(event)
    if (listeners) {
      const index = listeners.indexOf(callback)
      if (index !== -1) {
        listeners.splice(index, 1)
      }
    }
  }

  /**
   * Clear all metrics
   */
  clear() {
    this.metrics.clear()
    this.operationStack.length = 0
  }

  /**
   * Enable/disable monitoring
   */
  setEnabled(enabled) {
    this.enabled = enabled
  }

  // Private methods
  _recordMetric(name, operation) {
    if (!this.metrics.has(name)) {
      this.metrics.set(name, [])
    }

    this.metrics.get(name).push({
      ...operation,
      name
    })
  }

  _checkPerformanceThresholds(operation) {
    // Check for slow operations
    if (operation.duration > this.thresholds.slowOperation) {
      this._emit('performance:slow', operation)
    }

    // Check for memory issues
    if (operation.memoryEnd > this.thresholds.memoryWarning) {
      this._emit('performance:memory', operation)
    }

    // Check for memory leaks
    if (operation.memoryDelta > 50 * 1024 * 1024) { // 50MB increase
      this._emit('performance:leak', operation)
    }
  }

  _emit(event, data) {
    const listeners = this.listeners.get(event)
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data)
        } catch (error) {
          console.warn(`Performance monitor listener error:`, error)
        }
      })
    }
  }

  _getMemoryUsage() {
    const usage = process.memoryUsage()
    return usage.heapUsed
  }
}

/**
 * Global performance monitor instance
 */
export const globalMonitor = new PerformanceMonitor()

/**
 * Performance monitoring decorator
 */
export function monitorPerformance(name, options = {}) {
  return function(target, propertyKey, descriptor) {
    const originalMethod = descriptor.value

    descriptor.value = async function(...args) {
      const monitor = options.monitor || globalMonitor
      const operationId = monitor.startOperation(name, {
        method: propertyKey,
        args: options.logArgs ? args : undefined
      })

      try {
        const result = await originalMethod.apply(this, args)
        monitor.endOperation(operationId, { success: true })
        return result
      } catch (error) {
        monitor.endOperation(operationId, { success: false, error: error.message })
        throw error
      }
    }

    return descriptor
  }
}

/**
 * Async operation wrapper with performance monitoring
 */
export async function withPerformanceMonitoring(name, operation, options = {}) {
  const monitor = options.monitor || globalMonitor
  const operationId = monitor.startOperation(name, options.details)

  try {
    const result = await operation()
    monitor.endOperation(operationId, { success: true })
    return result
  } catch (error) {
    monitor.endOperation(operationId, { success: false, error: error.message })
    throw error
  }
}

/**
 * Setup default performance monitoring for common issues
 */
export function setupDefaultMonitoring(monitor = globalMonitor) {
  // Log slow operations
  monitor.on('performance:slow', (operation) => {
    console.warn(`🐌 Slow operation detected: ${operation.name} took ${Math.round(operation.duration)}ms`)
  })

  // Log memory warnings
  monitor.on('performance:memory', (operation) => {
    const memoryMB = Math.round(operation.memoryEnd / (1024 * 1024))
    console.warn(`🧠 High memory usage: ${memoryMB}MB during ${operation.name}`)
  })

  // Log potential memory leaks
  monitor.on('performance:leak', (operation) => {
    const deltaMB = Math.round(operation.memoryDelta / (1024 * 1024))
    console.warn(`💧 Potential memory leak: ${deltaMB}MB increase during ${operation.name}`)
  })

  return monitor
}

export default PerformanceMonitor