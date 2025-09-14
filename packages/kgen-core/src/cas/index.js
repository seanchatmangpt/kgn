/**
 * Content-Addressed Storage (CAS) System
 *
 * Main exports for the KGEN CAS system
 */

// Import classes for internal factory function use
import { ImmutableCAS, CASEvent } from './storage.js'
import { AppendOnlyLog, LogLevel, LogOperation } from './append-only-log.js'
import { GitNotesReceipts } from './git-notes-receipts.js'
import { ConcurrencyHandler, NativeSemaphore, NativeMutex, NativeRateLimiter } from './concurrency-handler.js'
import Retrieval from './retrieval.js'
import GarbageCollector from './gc.js'
import CASManager from './manager.js'

// Core CAS implementation
export { ImmutableCAS, CASEvent } from './storage.js'

// Append-only logging system
export { AppendOnlyLog, LogLevel, LogOperation } from './append-only-log.js'

// Git notes receipt system
export { GitNotesReceipts } from './git-notes-receipts.js'

// Native JavaScript concurrency handling
export {
  ConcurrencyHandler,
  NativeSemaphore,
  NativeMutex,
  NativeRateLimiter
} from './concurrency-handler.js'

// Existing CAS components
export { default as Retrieval } from './retrieval.js'
export { default as GarbageCollector } from './gc.js'
export { default as CASManager } from './manager.js'

/**
 * Factory function to create a complete CAS system
 */
export async function createImmutableCAS(options = {}) {
  const {
    storageDir = './cas-storage',
    logDir = './cas-logs',
    gitDir = process.cwd(),
    enableGitReceipts = true,
    enableConcurrencyControl = true,
    maxConcurrentOps = 10,
    ...casOptions
  } = options

  // Create core CAS system
  const cas = new ImmutableCAS({
    storageDir,
    logDir,
    ...casOptions
  })

  // Create append-only log
  const log = new AppendOnlyLog({
    logDir,
    ...options.logOptions
  })

  // Create Git receipts system (optional)
  let receipts = null
  if (enableGitReceipts) {
    receipts = new GitNotesReceipts({
      gitDir,
      ...options.receiptsOptions
    })
  }

  // Create concurrency handler
  let concurrency = null
  if (enableConcurrencyControl) {
    concurrency = new ConcurrencyHandler({
      maxConcurrentOps,
      ...options.concurrencyOptions
    })
  }

  // Create retrieval system
  const retrieval = new Retrieval(options.retrievalOptions)

  // Create garbage collector
  const gc = new GarbageCollector(options.gcOptions)

  // Create manager to coordinate everything
  const manager = new CASManager(options.managerOptions)

  // Initialize all components
  await cas.init()
  await log.init()

  if (receipts) {
    try {
      await receipts.init()
    } catch (error) {
      console.warn('Git receipts initialization failed:', error.message)
      receipts = null
    }
  }

  await retrieval.init(cas)
  await gc.init(cas)
  await manager.init(cas, retrieval, gc)

  /**
   * Enhanced CAS with integrated logging and receipts
   */
  const enhancedCAS = {
    // Core CAS operations
    store: async (key, content, metadata = {}, signal = null) => {
      const operation = async (abortSignal) => {
        const result = await cas.store(key, content, metadata, abortSignal)

        // Log operation
        await log.append({
          level: 'info',
          operation: 'store',
          operationId: result.operationId,
          key,
          hash: result.hash,
          size: result.size,
          existed: result.existed
        })

        // Store receipt if enabled
        if (receipts) {
          try {
            await receipts.storeReceipt({
              type: 'content_stored',
              operation: 'store',
              operationId: result.operationId,
              hash: result.hash,
              details: { key, size: result.size, existed: result.existed }
            })
          } catch (error) {
            console.warn('Failed to store receipt:', error.message)
          }
        }

        return result
      }

      return concurrency ?
        concurrency.execute(operation, { signal }) :
        operation(signal)
    },

    retrieve: async (keyOrHash, signal = null) => {
      const operation = async (abortSignal) => {
        const result = await cas.retrieve(keyOrHash, abortSignal)

        if (result) {
          // Log successful retrieval
          await log.append({
            level: 'info',
            operation: 'retrieve',
            keyOrHash,
            hash: result.hash,
            size: result.metadata?.size
          })

          // Store receipt if enabled
          if (receipts) {
            try {
              await receipts.storeReceipt({
                type: 'content_retrieved',
                operation: 'retrieve',
                hash: result.hash,
                details: { keyOrHash, size: result.metadata?.size }
              })
            } catch (error) {
              console.warn('Failed to store receipt:', error.message)
            }
          }
        }

        return result
      }

      return concurrency ?
        concurrency.execute(operation, { signal }) :
        operation(signal)
    },

    generateDiff: async (fromHash, toHash, options = {}, signal = null) => {
      const operation = async (abortSignal) => {
        const result = await cas.generateDiff(fromHash, toHash, options, abortSignal)

        // Log diff generation
        await log.append({
          level: 'info',
          operation: 'diff_generated',
          fromHash,
          toHash,
          diffHash: result.diffHash,
          size: result.size
        })

        // Store receipt if enabled
        if (receipts) {
          try {
            await receipts.storeReceipt({
              type: 'diff_generated',
              operation: 'generate_diff',
              hash: result.diffHash,
              details: { fromHash, toHash, size: result.size }
            })
          } catch (error) {
            console.warn('Failed to store receipt:', error.message)
          }
        }

        return result
      }

      return concurrency ?
        concurrency.execute(operation, { signal }) :
        operation(signal)
    },

    applyDiff: async (baseHash, diffHash, signal = null) => {
      const operation = async (abortSignal) => {
        const result = await cas.applyDiff(baseHash, diffHash, abortSignal)

        // Log diff application
        await log.append({
          level: 'info',
          operation: 'diff_applied',
          baseHash,
          diffHash,
          resultHash: result.hash,
          size: result.size
        })

        // Store receipt if enabled
        if (receipts) {
          try {
            await receipts.storeReceipt({
              type: 'diff_applied',
              operation: 'apply_diff',
              hash: result.hash,
              details: { baseHash, diffHash, size: result.size }
            })
          } catch (error) {
            console.warn('Failed to store receipt:', error.message)
          }
        }

        return result
      }

      return concurrency ?
        concurrency.execute(operation, { signal }) :
        operation(signal)
    },

    // Passthrough methods
    has: (keyOrHash) => cas.has(keyOrHash),
    getHashByKey: (key) => cas.getHashByKey(key),
    getAllEntries: () => cas.getAllEntries(),
    remove: (keyOrHash) => cas.remove(keyOrHash),
    getStats: () => cas.getStats(),

    // Retrieval system
    retrieval,

    // Garbage collection
    gc,

    // System management
    manager,

    // Logging and audit trail
    log,
    receipts,
    concurrency,

    // Batch operations
    storeBatch: async (entries, signal = null) => {
      const operations = entries.map(({ key, content, metadata }) =>
        () => enhancedCAS.store(key, content, metadata, signal)
      )

      return concurrency ?
        concurrency.executeBatch(operations, { signal }) :
        Promise.allSettled(operations.map(op => op()))
    },

    retrieveBatch: async (keys, signal = null) => {
      const operations = keys.map(key =>
        () => enhancedCAS.retrieve(key, signal)
      )

      return concurrency ?
        concurrency.executeBatch(operations, { signal }) :
        Promise.allSettled(operations.map(op => op()))
    },

    // System control
    shutdown: async () => {
      // Cancel all operations
      if (concurrency) {
        await concurrency.cancelAllOperations()
        await concurrency.waitForCompletion()
      }

      // Shutdown components in reverse order
      await manager.shutdown()
      await gc.shutdown()
      await retrieval.shutdown()

      if (receipts) {
        await receipts.shutdown()
      }

      await log.shutdown()
      await cas.shutdown()
    }
  }

  return enhancedCAS
}

