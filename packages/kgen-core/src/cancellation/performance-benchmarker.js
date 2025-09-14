/**
 * Cancellation Performance Benchmarker - Measure Cancellation Overhead
 *
 * Benchmarks cancellation and backpressure systems to ensure:
 * - Minimal performance overhead from cancellation support
 * - Acceptable latency for cancellation propagation
 * - Efficient cleanup and resource management
 * - System stability under high cancellation rates
 * - Memory efficiency of tracking mechanisms
 *
 * Features:
 * - Cancellation overhead measurement
 * - Backpressure response time analysis
 * - Memory usage tracking during cancellation storms
 * - Throughput impact assessment
 * - Cleanup efficiency benchmarks
 */

import CancellationManager from './cancellation-manager.js';
import BackpressureManager from '../backpressure/backpressure-manager.js';
import PromisePool from '../concurrency/promise-pool.js';
import ChunkedWriter from '../streams/chunked-writer.js';

export class CancellationPerformanceBenchmarker {
  constructor(options = {}) {
    this.options = {
      // Benchmark configuration
      warmupIterations: options.warmupIterations || 100,
      measurementIterations: options.measurementIterations || 1000,
      concurrencyLevels: options.concurrencyLevels || [1, 5, 10, 25, 50, 100],

      // Test scenarios
      scenarios: options.scenarios || [
        'baseline',
        'cancellation_overhead',
        'cancellation_storm',
        'backpressure_response',
        'memory_efficiency',
        'cleanup_performance'
      ],

      // Operation types to test
      operationTypes: options.operationTypes || [
        'cpu_intensive',
        'io_intensive',
        'memory_intensive',
        'network_simulation',
        'mixed_workload'
      ],

      // Timing configuration
      operationDuration: options.operationDuration || 100, // milliseconds
      cancellationDelays: options.cancellationDelays || [0, 10, 50, 100, 500], // milliseconds

      // Memory monitoring
      enableMemoryTracking: options.enableMemoryTracking !== false,
      memoryCheckInterval: options.memoryCheckInterval || 100,

      ...options
    };

    this.cancellationManager = null;
    this.backpressureManager = null;
    this.promisePool = null;
    this.chunkedWriter = null;

    this.benchmarkResults = {
      metadata: {
        startTime: null,
        endTime: null,
        duration: 0,
        nodeVersion: process.version,
        platform: process.platform,
        cpuCount: 1, // Will be updated during initialization
        totalMemory: 0 // Will be updated during initialization
      },
      scenarios: {},
      summary: {}
    };
  }

  /**
   * Run comprehensive cancellation performance benchmarks
   */
  async runBenchmarks(options = {}) {
    const {
      outputPath = null,
      onProgress = null,
      scenarios = this.options.scenarios
    } = options;

    console.log('Starting cancellation performance benchmarks...');
    const startTime = Date.now();
    this.benchmarkResults.metadata.startTime = startTime;

    try {
      // Initialize components
      await this.initializeComponents();

      // Run each scenario
      for (let i = 0; i < scenarios.length; i++) {
        const scenario = scenarios[i];

        if (onProgress) {
          onProgress(i, scenarios.length, scenario);
        }

        console.log(`Running scenario: ${scenario}`);
        this.benchmarkResults.scenarios[scenario] = await this.runScenario(scenario);
      }

      // Generate summary
      this.benchmarkResults.summary = this.generateSummary();
      this.benchmarkResults.metadata.endTime = Date.now();
      this.benchmarkResults.metadata.duration = this.benchmarkResults.metadata.endTime - startTime;

      // Save results if path provided
      if (outputPath) {
        await this.saveResults(outputPath);
      }

      console.log(`Benchmarks completed in ${this.benchmarkResults.metadata.duration}ms`);
      return this.benchmarkResults;

    } finally {
      await this.cleanup();
    }
  }

  /**
   * Initialize benchmark components
   */
  async initializeComponents() {
    // Update system info
    try {
      const os = await import('os');
      this.benchmarkResults.metadata.cpuCount = os.cpus().length;
      this.benchmarkResults.metadata.totalMemory = os.totalmem();
    } catch (error) {
      console.warn('Could not get system info:', error.message);
    }

    this.cancellationManager = new CancellationManager({
      enableMetrics: true,
      defaultTimeout: 10000
    });

    this.backpressureManager = new BackpressureManager({
      enableMetrics: true,
      memoryCheckInterval: this.options.memoryCheckInterval
    });

    this.promisePool = new PromisePool({
      maxConcurrency: Math.max(...this.options.concurrencyLevels),
      enableMetrics: true
    });

    this.chunkedWriter = new ChunkedWriter({
      enableProgress: true,
      chunkSize: 1024
    });
  }

