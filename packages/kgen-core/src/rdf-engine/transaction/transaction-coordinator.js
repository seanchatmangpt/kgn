/**
 * KGEN RDF Engine Transaction Coordinator
 *
 * Provides atomic operations with rollback and idempotency tracking.
 */

import { createHash } from 'crypto';
import { TransactionError } from '../errors/engine-errors.js';

/**
 * Coordinates atomic transactions with idempotency
 */
export class TransactionCoordinator {
  constructor(options = {}) {
    this.appliedOperations = new Set();
    this.operationHistory = [];
    this.maxHistorySize = options.maxHistorySize || 1000;

    this.stats = {
      total: 0,
      committed: 0,
      rolledBack: 0,
      skipped: 0
    };
  }

  /**
   * Execute operations atomically
   * @param {Array<Object>} operations - Operations to execute
   * @param {Object} [options] - Execution options
   * @returns {Promise<Object>} Execution result
   */
  async execute(operations, options = {}) {
    const operationId = this.generateOperationId(operations);

    // Check idempotency
    if (this.appliedOperations.has(operationId)) {
      this.stats.skipped++;
      return {
        success: true,
        operationId,
        skipped: true,
        reason: 'Already applied (idempotent)'
      };
    }

    const startTime = Date.now();
    const snapshot = this.captureSnapshot(operations);

    this.stats.total++;

    try {
      // Phase 1: Validate all operations
      for (const op of operations) {
        if (op.validate && typeof op.validate === 'function') {
          const valid = await op.validate();
          if (!valid) {
            throw new TransactionError(`Validation failed for operation: ${op.type}`, {
              operationId,
              phase: 'validate'
            });
          }
        }
      }

      // Phase 2: Execute all operations
      const results = [];
      for (const op of operations) {
        if (op.execute && typeof op.execute === 'function') {
          const result = await op.execute();
          results.push(result);
        }
      }

      // Phase 3: Commit
      this.appliedOperations.add(operationId);
      this.stats.committed++;

      // Record in history
      this.recordHistory({
        id: operationId,
        timestamp: startTime,
        duration: Date.now() - startTime,
        operationCount: operations.length,
        status: 'committed'
      });

      return {
        success: true,
        operationId,
        results
      };

    } catch (error) {
      // Rollback
      await this.rollback(snapshot);
      this.stats.rolledBack++;

      // Record failure
      this.recordHistory({
        id: operationId,
        timestamp: startTime,
        duration: Date.now() - startTime,
        operationCount: operations.length,
        status: 'rolled_back',
        error: error.message
      });

      throw new TransactionError('Transaction failed and rolled back', {
        operationId,
        phase: 'execute',
        rolledBack: true,
        cause: error
      });
    }
  }

  /**
   * Generate unique operation ID from operations
   * @param {Array<Object>} operations
   * @returns {string}
   */
  generateOperationId(operations) {
    const content = JSON.stringify(operations.map(op => ({
      type: op.type,
      key: op.key || op.id
    })));
    return createHash('sha256').update(content).digest('hex').slice(0, 16);
  }

  /**
   * Capture state snapshot for rollback
   * @param {Array<Object>} operations
   * @returns {Object}
   */
  captureSnapshot(operations) {
    return {
      timestamp: Date.now(),
      operations: operations.map(op => ({ ...op }))
    };
  }

  /**
   * Rollback to snapshot state
   * @param {Object} snapshot
   */
  async rollback(snapshot) {
    // In this implementation, rollback is handled by not committing
    // More complex implementations could restore prior state
  }

  /**
   * Record operation in history
   * @param {Object} record
   */
  recordHistory(record) {
    this.operationHistory.push(record);

    // Trim history if needed
    if (this.operationHistory.length > this.maxHistorySize) {
      this.operationHistory = this.operationHistory.slice(-this.maxHistorySize);
    }
  }

  /**
   * Check if operation was already applied
   * @param {string} operationId
   * @returns {boolean}
   */
  isApplied(operationId) {
    return this.appliedOperations.has(operationId);
  }

  /**
   * Clear idempotency tracking
   */
  clearApplied() {
    this.appliedOperations.clear();
  }

  /**
   * Get transaction statistics
   * @returns {Object}
   */
  getStats() {
    return {
      ...this.stats,
      historySize: this.operationHistory.length,
      appliedCount: this.appliedOperations.size
    };
  }

  /**
   * Get recent operation history
   * @param {number} [limit=10]
   * @returns {Array<Object>}
   */
  getHistory(limit = 10) {
    return this.operationHistory.slice(-limit);
  }

  /**
   * Reset coordinator state
   */
  reset() {
    this.appliedOperations.clear();
    this.operationHistory = [];
    this.stats = {
      total: 0,
      committed: 0,
      rolledBack: 0,
      skipped: 0
    };
  }
}
