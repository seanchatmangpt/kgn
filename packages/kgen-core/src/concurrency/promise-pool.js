/**
 * Promise Pool Manager - Native JavaScript Concurrency Control
 *
 * Manages concurrent Promise execution with:
 * - Promise.allSettled pools for controlled concurrency
 * - Backpressure handling without external dependencies
 * - Dynamic pool resizing based on performance
 * - Queue management and priority scheduling
 * - Comprehensive metrics and monitoring
 * - Cancellation support via AbortSignal
 *
 * Features:
 * - No RxJS dependency - pure native JavaScript
 * - Adaptive concurrency based on system resources
 * - Failed task retry with exponential backoff
 * - Pool health monitoring and self-healing
 */

export class PromisePool {
  constructor(options = {}) {
    this.options = {
      // Pool configuration
      maxConcurrency: options.maxConcurrency || 10,
      minConcurrency: options.minConcurrency || 1,
      queueLimit: options.queueLimit || 1000,

      // Adaptive behavior
      enableAdaptiveConcurrency: options.enableAdaptiveConcurrency !== false,
      performanceWindowSize: options.performanceWindowSize || 50,
      adaptiveThreshold: options.adaptiveThreshold || 0.8, // 80% success rate threshold

      // Retry configuration
      enableRetry: options.enableRetry !== false,
      maxRetries: options.maxRetries || 3,
      retryDelayMs: options.retryDelayMs || 1000,
      retryBackoffMultiplier: options.retryBackoffMultiplier || 2,

      // Queue management
      enablePriority: options.enablePriority !== false,
      enableStarvationPrevention: options.enableStarvationPrevention !== false,
      starvationThreshold: options.starvationThreshold || 10000, // 10 seconds

      // Monitoring
      enableMetrics: options.enableMetrics !== false,
      metricsInterval: options.metricsInterval || 5000, // 5 seconds

      ...options
    };

    // Pool state
    this.activeTasks = new Map(); // taskId -> task info
    this.taskQueue = new PriorityQueue(this.options.enablePriority);
    this.runningCount = 0;
    this.currentConcurrency = Math.min(this.options.maxConcurrency, this.options.minConcurrency + 1);

    // Metrics and monitoring
    this.metrics = {
      totalTasks: 0,
      completedTasks: 0,
      failedTasks: 0,
      retriedTasks: 0,
      queuedTasks: 0,
      averageExecutionTime: 0,
      averageQueueTime: 0,
      concurrencyHistory: [],
      throughputHistory: [],
      performanceWindow: [],
      lastMetricsUpdate: Date.now()
    };

    // Pool health
    this.health = {
      status: 'healthy', // healthy, degraded, critical
      lastHealthCheck: Date.now(),
      consecutiveFailures: 0,
      adaptiveAdjustments: 0,
      backpressureEvents: 0
    };

    this.isShuttingDown = false;
    this.metricsTimer = null;

    // Start metrics collection
    if (this.options.enableMetrics) {
      this.startMetricsCollection();
    }
  }

  /**
   * Execute a task in the promise pool
   *
   * @param {Function} taskFn - Task function that returns a Promise
   * @param {object} options - Task execution options
   * @returns {Promise} Task result promise
   */
  async execute(taskFn, options = {}) {
    const {
      priority = 5, // 1-10 scale, 10 = highest priority
      timeout = 0, // 0 = no timeout
      signal = null,
      metadata = {},
      retryable = true
    } = options;

    if (this.isShuttingDown) {
      throw new Error('PromisePool is shutting down');
    }

    // Check queue limits
    if (this.taskQueue.size() >= this.options.queueLimit) {
      this.health.backpressureEvents++;
      throw new Error(`Queue limit exceeded (${this.options.queueLimit})`);
    }

    const taskId = this.generateTaskId();
    const queueTime = Date.now();

    // Create task descriptor
    const task = {
      id: taskId,
      fn: taskFn,
      priority,
      timeout,
      signal,
      metadata: {
        ...metadata,
        createdAt: Date.now(),
        queuedAt: queueTime
      },
      retryable,
      retries: 0,
      maxRetries: retryable ? this.options.maxRetries : 0
    };

    // Handle immediate cancellation
    if (signal?.aborted) {
      throw new Error('Task was cancelled before execution');
    }

    return new Promise((resolve, reject) => {
      task.resolve = resolve;
      task.reject = reject;

      // Add cancellation handler
      if (signal) {
        const abortHandler = () => {
          this.cancelTask(taskId, 'Signal aborted');
        };
        signal.addEventListener('abort', abortHandler);
        task.abortHandler = abortHandler;
      }

      // Queue the task
      this.taskQueue.enqueue(task);
      this.metrics.queuedTasks++;

      // Try to process queue
      this.processQueue();
    });
  }

