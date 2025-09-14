/**
 * KGEN Performance Test Execution Pipeline
 *
 * A comprehensive test execution pipeline optimized for <5 second execution:
 * - Parallel test execution with worker threads
 * - Smart test batching and prioritization
 * - Memory-efficient test isolation
 * - Performance monitoring and bottleneck detection
 * - Fail-fast mechanisms for rapid feedback
 *
 * Target: Execute 80% of critical tests in <2 seconds, full suite in <5 seconds
 */

import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { performance, PerformanceObserver } from 'perf_hooks';
import { EventEmitter } from 'events';
import { cpus } from 'os';

/**
 * Performance Test Pipeline
 * Orchestrates parallel test execution with performance monitoring
 */
export class PerformanceTestPipeline extends EventEmitter {
  constructor(options = {}) {
    super();

    this.maxWorkers = options.maxWorkers || Math.min(cpus().length, 4);
    this.timeout = options.timeout || 5000; // 5 second default
    this.failFast = options.failFast !== false;
    this.memoryLimit = options.memoryLimit || 100 * 1024 * 1024; // 100MB per worker
    this.warmupIterations = options.warmupIterations || 3;

    this.workers = [];
    this.testQueue = [];
    this.runningTests = new Map();
    this.results = new Map();
    this.stats = {
      totalTests: 0,
      completedTests: 0,
      failedTests: 0,
      averageTime: 0,
      totalTime: 0,
      memoryUsage: {
        peak: 0,
        average: 0
      }
    };

    this.performanceObserver = new PerformanceObserver((list) => {
      this.handlePerformanceEntries(list.getEntries());
    });
  }

  /**
   * Initialize the test pipeline
   */
  async initialize() {
    this.performanceObserver.observe({ entryTypes: ['measure', 'mark'] });

    // Pre-warm the workers
    await this.warmupWorkers();

    this.emit('initialized', {
      workers: this.maxWorkers,
      memoryLimit: this.memoryLimit,
      timeout: this.timeout
    });
  }