/**
 * Backward-Compatible CAS Class
 * Wraps the new ImmutableCAS architecture for test compatibility
 */
export class CAS {
  constructor(options = {}) {
    this._immutableCAS = null;
    this._options = options;
    this._initialized = false;
  }

  async init() {
    if (!this._initialized) {
      this._immutableCAS = await createImmutableCAS(this._options);
      this._initialized = true;
    }
    return this;
  }

  // Alias for test compatibility
  async initialize() {
    return this.init();
  }

  // Delegate all methods to ImmutableCAS instance
  async store(...args) {
    await this.init();
    return this._immutableCAS.store(...args);
  }

  async retrieve(...args) {
    await this.init();
    return this._immutableCAS.retrieve(...args);
  }

  async has(...args) {
    await this.init();
    return this._immutableCAS.has(...args);
  }

  async getHashByKey(...args) {
    await this.init();
    return this._immutableCAS.getHashByKey(...args);
  }

  async getAllEntries(...args) {
    await this.init();
    return this._immutableCAS.getAllEntries(...args);
  }

  async remove(...args) {
    await this.init();
    return this._immutableCAS.remove(...args);
  }

  async getStats(...args) {
    await this.init();
    return this._immutableCAS.getStats(...args);
  }

  async generateDiff(...args) {
    await this.init();
    return this._immutableCAS.generateDiff(...args);
  }

  async applyDiff(...args) {
    await this.init();
    return this._immutableCAS.applyDiff(...args);
  }

  async shutdown(...args) {
    if (this._immutableCAS) {
      return this._immutableCAS.shutdown(...args);
    }
  }

  // Access to subsystems for advanced usage
  get retrieval() {
    return this._immutableCAS?.retrieval;
  }

  get gc() {
    return this._immutableCAS?.gc;
  }

  get manager() {
    return this._immutableCAS?.manager;
  }

  get log() {
    return this._immutableCAS?.log;
  }

  get receipts() {
    return this._immutableCAS?.receipts;
  }

  get concurrency() {
    return this._immutableCAS?.concurrency;
  }
}

// Default export
export default createImmutableCAS