  /**
   * Run a specific benchmark scenario
   */
  async runScenario(scenario) {
    const scenarioStart = Date.now();
    const results = {
      scenario,
      startTime: scenarioStart,
      measurements: [],
      metrics: {},
      analysis: {}
    };

    switch (scenario) {
      case 'baseline':
        results.measurements = await this.benchmarkBaseline();
        break;
      case 'cancellation_overhead':
        results.measurements = await this.benchmarkCancellationOverhead();
        break;
      case 'cancellation_storm':
        results.measurements = await this.benchmarkCancellationStorm();
        break;
      case 'backpressure_response':
        results.measurements = await this.benchmarkBackpressureResponse();
        break;
      case 'memory_efficiency':
        results.measurements = await this.benchmarkMemoryEfficiency();
        break;
      case 'cleanup_performance':
        results.measurements = await this.benchmarkCleanupPerformance();
        break;
      default:
        throw new Error(`Unknown scenario: ${scenario}`);
    }

    results.endTime = Date.now();
    results.duration = results.endTime - scenarioStart;
    results.analysis = this.analyzeScenarioResults(results);

    return results;
  }

  /**
   * Benchmark baseline performance without cancellation
   */
  async benchmarkBaseline() {
    const measurements = [];

    for (const concurrency of this.options.concurrencyLevels) {
      const measurement = await this.measureBaselinePerformance(concurrency);
      measurements.push({
        concurrency,
        ...measurement
      });
    }

    return measurements;
  }

  /**
   * Benchmark cancellation overhead
   */
  async benchmarkCancellationOverhead() {
    const measurements = [];

    for (const concurrency of this.options.concurrencyLevels) {
      for (const cancellationDelay of this.options.cancellationDelays) {
        const measurement = await this.measureCancellationOverhead(concurrency, cancellationDelay);
        measurements.push({
          concurrency,
          cancellationDelay,
          ...measurement
        });
      }
    }

    return measurements;
  }

  /**
   * Benchmark system under cancellation storm
   */
  async benchmarkCancellationStorm() {
    const measurements = [];
    const stormIntensities = [0.1, 0.25, 0.5, 0.75, 0.9]; // percentage of operations to cancel

    for (const intensity of stormIntensities) {
      const measurement = await this.measureCancellationStorm(intensity);
      measurements.push({
        stormIntensity: intensity,
        ...measurement
      });
    }

    return measurements;
  }

  /**
   * Benchmark backpressure response time
   */
  async benchmarkBackpressureResponse() {
    const measurements = [];
    const pressureLevels = ['none', 'low', 'medium', 'high', 'critical'];

    for (const level of pressureLevels) {
      const measurement = await this.measureBackpressureResponse(level);
      measurements.push({
        pressureLevel: level,
        ...measurement
      });
    }

    return measurements;
  }

  /**
   * Benchmark memory efficiency during cancellation
   */
  async benchmarkMemoryEfficiency() {
    const measurements = [];
    const operationCounts = [100, 500, 1000, 2000, 5000];

    for (const count of operationCounts) {
      const measurement = await this.measureMemoryEfficiency(count);
      measurements.push({
        operationCount: count,
        ...measurement
      });
    }

    return measurements;
  }

  /**
   * Benchmark cleanup performance
   */
  async benchmarkCleanupPerformance() {
    const measurements = [];
    const cleanupScenarios = [
      { operations: 100, cleanupComplexity: 'simple' },
      { operations: 100, cleanupComplexity: 'complex' },
      { operations: 500, cleanupComplexity: 'simple' },
      { operations: 500, cleanupComplexity: 'complex' },
      { operations: 1000, cleanupComplexity: 'simple' },
      { operations: 1000, cleanupComplexity: 'complex' }
    ];

    for (const scenario of cleanupScenarios) {
      const measurement = await this.measureCleanupPerformance(scenario);
      measurements.push({
        ...scenario,
        ...measurement
      });
    }

    return measurements;
  }

