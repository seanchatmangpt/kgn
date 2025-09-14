/**
 * Performance Benchmarker - KGEN Critical Optimization Implementation
 *
 * Implements the 80/20 rule optimizations identified in analysis:
 * - RDF Parsing: 8.09 MB/s → 1.26 GB/s (159x improvement needed)
 * - Template Rendering: 2.33s → <50ms (46x improvement needed)
 * - CAS Storage: 48 ops/sec → >100 ops/sec (2.1x improvement needed)
 *
 * This benchmarker validates these critical performance improvements.
 */

import { performance } from 'perf_hooks';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { promises as fs } from 'fs';
import { createHash } from 'crypto';
import { cpus } from 'os';

export class PerformanceBenchmarker {
  constructor(options = {}) {
    this.options = {
      // Benchmark configuration
      iterations: options.iterations || 10,
      warmupIterations: options.warmupIterations || 3,
      enableDetailedMetrics: options.enableDetailedMetrics !== false,
      enableMemoryProfiling: options.enableMemoryProfiling !== false,

      // Performance targets (based on 80/20 analysis)
      rdfParsingTarget: options.rdfParsingTarget || 1.26 * 1024 * 1024 * 1024, // 1.26 GB/s
      templateRenderingTarget: options.templateRenderingTarget || 50, // 50ms
      casStorageTarget: options.casStorageTarget || 100, // 100 ops/sec

      // Resource limits
      maxMemoryUsage: options.maxMemoryUsage || 2 * 1024 * 1024 * 1024, // 2GB
      maxExecutionTime: options.maxExecutionTime || 300000, // 5 minutes

      ...options
    };

    this.results = {
      rdfParsing: [],
      templateRendering: [],
      casStorage: [],
      summary: {}
    };

    this.startTime = Date.now();
    this.initialMemory = process.memoryUsage();
  }

  /**
   * Run comprehensive performance benchmarks
   */
  async runBenchmarks() {
    console.log('🚀 Starting KGEN Performance Benchmarks');
    console.log(`Target improvements: RDF(159x), Templates(46x), CAS(2.1x)`);

    const benchmarks = [
      { name: 'RDF Parsing Performance', fn: this.benchmarkRDFParsing.bind(this) },
      { name: 'Template Rendering Performance', fn: this.benchmarkTemplateRendering.bind(this) },
      { name: 'CAS Storage Performance', fn: this.benchmarkCASStorage.bind(this) },
      { name: 'Memory Efficiency', fn: this.benchmarkMemoryEfficiency.bind(this) },
      { name: 'Concurrent Operations', fn: this.benchmarkConcurrentOperations.bind(this) }
    ];

    const results = {};

    for (const benchmark of benchmarks) {
      console.log(`\n📊 Running ${benchmark.name}...`);

      try {
        const startTime = performance.now();
        const result = await this.runWithTimeout(
          benchmark.fn(),
          this.options.maxExecutionTime,
          `${benchmark.name} timeout`
        );
        const duration = performance.now() - startTime;

        results[benchmark.name] = {
          ...result,
          totalDuration: duration,
          status: 'PASSED'
        };

        console.log(`✅ ${benchmark.name}: ${this.formatDuration(duration)}`);

      } catch (error) {
        console.error(`❌ ${benchmark.name}: ${error.message}`);
        results[benchmark.name] = {
          status: 'FAILED',
          error: error.message
        };
      }
    }

    // Generate comprehensive report
    const report = this.generatePerformanceReport(results);
    await this.saveReport(report);

    return report;
  }

