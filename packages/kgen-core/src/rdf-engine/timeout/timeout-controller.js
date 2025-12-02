/**
 * KGEN RDF Engine Timeout Controller
 *
 * Handles operation timeouts and cancellation using AbortController.
 */

import { TimeoutError } from '../errors/engine-errors.js';

/**
 * Controller for managing operation timeouts and cancellation
 */
export class TimeoutController {
  /**
   * @param {Object} options - Timeout configuration
   * @param {number} [options.parseTimeout=30000] - Parse timeout in ms
   * @param {number} [options.queryTimeout=30000] - Query timeout in ms
   * @param {number} [options.validateTimeout=60000] - Validation timeout in ms
   * @param {number} [options.reasonTimeout=120000] - Reasoning timeout in ms
   */
  constructor(options = {}) {
    this.defaultTimeouts = {
      parse: options.parseTimeout || 30000,
      query: options.queryTimeout || 30000,
      validate: options.validateTimeout || 60000,
      reason: options.reasonTimeout || 120000,
      render: options.renderTimeout || 30000,
      hash: options.hashTimeout || 30000
    };

    this.activeOperations = new Map();
    this.stats = {
      totalOperations: 0,
      timeouts: 0,
      cancelled: 0,
      byOperation: {}
    };

    this.onMetric = null;
  }

  /**
   * Execute function with timeout
   * @param {Function} fn - Async function to execute
   * @param {string} operation - Operation type (parse, query, etc.)
   * @param {Object} [options] - Execution options
   * @param {number} [options.timeout] - Override default timeout
   * @param {AbortSignal} [options.signal] - External abort signal
   * @returns {Promise<*>} Function result
   */
  async withTimeout(fn, operation, options = {}) {
    const timeout = options.timeout || this.defaultTimeouts[operation] || 30000;
    const externalSignal = options.signal;
    const operationId = `${operation}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const controller = new AbortController();
    const startTime = performance.now();

    // Track active operation
    this.activeOperations.set(operationId, {
      operation,
      controller,
      startTime
    });

    // Create timeout promise that rejects
    const timeoutPromise = new Promise((_, reject) => {
      const timer = setTimeout(() => {
        controller.abort();
        this.stats.timeouts++;
        reject(new TimeoutError(`${operation} timeout after ${timeout}ms`, {
          operation,
          timeout,
          elapsed: performance.now() - startTime
        }));
      }, timeout);

      // Store timer for cleanup
      controller.signal.addEventListener('abort', () => clearTimeout(timer));
    });

    // Handle external cancellation
    if (externalSignal) {
      externalSignal.addEventListener('abort', () => {
        controller.abort();
        this.stats.cancelled++;
      });
    }

    try {
      // Race between operation and timeout
      const result = await Promise.race([
        fn({ signal: controller.signal, externalSignal }),
        timeoutPromise
      ]);

      const duration = performance.now() - startTime;
      this.recordMetric(operation, duration);

      return result;
    } finally {
      // Cleanup
      controller.abort(); // Ensures timer is cleared
      this.activeOperations.delete(operationId);
    }
  }

  /**
   * Record operation metric
   * @param {string} operation - Operation type
   * @param {number} duration - Duration in ms
   */
  recordMetric(operation, duration) {
    this.stats.totalOperations++;

    if (!this.stats.byOperation[operation]) {
      this.stats.byOperation[operation] = {
        count: 0,
        totalTime: 0,
        minTime: Infinity,
        maxTime: 0
      };
    }

    const opStats = this.stats.byOperation[operation];
    opStats.count++;
    opStats.totalTime += duration;
    opStats.minTime = Math.min(opStats.minTime, duration);
    opStats.maxTime = Math.max(opStats.maxTime, duration);

    // Emit metric if handler registered
    if (this.onMetric) {
      try {
        this.onMetric({ event: operation, duration });
      } catch {
        // Ignore metric emission errors
      }
    }
  }

  /**
   * Cancel all active operations
   * @param {string} [reason] - Cancellation reason
   */
  cancelAll(reason = 'Cancelled') {
    for (const [id, op] of this.activeOperations) {
      op.controller.abort(new Error(reason));
      this.stats.cancelled++;
    }
    this.activeOperations.clear();
  }

  /**
   * Get count of active operations
   * @returns {number}
   */
  getActiveCount() {
    return this.activeOperations.size;
  }

  /**
   * Get timeout statistics
   * @returns {Object}
   */
  getStats() {
    const stats = { ...this.stats };

    // Calculate averages
    for (const [op, opStats] of Object.entries(stats.byOperation)) {
      if (opStats.count > 0) {
        opStats.avgTime = opStats.totalTime / opStats.count;
      }
    }

    return stats;
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      totalOperations: 0,
      timeouts: 0,
      cancelled: 0,
      byOperation: {}
    };
  }
}