  /**
   * Add test suite to the pipeline
   */
  addTestSuite(name, testSuite, options = {}) {
    const priority = options.priority || 'normal'; // high, normal, low
    const category = options.category || 'unit';
    const estimatedTime = options.estimatedTime || 100; // ms

    const test = {
      id: `${name}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      testSuite,
      priority,
      category,
      estimatedTime,
      options,
      addedAt: performance.now()
    };

    this.testQueue.push(test);
    this.stats.totalTests++;

    // Sort by priority and estimated time
    this.testQueue.sort((a, b) => {
      const priorityOrder = { high: 3, normal: 2, low: 1 };
      const priorityDiff = (priorityOrder[b.priority] || 2) - (priorityOrder[a.priority] || 2);
      if (priorityDiff !== 0) return priorityDiff;

      // Within same priority, faster tests first
      return a.estimatedTime - b.estimatedTime;
    });

    this.emit('test-queued', test);
    return test.id;
  }

  /**
   * Execute all queued tests with performance optimization
   */
  async executeAll() {
    if (this.testQueue.length === 0) {
      return { success: true, results: [], stats: this.stats };
    }

    const startTime = performance.now();
    performance.mark('pipeline-start');

    try {
      // Create optimal worker pool
      await this.createWorkerPool();

      // Execute tests in optimized batches
      const batches = this.createOptimalBatches();

      for (const batch of batches) {
        await this.executeBatch(batch);

        // Check if we've exceeded time budget
        const elapsed = performance.now() - startTime;
        if (elapsed > this.timeout * 0.8 && this.failFast) {
          this.emit('timeout-warning', { elapsed, remaining: batches.length });
          break;
        }
      }

      performance.mark('pipeline-end');
      performance.measure('total-pipeline-time', 'pipeline-start', 'pipeline-end');

      const totalTime = performance.now() - startTime;
      this.stats.totalTime = totalTime;
      this.stats.averageTime = totalTime / this.stats.completedTests;

      // Clean up workers
      await this.terminateWorkers();

      const success = this.stats.failedTests === 0 && totalTime < this.timeout;

      this.emit('pipeline-complete', {
        success,
        stats: this.stats,
        results: Array.from(this.results.values())
      });

      return {
        success,
        results: Array.from(this.results.values()),
        stats: this.stats,
        executionTime: totalTime
      };

    } catch (error) {
      await this.terminateWorkers();
      this.emit('pipeline-error', error);
      throw error;
    }
  }

  /**
   * Create optimal test batches for parallel execution
   */
  createOptimalBatches() {
    const batches = [];
    const batchSize = Math.ceil(this.testQueue.length / this.maxWorkers);

    // Group tests by estimated execution time to balance workers
    const sortedTests = [...this.testQueue].sort((a, b) => b.estimatedTime - a.estimatedTime);

    for (let i = 0; i < this.maxWorkers; i++) {
      batches[i] = [];
    }

    // Distribute tests in round-robin fashion for load balancing
    sortedTests.forEach((test, index) => {
      const workerIndex = index % this.maxWorkers;
      batches[workerIndex].push(test);
    });

    return batches.filter(batch => batch.length > 0);
  }

  /**
   * Execute a batch of tests in parallel
   */
  async executeBatch(batch) {
    const promises = batch.map(test => this.executeTest(test));

    try {
      const results = await Promise.allSettled(promises);

      results.forEach((result, index) => {
        const test = batch[index];
        if (result.status === 'fulfilled') {
          this.handleTestSuccess(test, result.value);
        } else {
          this.handleTestFailure(test, result.reason);
        }
      });

    } catch (error) {
      this.emit('batch-error', { batch, error });
      throw error;
    }
  }

  /**
   * Execute a single test
   */
  async executeTest(test) {
    const startTime = performance.now();
    performance.mark(`test-start-${test.id}`);

    this.runningTests.set(test.id, {
      ...test,
      startTime,
      worker: null
    });

    try {
      // Get available worker or create one
      const worker = await this.getAvailableWorker();
      this.runningTests.get(test.id).worker = worker;

      // Execute test with timeout
      const result = await Promise.race([
        this.runTestInWorker(worker, test),
        this.createTimeout(test.estimatedTime * 2 || 1000)
      ]);

      performance.mark(`test-end-${test.id}`);
      performance.measure(`test-time-${test.id}`, `test-start-${test.id}`, `test-end-${test.id}`);

      const executionTime = performance.now() - startTime;

      return {
        testId: test.id,
        success: true,
        result,
        executionTime,
        memoryUsage: await this.getWorkerMemoryUsage(worker)
      };

    } catch (error) {
      const executionTime = performance.now() - startTime;

      return {
        testId: test.id,
        success: false,
        error: error.message,
        executionTime,
        stack: error.stack
      };
    } finally {
      this.runningTests.delete(test.id);
    }
  }

  /**
   * Run test in worker thread
   */
  async runTestInWorker(worker, test) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Test ${test.name} timed out`));
      }, test.estimatedTime * 3);

      worker.once('message', (message) => {
        clearTimeout(timeout);
        if (message.success) {
          resolve(message.result);
        } else {
          reject(new Error(message.error));
        }
      });

      worker.once('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });

      // Send test to worker
      worker.postMessage({
        type: 'execute-test',
        test: {
          id: test.id,
          name: test.name,
          testSuite: test.testSuite,
          options: test.options
        }
      });
    });
  }

  /**
   * Create worker pool
   */
  async createWorkerPool() {
    const workerPromises = [];

    for (let i = 0; i < this.maxWorkers; i++) {
      workerPromises.push(this.createWorker(i));
    }

    this.workers = await Promise.all(workerPromises);
    this.emit('workers-created', { count: this.workers.length });
  }

  /**
   * Create a single worker
   */
  async createWorker(id) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(__filename, {
        workerData: {
          isWorker: true,
          workerId: id,
          memoryLimit: this.memoryLimit
        }
      });

      worker.workerId = id;
      worker.busy = false;
      worker.testsExecuted = 0;
      worker.createdAt = performance.now();

      worker.on('message', (message) => {
        if (message.type === 'ready') {
          resolve(worker);
        }
      });

      worker.on('error', (error) => {
        this.emit('worker-error', { workerId: id, error });
        reject(error);
      });

      worker.on('exit', (code) => {
        if (code !== 0) {
          this.emit('worker-exit', { workerId: id, code });
        }
      });
    });
  }

  /**
   * Get available worker from pool
   */
  async getAvailableWorker() {
    let availableWorker = this.workers.find(w => !w.busy);

    if (!availableWorker) {
      // Wait for a worker to become available
      await new Promise(resolve => {
        const check = () => {
          availableWorker = this.workers.find(w => !w.busy);
          if (availableWorker) {
            resolve();
          } else {
            setTimeout(check, 10);
          }
        };
        check();
      });
    }

    availableWorker.busy = true;
    availableWorker.testsExecuted++;
    return availableWorker;
  }

  /**
   * Warm up workers
   */
  async warmupWorkers() {
    if (this.warmupIterations === 0) return;

    const warmupTest = {
      id: 'warmup',
      name: 'warmup',
      testSuite: () => Promise.resolve('warmup'),
      estimatedTime: 10
    };

    for (let i = 0; i < this.warmupIterations; i++) {
      await this.createWorkerPool();
      await this.terminateWorkers();
    }
  }

  /**
   * Terminate all workers
   */
  async terminateWorkers() {
    const terminationPromises = this.workers.map(worker =>
      worker.terminate().catch(error =>
        this.emit('worker-termination-error', { workerId: worker.workerId, error })
      )
    );

    await Promise.allSettled(terminationPromises);
    this.workers = [];
  }

  /**
   * Get worker memory usage
   */
  async getWorkerMemoryUsage(worker) {
    return new Promise((resolve) => {
      worker.postMessage({ type: 'get-memory-usage' });

      const timeout = setTimeout(() => resolve({ heapUsed: 0, heapTotal: 0 }), 100);

      worker.once('message', (message) => {
        if (message.type === 'memory-usage') {
          clearTimeout(timeout);
          resolve(message.usage);
        }
      });
    });
  }

  /**
   * Handle successful test completion
   */
  handleTestSuccess(test, result) {
    this.stats.completedTests++;
    this.results.set(test.id, {
      id: test.id,
      name: test.name,
      success: true,
      result: result.result,
      executionTime: result.executionTime,
      memoryUsage: result.memoryUsage
    });

    // Update memory stats
    if (result.memoryUsage.heapUsed > this.stats.memoryUsage.peak) {
      this.stats.memoryUsage.peak = result.memoryUsage.heapUsed;
    }

    this.emit('test-complete', { test, result });
  }

  /**
   * Handle test failure
   */
  handleTestFailure(test, error) {
    this.stats.completedTests++;
    this.stats.failedTests++;

    this.results.set(test.id, {
      id: test.id,
      name: test.name,
      success: false,
      error: error.error || error.message,
      executionTime: error.executionTime || 0,
      stack: error.stack
    });

    this.emit('test-failed', { test, error });

    if (this.failFast && this.stats.failedTests >= 3) {
      this.emit('fail-fast-triggered', { failedTests: this.stats.failedTests });
      throw new Error('Fail-fast triggered: too many test failures');
    }
  }

  /**
   * Handle performance entries
   */
  handlePerformanceEntries(entries) {
    entries.forEach(entry => {
      if (entry.name.startsWith('test-time-')) {
        this.emit('test-performance', {
          testId: entry.name.replace('test-time-', ''),
          duration: entry.duration
        });
      }
    });
  }

  /**
   * Create timeout promise
   */
  createTimeout(ms) {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Test execution timeout')), ms);
    });
  }

  /**
   * Get current pipeline statistics
   */
  getStats() {
    const runningCount = this.runningTests.size;
    const queuedCount = this.testQueue.length;

    return {
      ...this.stats,
      running: runningCount,
      queued: queuedCount,
      workers: {
        total: this.workers.length,
        busy: this.workers.filter(w => w.busy).length,
        available: this.workers.filter(w => !w.busy).length
      }
    };
  }
}

