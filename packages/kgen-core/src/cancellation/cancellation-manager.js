/**
 * Cancellation Manager - Native JavaScript AbortController Integration
 *
 * Provides cancellation support for all async operations in KGEN:
 * - AbortSignal integration for all long-running operations
 * - Graceful cleanup and resource management
 * - Cancellation propagation through operation chains
 * - Performance monitoring of cancellation overhead
 *
 * Features:
 * - Native AbortController/AbortSignal support
 * - Timeout-based auto-cancellation
 * - Hierarchical cancellation (parent cancels children)
 * - Cleanup callback registration
 * - Cancellation reason tracking
 */

export class CancellationManager {
  constructor(options = {}) {
    this.options = {
      defaultTimeout: options.defaultTimeout || 300000, // 5 minutes
      enableMetrics: options.enableMetrics !== false,
      maxConcurrentOperations: options.maxConcurrentOperations || 100,
      cleanupTimeout: options.cleanupTimeout || 5000, // 5 seconds for cleanup
      ...options
    };

    // Active operations tracking
    this.activeOperations = new Map();
    this.operationHierarchy = new Map(); // parent -> children mapping
    this.cleanupCallbacks = new Map(); // operation -> cleanup functions

    // Metrics
    this.metrics = {
      totalOperations: 0,
      cancelledOperations: 0,
      timeoutCancellations: 0,
      manualCancellations: 0,
      cleanupFailures: 0,
      averageCancellationTime: 0,
      cancellationOverhead: []
    };

    // Global cancellation state
    this.globalController = new AbortController();
    this.isShuttingDown = false;
  }

  /**
   * Create a cancellable operation with AbortSignal
   *
   * @param {string} operationId - Unique operation identifier
   * @param {object} options - Operation options
   * @returns {object} Operation context with AbortSignal
   */
  createOperation(operationId, options = {}) {
    if (this.isShuttingDown) {
      throw new Error('CancellationManager is shutting down - no new operations allowed');
    }

    const {
      timeout = this.options.defaultTimeout,
      parentId = null,
      metadata = {},
      cleanupFn = null
    } = options;

    // Create operation-specific controller
    const controller = new AbortController();
    const startTime = Date.now();

    // Create operation context
    const operation = {
      id: operationId,
      controller,
      signal: controller.signal,
      startTime,
      timeout,
      parentId,
      children: new Set(),
      metadata: {
        ...metadata,
        createdAt: startTime,
        createdBy: 'CancellationManager'
      },
      status: 'active',
      cancellationReason: null
    };

    // Set up timeout if specified
    let timeoutId = null;
    if (timeout > 0) {
      timeoutId = setTimeout(() => {
        this.cancelOperation(operationId, 'timeout', `Operation timed out after ${timeout}ms`);
      }, timeout);

      operation.timeoutId = timeoutId;
    }

    // Register cleanup function
    if (cleanupFn) {
      this.cleanupCallbacks.set(operationId, cleanupFn);
    }

    // Set up hierarchy
    if (parentId && this.activeOperations.has(parentId)) {
      const parent = this.activeOperations.get(parentId);
      parent.children.add(operationId);

      if (!this.operationHierarchy.has(parentId)) {
        this.operationHierarchy.set(parentId, new Set());
      }
      this.operationHierarchy.get(parentId).add(operationId);
    }

    // Set up cancellation event handlers
    controller.signal.addEventListener('abort', () => {
      operation.status = 'cancelled';
      operation.cancellationTime = Date.now();
      operation.duration = operation.cancellationTime - operation.startTime;

      // Clear timeout
      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      // Update metrics
      if (this.options.enableMetrics) {
        this.updateCancellationMetrics(operation);
      }
    });

    // Register with global cancellation
    const globalAbortHandler = () => {
      this.cancelOperation(operationId, 'shutdown', 'System shutdown requested');
    };
    this.globalController.signal.addEventListener('abort', globalAbortHandler);
    operation.globalAbortHandler = globalAbortHandler;

    // Store operation
    this.activeOperations.set(operationId, operation);
    this.metrics.totalOperations++;

    return {
      id: operationId,
      signal: controller.signal,
      isActive: () => this.isOperationActive(operationId),
      cancel: (reason) => this.cancelOperation(operationId, 'manual', reason),
      addCleanup: (cleanupFn) => this.addCleanupCallback(operationId, cleanupFn),
      createChild: (childId, childOptions = {}) =>
        this.createOperation(childId, { ...childOptions, parentId: operationId })
    };
  }