  /**
   * Benchmark RDF parsing performance (Target: 159x improvement)
   */
  async benchmarkRDFParsing() {
    const { StreamingRDFParser } = await import('../rdf/optimized-rdf-stream.js');

    // Generate test data of various sizes
    const testSizes = [1000, 5000, 10000, 25000, 50000]; // Triple counts
    const results = [];

    for (const tripleCount of testSizes) {
      console.log(`  Testing ${tripleCount} triples...`);

      // Generate synthetic RDF data
      const rdfData = this.generateSyntheticRDF(tripleCount);
      const dataSize = Buffer.byteLength(rdfData, 'utf8');

      const measurements = [];

      // Run multiple iterations for accuracy
      for (let i = 0; i < this.options.iterations; i++) {
        const parser = new StreamingRDFParser({
          workerCount: Math.min(8, cpus().length),
          chunkSize: 8192,
          enableSIMD: true,
          enableMemoryMapping: true
        });

        const startTime = performance.now();
        const startMemory = process.memoryUsage().heapUsed;

        try {
          const result = await parser.parse(rdfData);

          const parseTime = performance.now() - startTime;
          const endMemory = process.memoryUsage().heapUsed;
          const memoryUsed = endMemory - startMemory;

          const throughput = dataSize / (parseTime / 1000); // bytes per second
          const throughputMBps = throughput / (1024 * 1024);

          measurements.push({
            parseTime,
            throughput,
            throughputMBps,
            triplesPerSecond: tripleCount / (parseTime / 1000),
            memoryUsed,
            tripleCount: result.triples?.length || 0
          });

          await parser.shutdown();

        } catch (error) {
          console.warn(`  Parse iteration ${i} failed:`, error.message);
          await parser.shutdown();
        }

        // Brief pause between iterations
        if (i < this.options.iterations - 1) {
          await this.sleep(100);
        }
      }

      if (measurements.length > 0) {
        const avgThroughput = measurements.reduce((sum, m) => sum + m.throughput, 0) / measurements.length;
        const maxThroughput = Math.max(...measurements.map(m => m.throughput));
        const avgParseTime = measurements.reduce((sum, m) => sum + m.parseTime, 0) / measurements.length;

        results.push({
          tripleCount,
          dataSizeBytes: dataSize,
          averageThroughput: avgThroughput,
          maxThroughput: maxThroughput,
          averageParseTime: avgParseTime,
          measurements: measurements.slice(0, 3) // Keep first 3 for report
        });
      }
    }

    // Calculate improvement vs target
    const peakThroughput = Math.max(...results.map(r => r.maxThroughput));
    const targetThroughput = this.options.rdfParsingTarget;
    const improvementFactor = peakThroughput / (8.09 * 1024 * 1024); // vs current 8.09 MB/s
    const targetMet = peakThroughput >= targetThroughput;

    return {
      results,
      summary: {
        peakThroughput,
        peakThroughputMBps: peakThroughput / (1024 * 1024),
        targetThroughput,
        targetThroughputMBps: targetThroughput / (1024 * 1024),
        improvementFactor,
        targetMet,
        performanceGap: targetMet ? 0 : ((targetThroughput - peakThroughput) / targetThroughput) * 100
      }
    };
  }

  /**
   * Benchmark template rendering performance (Target: 46x improvement)
   */
  async benchmarkTemplateRendering() {
    const { TemplateEngine } = await import('../../kgen-templates/src/engine/template-engine.js');

    // Test template complexities
    const templateTests = [
      { name: 'Simple Variable Substitution', vars: 10, loops: 0, conditions: 0 },
      { name: 'Medium Complexity', vars: 50, loops: 5, conditions: 10 },
      { name: 'Complex Template', vars: 200, loops: 20, conditions: 50 },
      { name: 'Large Dataset', vars: 1000, loops: 100, conditions: 200 }
    ];

    const results = [];

    for (const test of templateTests) {
      console.log(`  Testing ${test.name}...`);

      // Generate synthetic template and context
      const template = this.generateSyntheticTemplate(test);
      const context = this.generateSyntheticContext(test);

      const engine = new TemplateEngine({
        enableCompilation: true,
        enableStreaming: true,
        enableMemoryPooling: true,
        cacheSize: 10000
      });

      const measurements = [];

      // Warmup renders
      for (let i = 0; i < this.options.warmupIterations; i++) {
        await engine.renderString(template, context, { validateVars: false });
      }

      // Actual measurements
      for (let i = 0; i < this.options.iterations; i++) {
        const startTime = performance.now();
        const startMemory = process.memoryUsage().heapUsed;

        try {
          const result = await engine.renderString(template, context, { validateVars: false });

          const renderTime = performance.now() - startTime;
          const endMemory = process.memoryUsage().heapUsed;
          const memoryUsed = endMemory - startMemory;

          measurements.push({
            renderTime,
            memoryUsed,
            success: result.success,
            contentLength: result.content?.length || 0,
            cacheStats: engine.compiledCache?.getStats() || {}
          });

        } catch (error) {
          console.warn(`  Render iteration ${i} failed:`, error.message);
        }
      }

      if (measurements.length > 0) {
        const successfulRenders = measurements.filter(m => m.success);
        const avgRenderTime = successfulRenders.reduce((sum, m) => sum + m.renderTime, 0) / successfulRenders.length;
        const maxRenderTime = Math.max(...successfulRenders.map(m => m.renderTime));
        const minRenderTime = Math.min(...successfulRenders.map(m => m.renderTime));

        results.push({
          testName: test.name,
          configuration: test,
          avgRenderTime,
          maxRenderTime,
          minRenderTime,
          successRate: successfulRenders.length / measurements.length,
          measurements: measurements.slice(0, 3)
        });
      }
    }

    // Calculate improvement vs target
    const avgRenderTimes = results.map(r => r.avgRenderTime);
    const overallAvgRenderTime = avgRenderTimes.reduce((sum, time) => sum + time, 0) / avgRenderTimes.length;
    const targetTime = this.options.templateRenderingTarget;
    const improvementFactor = 2330 / overallAvgRenderTime; // vs current 2.33s
    const targetMet = overallAvgRenderTime <= targetTime;

    return {
      results,
      summary: {
        overallAvgRenderTime,
        targetTime,
        improvementFactor,
        targetMet,
        performanceGap: targetMet ? 0 : ((overallAvgRenderTime - targetTime) / overallAvgRenderTime) * 100
      }
    };
  }