  /**
   * Measure baseline performance
   */
  async measureBaselinePerformance(concurrency) {
    const results = {
      totalOperations: this.options.measurementIterations,
      successfulOperations: 0,
      failedOperations: 0,
      averageLatency: 0,
      minLatency: Number.MAX_VALUE,
      maxLatency: 0,
      throughput: 0,
      memoryUsage: {
        initial: process.memoryUsage(),
        peak: process.memoryUsage(),
        final: null
      }
    };

    const startTime = Date.now();
    const latencies = [];

    // Memory monitoring
    const memoryMonitor = this.options.enableMemoryTracking ?
      this.startMemoryMonitoring(results.memoryUsage) : null;

    try {
      // Create operations
      const operations = Array.from({ length: this.options.measurementIterations },
        (_, i) => async () => {
          const opStart = process.hrtime.bigint();

          // Simulate work
          await this.simulateWork('mixed_workload', this.options.operationDuration);

          const opEnd = process.hrtime.bigint();
          const latency = Number(opEnd - opStart) / 1e6; // Convert to milliseconds
          latencies.push(latency);

          return { success: true, latency };
        }
      );

      // Execute with controlled concurrency
      const batchSize = Math.min(concurrency, operations.length);
      const batches = this.createBatches(operations, batchSize);

      for (const batch of batches) {
        const batchResults = await Promise.allSettled(batch.map(op => op()));

        for (const result of batchResults) {
          if (result.status === 'fulfilled') {
            results.successfulOperations++;
          } else {
            results.failedOperations++;
          }
        }
      }

    } finally {
      if (memoryMonitor) {
        clearInterval(memoryMonitor);
      }
    }

    const totalTime = Date.now() - startTime;

    // Calculate metrics
    results.averageLatency = latencies.reduce((sum, lat) => sum + lat, 0) / latencies.length;
    results.minLatency = Math.min(...latencies);
    results.maxLatency = Math.max(...latencies);
    results.throughput = results.successfulOperations / (totalTime / 1000); // ops per second
    results.memoryUsage.final = process.memoryUsage();

    return results;
  }

  /**
   * Measure cancellation overhead
   */
  async measureCancellationOverhead(concurrency, cancellationDelay) {
    const results = {
      totalOperations: this.options.measurementIterations,
      cancelledOperations: 0,
      completedOperations: 0,
      cancellationLatency: 0,
      overheadPercentage: 0,
      memoryOverhead: 0
    };

    const startTime = Date.now();
    const cancellationLatencies = [];
    const initialMemory = process.memoryUsage();

    // Create operations with cancellation support
    const operations = [];
    for (let i = 0; i < this.options.measurementIterations; i++) {
      const shouldCancel = Math.random() < 0.3; // Cancel 30% of operations
      const operationId = `benchmark-op-${i}`;

      const operation = this.cancellationManager.createCancellablePromise(
        async (resolve, reject, signal) => {
          // Set up cancellation delay
          if (shouldCancel) {
            setTimeout(() => {
              const cancelStart = process.hrtime.bigint();

              signal.addEventListener('abort', () => {
                const cancelEnd = process.hrtime.bigint();
                const latency = Number(cancelEnd - cancelStart) / 1e6;
                cancellationLatencies.push(latency);
              });
            }, cancellationDelay);
          }

          try {
            await this.simulateWork('cpu_intensive', this.options.operationDuration);
            resolve({ cancelled: false });
          } catch (error) {
            if (signal.aborted) {
              resolve({ cancelled: true });
            } else {
              reject(error);
            }
          }
        },
        operationId
      );

      operations.push({
        operation,
        shouldCancel,
        operationId,
        delay: cancellationDelay
      });
    }

    // Execute operations
    for (let i = 0; i < operations.length; i += concurrency) {
      const batch = operations.slice(i, i + concurrency);

      // Start batch
      const batchPromises = batch.map(({ operation, shouldCancel, operationId, delay }) => {
        if (shouldCancel) {
          setTimeout(() => {
            this.cancellationManager.cancelOperation(operationId, 'manual', 'Benchmark cancellation');
          }, delay);
        }
        return operation;
      });

      // Wait for batch completion
      const batchResults = await Promise.allSettled(batchPromises);

      for (const result of batchResults) {
        if (result.status === 'fulfilled') {
          if (result.value.cancelled) {
            results.cancelledOperations++;
          } else {
            results.completedOperations++;
          }
        } else {
          results.cancelledOperations++;
        }
      }
    }

    const totalTime = Date.now() - startTime;
    const finalMemory = process.memoryUsage();

    // Calculate metrics
    results.cancellationLatency = cancellationLatencies.length > 0 ?
      cancellationLatencies.reduce((sum, lat) => sum + lat, 0) / cancellationLatencies.length : 0;

    results.memoryOverhead = finalMemory.heapUsed - initialMemory.heapUsed;

    // Get baseline comparison (approximate)
    const baselineTime = (results.completedOperations * this.options.operationDuration) / 1000;
    results.overheadPercentage = ((totalTime / 1000) - baselineTime) / baselineTime * 100;

    return results;
  }

