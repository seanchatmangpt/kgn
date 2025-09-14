/**
 * Chunked Writer - Large File Streaming Writer with Backpressure
 *
 * Handles writing large files in chunks with:
 * - Configurable chunk sizes for memory efficiency
 * - Backpressure handling to prevent memory overflow
 * - Progress tracking and reporting
 * - Cancellation support via AbortSignal
 * - Atomic write operations with rollback
 * - Native JavaScript streams integration
 */

import { createWriteStream, promises as fs } from 'fs';
import { pipeline, Readable, Transform } from 'stream';
import { promisify } from 'util';
import { dirname } from 'path';

const pipelineAsync = promisify(pipeline);

export class ChunkedWriter {
  constructor(options = {}) {
    this.options = {
      // Chunk configuration
      chunkSize: options.chunkSize || 64 * 1024, // 64KB default chunks
      maxConcurrentChunks: options.maxConcurrentChunks || 3,
      bufferSize: options.bufferSize || 1024 * 1024, // 1MB buffer

      // Backpressure configuration
      highWaterMark: options.highWaterMark || 16, // Stream high water mark
      maxBackpressureDelay: options.maxBackpressureDelay || 100, // 100ms max delay
      backpressureThreshold: options.backpressureThreshold || 0.8, // 80% buffer full

      // Progress and monitoring
      enableProgress: options.enableProgress !== false,
      progressInterval: options.progressInterval || 1000, // 1 second

      // Safety and reliability
      enableChecksum: options.enableChecksum !== false,
      atomicWrites: options.atomicWrites !== false,
      tempSuffix: options.tempSuffix || '.tmp',

      ...options
    };

    // State tracking
    this.activeWrites = new Map();
    this.metrics = {
      totalWrites: 0,
      totalBytes: 0,
      totalChunks: 0,
      backpressureEvents: 0,
      averageChunkTime: 0,
      writeThroughput: [], // bytes per second history
    };

    this.isShuttingDown = false;
  }

  /**
   * Write content to file in chunks with backpressure handling
   *
   * @param {string} filePath - Destination file path
   * @param {string|Buffer|Readable} content - Content to write
   * @param {object} options - Write options
   * @returns {Promise<object>} Write result with metrics
   */
  async writeChunked(filePath, content, options = {}) {
    const {
      signal = null,
      onProgress = null,
      encoding = 'utf8',
      mode = 0o666,
      createDirectories = true
    } = options;

    if (this.isShuttingDown) {
      throw new Error('ChunkedWriter is shutting down');
    }

    const writeId = this.generateWriteId(filePath);
    const startTime = Date.now();

    // Setup write tracking
    const writeContext = {
      id: writeId,
      filePath,
      startTime,
      totalSize: 0,
      chunksWritten: 0,
      cancelled: false,
      tempPath: this.options.atomicWrites ? `${filePath}${this.options.tempSuffix}` : filePath
    };

    this.activeWrites.set(writeId, writeContext);

    try {
      // Handle cancellation
      if (signal?.aborted) {
        throw new Error('Write operation was cancelled before starting');
      }

      const abortHandler = () => {
        writeContext.cancelled = true;
      };
      signal?.addEventListener('abort', abortHandler);

      // Create directories if needed
      if (createDirectories) {
        await fs.mkdir(dirname(writeContext.tempPath), { recursive: true });
      }

      // Determine content type and create readable stream
      const { contentStream, totalSize } = await this.createContentStream(content, encoding);
      writeContext.totalSize = totalSize;

      // Setup progress reporting
      let progressReporter = null;
      if (this.options.enableProgress && onProgress) {
        progressReporter = this.createProgressReporter(writeContext, onProgress);
      }

      // Create chunked write stream
      const result = await this.executeChunkedWrite(writeContext, contentStream, {
        signal,
        progressReporter,
        encoding,
        mode
      });

      // Atomic move if using temp files
      if (this.options.atomicWrites && writeContext.tempPath !== filePath) {
        await fs.rename(writeContext.tempPath, filePath);
      }

      // Update metrics
      this.updateMetrics(writeContext, Date.now() - startTime);

      // Cleanup
      signal?.removeEventListener('abort', abortHandler);
      this.activeWrites.delete(writeId);

      return {
        success: true,
        writeId,
        filePath,
        bytesWritten: result.totalBytes,
        chunksWritten: result.totalChunks,
        duration: Date.now() - startTime,
        throughput: result.throughput,
        checksum: result.checksum
      };

    } catch (error) {
      // Cleanup on error
      await this.cleanupFailedWrite(writeContext);
      this.activeWrites.delete(writeId);

      if (writeContext.cancelled || signal?.aborted) {
        throw new Error(`Write operation cancelled: ${error.message}`);
      }

      throw new Error(`Chunked write failed: ${error.message}`);
    }
  }

