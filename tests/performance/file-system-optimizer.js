/**
 * KGEN File System Performance Optimizer
 *
 * Optimizes file system operations for better temporary file cleanup
 * and overall I/O performance in the KGEN test suite.
 */

import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import { performance } from 'perf_hooks';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';

export class FileSystemOptimizer {
  constructor() {
    this.tempBasePath = path.join(os.tmpdir(), 'kgen-optimized');
    this.cleanupQueue = new Set();
    this.cleanupBatchSize = 100;
    this.cleanupIntervalMs = 5000; // 5 seconds
    this.maxConcurrentOperations = Math.min(os.cpus().length * 2, 8);
    this.operationPool = new Map();
  }

  /**
   * Initialize optimized file system operations
   */
  async initialize() {
    // Ensure base temp directory exists
    await fs.ensureDir(this.tempBasePath);

    // Start background cleanup process
    this.startBackgroundCleanup();

    // Pre-warm the operation pool
    await this.preWarmOperationPool();

    console.log('🚀 File system optimizer initialized');
  }

  /**
   * Pre-warm operation pool for faster execution
   */
  async preWarmOperationPool() {
    const warmupTasks = [];

    for (let i = 0; i < this.maxConcurrentOperations; i++) {
      warmupTasks.push(this.createOperationWorker());
    }

    await Promise.all(warmupTasks);
  }

  /**
   * Create worker for file operations
   */
  async createOperationWorker() {
    if (!isMainThread) return null;

    const workerId = Math.random().toString(36).substr(2, 9);
    const worker = new Worker(__filename, {
      workerData: {
        workerId,
        tempBasePath: this.tempBasePath
      }
    });

    this.operationPool.set(workerId, {
      worker,
      busy: false,
      operations: 0
    });

    return workerId;
  }

  /**
   * Optimized temporary file creation
   */
  async createTempFile(fileName, content = '', subDir = '') {
    const startTime = performance.now();

    try {
      // Generate unique file path
      const timestamp = Date.now();
      const random = Math.random().toString(36).substr(2, 9);
      const safeName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
      const fullPath = path.join(
        this.tempBasePath,
        subDir,
        `${timestamp}_${random}_${safeName}`
      );

      // Ensure directory exists
      await fs.ensureDir(path.dirname(fullPath));

      // Write file with optimized options
      await fs.writeFile(fullPath, content, {
        encoding: 'utf8',
        flag: 'w',
        mode: 0o644
      });

      // Add to cleanup queue
      this.scheduleCleanup(fullPath);

      const duration = performance.now() - startTime;

      return {
        path: fullPath,
        success: true,
        duration,
        size: Buffer.byteLength(content, 'utf8')
      };

    } catch (error) {
      return {
        path: null,
        success: false,
        error: error.message,
        duration: performance.now() - startTime
      };
    }
  }

  /**
   * Optimized temporary directory creation
   */
  async createTempDirectory(dirName = '') {
    const startTime = performance.now();

    try {
      const timestamp = Date.now();
      const random = Math.random().toString(36).substr(2, 9);
      const safeName = dirName.replace(/[^a-zA-Z0-9.-]/g, '_') || 'temp';
      const fullPath = path.join(
        this.tempBasePath,
        `${timestamp}_${random}_${safeName}`
      );

      await fs.ensureDir(fullPath);
      this.scheduleCleanup(fullPath);

      return {
        path: fullPath,
        success: true,
        duration: performance.now() - startTime
      };

    } catch (error) {
      return {
        path: null,
        success: false,
        error: error.message,
        duration: performance.now() - startTime
      };
    }
  }