  /**
   * Execute multiple tasks concurrently with backpressure control
   *
   * @param {Array} tasks - Array of task functions or {fn, options} objects
   * @param {object} options - Batch execution options
   * @returns {Promise<Array>} Array of results/errors
   */
  async executeAll(tasks, options = {}) {
    const {
      signal = null,
      stopOnFirstError = false,
      batchSize = this.currentConcurrency,
      onProgress = null
    } = options;

    if (this.isShuttingDown) {
      throw new Error('PromisePool is shutting down');
    }

    const results = [];
    const batchId = this.generateBatchId();
    let completed = 0;
    let errors = 0;

    // Process tasks in batches
    for (let i = 0; i < tasks.length; i += batchSize) {
      const batch = tasks.slice(i, i + batchSize);

      // Create promises for current batch
      const batchPromises = batch.map(async (task, batchIndex) => {
        const taskIndex = i + batchIndex;

        try {
          const taskFn = typeof task === 'function' ? task : task.fn;
          const taskOptions = typeof task === 'function' ? {} : task.options || {};

          const result = await this.execute(taskFn, {
            ...taskOptions,
            signal,
            metadata: {
              batchId,
              taskIndex,
              batchIndex
            }
          });

          completed++;
          if (onProgress) {
            onProgress({ completed, total: tasks.length, errors });
          }

          return { success: true, result, index: taskIndex };

        } catch (error) {
          errors++;
          if (onProgress) {
            onProgress({ completed, total: tasks.length, errors });
          }

          if (stopOnFirstError) {
            throw error;
          }

          return { success: false, error, index: taskIndex };
        }
      });

      // Wait for batch to complete
      const batchResults = await Promise.allSettled(batchPromises);

      // Process batch results
      for (const settledResult of batchResults) {
        if (settledResult.status === 'fulfilled') {
          const taskResult = settledResult.value;
          results[taskResult.index] = taskResult.success ? taskResult.result : taskResult.error;
        } else {
          // This shouldn't happen with our error handling, but just in case
          const error = settledResult.reason;
          results.push(error);

          if (stopOnFirstError) {
            throw error;
          }
        }
      }

      // Check for cancellation between batches
      if (signal?.aborted) {
        throw new Error('Batch execution cancelled');
      }
    }

    return results;
  }

  /**
   * Process queued tasks up to concurrency limit
   */
  async processQueue() {
    while (this.runningCount < this.currentConcurrency && !this.taskQueue.isEmpty() && !this.isShuttingDown) {
      const task = this.taskQueue.dequeue();
      if (!task) break;

      this.runningCount++;
      this.activeTasks.set(task.id, task);

      // Start task execution (don't await - run concurrently)
      this.executeTask(task).then(() => {
        this.runningCount--;
        this.activeTasks.delete(task.id);

        // Try to start more tasks
        this.processQueue();
      });
    }
  }