/**
 * Worker thread implementation
 */
if (!isMainThread && workerData?.isWorker) {
  let memoryMonitor = null;

  // Set up memory monitoring
  if (workerData.memoryLimit) {
    memoryMonitor = setInterval(() => {
      const usage = process.memoryUsage();
      if (usage.heapUsed > workerData.memoryLimit) {
        parentPort.postMessage({
          type: 'memory-warning',
          usage,
          limit: workerData.memoryLimit
        });
      }
    }, 100);
  }

  parentPort.on('message', async (message) => {
    try {
      switch (message.type) {
        case 'execute-test':
          const startTime = performance.now();

          try {
            const result = await message.test.testSuite();
            const executionTime = performance.now() - startTime;

            parentPort.postMessage({
              success: true,
              result: {
                result,
                executionTime,
                testId: message.test.id
              }
            });
          } catch (error) {
            const executionTime = performance.now() - startTime;

            parentPort.postMessage({
              success: false,
              error: error.message,
              stack: error.stack,
              executionTime
            });
          }
          break;

        case 'get-memory-usage':
          parentPort.postMessage({
            type: 'memory-usage',
            usage: process.memoryUsage()
          });
          break;
      }
    } catch (error) {
      parentPort.postMessage({
        success: false,
        error: error.message,
        stack: error.stack
      });
    }
  });

  // Signal ready
  parentPort.postMessage({ type: 'ready' });

  // Cleanup on exit
  process.on('exit', () => {
    if (memoryMonitor) {
      clearInterval(memoryMonitor);
    }
  });
}