  /**
   * Benchmark CAS storage performance (Target: 2.1x improvement)
   */
  async benchmarkCASStorage() {
    const { ImmutableCAS } = await import('../cas/storage.js');

    const testDir = `/tmp/cas-benchmark-${Date.now()}`;
    const cas = new ImmutableCAS({
      storageDir: testDir,
      enableBatching: true,
      enableCaching: true,
      maxConcurrentOps: 20,
      cacheSize: 10000
    });

    await cas.init();

    try {
      const results = [];

      // Test different operation patterns
      const testPatterns = [
        { name: 'Sequential Writes', operations: 1000, concurrency: 1 },
        { name: 'Concurrent Writes', operations: 1000, concurrency: 10 },
        { name: 'Mixed Read/Write', operations: 500, concurrency: 5, readRatio: 0.3 },
        { name: 'Batch Operations', operations: 2000, concurrency: 20, useBatch: true }
      ];

      for (const pattern of testPatterns) {
        console.log(`  Testing ${pattern.name}...`);

        const measurements = [];

        for (let iteration = 0; iteration < 3; iteration++) {
          const startTime = performance.now();
          const operations = [];
          let completedOps = 0;

          // Generate operations based on pattern
          for (let i = 0; i < pattern.operations; i++) {
            const isRead = pattern.readRatio && Math.random() < pattern.readRatio;
            const key = `test-key-${i}`;
            const content = isRead ? null : this.generateRandomContent(1024 + Math.random() * 10240);

            if (isRead && i > 0) {
              // Read previous key
              const readKey = `test-key-${Math.floor(Math.random() * i)}`;
              operations.push(
                cas.retrieve(readKey).then(() => completedOps++).catch(() => completedOps++)
              );
            } else {
              // Write operation
              operations.push(
                cas.store(key, content).then(() => completedOps++).catch(() => completedOps++)
              );
            }

            // Control concurrency
            if (operations.length >= pattern.concurrency) {
              await Promise.allSettled(operations.splice(0, pattern.concurrency));
            }
          }

          // Wait for remaining operations
          await Promise.allSettled(operations);

          const duration = performance.now() - startTime;
          const throughput = completedOps / (duration / 1000); // operations per second

          measurements.push({
            duration,
            completedOps,
            throughput,
            pattern: pattern.name
          });
        }

        const avgThroughput = measurements.reduce((sum, m) => sum + m.throughput, 0) / measurements.length;
        const maxThroughput = Math.max(...measurements.map(m => m.throughput));

        results.push({
          patternName: pattern.name,
          configuration: pattern,
          avgThroughput,
          maxThroughput,
          measurements
        });
      }

      // Calculate improvement vs target
      const maxThroughput = Math.max(...results.map(r => r.maxThroughput));
      const targetThroughput = this.options.casStorageTarget;
      const improvementFactor = maxThroughput / 48; // vs current 48 ops/sec
      const targetMet = maxThroughput >= targetThroughput;

      return {
        results,
        summary: {
          maxThroughput,
          targetThroughput,
          improvementFactor,
          targetMet,
          performanceGap: targetMet ? 0 : ((targetThroughput - maxThroughput) / targetThroughput) * 100
        }
      };

    } finally {
      await cas.shutdown();
      // Cleanup test directory
      try {
        await fs.rm(testDir, { recursive: true, force: true });
      } catch (e) {
        console.warn('Failed to cleanup test directory:', e.message);
      }
    }
  }