  /**
   * Batch file operations for better performance
   */
  async batchFileOperations(operations) {
    const startTime = performance.now();
    const results = [];
    const batches = this.createBatches(operations, this.maxConcurrentOperations);

    for (const batch of batches) {
      const batchPromises = batch.map(op => this.executeFileOperation(op));
      const batchResults = await Promise.allSettled(batchPromises);

      results.push(...batchResults.map((result, index) => ({
        operation: batch[index],
        success: result.status === 'fulfilled',
        result: result.status === 'fulfilled' ? result.value : null,
        error: result.status === 'rejected' ? result.reason?.message : null
      })));
    }

    return {
      results,
      totalOperations: operations.length,
      successCount: results.filter(r => r.success).length,
      duration: performance.now() - startTime
    };
  }

  /**
   * Execute individual file operation
   */
  async executeFileOperation(operation) {
    const { type, source, destination, content, options = {} } = operation;

    switch (type) {
      case 'copy':
        return await fs.copy(source, destination, options);
      case 'move':
        return await fs.move(source, destination, options);
      case 'write':
        return await fs.writeFile(destination, content, options);
      case 'read':
        return await fs.readFile(source, options.encoding || 'utf8');
      case 'delete':
        return await fs.remove(source);
      case 'mkdir':
        return await fs.ensureDir(destination);
      default:
        throw new Error(`Unknown operation type: ${type}`);
    }
  }