  /**
   * Execute a single task with retry logic
   */
  async executeTask(task) {
    const startTime = Date.now();
    const queueTime = startTime - task.metadata.queuedAt;

    try {
      // Update queue metrics
      this.updateQueueMetrics(queueTime);

      // Check for starvation prevention
      if (this.options.enableStarvationPrevention) {
        if (queueTime > this.options.starvationThreshold) {
          // Temporarily boost priority for starved tasks
          task.priority = Math.min(10, task.priority + 2);
        }
      }

      // Create execution context
      const executionContext = {
        taskId: task.id,
        attempt: task.retries + 1,
        maxAttempts: task.maxRetries + 1,
        queueTime
      };

      // Execute with timeout if specified
      let result;
      if (task.timeout > 0) {
        result = await Promise.race([
          task.fn(executionContext),
          this.createTimeoutPromise(task.timeout, `Task ${task.id} timed out`)
        ]);
      } else {
        result = await task.fn(executionContext);
      }

      // Task succeeded
      const executionTime = Date.now() - startTime;
      this.updateSuccessMetrics(executionTime);
      this.recordPerformance(true, executionTime);

      // Cleanup
      if (task.abortHandler && task.signal) {
        task.signal.removeEventListener('abort', task.abortHandler);
      }

      task.resolve(result);

    } catch (error) {
      const executionTime = Date.now() - startTime;
      this.recordPerformance(false, executionTime);

      // Check if task should be retried
      if (this.shouldRetryTask(task, error)) {
        await this.retryTask(task, error);
      } else {
        // Task failed permanently
        this.updateFailureMetrics();

        // Cleanup
        if (task.abortHandler && task.signal) {
          task.signal.removeEventListener('abort', task.abortHandler);
        }

        task.reject(error);
      }
    }
  }

  /**
   * Determine if a task should be retried
   */
  shouldRetryTask(task, error) {
    if (!this.options.enableRetry || !task.retryable) {
      return false;
    }

    if (task.retries >= task.maxRetries) {
      return false;
    }

    // Don't retry cancelled tasks
    if (task.signal?.aborted || error.message.includes('cancelled')) {
      return false;
    }

    // Don't retry certain error types
    if (error.name === 'TypeError' || error.message.includes('Invalid')) {
      return false;
    }

    return true;
  }

  /**
   * Retry a failed task with exponential backoff
   */
  async retryTask(task, previousError) {
    task.retries++;
    this.metrics.retriedTasks++;

    // Calculate retry delay with exponential backoff
    const delay = this.options.retryDelayMs *
                 Math.pow(this.options.retryBackoffMultiplier, task.retries - 1);

    // Add jitter to prevent thundering herd
    const jitter = Math.random() * 0.3 * delay; // ±30% jitter
    const actualDelay = delay + jitter;

    // Wait before retry
    await this.sleep(actualDelay);

    // Check if still valid to retry
    if (task.signal?.aborted || this.isShuttingDown) {
      task.reject(new Error('Task cancelled during retry'));
      return;
    }

    // Re-queue the task
    this.taskQueue.enqueue(task);
    this.processQueue();
  }

  /**
   * Cancel a specific task
   */
  cancelTask(taskId, reason = 'Task cancelled') {
    const task = this.activeTasks.get(taskId) || this.taskQueue.findAndRemove(taskId);

    if (task) {
      if (task.abortHandler && task.signal) {
        task.signal.removeEventListener('abort', task.abortHandler);
      }

      task.reject(new Error(reason));
      this.activeTasks.delete(taskId);

      return true;
    }

    return false;
  }

  /**
   * Adaptive concurrency adjustment based on performance
   */
  adjustConcurrency() {
    if (!this.options.enableAdaptiveConcurrency) {
      return;
    }

    const window = this.metrics.performanceWindow;
    if (window.length < this.options.performanceWindowSize) {
      return;
    }

    // Calculate success rate in recent window
    const successful = window.filter(r => r.success).length;
    const successRate = successful / window.length;

    // Calculate average execution time
    const avgExecutionTime = window.reduce((sum, r) => sum + r.executionTime, 0) / window.length;

    let adjustment = 0;

    if (successRate >= this.options.adaptiveThreshold && avgExecutionTime < 5000) {
      // Performance is good, consider increasing concurrency
      if (this.currentConcurrency < this.options.maxConcurrency) {
        adjustment = 1;
      }
    } else if (successRate < this.options.adaptiveThreshold * 0.8) {
      // Performance is poor, decrease concurrency
      if (this.currentConcurrency > this.options.minConcurrency) {
        adjustment = -1;
      }
    }

    if (adjustment !== 0) {
      this.currentConcurrency += adjustment;
      this.health.adaptiveAdjustments++;

      console.log(`Adaptive concurrency: ${this.currentConcurrency} (${adjustment > 0 ? '+' : ''}${adjustment})`);
    }
  }