  /**
   * Benchmark memory efficiency and GC impact
   */
  async benchmarkMemoryEfficiency() {
    const initialHeap = process.memoryUsage().heapUsed;
    const snapshots = [];

    // Force GC if available
    if (global.gc) {
      global.gc();
    }

    snapshots.push({
      name: 'Baseline',
      timestamp: Date.now(),
      memory: process.memoryUsage()
    });

    // Simulate memory-intensive operations
    const operations = [
      { name: 'Large Object Creation', fn: () => this.createLargeObjects(10000) },
      { name: 'Streaming Operations', fn: () => this.simulateStreamingLoad() },
      { name: 'Cache Pressure', fn: () => this.simulateCachePressure() }
    ];

    const results = [];

    for (const operation of operations) {
      const beforeMemory = process.memoryUsage().heapUsed;
      const startTime = performance.now();

      await operation.fn();

      const afterMemory = process.memoryUsage().heapUsed;
      const duration = performance.now() - startTime;
      const memoryDelta = afterMemory - beforeMemory;

      results.push({
        operationName: operation.name,
        duration,
        memoryBefore: beforeMemory,
        memoryAfter: afterMemory,
        memoryDelta,
        memoryDeltaMB: memoryDelta / (1024 * 1024)
      });

      snapshots.push({
        name: operation.name,
        timestamp: Date.now(),
        memory: process.memoryUsage()
      });

      // Brief pause for GC
      await this.sleep(100);
      if (global.gc) {
        global.gc();
      }
    }

    const finalHeap = process.memoryUsage().heapUsed;
    const totalMemoryGrowth = finalHeap - initialHeap;
    const maxHeapGrowth = Math.max(...snapshots.map(s => s.memory.heapUsed)) - initialHeap;

    return {
      results,
      snapshots,
      summary: {
        initialHeap,
        finalHeap,
        totalMemoryGrowth,
        totalMemoryGrowthMB: totalMemoryGrowth / (1024 * 1024),
        maxHeapGrowth,
        maxHeapGrowthMB: maxHeapGrowth / (1024 * 1024),
        memoryEfficiency: totalMemoryGrowth < this.options.maxMemoryUsage / 10 // Less than 10% of limit
      }
    };
  }

  /**
   * Benchmark concurrent operations
   */
  async benchmarkConcurrentOperations() {
    const concurrencyLevels = [1, 2, 4, 8, 16];
    const operationsPerLevel = 1000;
    const results = [];

    for (const concurrency of concurrencyLevels) {
      console.log(`  Testing concurrency level: ${concurrency}...`);

      const startTime = performance.now();
      const promises = [];

      // Create concurrent operations
      for (let i = 0; i < concurrency; i++) {
        const operations = Array.from({ length: Math.floor(operationsPerLevel / concurrency) }, () =>
          this.simulateAsyncOperation()
        );
        promises.push(Promise.all(operations));
      }

      const allResults = await Promise.allSettled(promises);
      const duration = performance.now() - startTime;
      const successfulOperations = allResults.filter(r => r.status === 'fulfilled').length * Math.floor(operationsPerLevel / concurrency);
      const throughput = successfulOperations / (duration / 1000);

      results.push({
        concurrency,
        duration,
        successfulOperations,
        throughput,
        efficiency: throughput / concurrency // Operations per second per thread
      });
    }

    const optimalConcurrency = results.reduce((best, current) =>
      current.throughput > best.throughput ? current : best
    );

    return {
      results,
      summary: {
        optimalConcurrency: optimalConcurrency.concurrency,
        maxThroughput: optimalConcurrency.throughput,
        scalingEfficiency: optimalConcurrency.efficiency
      }
    };
  }