  /**
   * Measure system performance under cancellation storm
   */
  async measureCancellationStorm(stormIntensity) {
    const results = {
      stormIntensity,
      totalOperations: this.options.measurementIterations * 2, // More operations for storm test
      cancelledOperations: 0,
      completedOperations: 0,
      systemStability: 0,
      resourceUtilization: {},
      recoveryTime: 0
    };

    const initialMemory = process.memoryUsage();
    const operations = [];

    // Create a large number of operations
    for (let i = 0; i < results.totalOperations; i++) {
      const operationId = `storm-op-${i}`;

      const operation = this.cancellationManager.createCancellablePromise(
        async (resolve, reject, signal) => {
          try {
            await this.simulateWork('mixed_workload', this.options.operationDuration * 2);
            resolve({ success: true });
          } catch (error) {
            if (signal.aborted) {
              resolve({ cancelled: true });
            } else {
              reject(error);
            }
          }
        },
        operationId,
        { timeout: 30000 } // Longer timeout for storm test
      );

      operations.push({ operation, operationId });
    }

    // Start all operations
    const stormStart = Date.now();
    const operationPromises = operations.map(({ operation }) => operation);

    // Trigger cancellation storm
    const cancellationPromises = [];
    for (let i = 0; i < operations.length; i++) {
      if (Math.random() < stormIntensity) {
        const cancelDelay = Math.random() * 1000; // Random delay up to 1 second
        cancellationPromises.push(
          this.sleep(cancelDelay).then(() => {
            return this.cancellationManager.cancelOperation(
              operations[i].operationId,
              'manual',
              'Storm cancellation'
            );
          })
        );
      }
    }

    // Wait for operations and cancellations
    const [operationResults, cancellationResults] = await Promise.allSettled([
      Promise.allSettled(operationPromises),
      Promise.allSettled(cancellationPromises)
    ]);

    const stormEnd = Date.now();

    // Measure recovery time
    const recoveryStart = Date.now();
    await this.waitForSystemRecovery();
    results.recoveryTime = Date.now() - recoveryStart;

    // Analyze results
    if (operationResults.status === 'fulfilled') {
      for (const result of operationResults.value) {
        if (result.status === 'fulfilled') {
          if (result.value.cancelled) {
            results.cancelledOperations++;
          } else {
            results.completedOperations++;
          }
        } else {
          results.cancelledOperations++;
        }
      }
    }

    const finalMemory = process.memoryUsage();
    results.resourceUtilization = {
      memoryIncrease: finalMemory.heapUsed - initialMemory.heapUsed,
      stormDuration: stormEnd - stormStart,
      cancellationManagerMetrics: this.cancellationManager.getMetrics()
    };

    // System stability score (0-100)
    const expectedCancellations = Math.floor(results.totalOperations * stormIntensity);
    const actualCancellations = results.cancelledOperations;
    const cancellationAccuracy = 1 - Math.abs(expectedCancellations - actualCancellations) / expectedCancellations;

    results.systemStability = cancellationAccuracy * 100;

    return results;
  }

  /**
   * Measure backpressure response time
   */
  async measureBackpressureResponse(pressureLevel) {
    const results = {
      pressureLevel,
      responseTime: 0,
      throughputReduction: 0,
      stabilizationTime: 0,
      effectivenessScore: 0
    };

    const consumerManager = this.backpressureManager.registerConsumer('benchmark-consumer', {
      maxQueueDepth: 100
    });

    const producerManager = this.backpressureManager.registerProducer('benchmark-producer', {
      maxOutputRate: 100
    });

    // Measure baseline throughput
    const baselineStart = Date.now();
    let baselineOps = 0;

    while (Date.now() - baselineStart < 2000) { // 2 seconds baseline
      if (!consumerManager.checkRateLimit()) {
        baselineOps++;
      }
      await this.sleep(10);
    }

    const baselineThroughput = baselineOps / 2; // ops per second

    // Apply pressure
    const pressureStart = Date.now();
    await this.simulatePressure(pressureLevel);

    const responseTime = Date.now() - pressureStart;
    results.responseTime = responseTime;

    // Measure throughput under pressure
    const pressureTestStart = Date.now();
    let pressureOps = 0;

    while (Date.now() - pressureTestStart < 2000) { // 2 seconds under pressure
      if (!consumerManager.checkRateLimit()) {
        pressureOps++;
      }
      await this.sleep(10);
    }

    const pressureThroughput = pressureOps / 2;
    results.throughputReduction = ((baselineThroughput - pressureThroughput) / baselineThroughput) * 100;

    // Measure stabilization time
    const stabilizationStart = Date.now();
    await this.waitForStabilization();
    results.stabilizationTime = Date.now() - stabilizationStart;

    // Calculate effectiveness score
    const expectedReduction = this.getExpectedThroughputReduction(pressureLevel);
    const reductionAccuracy = 1 - Math.abs(expectedReduction - results.throughputReduction) / expectedReduction;
    const responseSpeed = Math.max(0, 1 - (responseTime / 5000)); // Penalize slow response

    results.effectivenessScore = (reductionAccuracy * 0.7 + responseSpeed * 0.3) * 100;

    return results;
  }