  /**
   * Cancel an operation and all its children
   *
   * @param {string} operationId - Operation to cancel
   * @param {string} type - Cancellation type ('manual', 'timeout', 'shutdown', 'parent')
   * @param {string} reason - Human-readable cancellation reason
   */
  async cancelOperation(operationId, type = 'manual', reason = 'Operation cancelled') {
    const operation = this.activeOperations.get(operationId);
    if (!operation || operation.status !== 'active') {
      return false; // Already cancelled or doesn't exist
    }

    const cancellationStart = Date.now();

    try {
      // Set cancellation info
      operation.cancellationReason = { type, reason, timestamp: cancellationStart };

      // Cancel all children first
      const children = this.operationHierarchy.get(operationId) || new Set();
      const childCancellations = Array.from(children).map(childId =>
        this.cancelOperation(childId, 'parent', `Parent operation ${operationId} cancelled`)
      );

      // Wait for child cancellations
      await Promise.allSettled(childCancellations);

      // Abort the operation
      operation.controller.abort();

      // Run cleanup
      await this.runCleanup(operationId);

      // Update metrics
      switch (type) {
        case 'timeout':
          this.metrics.timeoutCancellations++;
          break;
        case 'manual':
          this.metrics.manualCancellations++;
          break;
      }

      const cancellationTime = Date.now() - cancellationStart;
      this.metrics.cancellationOverhead.push(cancellationTime);

      return true;

    } catch (error) {
      console.warn(`Failed to cancel operation ${operationId}:`, error.message);
      return false;
    } finally {
      // Cleanup operation tracking
      this.cleanup(operationId);
    }
  }

  /**
   * Complete an operation successfully
   *
   * @param {string} operationId - Operation to complete
   */
  async completeOperation(operationId) {
    const operation = this.activeOperations.get(operationId);
    if (!operation) {
      return false;
    }

    operation.status = 'completed';
    operation.completionTime = Date.now();
    operation.duration = operation.completionTime - operation.startTime;

    // Clear timeout
    if (operation.timeoutId) {
      clearTimeout(operation.timeoutId);
    }

    // Run cleanup
    await this.runCleanup(operationId);

    // Cleanup tracking
    this.cleanup(operationId);

    return true;
  }

  /**
   * Check if operation is still active
   */
  isOperationActive(operationId) {
    const operation = this.activeOperations.get(operationId);
    return operation && operation.status === 'active' && !operation.signal.aborted;
  }

  /**
   * Get operation status and metadata
   */
  getOperationStatus(operationId) {
    const operation = this.activeOperations.get(operationId);
    if (!operation) {
      return null;
    }

    return {
      id: operation.id,
      status: operation.status,
      startTime: operation.startTime,
      duration: operation.duration || (Date.now() - operation.startTime),
      timeout: operation.timeout,
      parentId: operation.parentId,
      childCount: operation.children.size,
      isAborted: operation.signal.aborted,
      cancellationReason: operation.cancellationReason,
      metadata: operation.metadata
    };
  }

  /**
   * Add cleanup callback for operation
   */
  addCleanupCallback(operationId, cleanupFn) {
    if (!this.cleanupCallbacks.has(operationId)) {
      this.cleanupCallbacks.set(operationId, []);
    }

    const callbacks = this.cleanupCallbacks.get(operationId);
    if (Array.isArray(callbacks)) {
      callbacks.push(cleanupFn);
    } else {
      this.cleanupCallbacks.set(operationId, [callbacks, cleanupFn]);
    }
  }

  /**
   * Run cleanup functions for an operation
   */
  async runCleanup(operationId) {
    const callbacks = this.cleanupCallbacks.get(operationId);
    if (!callbacks) {
      return;
    }

    const cleanupCallbacks = Array.isArray(callbacks) ? callbacks : [callbacks];
    const cleanupPromises = cleanupCallbacks.map(async (callback) => {
      try {
        // Create cleanup-specific AbortController with timeout
        const cleanupController = new AbortController();
        const cleanupTimeout = setTimeout(() => {
          cleanupController.abort();
        }, this.options.cleanupTimeout);

        await callback(cleanupController.signal);
        clearTimeout(cleanupTimeout);

      } catch (error) {
        console.warn(`Cleanup failed for operation ${operationId}:`, error.message);
        this.metrics.cleanupFailures++;
      }
    });

    await Promise.allSettled(cleanupPromises);
  }

  /**
   * Cleanup operation tracking
   */
  cleanup(operationId) {
    const operation = this.activeOperations.get(operationId);
    if (!operation) {
      return;
    }

    // Remove global abort handler
    if (operation.globalAbortHandler) {
      this.globalController.signal.removeEventListener('abort', operation.globalAbortHandler);
    }

    // Remove from parent's children
    if (operation.parentId) {
      const parent = this.activeOperations.get(operation.parentId);
      if (parent) {
        parent.children.delete(operationId);
      }

      const parentChildren = this.operationHierarchy.get(operation.parentId);
      if (parentChildren) {
        parentChildren.delete(operationId);
        if (parentChildren.size === 0) {
          this.operationHierarchy.delete(operation.parentId);
        }
      }
    }

    // Remove from tracking
    this.activeOperations.delete(operationId);
    this.cleanupCallbacks.delete(operationId);
    this.operationHierarchy.delete(operationId);
  }

  /**
   * Cancel all active operations
   */
  async cancelAll(reason = 'Bulk cancellation') {
    const cancellationPromises = Array.from(this.activeOperations.keys())
      .map(operationId => this.cancelOperation(operationId, 'manual', reason));

    const results = await Promise.allSettled(cancellationPromises);

    return {
      total: cancellationPromises.length,
      successful: results.filter(r => r.status === 'fulfilled' && r.value === true).length,
      failed: results.filter(r => r.status === 'rejected' || r.value === false).length
    };
  }