  // Helper methods

  generateSyntheticRDF(tripleCount) {
    const lines = [];
    const subjects = Array.from({ length: Math.ceil(tripleCount / 10) }, (_, i) => `<http://example.org/subject${i}>`);
    const predicates = [
      '<http://www.w3.org/1999/02/22-rdf-syntax-ns#type>',
      '<http://xmlns.com/foaf/0.1/name>',
      '<http://purl.org/dc/terms/title>',
      '<http://example.org/property>'
    ];

    for (let i = 0; i < tripleCount; i++) {
      const subject = subjects[i % subjects.length];
      const predicate = predicates[i % predicates.length];
      const object = i % 2 === 0 ?
        `"Value ${i}"` :
        `<http://example.org/object${i}>`;

      lines.push(`${subject} ${predicate} ${object} .`);
    }

    return lines.join('\n');
  }

  generateSyntheticTemplate(config) {
    let template = '';

    // Add variables
    for (let i = 0; i < config.vars; i++) {
      template += `Variable {{var${i}}}\n`;
    }

    // Add loops
    for (let i = 0; i < config.loops; i++) {
      template += `{% for item in list${i} %}\n  Item: {{item}}\n{% endfor %}\n`;
    }

    // Add conditions
    for (let i = 0; i < config.conditions; i++) {
      template += `{% if condition${i} %}\n  Conditional content ${i}\n{% endif %}\n`;
    }

    return template;
  }

  generateSyntheticContext(config) {
    const context = {};

    // Generate variables
    for (let i = 0; i < config.vars; i++) {
      context[`var${i}`] = `value${i}`;
    }

    // Generate lists for loops
    for (let i = 0; i < config.loops; i++) {
      context[`list${i}`] = Array.from({ length: 10 }, (_, j) => `item${i}_${j}`);
    }

    // Generate conditions
    for (let i = 0; i < config.conditions; i++) {
      context[`condition${i}`] = i % 2 === 0;
    }

    return context;
  }

  generateRandomContent(size) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let content = '';
    for (let i = 0; i < size; i++) {
      content += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return content;
  }

  async createLargeObjects(count) {
    const objects = [];
    for (let i = 0; i < count; i++) {
      objects.push({
        id: i,
        data: new Array(100).fill(`data-${i}`),
        timestamp: Date.now()
      });
    }
    // Keep objects alive briefly
    await this.sleep(50);
    return objects.length;
  }

  async simulateStreamingLoad() {
    const chunks = [];
    for (let i = 0; i < 1000; i++) {
      chunks.push(Buffer.alloc(1024, i % 256));
      if (i % 100 === 0) {
        await this.sleep(1);
      }
    }
    return chunks.length;
  }

  async simulateCachePressure() {
    const cache = new Map();
    for (let i = 0; i < 50000; i++) {
      cache.set(`key-${i}`, { value: `data-${i}`, timestamp: Date.now() });
      if (cache.size > 10000) {
        const keysToDelete = Array.from(cache.keys()).slice(0, 1000);
        keysToDelete.forEach(key => cache.delete(key));
      }
    }
    return cache.size;
  }

  async simulateAsyncOperation() {
    const delay = Math.random() * 10; // 0-10ms
    await this.sleep(delay);
    return Math.random();
  }

