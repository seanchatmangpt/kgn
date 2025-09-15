/**
 * Unit Tests for Cancellation and Backpressure Systems
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import CancellationManager from './cancellation-manager.js';
import BackpressureManager from '../backpressure/backpressure-manager.js';
import PromisePool from '../concurrency/promise-pool.js';
import ChunkedWriter from '../streams/chunked-writer.js';
import { tmpdir } from 'os';
import { join } from 'path';
import { promises as fs } from 'fs';

describe('Cancellation System', () => {
  let cancellationManager;
  let testDir;

  beforeEach(async () => {
    cancellationManager = new CancellationManager({ enableMetrics: true });
    testDir = join(tmpdir(), `kgen-cancellation-test-${Date.now()}`);
    await fs.mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await cancellationManager.shutdown();
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  it('should create and cancel operations', async () => {
    const operation = cancellationManager.createOperation('test-op');

    expect(operation.id).toBe('test-op');
    expect(operation.signal).toBeDefined();
    expect(operation.signal.aborted).toBe(false);

    const cancelled = await cancellationManager.cancelOperation('test-op', 'manual', 'Test cancellation');
    expect(cancelled).toBe(true);
    expect(operation.signal.aborted).toBe(true);
  });

  it('should handle operation timeout', async () => {
    const operation = cancellationManager.createOperation('timeout-test', { timeout: 100 });

    // Wait for timeout to trigger
    await new Promise(resolve => setTimeout(resolve, 150));

    expect(operation.signal.aborted).toBe(true);

    const status = cancellationManager.getOperationStatus('timeout-test');
    expect(status?.cancellationReason?.type).toBe('timeout');
  });

  it('should execute cleanup functions on cancellation', async () => {
    let cleanupCalled = false;
    const cleanupFn = async () => {
      cleanupCalled = true;
    };

    cancellationManager.createOperation('cleanup-test', { cleanupFn });
    await cancellationManager.cancelOperation('cleanup-test', 'manual', 'Test cleanup');

    // Wait a bit for cleanup to execute
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(cleanupCalled).toBe(true);
  });

  it('should handle hierarchical cancellation', async () => {
    const parent = cancellationManager.createOperation('parent');
    const child1 = cancellationManager.createOperation('child1', { parentId: 'parent' });
    const child2 = cancellationManager.createOperation('child2', { parentId: 'parent' });

    // Cancel parent should cancel all children
    await cancellationManager.cancelOperation('parent', 'manual', 'Hierarchy test');

    expect(parent.signal.aborted).toBe(true);
    expect(child1.signal.aborted).toBe(true);
    expect(child2.signal.aborted).toBe(true);
  });

  it('should track metrics correctly', () => {
    cancellationManager.createOperation('metrics-test-1');
    cancellationManager.createOperation('metrics-test-2');

    const metrics = cancellationManager.getMetrics();
    expect(metrics.operations.total).toBe(2);
    expect(metrics.operations.active).toBe(2);
  });

  it('should create cancellable promises', async () => {
    let promiseResolved = false;
    let promiseCancelled = false;

    const promise = cancellationManager.createCancellablePromise(
      (resolve, reject, signal) => {
        setTimeout(() => {
          if (signal.aborted) {
            reject(new Error('Cancelled'));
          } else {
            resolve('Success');
            promiseResolved = true;
          }
        }, 100);
      },
      'promise-test'
    );

    // Cancel the promise before it resolves
    setTimeout(() => {
      cancellationManager.cancelOperation('promise-test', 'manual', 'Promise test');
    }, 50);

    try {
      await promise;
    } catch (error) {
      promiseCancelled = error.message.includes('cancelled');
    }

    expect(promiseResolved).toBe(false);
    expect(promiseCancelled).toBe(true);
  });
});

describe('Backpressure System', () => {
  let backpressureManager;

  beforeEach(() => {
    backpressureManager = new BackpressureManager({ enableMetrics: true });
  });

  afterEach(async () => {
    await backpressureManager.shutdown();
  });

  it('should register consumers and producers', () => {
    const consumer = backpressureManager.registerConsumer('test-consumer');
    const producer = backpressureManager.registerProducer('test-producer');

    expect(consumer).toBeDefined();
    expect(producer).toBeDefined();
    expect(consumer.updateQueueDepth).toBeInstanceOf(Function);
    expect(producer.recordOperation).toBeInstanceOf(Function);
  });

  it('should apply and release backpressure', async () => {
    let backpressureApplied = false;
    let backpressureReleased = false;

    const consumer = backpressureManager.registerConsumer('test-consumer', {
      onBackpressure: () => { backpressureApplied = true; },
      onRelief: () => { backpressureReleased = true; }
    });

    backpressureManager.applyBackpressure('warning');
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(backpressureApplied).toBe(true);
    expect(backpressureManager.getMetrics().system.systemPressure).toBe('warning');

    backpressureManager.releaseBackpressure();
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(backpressureReleased).toBe(true);
    expect(backpressureManager.getMetrics().system.systemPressure).toBe('normal');
  });

  it('should handle rate limiting', () => {
    const consumer = backpressureManager.registerConsumer('rate-test');

    // First operation should not be rate limited
    expect(consumer.checkRateLimit()).toBe(false);

    // After many operations, should be rate limited
    for (let i = 0; i < 200; i++) {
      consumer.checkRateLimit(10); // Request many tokens
    }

    expect(consumer.checkRateLimit()).toBe(true);
  });

  it('should monitor queue depths', () => {
    let warningTriggered = false;
    let criticalTriggered = false;

    const queue = backpressureManager.registerQueue('test-queue', {
      warningThreshold: 50,
      criticalThreshold: 80,
      onWarning: () => { warningTriggered = true; },
      onCritical: () => { criticalTriggered = true; }
    });

    queue.updateSize(60); // Should trigger warning
    expect(warningTriggered).toBe(true);

    queue.updateSize(90); // Should trigger critical
    expect(criticalTriggered).toBe(true);

    expect(queue.getState()).toBe('critical');
  });
});

describe('Promise Pool', () => {
  let promisePool;

  beforeEach(() => {
    promisePool = new PromisePool({ maxConcurrency: 3, enableMetrics: true });
  });

  afterEach(async () => {
    await promisePool.shutdown();
  });

  it('should execute tasks with concurrency limits', async () => {
    const startTimes = [];
    const tasks = [];

    for (let i = 0; i < 5; i++) {
      tasks.push(promisePool.execute(async () => {
        startTimes.push(Date.now());
        await new Promise(resolve => setTimeout(resolve, 100));
        return i;
      }));
    }

    const results = await Promise.all(tasks);

    expect(results).toEqual([0, 1, 2, 3, 4]);
    expect(startTimes.length).toBe(5);

    // Verify concurrency was limited (some tasks had to wait)
    const firstBatch = startTimes.slice(0, 3);
    const laterTasks = startTimes.slice(3);

    const firstBatchSpread = Math.max(...firstBatch) - Math.min(...firstBatch);
    const laterTaskDelay = Math.min(...laterTasks) - Math.min(...firstBatch);

    expect(firstBatchSpread).toBeLessThan(50); // First 3 should start nearly simultaneously
    expect(laterTaskDelay).toBeGreaterThan(50); // Later tasks should be delayed
  });

  it('should handle task cancellation', async () => {
    let taskCancelled = false;

    const controller = new AbortController();
    const task = promisePool.execute(async (context) => {
      return new Promise((resolve, reject) => {
        setTimeout(() => resolve('completed'), 200);

        controller.signal.addEventListener('abort', () => {
          taskCancelled = true;
          reject(new Error('Task cancelled'));
        });
      });
    }, { signal: controller.signal });

    // Cancel after 50ms
    setTimeout(() => controller.abort(), 50);

    try {
      await task;
    } catch (error) {
      expect(error.message).toContain('cancelled');
    }

    expect(taskCancelled).toBe(true);
  });

  it('should retry failed tasks', async () => {
    let attempts = 0;

    const result = await promisePool.execute(async () => {
      attempts++;
      if (attempts < 3) {
        throw new Error('Simulated failure');
      }
      return 'success';
    }, { retryable: true });

    expect(result).toBe('success');
    expect(attempts).toBe(3);
  });

  it('should handle batch execution', async () => {
    const tasks = [];
    for (let i = 0; i < 10; i++) {
      tasks.push(async () => {
        await new Promise(resolve => setTimeout(resolve, Math.random() * 50));
        return i * 2;
      });
    }

    const results = await promisePool.executeAll(tasks);

    expect(results.length).toBe(10);
    expect(results).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
  });
});

describe('Chunked Writer', () => {
  let chunkedWriter;
  let testDir;

  beforeEach(async () => {
    chunkedWriter = new ChunkedWriter({ chunkSize: 1024, enableProgress: true });
    testDir = join(tmpdir(), `kgen-chunked-test-${Date.now()}`);
    await fs.mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    await chunkedWriter.shutdown();
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  it('should write files in chunks', async () => {
    const filePath = join(testDir, 'test-file.txt');
    const content = 'x'.repeat(5000); // 5KB content

    const result = await chunkedWriter.writeChunked(filePath, content);

    expect(result.success).toBe(true);
    expect(result.bytesWritten).toBe(5000);
    expect(result.chunksWritten).toBeGreaterThan(1);

    // Verify file was actually written
    const writtenContent = await fs.readFile(filePath, 'utf-8');
    expect(writtenContent).toBe(content);
  });

  it('should handle progress reporting', async () => {
    const filePath = join(testDir, 'progress-test.txt');
    const content = 'x'.repeat(10000);
    const progressEvents = [];

    await chunkedWriter.writeChunked(filePath, content, {
      onProgress: (progress) => {
        progressEvents.push(progress);
      }
    });

    expect(progressEvents.length).toBeGreaterThan(0);
    expect(progressEvents[progressEvents.length - 1].percentage).toBeGreaterThan(90);
  });

  it('should handle write cancellation', async () => {
    const filePath = join(testDir, 'cancel-test.txt');
    const content = 'x'.repeat(50000); // Large content
    const controller = new AbortController();

    // Cancel after a short delay
    setTimeout(() => controller.abort(), 10);

    try {
      await chunkedWriter.writeChunked(filePath, content, {
        signal: controller.signal
      });
    } catch (error) {
      expect(error.message).toContain('cancelled');
    }

    // File should not exist or be incomplete
    try {
      const stat = await fs.stat(filePath);
      expect(stat.size).toBeLessThan(50000); // Should be incomplete
    } catch (error) {
      // File doesn't exist, which is also acceptable
      expect(error.code).toBe('ENOENT');
    }
  });

  it('should handle batch writes', async () => {
    const writes = [];
    for (let i = 0; i < 5; i++) {
      writes.push({
        filePath: join(testDir, `batch-file-${i}.txt`),
        content: `File content ${i}`.repeat(100)
      });
    }

    const result = await chunkedWriter.writeBatch(writes);

    expect(result.success).toBe(true);
    expect(result.completed).toBe(5);
    expect(result.failed).toBe(0);

    // Verify all files were written
    for (let i = 0; i < 5; i++) {
      const filePath = join(testDir, `batch-file-${i}.txt`);
      const content = await fs.readFile(filePath, 'utf-8');
      expect(content).toBe(`File content ${i}`.repeat(100));
    }
  });

  it('should provide accurate metrics', async () => {
    const filePath = join(testDir, 'metrics-test.txt');
    const content = 'test content';

    await chunkedWriter.writeChunked(filePath, content);

    const metrics = chunkedWriter.getMetrics();

    expect(metrics.operations.totalWrites).toBe(1);
    expect(metrics.operations.totalBytes).toBeGreaterThan(0);
    expect(metrics.performance.averageThroughput).toBeGreaterThan(0);
  });
});

describe('Integration Tests', () => {
  let cancellationManager;
  let backpressureManager;
  let promisePool;

  beforeEach(() => {
    cancellationManager = new CancellationManager();
    backpressureManager = new BackpressureManager();
    promisePool = new PromisePool({ maxConcurrency: 5 });
  });

  afterEach(async () => {
    await Promise.all([
      cancellationManager.shutdown(),
      backpressureManager.shutdown(),
      promisePool.shutdown()
    ]);
  });

  it('should integrate cancellation with backpressure', async () => {
    let backpressureTriggered = false;
    let operationsCancelled = 0;

    // Register with backpressure manager
    backpressureManager.registerConsumer('integration-test', {
      onBackpressure: () => {
        backpressureTriggered = true;
      }
    });

    // Create multiple operations
    const operations = [];
    for (let i = 0; i < 10; i++) {
      const op = cancellationManager.createOperation(`integration-op-${i}`);
      operations.push(op);
    }

    // Apply backpressure
    backpressureManager.applyBackpressure('critical');
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(backpressureTriggered).toBe(true);

    // Cancel operations under pressure
    for (let i = 0; i < 5; i++) {
      const cancelled = await cancellationManager.cancelOperation(`integration-op-${i}`, 'manual', 'Backpressure response');
      if (cancelled) operationsCancelled++;
    }

    expect(operationsCancelled).toBe(5);
    expect(cancellationManager.getMetrics().operations.active).toBe(5);
  });

  it('should handle system shutdown gracefully', async () => {
    // Create operations across all systems
    const operation = cancellationManager.createOperation('shutdown-test');

    const task = promisePool.execute(async () => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      return 'completed';
    });

    backpressureManager.registerConsumer('shutdown-consumer');

    // Shutdown all systems
    const shutdownPromises = [
      cancellationManager.shutdown(500),
      promisePool.shutdown(500),
      backpressureManager.shutdown()
    ];

    const results = await Promise.allSettled(shutdownPromises);

    // All shutdowns should complete successfully
    results.forEach(result => {
      expect(result.status).toBe('fulfilled');
    });

    // Operation should be cancelled
    expect(operation.signal.aborted).toBe(true);
  });
});