  /**
   * Measure memory efficiency
   */
  async measureMemoryEfficiency(operationCount) {
    const results = {
      operationCount,
      initialMemory: process.memoryUsage(),
      peakMemory: process.memoryUsage(),
      finalMemory: null,
      memoryEfficiencyScore: 0,
      trackingOverhead: 0
    };

    // Memory monitoring
    const memoryMonitor = setInterval(() => {
      const current = process.memoryUsage();
      if (current.heapUsed > results.peakMemory.heapUsed) {
        results.peakMemory = current;
      }
    }, this.options.memoryCheckInterval);

    try {
      const operations = [];

      // Create many operations with cancellation tracking
      for (let i = 0; i < operationCount; i++) {
        const operationId = `memory-test-${i}`;

        const operation = this.cancellationManager.createOperation(operationId, {
          timeout: 5000,
          cleanupFn: async () => {
            // Simulate cleanup work
            await this.sleep(Math.random() * 10);
          }
        });

        operations.push({
          operation,
          operationId,
          workPromise: this.simulateWork('memory_intensive', this.options.operationDuration)
        });
      }

      // Cancel operations randomly throughout execution
      const cancellationPromises = [];
      for (let i = 0; i < operations.length; i++) {
        if (Math.random() < 0.4) { // Cancel 40% of operations
          const delay = Math.random() * 2000; // Random delay up to 2 seconds
          cancellationPromises.push(
            this.sleep(delay).then(() => {
              return this.cancellationManager.cancelOperation(
                operations[i].operationId,
                'manual',
                'Memory efficiency test'
              );
            })
          );
        }
      }

      // Wait for all operations and cancellations
      await Promise.allSettled([
        Promise.allSettled(operations.map(op => op.workPromise)),
        Promise.allSettled(cancellationPromises)
      ]);

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      results.finalMemory = process.memoryUsage();

    } finally {
      clearInterval(memoryMonitor);
    }

    // Calculate efficiency metrics
    const memoryGrowth = results.peakMemory.heapUsed - results.initialMemory.heapUsed;
    const memoryRetained = results.finalMemory.heapUsed - results.initialMemory.heapUsed;

    results.trackingOverhead = memoryGrowth / operationCount; // bytes per operation
    results.memoryEfficiencyScore = Math.max(0, 100 - (memoryRetained / memoryGrowth * 100));

    return results;
  }

  /**
   * Measure cleanup performance
   */
  async measureCleanupPerformance({ operations, cleanupComplexity }) {
    const results = {
      operations,
      cleanupComplexity,
      averageCleanupTime: 0,
      totalCleanupTime: 0,
      cleanupSuccessRate: 0,
      resourceLeakScore: 0
    };

    const cleanupTimes = [];
    let cleanupSuccesses = 0;
    const initialMemory = process.memoryUsage();

    const operationPromises = [];
    const cancellationPromises = [];

    // Create operations with cleanup functions
    for (let i = 0; i < operations; i++) {
      const operationId = `cleanup-test-${i}`;

      const cleanupFn = cleanupComplexity === 'complex' ?
        this.createComplexCleanupFunction() :
        this.createSimpleCleanupFunction();

      const operation = this.cancellationManager.createCancellablePromise(
        async (resolve, reject, signal) => {
          try {
            await this.simulateWork('io_intensive', this.options.operationDuration);
            resolve({ success: true });
          } catch (error) {
            if (signal.aborted) {
              resolve({ cancelled: true });
            } else {
              reject(error);
            }
          }
        },
        operationId,
        { cleanupFn }
      );

      operationPromises.push(operation);

      // Schedule cancellation for half the operations
      if (i % 2 === 0) {
        const delay = Math.random() * 500; // Random delay up to 500ms
        cancellationPromises.push(
          this.sleep(delay).then(async () => {
            const cleanupStart = process.hrtime.bigint();

            try {
              const success = await this.cancellationManager.cancelOperation(
                operationId,
                'manual',
                'Cleanup performance test'
              );

              const cleanupEnd = process.hrtime.bigint();
              const cleanupTime = Number(cleanupEnd - cleanupStart) / 1e6; // milliseconds

              cleanupTimes.push(cleanupTime);

              if (success) {
                cleanupSuccesses++;
              }

            } catch (error) {
              console.warn(`Cleanup failed for ${operationId}:`, error.message);
            }
          })
        );
      }
    }

    // Execute operations and cancellations
    await Promise.allSettled([
      Promise.allSettled(operationPromises),
      Promise.allSettled(cancellationPromises)
    ]);

    // Wait for final cleanup to complete
    await this.sleep(1000);

    const finalMemory = process.memoryUsage();

    // Calculate metrics
    results.totalCleanupTime = cleanupTimes.reduce((sum, time) => sum + time, 0);
    results.averageCleanupTime = cleanupTimes.length > 0 ?
      results.totalCleanupTime / cleanupTimes.length : 0;

    results.cleanupSuccessRate = (cleanupSuccesses / cancellationPromises.length) * 100;

    // Resource leak detection (simple heuristic)
    const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
    const expectedMemoryIncrease = operations * 1000; // 1KB per operation estimate
    results.resourceLeakScore = Math.max(0, 100 - (memoryIncrease / expectedMemoryIncrease * 100));

    return results;
  }