  /**
   * Record task performance for adaptive behavior
   */
  recordPerformance(success, executionTime) {
    this.metrics.performanceWindow.push({ success, executionTime, timestamp: Date.now() });

    // Trim window to size
    if (this.metrics.performanceWindow.length > this.options.performanceWindowSize) {
      this.metrics.performanceWindow = this.metrics.performanceWindow.slice(-this.options.performanceWindowSize);
    }

    // Check if we should adjust concurrency
    if (this.metrics.performanceWindow.length >= this.options.performanceWindowSize) {
      this.adjustConcurrency();
    }
  }

  /**
   * Update success metrics
   */
  updateSuccessMetrics(executionTime) {
    this.metrics.totalTasks++;
    this.metrics.completedTasks++;

    // Update average execution time
    const completedTasks = this.metrics.completedTasks;
    this.metrics.averageExecutionTime =
      ((this.metrics.averageExecutionTime * (completedTasks - 1)) + executionTime) / completedTasks;

    this.health.consecutiveFailures = 0;
  }

  /**
   * Update failure metrics
   */
  updateFailureMetrics() {
    this.metrics.totalTasks++;
    this.metrics.failedTasks++;
    this.health.consecutiveFailures++;

    // Update health status
    if (this.health.consecutiveFailures >= 5) {
      this.health.status = 'degraded';
    }
    if (this.health.consecutiveFailures >= 10) {
      this.health.status = 'critical';
    }
  }

  /**
   * Update queue time metrics
   */
  updateQueueMetrics(queueTime) {
    this.metrics.queuedTasks++;

    // Update average queue time
    const queuedTasks = this.metrics.queuedTasks;
    this.metrics.averageQueueTime =
      ((this.metrics.averageQueueTime * (queuedTasks - 1)) + queueTime) / queuedTasks;
  }

  /**
   * Start metrics collection timer
   */
  startMetricsCollection() {
    if (this.metricsTimer) {
      return;
    }

    this.metricsTimer = setInterval(() => {
      this.collectMetrics();
    }, this.options.metricsInterval);
  }

  /**
   * Collect and update metrics
   */
  collectMetrics() {
    const now = Date.now();
    const timeSinceLastUpdate = now - this.metrics.lastMetricsUpdate;

    // Record concurrency
    this.metrics.concurrencyHistory.push({
      timestamp: now,
      concurrency: this.currentConcurrency,
      active: this.runningCount,
      queued: this.taskQueue.size()
    });

    // Calculate throughput
    const completedSinceLastUpdate = this.metrics.completedTasks;
    const throughput = timeSinceLastUpdate > 0 ?
      (completedSinceLastUpdate / (timeSinceLastUpdate / 1000)) : 0;

    this.metrics.throughputHistory.push({
      timestamp: now,
      throughput
    });

    // Trim history arrays
    const maxHistory = 1000;
    if (this.metrics.concurrencyHistory.length > maxHistory) {
      this.metrics.concurrencyHistory = this.metrics.concurrencyHistory.slice(-maxHistory / 2);
    }
    if (this.metrics.throughputHistory.length > maxHistory) {
      this.metrics.throughputHistory = this.metrics.throughputHistory.slice(-maxHistory / 2);
    }

    this.metrics.lastMetricsUpdate = now;

    // Update health status
    this.updateHealthStatus();
  }

  /**
   * Update overall health status
   */
  updateHealthStatus() {
    const now = Date.now();

    // Reset health if no recent failures
    if (now - this.health.lastHealthCheck > 60000 && this.health.consecutiveFailures === 0) {
      this.health.status = 'healthy';
    }

    this.health.lastHealthCheck = now;
  }

