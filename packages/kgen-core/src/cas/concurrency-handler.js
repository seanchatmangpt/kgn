/**
 * Native JavaScript Concurrency Handler for CAS Operations
 *
 * Features:
 * - AbortSignal for operation cancellation
 * - Promise.allSettled for concurrent operations
 * - Backpressure handling without heavy dependencies
 * - Operation queuing and rate limiting
 * - Native semaphore and mutex implementation
 * - Timeout handling with proper cleanup
 */

export class ConcurrencyHandler {
  constructor(options = {}) {
    this.options = {
      maxConcurrentOps: options.maxConcurrentOps || 10,
      defaultTimeout: options.defaultTimeout || 30000, // 30 seconds
      queueLimit: options.queueLimit || 1000,
      enableBackpressure: options.enableBackpressure !== false,
      enableMetrics: options.enableMetrics !== false,
      ...options
    }

    // Semaphore for concurrency control
    this.semaphore = new NativeSemaphore(this.options.maxConcurrentOps)

    // Operation tracking
    this.activeOperations = new Map() // opId -> { promise, controller, metadata }
    this.operationQueue = []
    this.operationId = 0

    // Metrics
    this.metrics = {
      totalOperations: 0,
      completedOperations: 0,
      failedOperations: 0,
      timeoutOperations: 0,
      cancelledOperations: 0,
      queuedOperations: 0,
      peakConcurrency: 0,
      averageWaitTime: 0,
      startTime: Date.now()
    }
  }

  /**
   * Execute operation with concurrency control
   */
  async execute(operation, options = {}) {
    const {
      timeout = this.options.defaultTimeout,
      priority = 0,
      signal = null,
      metadata = {}
    } = options

    const opId = this.generateOperationId()

    // Create operation controller for cancellation
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeout)

    // Chain external signal with internal controller
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timeoutId)
        throw new Error('Operation was aborted before execution')
      }

      signal.addEventListener('abort', () => controller.abort())
    }

    // Track metrics
    this.metrics.totalOperations++
    this.metrics.queuedOperations++

    try {
      // Wait for semaphore permit
      const waitStart = Date.now()
      await this.semaphore.acquire()

      const waitTime = Date.now() - waitStart
      this.updateWaitTimeMetrics(waitTime)
      this.metrics.queuedOperations--

      // Check if operation was aborted while waiting
      if (controller.signal.aborted) {
        this.semaphore.release()
        this.metrics.cancelledOperations++
        throw new Error('Operation was aborted while waiting for execution')
      }

      // Execute the operation
      const operationPromise = this.executeWithTracking(
        opId,
        operation,
        controller.signal,
        metadata
      )

      const result = await operationPromise
      clearTimeout(timeoutId)

      this.metrics.completedOperations++
      this.updateConcurrencyMetrics()

      return result

    } catch (error) {
      clearTimeout(timeoutId)

      if (error.name === 'AbortError' || controller.signal.aborted) {
        this.metrics.cancelledOperations++
      } else if (error.message.includes('timeout')) {
        this.metrics.timeoutOperations++
      } else {
        this.metrics.failedOperations++
      }

      throw error

    } finally {
      this.semaphore.release()
      this.activeOperations.delete(opId)
    }
  }

  /**
   * Execute multiple operations concurrently
   */
  async executeBatch(operations, options = {}) {
    const {
      maxConcurrency = this.options.maxConcurrentOps,
      failFast = false,
      timeout = this.options.defaultTimeout,
      signal = null
    } = options

    if (operations.length === 0) {
      return []
    }

    // Limit concurrent operations within batch
    const semaphore = new NativeSemaphore(maxConcurrency)
    const batchController = new AbortController()

    // Chain external signal
    if (signal) {
      if (signal.aborted) {
        throw new Error('Batch operation was aborted before execution')
      }
      signal.addEventListener('abort', () => batchController.abort())
    }

    // Set timeout for entire batch
    const timeoutId = setTimeout(() => batchController.abort(), timeout)

    try {
      const batchPromises = operations.map(async (operation, index) => {
        await semaphore.acquire()

        try {
          if (batchController.signal.aborted) {
            throw new Error('Batch operation was aborted')
          }

          const result = await this.execute(operation, {
            signal: batchController.signal,
            metadata: { batchIndex: index }
          })

          return { status: 'fulfilled', value: result, index }

        } catch (error) {
          const result = { status: 'rejected', reason: error, index }

          if (failFast) {
            batchController.abort()
          }

          return result

        } finally {
          semaphore.release()
        }
      })

      // Use Promise.allSettled for graceful handling
      const results = await Promise.allSettled(batchPromises)
      clearTimeout(timeoutId)

      return results.map(result => {
        if (result.status === 'fulfilled') {
          return result.value
        } else {
          return { status: 'rejected', reason: result.reason }
        }
      })

    } catch (error) {
      clearTimeout(timeoutId)
      throw error
    }
  }

  /**
   * Execute operations with backpressure control
   */
  async executeWithBackpressure(operationStream, options = {}) {
    const {
      highWaterMark = 100,
      lowWaterMark = 50,
      drainCallback = null
    } = options

    const results = []
    let pendingCount = 0

    for await (const operation of operationStream) {
      // Apply backpressure
      if (pendingCount >= highWaterMark) {
        // Wait until pending count drops to low water mark
        await this.waitForDrain(lowWaterMark)
        if (drainCallback) {
          drainCallback()
        }
      }

      // Execute operation without waiting
      pendingCount++
      this.execute(operation)
        .then(result => {
          results.push({ status: 'fulfilled', value: result })
          pendingCount--
        })
        .catch(error => {
          results.push({ status: 'rejected', reason: error })
          pendingCount--
        })
    }

    // Wait for all operations to complete
    while (pendingCount > 0) {
      await new Promise(resolve => setTimeout(resolve, 10))
    }

    return results
  }

  /**
   * Cancel operation by ID
   */
  async cancelOperation(operationId) {
    const operation = this.activeOperations.get(operationId)

    if (operation) {
      operation.controller.abort()
      this.metrics.cancelledOperations++
      return true
    }

    return false
  }

  /**
   * Cancel all active operations
   */
  async cancelAllOperations() {
    const cancelPromises = []

    for (const [opId] of this.activeOperations) {
      cancelPromises.push(this.cancelOperation(opId))
    }

    const results = await Promise.allSettled(cancelPromises)
    return results.filter(r => r.status === 'fulfilled' && r.value).length
  }

  /**
   * Get current system metrics
   */
  getMetrics() {
    const uptime = Date.now() - this.metrics.startTime

    return {
      ...this.metrics,
      uptime,
      activeOperations: this.activeOperations.size,
      queuedOperations: this.operationQueue.length,
      availablePermits: this.semaphore.permits,
      successRate: this.metrics.totalOperations > 0 ?
        (this.metrics.completedOperations / this.metrics.totalOperations) * 100 : 0
    }
  }

  /**
   * Wait for all operations to complete
   */
  async waitForCompletion(timeout = 60000) {
    const startTime = Date.now()

    while (this.activeOperations.size > 0) {
      if (Date.now() - startTime > timeout) {
        throw new Error('Timeout waiting for operations to complete')
      }

      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }

  // Private methods

  generateOperationId() {
    return ++this.operationId
  }

  async executeWithTracking(opId, operation, signal, metadata) {
    const startTime = Date.now()

    try {
      // Store operation reference
      this.activeOperations.set(opId, {
        startTime,
        signal,
        metadata
      })

      // Execute the operation
      let result

      if (typeof operation === 'function') {
        result = await operation(signal)
      } else if (operation && typeof operation.execute === 'function') {
        result = await operation.execute(signal)
      } else {
        throw new Error('Invalid operation: must be function or object with execute method')
      }

      return result

    } catch (error) {
      // Add execution context to error
      error.operationId = opId
      error.executionTime = Date.now() - startTime
      throw error
    }
  }

  updateWaitTimeMetrics(waitTime) {
    const totalWaitTime = this.metrics.averageWaitTime * this.metrics.completedOperations + waitTime
    this.metrics.averageWaitTime = totalWaitTime / (this.metrics.completedOperations + 1)
  }

  updateConcurrencyMetrics() {
    const currentConcurrency = this.activeOperations.size
    if (currentConcurrency > this.metrics.peakConcurrency) {
      this.metrics.peakConcurrency = currentConcurrency
    }
  }

  async waitForDrain(lowWaterMark) {
    while (this.activeOperations.size > lowWaterMark) {
      await new Promise(resolve => setTimeout(resolve, 10))
    }
  }
}