  // Helper methods

  /**
   * Simulate different types of work
   */
  async simulateWork(workType, duration) {
    const startTime = Date.now();

    switch (workType) {
      case 'cpu_intensive':
        while (Date.now() - startTime < duration) {
          Math.random() * Math.random(); // CPU work
        }
        break;

      case 'io_intensive':
        await this.sleep(duration);
        break;

      case 'memory_intensive':
        const data = [];
        const endTime = Date.now() + duration;
        while (Date.now() < endTime) {
          data.push(new Array(1000).fill(Math.random()));
          if (data.length > 100) {
            data.splice(0, 50); // Prevent unlimited growth
          }
        }
        break;

      case 'network_simulation':
        const chunkCount = Math.floor(duration / 10);
        for (let i = 0; i < chunkCount; i++) {
          await this.sleep(10);
        }
        break;

      case 'mixed_workload':
        const workDuration = duration / 3;
        await this.simulateWork('cpu_intensive', workDuration);
        await this.simulateWork('io_intensive', workDuration);
        await this.simulateWork('memory_intensive', workDuration);
        break;

      default:
        await this.sleep(duration);
    }
  }

  /**
   * Create simple cleanup function
   */
  createSimpleCleanupFunction() {
    return async (signal) => {
      await this.sleep(Math.random() * 10); // 0-10ms cleanup
    };
  }

  /**
   * Create complex cleanup function
   */
  createComplexCleanupFunction() {
    return async (signal) => {
      // Simulate file cleanup
      await this.sleep(Math.random() * 50);

      // Simulate network cleanup
      await this.sleep(Math.random() * 30);

      // Simulate memory cleanup
      const tempData = new Array(1000).fill(0);
      tempData.length = 0; // Clear array

      // Check for cancellation during cleanup
      if (signal?.aborted) {
        throw new Error('Cleanup cancelled');
      }

      await this.sleep(Math.random() * 20);
    };
  }

  /**
   * Simulate system pressure
   */
  async simulatePressure(level) {
    switch (level) {
      case 'none':
        return;
      case 'low':
        // Simulate low memory pressure
        this.backpressureManager.applyBackpressure('warning');
        break;
      case 'medium':
        // Simulate queue pressure
        this.backpressureManager.updateQueueSize('test-queue', 150);
        break;
      case 'high':
        // Simulate high memory pressure
        this.backpressureManager.applyBackpressure('critical');
        break;
      case 'critical':
        // Simulate multiple pressures
        this.backpressureManager.applyBackpressure('critical');
        this.backpressureManager.updateQueueSize('test-queue', 400);
        break;
    }

    await this.sleep(100); // Allow pressure to propagate
  }

  /**
   * Get expected throughput reduction for pressure level
   */
  getExpectedThroughputReduction(level) {
    const reductions = {
      'none': 0,
      'low': 15,
      'medium': 30,
      'high': 50,
      'critical': 70
    };

    return reductions[level] || 0;
  }

  /**
   * Start memory monitoring
   */
  startMemoryMonitoring(memoryUsage) {
    return setInterval(() => {
      const current = process.memoryUsage();
      if (current.heapUsed > memoryUsage.peak.heapUsed) {
        memoryUsage.peak = current;
      }
    }, this.options.memoryCheckInterval);
  }

  /**
   * Wait for system recovery
   */
  async waitForSystemRecovery() {
    const maxWait = 10000; // 10 seconds max
    const startTime = Date.now();

    while (Date.now() - startTime < maxWait) {
      const metrics = this.cancellationManager.getMetrics();
      if (metrics.operations.active === 0) {
        break;
      }
      await this.sleep(100);
    }
  }

  /**
   * Wait for stabilization
   */
  async waitForStabilization() {
    await this.sleep(2000); // Simple stabilization wait
  }

  /**
   * Create batches for controlled execution
   */
  createBatches(items, batchSize) {
    const batches = [];
    for (let i = 0; i < items.length; i += batchSize) {
      batches.push(items.slice(i, i + batchSize));
    }
    return batches;
  }