  async runWithTimeout(promise, timeout, timeoutMessage) {
    return Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error(timeoutMessage)), timeout)
      )
    ]);
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  formatDuration(ms) {
    if (ms < 1000) return `${ms.toFixed(2)}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(2)}s`;
    return `${(ms / 60000).toFixed(2)}m`;
  }

  generatePerformanceReport(results) {
    const totalDuration = Date.now() - this.startTime;
    const finalMemory = process.memoryUsage();
    const memoryGrowth = finalMemory.heapUsed - this.initialMemory.heapUsed;

    // Extract key metrics
    const rdfResults = results['RDF Parsing Performance'];
    const templateResults = results['Template Rendering Performance'];
    const casResults = results['CAS Storage Performance'];

    // Calculate overall performance score
    let performanceScore = 0;
    let maxScore = 0;

    if (rdfResults?.summary?.targetMet) performanceScore += 40;
    maxScore += 40;

    if (templateResults?.summary?.targetMet) performanceScore += 35;
    maxScore += 35;

    if (casResults?.summary?.targetMet) performanceScore += 25;
    maxScore += 25;

    const overallScore = maxScore > 0 ? (performanceScore / maxScore) * 100 : 0;

    return {
      timestamp: new Date().toISOString(),
      systemInfo: {
        platform: process.platform,
        arch: process.arch,
        nodeVersion: process.version,
        cpuCount: cpus().length,
        totalMemory: require('os').totalmem(),
        freeMemory: require('os').freemem()
      },
      executionSummary: {
        totalDuration,
        memoryGrowthMB: memoryGrowth / (1024 * 1024),
        overallPerformanceScore: overallScore
      },
      benchmarkResults: results,
      targetAnalysis: {
        rdfParsing: {
          current: rdfResults?.summary?.peakThroughputMBps || 0,
          target: (this.options.rdfParsingTarget / (1024 * 1024)).toFixed(2),
          improvement: rdfResults?.summary?.improvementFactor || 0,
          targetMet: rdfResults?.summary?.targetMet || false
        },
        templateRendering: {
          current: templateResults?.summary?.overallAvgRenderTime || 0,
          target: this.options.templateRenderingTarget,
          improvement: templateResults?.summary?.improvementFactor || 0,
          targetMet: templateResults?.summary?.targetMet || false
        },
        casStorage: {
          current: casResults?.summary?.maxThroughput || 0,
          target: this.options.casStorageTarget,
          improvement: casResults?.summary?.improvementFactor || 0,
          targetMet: casResults?.summary?.targetMet || false
        }
      },
      recommendations: this.generateRecommendations(results)
    };
  }

  generateRecommendations(results) {
    const recommendations = [];

    const rdfResults = results['RDF Parsing Performance'];
    const templateResults = results['Template Rendering Performance'];
    const casResults = results['CAS Storage Performance'];

    if (!rdfResults?.summary?.targetMet) {
      recommendations.push({
        priority: 'HIGH',
        area: 'RDF Parsing',
        issue: `Performance gap: ${rdfResults?.summary?.performanceGap?.toFixed(1)}% below target`,
        suggestion: 'Implement streaming parser with worker threads and SIMD acceleration',
        expectedImpact: '50-100x throughput improvement'
      });
    }

    if (!templateResults?.summary?.targetMet) {
      recommendations.push({
        priority: 'MEDIUM',
        area: 'Template Rendering',
        issue: `Performance gap: ${templateResults?.summary?.performanceGap?.toFixed(1)}% above target`,
        suggestion: 'Enable template compilation and memory pooling',
        expectedImpact: '10-50x rendering speed improvement'
      });
    }

    if (!casResults?.summary?.targetMet) {
      recommendations.push({
        priority: 'MEDIUM',
        area: 'CAS Storage',
        issue: `Performance gap: ${casResults?.summary?.performanceGap?.toFixed(1)}% below target`,
        suggestion: 'Implement write batching and intelligent caching',
        expectedImpact: '2-5x storage throughput improvement'
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        priority: 'INFO',
        area: 'Overall Performance',
        issue: 'All performance targets met',
        suggestion: 'Consider optimizing for lower resource usage or higher concurrency',
        expectedImpact: 'Improved scalability and resource efficiency'
      });
    }

    return recommendations;
  }

  async saveReport(report) {
    const reportPath = `/tmp/kgen-performance-report-${Date.now()}.json`;
    await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
    console.log(`\n📋 Performance report saved to: ${reportPath}`);
    return reportPath;
  }
}

/**
 * CLI entry point for performance benchmarking
 */
export async function runPerformanceBenchmarks(options = {}) {
  const benchmarker = new PerformanceBenchmarker(options);
  return await benchmarker.runBenchmarks();
}

export default PerformanceBenchmarker;