/**
 * Native Semaphore implementation without external dependencies
 */
export class NativeSemaphore {
  constructor(maxPermits) {
    this.permits = maxPermits
    this.maxPermits = maxPermits
    this.waitQueue = []
  }

  async acquire() {
    return new Promise((resolve) => {
      if (this.permits > 0) {
        this.permits--
        resolve()
      } else {
        this.waitQueue.push(resolve)
      }
    })
  }

  release() {
    if (this.waitQueue.length > 0) {
      const resolve = this.waitQueue.shift()
      resolve()
    } else {
      this.permits = Math.min(this.permits + 1, this.maxPermits)
    }
  }

  get available() {
    return this.permits
  }

  get pending() {
    return this.waitQueue.length
  }
}

/**
 * Native Mutex implementation
 */
export class NativeMutex {
  constructor() {
    this.locked = false
    this.waitQueue = []
  }

  async acquire() {
    return new Promise((resolve) => {
      if (!this.locked) {
        this.locked = true
        resolve()
      } else {
        this.waitQueue.push(resolve)
      }
    })
  }

  release() {
    if (this.waitQueue.length > 0) {
      const resolve = this.waitQueue.shift()
      resolve()
    } else {
      this.locked = false
    }
  }

  get isLocked() {
    return this.locked
  }
}

/**
 * Rate limiter using token bucket algorithm
 */
export class NativeRateLimiter {
  constructor(options = {}) {
    this.maxTokens = options.maxTokens || 100
    this.refillRate = options.refillRate || 10 // tokens per second
    this.tokens = this.maxTokens
    this.lastRefill = Date.now()
  }

  async acquire(tokensNeeded = 1) {
    this.refillTokens()

    if (this.tokens >= tokensNeeded) {
      this.tokens -= tokensNeeded
      return true
    }

    // Calculate wait time
    const tokensNeededAfterRefill = tokensNeeded - this.tokens
    const waitTime = (tokensNeededAfterRefill / this.refillRate) * 1000

    await new Promise(resolve => setTimeout(resolve, waitTime))

    this.refillTokens()
    this.tokens = Math.max(0, this.tokens - tokensNeeded)

    return true
  }

  refillTokens() {
    const now = Date.now()
    const timePassed = (now - this.lastRefill) / 1000
    const tokensToAdd = Math.floor(timePassed * this.refillRate)

    if (tokensToAdd > 0) {
      this.tokens = Math.min(this.maxTokens, this.tokens + tokensToAdd)
      this.lastRefill = now
    }
  }
}

export default ConcurrencyHandler