  /**
   * Write multiple files concurrently with backpressure management
   *
   * @param {Array} writes - Array of {filePath, content, options} objects
   * @param {object} options - Batch write options
   * @returns {Promise<object>} Batch write results
   */
  async writeBatch(writes, options = {}) {
    const {
      maxConcurrency = this.options.maxConcurrentChunks,
      signal = null,
      onProgress = null,
      stopOnError = false
    } = options;

    const batchId = this.generateBatchId();
    const batchStart = Date.now();
    let completed = 0;
    let failed = 0;
    const results = [];

    // Create concurrency pool
    const pool = this.createConcurrencyPool(maxConcurrency);

    try {
      // Process writes with controlled concurrency
      const writePromises = writes.map(async (write, index) => {
        // Wait for available slot
        await pool.acquire();

        try {
          // Check for batch cancellation
          if (signal?.aborted) {
            throw new Error('Batch write cancelled');
          }

          const result = await this.writeChunked(write.filePath, write.content, {
            ...write.options,
            signal,
            onProgress: (progress) => {
              if (onProgress) {
                onProgress({
                  batchId,
                  fileIndex: index,
                  fileProgress: progress,
                  batchProgress: {
                    completed,
                    total: writes.length,
                    failed,
                    percentage: (completed / writes.length) * 100
                  }
                });
              }
            }
          });

          completed++;
          results[index] = { success: true, ...result };

        } catch (error) {
          failed++;
          results[index] = {
            success: false,
            filePath: write.filePath,
            error: error.message
          };

          if (stopOnError) {
            throw error;
          }
        } finally {
          pool.release();
        }
      });

      // Wait for all writes to complete
      await Promise.allSettled(writePromises);

      return {
        success: failed === 0,
        batchId,
        completed,
        failed,
        total: writes.length,
        duration: Date.now() - batchStart,
        results
      };

    } catch (error) {
      return {
        success: false,
        batchId,
        error: error.message,
        completed,
        failed,
        total: writes.length,
        duration: Date.now() - batchStart,
        results
      };
    }
  }

  /**
   * Create content stream from various input types
   */
  async createContentStream(content, encoding) {
    if (content instanceof Readable) {
      // Stream input - we don't know size ahead of time
      return { contentStream: content, totalSize: -1 };
    }

    if (Buffer.isBuffer(content)) {
      // Buffer input
      const stream = Readable.from([content]);
      return { contentStream: stream, totalSize: content.length };
    }

    if (typeof content === 'string') {
      // String input
      const buffer = Buffer.from(content, encoding);
      const stream = Readable.from([buffer]);
      return { contentStream: stream, totalSize: buffer.length };
    }

    throw new Error(`Unsupported content type: ${typeof content}`);
  }