  /**
   * Shutdown the cancellation manager
   */
  async shutdown(timeout = 10000) {
    if (this.isShuttingDown) {
      return;
    }

    this.isShuttingDown = true;
    const shutdownStart = Date.now();

    try {
      // Signal global cancellation
      this.globalController.abort();

      // Cancel all operations
      await this.cancelAll('System shutdown');

      // Wait for operations to complete or timeout
      const checkInterval = 100; // 100ms
      const maxWait = timeout;
      let waited = 0;

      while (this.activeOperations.size > 0 && waited < maxWait) {
        await new Promise(resolve => setTimeout(resolve, checkInterval));
        waited += checkInterval;
      }

      if (this.activeOperations.size > 0) {
        console.warn(`Shutdown timeout: ${this.activeOperations.size} operations still active`);
      }

      const shutdownTime = Date.now() - shutdownStart;
      console.log(`CancellationManager shutdown completed in ${shutdownTime}ms`);

    } catch (error) {
      console.error('Error during CancellationManager shutdown:', error);
    }
  }

  /**
   * Update cancellation metrics
   */
  updateCancellationMetrics(operation) {
    this.metrics.cancelledOperations++;

    // Update average cancellation time
    const cancellationTime = operation.duration || 0;
    const totalCancelled = this.metrics.cancelledOperations;
    this.metrics.averageCancellationTime =
      ((this.metrics.averageCancellationTime * (totalCancelled - 1)) + cancellationTime) / totalCancelled;

    // Keep only recent overhead measurements
    if (this.metrics.cancellationOverhead.length > 1000) {
      this.metrics.cancellationOverhead = this.metrics.cancellationOverhead.slice(-500);
    }
  }

  /**
   * Get comprehensive metrics
   */
  getMetrics() {
    const now = Date.now();
    const activeOps = Array.from(this.activeOperations.values());

    // Calculate overhead statistics
    const overheads = this.metrics.cancellationOverhead;
    const avgOverhead = overheads.length > 0 ?
      overheads.reduce((sum, time) => sum + time, 0) / overheads.length : 0;
    const maxOverhead = overheads.length > 0 ? Math.max(...overheads) : 0;

    return {
      operations: {
        total: this.metrics.totalOperations,
        active: this.activeOperations.size,
        completed: this.metrics.totalOperations - this.metrics.cancelledOperations - this.activeOperations.size,
        cancelled: this.metrics.cancelledOperations,
        cancellationRate: this.metrics.totalOperations > 0 ?
          (this.metrics.cancelledOperations / this.metrics.totalOperations) * 100 : 0
      },

      cancellations: {
        total: this.metrics.cancelledOperations,
        byTimeout: this.metrics.timeoutCancellations,
        byManual: this.metrics.manualCancellations,
        averageTime: this.metrics.averageCancellationTime
      },

      performance: {
        averageOverhead: avgOverhead,
        maxOverhead: maxOverhead,
        cleanupFailures: this.metrics.cleanupFailures,
        overheadSamples: overheads.length
      },

      activeOperations: activeOps.map(op => ({
        id: op.id,
        duration: now - op.startTime,
        hasChildren: op.children.size > 0,
        childCount: op.children.size,
        parentId: op.parentId
      })),

      hierarchy: {
        rootOperations: activeOps.filter(op => !op.parentId).length,
        totalChildren: Array.from(this.operationHierarchy.values())
          .reduce((sum, children) => sum + children.size, 0)
      },

      system: {
        isShuttingDown: this.isShuttingDown,
        defaultTimeout: this.options.defaultTimeout,
        maxConcurrent: this.options.maxConcurrentOperations
      }
    };
  }

  /**
   * Reset metrics (for testing)
   */
  resetMetrics() {
    this.metrics = {
      totalOperations: 0,
      cancelledOperations: 0,
      timeoutCancellations: 0,
      manualCancellations: 0,
      cleanupFailures: 0,
      averageCancellationTime: 0,
      cancellationOverhead: []
    };
  }

  /**
   * Create a Promise that can be cancelled
   *
   * @param {Function} executor - Promise executor function
   * @param {string} operationId - Operation identifier
   * @param {object} options - Cancellation options
   * @returns {Promise} Cancellable promise
   */
  createCancellablePromise(executor, operationId, options = {}) {
    const operation = this.createOperation(operationId, options);

    return new Promise((resolve, reject) => {
      // Handle cancellation
      if (operation.signal.aborted) {
        reject(new Error(`Operation ${operationId} was cancelled before starting`));
        return;
      }

      operation.signal.addEventListener('abort', () => {
        const reason = this.activeOperations.get(operationId)?.cancellationReason ||
                     { type: 'unknown', reason: 'Operation cancelled' };
        reject(new Error(`Operation cancelled: ${reason.reason}`));
      });

      // Execute the promise
      try {
        executor(resolve, reject, operation.signal);
      } catch (error) {
        this.completeOperation(operationId);
        reject(error);
      }
    }).finally(() => {
      this.completeOperation(operationId);
    });
  }
}

export default CancellationManager;