  /**
   * Sleep utility
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Analyze scenario results
   */
  analyzeScenarioResults(scenarioResults) {
    const analysis = {
      averageLatency: 0,
      throughput: 0,
      memoryEfficiency: 0,
      reliabilityScore: 0,
      performanceGrade: 'F'
    };

    const measurements = scenarioResults.measurements;
    if (!measurements || measurements.length === 0) {
      return analysis;
    }

    // Calculate averages and scores based on scenario type
    switch (scenarioResults.scenario) {
      case 'baseline':
        analysis.averageLatency = this.calculateAverageLatency(measurements);
        analysis.throughput = this.calculateAverageThroughput(measurements);
        analysis.performanceGrade = 'A'; // Baseline is always good
        break;

      case 'cancellation_overhead':
        analysis.overheadPercentage = this.calculateAverageOverhead(measurements);
        analysis.cancellationLatency = this.calculateAverageCancellationLatency(measurements);
        analysis.performanceGrade = analysis.overheadPercentage < 5 ? 'A' :
                                   analysis.overheadPercentage < 15 ? 'B' : 'C';
        break;

      case 'cancellation_storm':
        analysis.systemStability = this.calculateAverageStability(measurements);
        analysis.recoveryTime = this.calculateAverageRecoveryTime(measurements);
        analysis.performanceGrade = analysis.systemStability > 85 ? 'A' :
                                   analysis.systemStability > 70 ? 'B' : 'C';
        break;

      case 'backpressure_response':
        analysis.responseEffectiveness = this.calculateAverageEffectiveness(measurements);
        analysis.throughputControl = this.calculateThroughputControl(measurements);
        analysis.performanceGrade = analysis.responseEffectiveness > 80 ? 'A' :
                                   analysis.responseEffectiveness > 60 ? 'B' : 'C';
        break;

      case 'memory_efficiency':
        analysis.memoryEfficiency = this.calculateAverageMemoryEfficiency(measurements);
        analysis.trackingOverhead = this.calculateTrackingOverhead(measurements);
        analysis.performanceGrade = analysis.memoryEfficiency > 80 ? 'A' :
                                   analysis.memoryEfficiency > 60 ? 'B' : 'C';
        break;

      case 'cleanup_performance':
        analysis.cleanupEfficiency = this.calculateCleanupEfficiency(measurements);
        analysis.resourceLeakPrevention = this.calculateLeakPrevention(measurements);
        analysis.performanceGrade = analysis.cleanupEfficiency > 90 ? 'A' :
                                   analysis.cleanupEfficiency > 75 ? 'B' : 'C';
        break;
    }

    return analysis;
  }

  /**
   * Calculate various analysis metrics
   */
  calculateAverageLatency(measurements) {
    return measurements.reduce((sum, m) => sum + (m.averageLatency || 0), 0) / measurements.length;
  }

  calculateAverageThroughput(measurements) {
    return measurements.reduce((sum, m) => sum + (m.throughput || 0), 0) / measurements.length;
  }

  calculateAverageOverhead(measurements) {
    return measurements.reduce((sum, m) => sum + (m.overheadPercentage || 0), 0) / measurements.length;
  }

  calculateAverageCancellationLatency(measurements) {
    return measurements.reduce((sum, m) => sum + (m.cancellationLatency || 0), 0) / measurements.length;
  }

  calculateAverageStability(measurements) {
    return measurements.reduce((sum, m) => sum + (m.systemStability || 0), 0) / measurements.length;
  }

  calculateAverageRecoveryTime(measurements) {
    return measurements.reduce((sum, m) => sum + (m.recoveryTime || 0), 0) / measurements.length;
  }

  calculateAverageEffectiveness(measurements) {
    return measurements.reduce((sum, m) => sum + (m.effectivenessScore || 0), 0) / measurements.length;
  }

  calculateThroughputControl(measurements) {
    const reductions = measurements.map(m => m.throughputReduction || 0);
    return reductions.reduce((sum, r) => sum + r, 0) / reductions.length;
  }

  calculateAverageMemoryEfficiency(measurements) {
    return measurements.reduce((sum, m) => sum + (m.memoryEfficiencyScore || 0), 0) / measurements.length;
  }

  calculateTrackingOverhead(measurements) {
    return measurements.reduce((sum, m) => sum + (m.trackingOverhead || 0), 0) / measurements.length;
  }

  calculateCleanupEfficiency(measurements) {
    return measurements.reduce((sum, m) => sum + (m.cleanupSuccessRate || 0), 0) / measurements.length;
  }

  calculateLeakPrevention(measurements) {
    return measurements.reduce((sum, m) => sum + (m.resourceLeakScore || 0), 0) / measurements.length;
  }