  /**
   * Execute chunked write with backpressure handling
   */
  async executeChunkedWrite(writeContext, contentStream, options) {
    const { signal, progressReporter, encoding, mode } = options;

    // Create write stream
    const writeStream = createWriteStream(writeContext.tempPath, {
      highWaterMark: this.options.bufferSize,
      mode,
      encoding: encoding === 'buffer' ? undefined : encoding
    });

    // Metrics tracking
    let totalBytes = 0;
    let totalChunks = 0;
    let checksum = null;

    // Create chunking transform stream
    const chunkingStream = this.createChunkingTransform(writeContext, {
      onChunk: (chunkSize) => {
        totalBytes += chunkSize;
        totalChunks++;
        writeContext.chunksWritten = totalChunks;

        // Progress reporting
        if (progressReporter) {
          progressReporter(totalBytes);
        }

        // Check cancellation
        if (signal?.aborted || writeContext.cancelled) {
          throw new Error('Write operation cancelled');
        }
      },
      onBackpressure: () => {
        this.metrics.backpressureEvents++;
      }
    });

    // Create checksum calculator if enabled
    let checksumStream = null;
    if (this.options.enableChecksum) {
      checksumStream = this.createChecksumTransform();
    }

    // Build pipeline
    const streams = [contentStream, chunkingStream];
    if (checksumStream) {
      streams.push(checksumStream);
    }
    streams.push(writeStream);

    // Execute pipeline with backpressure handling
    const throughputStart = Date.now();
    await pipelineAsync(...streams);

    // Calculate final metrics
    const duration = Date.now() - throughputStart;
    const throughput = duration > 0 ? (totalBytes / duration) * 1000 : 0; // bytes per second

    if (checksumStream) {
      checksum = checksumStream.getChecksum();
    }

    return {
      totalBytes,
      totalChunks,
      throughput,
      checksum
    };
  }

  /**
   * Create chunking transform stream with backpressure detection
   */
  createChunkingTransform(writeContext, callbacks) {
    const { onChunk, onBackpressure } = callbacks;
    const chunkSize = this.options.chunkSize;
    let buffer = Buffer.alloc(0);

    return new Transform({
      highWaterMark: this.options.highWaterMark,

      transform(chunk, encoding, callback) {
        // Accumulate data
        buffer = Buffer.concat([buffer, chunk]);

        // Process complete chunks
        while (buffer.length >= chunkSize && !writeContext.cancelled) {
          const chunkData = buffer.slice(0, chunkSize);
          buffer = buffer.slice(chunkSize);

          // Check for backpressure
          if (this.writableHighWaterMark && this.writableLength > this.writableHighWaterMark * 0.8) {
            onBackpressure();

            // Add small delay to allow stream to drain
            setTimeout(() => {
              this.push(chunkData);
              onChunk(chunkData.length);
            }, Math.random() * 50); // Simplified backpressure delay
          } else {
            this.push(chunkData);
            onChunk(chunkData.length);
          }
        }

        callback();
      },

      flush(callback) {
        // Write remaining buffer
        if (buffer.length > 0 && !writeContext.cancelled) {
          this.push(buffer);
          onChunk(buffer.length);
        }
        callback();
      }
    });
  }

  /**
   * Create checksum calculation transform
   */
  createChecksumTransform() {
    let hash = null;

    try {
      // Use dynamic import synchronously (Node.js allows this for built-in modules)
      const crypto = require('crypto');
      hash = crypto.createHash('sha256');
    } catch (error) {
      // Fallback if crypto is not available
      hash = {
        update: () => {},
        digest: () => 'no-checksum'
      };
    }

    const transform = new Transform({
      transform(chunk, encoding, callback) {
        hash.update(chunk);
        this.push(chunk);
        callback();
      }
    });

    transform.getChecksum = () => hash.digest('hex');
    return transform;
  }

  /**
   * Create progress reporter function
   */
  createProgressReporter(writeContext, onProgress) {
    let lastReportTime = Date.now();
    let lastReportedBytes = 0;

    return (bytesWritten) => {
      const now = Date.now();
      if (now - lastReportTime >= this.options.progressInterval) {
        const progress = {
          writeId: writeContext.id,
          filePath: writeContext.filePath,
          bytesWritten,
          totalSize: writeContext.totalSize,
          chunksWritten: writeContext.chunksWritten,
          percentage: writeContext.totalSize > 0 ? (bytesWritten / writeContext.totalSize) * 100 : -1,
          throughput: (bytesWritten - lastReportedBytes) / ((now - lastReportTime) / 1000),
          elapsedTime: now - writeContext.startTime
        };

        onProgress(progress);
        lastReportTime = now;
        lastReportedBytes = bytesWritten;
      }
    };
  }

  /**
   * Create concurrency pool for batch operations
   */
  createConcurrencyPool(maxConcurrency) {
    const pool = {
      active: 0,
      waiting: [],
      maxConcurrency
    };

    pool.acquire = () => {
      return new Promise((resolve) => {
        if (pool.active < pool.maxConcurrency) {
          pool.active++;
          resolve();
        } else {
          pool.waiting.push(resolve);
        }
      });
    };

    pool.release = () => {
      pool.active--;
      if (pool.waiting.length > 0) {
        const next = pool.waiting.shift();
        pool.active++;
        next();
      }
    };

    return pool;
  }