  /**
   * Create timeout promise
   */
  createTimeoutPromise(timeoutMs, errorMessage) {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(errorMessage));
      }, timeoutMs);
    });
  }

  /**
   * Sleep utility
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Generate unique task ID
   */
  generateTaskId() {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return `task-${timestamp}-${random}`;
  }

  /**
   * Generate unique batch ID
   */
  generateBatchId() {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    return `batch-${timestamp}-${random}`;
  }

  /**
   * Get comprehensive pool metrics
   */
  getMetrics() {
    const throughputs = this.metrics.throughputHistory.map(h => h.throughput);
    const avgThroughput = throughputs.length > 0 ?
      throughputs.reduce((sum, t) => sum + t, 0) / throughputs.length : 0;

    return {
      pool: {
        currentConcurrency: this.currentConcurrency,
        maxConcurrency: this.options.maxConcurrency,
        runningTasks: this.runningCount,
        queuedTasks: this.taskQueue.size(),
        activeTasks: this.activeTasks.size
      },

      tasks: {
        total: this.metrics.totalTasks,
        completed: this.metrics.completedTasks,
        failed: this.metrics.failedTasks,
        retried: this.metrics.retriedTasks,
        successRate: this.metrics.totalTasks > 0 ?
          (this.metrics.completedTasks / this.metrics.totalTasks) * 100 : 0
      },

      performance: {
        averageExecutionTime: this.metrics.averageExecutionTime,
        averageQueueTime: this.metrics.averageQueueTime,
        averageThroughput: avgThroughput,
        maxThroughput: throughputs.length > 0 ? Math.max(...throughputs) : 0
      },

      health: {
        status: this.health.status,
        consecutiveFailures: this.health.consecutiveFailures,
        adaptiveAdjustments: this.health.adaptiveAdjustments,
        backpressureEvents: this.health.backpressureEvents
      },

      configuration: this.options
    };
  }

  /**
   * Shutdown the promise pool
   */
  async shutdown(timeout = 10000) {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;
    const shutdownStart = Date.now();

    // Stop metrics collection
    if (this.metricsTimer) {
      clearInterval(this.metricsTimer);
      this.metricsTimer = null;
    }

    // Cancel all queued tasks
    while (!this.taskQueue.isEmpty()) {
      const task = this.taskQueue.dequeue();
      if (task) {
        this.cancelTask(task.id, 'Pool shutdown');
      }
    }

    // Wait for active tasks to complete
    const maxWait = timeout;
    let waited = 0;
    const checkInterval = 100;

    while (this.activeTasks.size > 0 && waited < maxWait) {
      await this.sleep(checkInterval);
      waited += checkInterval;
    }

    // Force cancel remaining tasks
    for (const taskId of this.activeTasks.keys()) {
      this.cancelTask(taskId, 'Pool shutdown timeout');
    }

    const shutdownTime = Date.now() - shutdownStart;
    console.log(`PromisePool shutdown completed in ${shutdownTime}ms`);
  }
}

/**
 * Priority Queue implementation for task scheduling
 */
class PriorityQueue {
  constructor(enablePriority = true) {
    this.items = [];
    this.enablePriority = enablePriority;
  }

  enqueue(item) {
    if (!this.enablePriority) {
      this.items.push(item);
      return;
    }

    // Insert based on priority (higher priority first)
    let added = false;
    for (let i = 0; i < this.items.length; i++) {
      if (item.priority > this.items[i].priority) {
        this.items.splice(i, 0, item);
        added = true;
        break;
      }
    }

    if (!added) {
      this.items.push(item);
    }
  }

  dequeue() {
    return this.items.shift();
  }

  size() {
    return this.items.length;
  }

  isEmpty() {
    return this.items.length === 0;
  }

  findAndRemove(taskId) {
    const index = this.items.findIndex(item => item.id === taskId);
    if (index !== -1) {
      return this.items.splice(index, 1)[0];
    }
    return null;
  }
}

export default PromisePool;