  /**
   * Create batches for parallel processing
   */
  createBatches(items, batchSize) {
    const batches = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  /**
   * Schedule file/directory for cleanup
   */
  scheduleCleanup(filePath) {
    this.cleanupQueue.add(filePath);
  }

  /**
   * Start background cleanup process
   */
  startBackgroundCleanup() {
    setInterval(async () => {
      await this.performCleanup();
    }, this.cleanupIntervalMs);
  }

  /**
   * Perform batch cleanup of temporary files
   */
  async performCleanup() {
    if (this.cleanupQueue.size === 0) return;

    const startTime = performance.now();
    const itemsToClean = Array.from(this.cleanupQueue).slice(0, this.cleanupBatchSize);

    // Clear items from queue
    itemsToClean.forEach(item => this.cleanupQueue.delete(item));

    // Perform cleanup in parallel batches
    const cleanupPromises = itemsToClean.map(async (filePath) => {
      try {
        const exists = await fs.pathExists(filePath);
        if (exists) {
          await fs.remove(filePath);
          return { path: filePath, success: true };
        }
        return { path: filePath, success: true, skipped: true };
      } catch (error) {
        return { path: filePath, success: false, error: error.message };
      }
    });

    const results = await Promise.allSettled(cleanupPromises);
    const successCount = results.filter(r =>
      r.status === 'fulfilled' && r.value.success
    ).length;

    const duration = performance.now() - startTime;

    if (itemsToClean.length > 0) {
      console.log(
        `🧹 Cleaned ${successCount}/${itemsToClean.length} items in ${Math.round(duration)}ms`
      );
    }

    return {
      itemsCleaned: successCount,
      totalItems: itemsToClean.length,
      duration,
      remaining: this.cleanupQueue.size
    };
  }

  /**
   * Optimized file reading with streaming for large files
   */
  async readFileOptimized(filePath, options = {}) {
    const stats = await fs.stat(filePath);
    const maxSize = options.maxSize || 10 * 1024 * 1024; // 10MB default

    if (stats.size > maxSize) {
      // Use streaming for large files
      return this.readFileStream(filePath, options);
    } else {
      // Use regular read for small files
      return fs.readFile(filePath, options.encoding || 'utf8');
    }
  }

  /**
   * Stream-based file reading
   */
  async readFileStream(filePath, options = {}) {
    const chunks = [];
    const stream = fs.createReadStream(filePath, {
      encoding: options.encoding || 'utf8',
      highWaterMark: options.chunkSize || 64 * 1024 // 64KB chunks
    });

    for await (const chunk of stream) {
      chunks.push(chunk);

      // Prevent memory issues with extremely large files
      if (chunks.length > 1000) {
        throw new Error('File too large for streaming read');
      }
    }

    return chunks.join('');
  }

  /**
   * Force immediate cleanup of all temporary files
   */
  async forceCleanup() {
    const startTime = performance.now();
    const allItems = Array.from(this.cleanupQueue);

    // Clear the queue
    this.cleanupQueue.clear();

    // Remove base temp directory entirely
    try {
      await fs.remove(this.tempBasePath);
      await fs.ensureDir(this.tempBasePath);
    } catch (error) {
      console.warn('Warning during force cleanup:', error.message);
    }

    const duration = performance.now() - startTime;

    console.log(`🧹 Force cleanup completed: ${allItems.length} items in ${Math.round(duration)}ms`);

    return {
      itemsCleaned: allItems.length,
      duration
    };
  }

  /**
   * Get file system performance metrics
   */
  async getPerformanceMetrics() {
    const stats = await fs.stat(this.tempBasePath).catch(() => null);

    return {
      tempBasePath: this.tempBasePath,
      queueSize: this.cleanupQueue.size,
      baseDirectoryExists: stats !== null,
      baseDirectorySize: stats?.size || 0,
      maxConcurrentOperations: this.maxConcurrentOperations,
      cleanupInterval: this.cleanupIntervalMs,
      operationPoolSize: this.operationPool.size
    };
  }

  /**
   * Cleanup and shutdown optimizer
   */
  async shutdown() {
    // Force cleanup all remaining files
    await this.forceCleanup();

    // Terminate worker threads
    for (const [workerId, workerInfo] of this.operationPool) {
      if (workerInfo.worker) {
        await workerInfo.worker.terminate();
      }
    }

    this.operationPool.clear();

    console.log('🛑 File system optimizer shutdown complete');
  }
}

// Worker thread code for file operations
if (!isMainThread && workerData) {
  const { workerId, tempBasePath } = workerData;

  parentPort?.on('message', async (message) => {
    const { operation, operationId } = message;

    try {
      const result = await executeWorkerOperation(operation, tempBasePath);
      parentPort?.postMessage({
        operationId,
        success: true,
        result
      });
    } catch (error) {
      parentPort?.postMessage({
        operationId,
        success: false,
        error: error.message
      });
    }
  });

  async function executeWorkerOperation(operation, basePath) {
    const { type, source, destination, content } = operation;

    switch (type) {
      case 'bulkDelete':
        // Optimized bulk deletion
        const items = Array.isArray(source) ? source : [source];
        const results = [];

        for (const item of items) {
          try {
            await fs.remove(item);
            results.push({ path: item, success: true });
          } catch (error) {
            results.push({ path: item, success: false, error: error.message });
          }
        }

        return results;

      default:
        throw new Error(`Unknown worker operation: ${type}`);
    }
  }
}

/**
 * Create optimized test utilities for file system operations
 */
export function createFileSystemTestUtils(optimizer) {
  return {
    /**
     * Create temporary test file with automatic cleanup
     */
    async createTestFile(name, content = 'test content') {
      const result = await optimizer.createTempFile(name, content);
      if (!result.success) {
        throw new Error(`Failed to create test file: ${result.error}`);
      }
      return result.path;
    },

    /**
     * Create temporary test directory with automatic cleanup
     */
    async createTestDir(name = 'test-dir') {
      const result = await optimizer.createTempDirectory(name);
      if (!result.success) {
        throw new Error(`Failed to create test directory: ${result.error}`);
      }
      return result.path;
    },

    /**
     * Batch create multiple test files
     */
    async createTestFiles(fileSpecs) {
      const operations = fileSpecs.map(spec => ({
        type: 'write',
        destination: path.join(optimizer.tempBasePath, spec.name),
        content: spec.content || 'test content'
      }));

      return optimizer.batchFileOperations(operations);
    },

    /**
     * Quick cleanup for individual tests
     */
    async quickCleanup() {
      return optimizer.performCleanup();
    }
  };
}

export default FileSystemOptimizer;