  /**
   * Cleanup failed write operations
   */
  async cleanupFailedWrite(writeContext) {
    try {
      // Remove temp file if it exists
      if (this.options.atomicWrites && writeContext.tempPath) {
        try {
          await fs.unlink(writeContext.tempPath);
        } catch (unlinkError) {
          // Ignore if file doesn't exist
        }
      }
    } catch (error) {
      console.warn(`Failed to cleanup write ${writeContext.id}:`, error.message);
    }
  }

  /**
   * Update performance metrics
   */
  updateMetrics(writeContext, duration) {
    this.metrics.totalWrites++;
    this.metrics.totalBytes += writeContext.totalSize || 0;
    this.metrics.totalChunks += writeContext.chunksWritten;

    // Update average chunk time
    const avgChunkTime = duration / (writeContext.chunksWritten || 1);
    const totalWrites = this.metrics.totalWrites;
    this.metrics.averageChunkTime =
      ((this.metrics.averageChunkTime * (totalWrites - 1)) + avgChunkTime) / totalWrites;

    // Track throughput
    if (duration > 0) {
      const throughput = (writeContext.totalSize || 0) / (duration / 1000); // bytes per second
      this.metrics.writeThroughput.push(throughput);

      // Keep only recent throughput measurements
      if (this.metrics.writeThroughput.length > 100) {
        this.metrics.writeThroughput = this.metrics.writeThroughput.slice(-50);
      }
    }
  }

  /**
   * Generate unique write ID
   */
  generateWriteId(filePath) {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 10000);
    const pathHash = filePath.replace(/[^\w]/g, '').substring(0, 10);
    return `write-${pathHash}-${timestamp}-${random}`;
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
   * Get comprehensive metrics
   */
  getMetrics() {
    const throughputs = this.metrics.writeThroughput;
    const avgThroughput = throughputs.length > 0 ?
      throughputs.reduce((sum, t) => sum + t, 0) / throughputs.length : 0;

    return {
      operations: {
        totalWrites: this.metrics.totalWrites,
        activeWrites: this.activeWrites.size,
        totalBytes: this.metrics.totalBytes,
        totalChunks: this.metrics.totalChunks,
        averageChunkTime: this.metrics.averageChunkTime
      },

      performance: {
        averageThroughput: avgThroughput, // bytes per second
        maxThroughput: throughputs.length > 0 ? Math.max(...throughputs) : 0,
        backpressureEvents: this.metrics.backpressureEvents,
        throughputSamples: throughputs.length
      },

      configuration: {
        chunkSize: this.options.chunkSize,
        maxConcurrentChunks: this.options.maxConcurrentChunks,
        bufferSize: this.options.bufferSize,
        highWaterMark: this.options.highWaterMark
      },

      activeOperations: Array.from(this.activeWrites.values()).map(ctx => ({
        id: ctx.id,
        filePath: ctx.filePath,
        duration: Date.now() - ctx.startTime,
        chunksWritten: ctx.chunksWritten,
        totalSize: ctx.totalSize
      }))
    };
  }

  /**
   * Shutdown the chunked writer
   */
  async shutdown(timeout = 10000) {
    this.isShuttingDown = true;

    const shutdownStart = Date.now();
    const activeWriteIds = Array.from(this.activeWrites.keys());

    // Wait for active writes to complete
    const maxWait = timeout;
    let waited = 0;
    const checkInterval = 100;

    while (this.activeWrites.size > 0 && waited < maxWait) {
      await new Promise(resolve => setTimeout(resolve, checkInterval));
      waited += checkInterval;
    }

    if (this.activeWrites.size > 0) {
      console.warn(`ChunkedWriter shutdown timeout: ${this.activeWrites.size} writes still active`);

      // Cleanup remaining writes
      for (const writeContext of this.activeWrites.values()) {
        await this.cleanupFailedWrite(writeContext);
      }
    }

    const shutdownTime = Date.now() - shutdownStart;
    console.log(`ChunkedWriter shutdown completed in ${shutdownTime}ms`);
  }
}

export default ChunkedWriter;