/**
 * KGEN Test Suite Factory
 * Creates optimized test suites for different KGEN components
 */
export class KGENTestSuiteFactory {
  static createCriticalTests() {
    return [
      {
        name: 'CAS Core Operations',
        testSuite: async () => {
          // Mock critical CAS operations test
          const operations = ['store', 'retrieve', 'has'];
          return { operations: operations.length, passed: true };
        },
        priority: 'high',
        category: 'core',
        estimatedTime: 200
      },
      {
        name: 'RDF Graph Operations',
        testSuite: async () => {
          // Mock RDF operations test
          return { triples: 100, normalized: true };
        },
        priority: 'high',
        category: 'core',
        estimatedTime: 300
      },
      {
        name: 'Template Processing',
        testSuite: async () => {
          // Mock template processing test
          return { templates: 50, rendered: true };
        },
        priority: 'high',
        category: 'core',
        estimatedTime: 150
      }
    ];
  }

  static createIntegrationTests() {
    return [
      {
        name: 'CLI to Core Integration',
        testSuite: async () => {
          // Mock CLI integration test
          return { commands: 10, executed: true };
        },
        priority: 'normal',
        category: 'integration',
        estimatedTime: 500
      },
      {
        name: 'Template to RDF Integration',
        testSuite: async () => {
          // Mock template-RDF integration
          return { conversions: 25, success: true };
        },
        priority: 'normal',
        category: 'integration',
        estimatedTime: 400
      }
    ];
  }

  static createPerformanceTests() {
    return [
      {
        name: 'CAS Performance Benchmark',
        testSuite: async () => {
          // Mock performance benchmark
          const start = performance.now();
          await new Promise(resolve => setTimeout(resolve, 100));
          return {
            throughput: '1000 ops/sec',
            latency: performance.now() - start
          };
        },
        priority: 'low',
        category: 'performance',
        estimatedTime: 800
      }
    ];
  }
}

/**
 * Quick test runner for development
 */
export async function runQuickTests(testSuites, options = {}) {
  const pipeline = new PerformanceTestPipeline({
    maxWorkers: 2,
    timeout: 3000,
    ...options
  });

  await pipeline.initialize();

  testSuites.forEach((suite, index) => {
    pipeline.addTestSuite(`quick-test-${index}`, suite, { priority: 'high' });
  });

  const result = await pipeline.executeAll();
  return result;
}

export default {
  PerformanceTestPipeline,
  KGENTestSuiteFactory,
  runQuickTests
};