  /**
   * Generate comprehensive summary
   */
  generateSummary() {
    const summary = {
      overallGrade: 'F',
      recommendations: [],
      keyMetrics: {},
      performanceImpact: {},
      systemHealth: {}
    };

    const scenarios = Object.values(this.benchmarkResults.scenarios);
    const grades = scenarios.map(s => s.analysis?.performanceGrade).filter(g => g);

    // Calculate overall grade
    const gradeScores = { 'A': 4, 'B': 3, 'C': 2, 'D': 1, 'F': 0 };
    const averageScore = grades.reduce((sum, grade) => sum + gradeScores[grade], 0) / grades.length;

    if (averageScore >= 3.5) summary.overallGrade = 'A';
    else if (averageScore >= 2.5) summary.overallGrade = 'B';
    else if (averageScore >= 1.5) summary.overallGrade = 'C';
    else if (averageScore >= 0.5) summary.overallGrade = 'D';
    else summary.overallGrade = 'F';

    // Extract key metrics
    const baselineScenario = this.benchmarkResults.scenarios.baseline;
    const overheadScenario = this.benchmarkResults.scenarios.cancellation_overhead;
    const memoryScenario = this.benchmarkResults.scenarios.memory_efficiency;

    if (baselineScenario) {
      summary.keyMetrics.baselineThroughput = baselineScenario.analysis.throughput;
      summary.keyMetrics.baselineLatency = baselineScenario.analysis.averageLatency;
    }

    if (overheadScenario) {
      summary.keyMetrics.cancellationOverhead = overheadScenario.analysis.overheadPercentage;
      summary.keyMetrics.cancellationLatency = overheadScenario.analysis.cancellationLatency;
    }

    if (memoryScenario) {
      summary.keyMetrics.memoryEfficiency = memoryScenario.analysis.memoryEfficiency;
      summary.keyMetrics.trackingOverhead = memoryScenario.analysis.trackingOverhead;
    }

    // Generate recommendations
    if (summary.keyMetrics.cancellationOverhead > 10) {
      summary.recommendations.push({
        type: 'PERFORMANCE',
        priority: 'HIGH',
        message: 'Cancellation overhead is high (>10%). Consider optimizing cancellation propagation.'
      });
    }

    if (summary.keyMetrics.memoryEfficiency < 70) {
      summary.recommendations.push({
        type: 'MEMORY',
        priority: 'MEDIUM',
        message: 'Memory efficiency is below 70%. Review cleanup and tracking mechanisms.'
      });
    }

    if (summary.keyMetrics.cancellationLatency > 50) {
      summary.recommendations.push({
        type: 'LATENCY',
        priority: 'MEDIUM',
        message: 'Cancellation latency is high (>50ms). Optimize signal propagation paths.'
      });
    }

    return summary;
  }

  /**
   * Save benchmark results to file
   */
  async saveResults(outputPath) {
    const fs = require('fs/promises');
    const path = require('path');

    // Ensure directory exists
    await fs.mkdir(path.dirname(outputPath), { recursive: true });

    // Save detailed results
    await fs.writeFile(outputPath, JSON.stringify(this.benchmarkResults, null, 2));

    // Save human-readable summary
    const summaryPath = outputPath.replace('.json', '-summary.txt');
    const summaryText = this.generateTextSummary();
    await fs.writeFile(summaryPath, summaryText);

    console.log(`Benchmark results saved to: ${outputPath}`);
    console.log(`Summary saved to: ${summaryPath}`);
  }

  /**
   * Generate human-readable text summary
   */
  generateTextSummary() {
    const summary = this.benchmarkResults.summary;
    const metadata = this.benchmarkResults.metadata;

    let text = `KGEN Cancellation Performance Benchmark Report\n`;
    text += `${'='.repeat(50)}\n\n`;
    text += `Generated: ${new Date(metadata.startTime).toISOString()}\n`;
    text += `Duration: ${metadata.duration}ms\n`;
    text += `Platform: ${metadata.platform} (Node.js ${metadata.nodeVersion})\n\n`;

    text += `Overall Grade: ${summary.overallGrade}\n\n`;

    text += `Key Metrics:\n`;
    Object.entries(summary.keyMetrics).forEach(([key, value]) => {
      text += `  ${key}: ${typeof value === 'number' ? value.toFixed(2) : value}\n`;
    });
    text += '\n';

    if (summary.recommendations.length > 0) {
      text += `Recommendations:\n`;
      summary.recommendations.forEach((rec, i) => {
        text += `  ${i + 1}. [${rec.priority}] ${rec.message}\n`;
      });
      text += '\n';
    }

    text += `Scenario Results:\n`;
    Object.entries(this.benchmarkResults.scenarios).forEach(([name, scenario]) => {
      text += `  ${name}: Grade ${scenario.analysis?.performanceGrade || 'N/A'}\n`;
    });

    return text;
  }

  /**
   * Cleanup benchmark resources
   */
  async cleanup() {
    const cleanupPromises = [
      this.cancellationManager?.shutdown(),
      this.backpressureManager?.shutdown(),
      this.promisePool?.shutdown(),
      this.chunkedWriter?.shutdown()
    ].filter(Boolean);

    await Promise.allSettled(cleanupPromises);
  }
}

export default CancellationPerformanceBenchmarker;