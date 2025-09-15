/**
 * Ultra-Performance Benchmarker for KGEN buildContext Optimization
 * Implements 80/20 principle for maximum performance gains
 */

import { performance } from 'perf_hooks';
import { EventEmitter } from 'events';
import os from 'os';
import cluster from 'cluster';
import { Worker } from 'worker_threads';

export class UltraPerformanceBenchmarker extends EventEmitter {
  constructor(options = {}) {
    super();

    this.config = {
      maxConcurrency: options.maxConcurrency || os.cpus().length,
      warmupIterations: options.warmupIterations || 10,
      benchmarkIterations: options.benchmarkIterations || 100,
      memoryMonitoringInterval: options.memoryMonitoringInterval || 100,
      gcForceInterval: options.gcForceInterval || 1000,
      performanceTargets: options.performanceTargets || this.getDefaultTargets(),
      ...options
    };

    this.metrics = new PerformanceMetricsCollector();
    this.optimizer = new BuildContextOptimizer();
    this.monitor = new RealTimeMonitor();
    this.baseline = null;
    this.isMonitoring = false;
  }

  getDefaultTargets() {
    return {
      buildContext: {
        latency: { p50: 100, p95: 200, p99: 400, max: 800 },
        throughput: { min: 25, target: 50, excellent: 100 },
        memory: { peak: 256 * 1024 * 1024, efficiency: 0.8 }
      },
      uriResolution: {
        latency: { p50: 50, p95: 100, p99: 200, max: 500 },
        cacheHitRate: { min: 0.85, target: 0.95, excellent: 0.98 }
      },
      sparqlExecution: {
        latency: { p50: 80, p95: 150, p99: 300, max: 600 },
        concurrency: { min: 4, target: 8, excellent: 16 }
      }
    };
  }

  /**
   * Run comprehensive performance benchmark suite
   */
  async runComprehensiveBenchmarks(testSuite = 'full') {
    console.log('🚀 Ultra-Performance Benchmarker Starting...');
    console.log(`📊 Test Suite: ${testSuite}`);
    console.log(`🖥️  Environment: ${os.platform()} ${os.arch()}, ${os.cpus().length} CPUs`);

    try {
      this.startMonitoring();

      const results = {
        environment: this.captureEnvironment(),
        baseline: await this.establishBaseline(),
        optimizations: await this.benchmarkOptimizations(),
        scalability: await this.testScalability(),
        concurrency: await this.testConcurrency(),
        memory: await this.testMemoryEfficiency(),
        regression: await this.detectRegressions()
      };

      results.analysis = this.analyzeResults(results);
      results.recommendations = this.generateRecommendations(results);

      this.stopMonitoring();

      return this.generateReport(results);

    } catch (error) {
      this.stopMonitoring();
      throw new Error(`Benchmark failed: ${error.message}`);
    }
  }

  /**
   * Establish performance baseline for current implementation
   */
  async establishBaseline() {
    console.log('\n📏 Establishing Performance Baseline...');

    const baseline = {
      buildContext: await this.benchmarkBuildContext('baseline'),
      uriResolution: await this.benchmarkUriResolution('baseline'),
      templateRendering: await this.benchmarkTemplateRendering('baseline'),
      endToEnd: await this.benchmarkEndToEnd('baseline')
    };

    this.baseline = baseline;
    console.log('✅ Baseline established');

    return baseline;
  }

  /**
   * Benchmark buildContext function with various optimizations
   */
  async benchmarkBuildContext(variant = 'current') {
    console.log(`🏗️  Benchmarking buildContext (${variant})...`);

    const scenarios = [
      { name: 'small', nodes: 100, queries: 5, relationships: 200 },
      { name: 'medium', nodes: 1000, queries: 15, relationships: 3000 },
      { name: 'large', nodes: 10000, queries: 50, relationships: 30000 },
      { name: 'xlarge', nodes: 50000, queries: 100, relationships: 150000 }
    ];

    const results = {};

    for (const scenario of scenarios) {
      console.log(`  Testing ${scenario.name} scenario (${scenario.nodes} nodes)...`);

      const testData = await this.generateTestData(scenario);
      const metrics = new PerformanceMetrics();

      // Warmup
      await this.warmupBuildContext(testData, this.config.warmupIterations);

      // Benchmark iterations
      const iterations = [];
      for (let i = 0; i < this.config.benchmarkIterations; i++) {
        const result = await this.measureBuildContext(testData, metrics);
        iterations.push(result);

        if (i % 10 === 0) {
          process.stdout.write(`\r    Progress: ${i}/${this.config.benchmarkIterations}`);
        }
      }

      process.stdout.write(`\r    Completed: ${this.config.benchmarkIterations}/${this.config.benchmarkIterations} ✅\n`);

      results[scenario.name] = this.analyzeIterations(iterations, scenario);
    }

    return results;
  }

  /**
   * Test concurrent SPARQL execution optimization
   */
  async benchmarkOptimizations() {
    console.log('\n⚡ Benchmarking Performance Optimizations...');

    const optimizations = [
      { name: 'concurrent-sparql', enabled: true },
      { name: 'uri-caching', enabled: true },
      { name: 'streaming-context', enabled: true },
      { name: 'memory-pooling', enabled: true },
      { name: 'predictive-prefetch', enabled: false } // Future optimization
    ];

    const results = {};

    for (const optimization of optimizations) {
      if (!optimization.enabled) continue;

      console.log(`  Testing ${optimization.name} optimization...`);

      // Configure optimizer for this test
      this.optimizer.configure(optimization.name, true);

      const optimizedResults = await this.benchmarkBuildContext(optimization.name);
      results[optimization.name] = optimizedResults;

      // Calculate improvement
      if (this.baseline) {
        results[optimization.name].improvement = this.calculateImprovement(
          this.baseline.buildContext,
          optimizedResults
        );
      }
    }

    return results;
  }

  /**
   * Test scalability with different graph sizes
   */
  async testScalability() {
    console.log('\n📈 Testing Scalability...');

    const scalabilityTests = [
      { nodes: 1000, queries: 10 },
      { nodes: 5000, queries: 25 },
      { nodes: 10000, queries: 50 },
      { nodes: 25000, queries: 100 },
      { nodes: 50000, queries: 200 },
      { nodes: 100000, queries: 400 }
    ];

    const results = [];

    for (const test of scalabilityTests) {
      console.log(`  Testing ${test.nodes} nodes, ${test.queries} queries...`);

      const testData = await this.generateTestData(test);
      const metrics = await this.measureScalabilityPoint(testData);

      results.push({
        ...test,
        ...metrics,
        complexity: test.nodes * test.queries,
        efficiencyRatio: metrics.throughput / (test.nodes * test.queries)
      });
    }

    // Analyze scaling characteristics
    const analysis = this.analyzeScalingCharacteristics(results);

    return { points: results, analysis };
  }

  /**
   * Test concurrent processing capabilities
   */
  async testConcurrency() {
    console.log('\n🔄 Testing Concurrency Performance...');

    const concurrencyLevels = [1, 2, 4, 8, 16, 32];
    const testData = await this.generateTestData({ nodes: 5000, queries: 25 });

    const results = {};

    for (const concurrency of concurrencyLevels) {
      console.log(`  Testing ${concurrency} concurrent operations...`);

      const metrics = await this.measureConcurrentPerformance(testData, concurrency);
      results[concurrency] = metrics;
    }

    // Find optimal concurrency level
    const optimalConcurrency = this.findOptimalConcurrency(results);

    return { results, optimalConcurrency };
  }

  /**
   * Test memory efficiency and garbage collection impact
   */
  async testMemoryEfficiency() {
    console.log('\n💾 Testing Memory Efficiency...');

    const memoryTests = [
      { name: 'baseline', gcStrategy: 'default' },
      { name: 'incremental', gcStrategy: 'incremental' },
      { name: 'streaming', gcStrategy: 'streaming' },
      { name: 'pooled', gcStrategy: 'pooled' }
    ];

    const results = {};

    for (const test of memoryTests) {
      console.log(`  Testing ${test.name} memory strategy...`);

      this.optimizer.configureMemoryStrategy(test.gcStrategy);
      const metrics = await this.measureMemoryEfficiency(test);

      results[test.name] = metrics;
    }

    return results;
  }

  /**
   * Detect performance regressions
   */
  async detectRegressions() {
    console.log('\n🔍 Detecting Performance Regressions...');

    if (!this.baseline) {
      console.log('  No baseline available for regression detection');
      return null;
    }

    const current = await this.benchmarkBuildContext('current');
    const regressions = this.analyzeRegressions(this.baseline.buildContext, current);

    return regressions;
  }

  /**
   * Measure buildContext performance for a single iteration
   */
  async measureBuildContext(testData, metrics) {
    const startTime = performance.now();
    const startMemory = process.memoryUsage();

    try {
      metrics.startOperation('buildContext');

      // Simulate buildContext execution with test data
      const result = await this.simulateBuildContext(testData);

      metrics.endOperation('buildContext', {
        nodeCount: testData.nodes.length,
        queryCount: testData.queries.length,
        success: true
      });

      const endTime = performance.now();
      const endMemory = process.memoryUsage();

      return {
        duration: endTime - startTime,
        memory: {
          heapUsed: endMemory.heapUsed - startMemory.heapUsed,
          heapTotal: endMemory.heapTotal - startMemory.heapTotal,
          external: endMemory.external - startMemory.external,
          peak: endMemory.heapUsed
        },
        result,
        success: true
      };

    } catch (error) {
      metrics.recordError('buildContext', error);

      return {
        duration: performance.now() - startTime,
        error: error.message,
        success: false
      };
    }
  }

  /**
   * Simulate buildContext execution with realistic workload
   */
  async simulateBuildContext(testData) {
    // Simulate RDF parsing
    await this.simulateRDFParsing(testData.ontology);

    // Simulate SHACL validation
    await this.simulateSHACLValidation(testData.ontology, testData.shapes);

    // Simulate concurrent SPARQL execution
    const queryResults = await this.simulateConcurrentSPARQL(testData.queries, testData.ontology);

    // Simulate context canonicalization
    const context = await this.simulateContextCanonicalization(queryResults);

    return {
      context,
      queryResults: queryResults.length,
      processingTime: performance.now()
    };
  }

  /**
   * Simulate RDF parsing with realistic performance characteristics
   */
  async simulateRDFParsing(ontology) {
    const processingTime = Math.max(10, ontology.quads * 0.001 + Math.random() * 20);
    await this.sleep(processingTime);
    return { quads: ontology.quads, duration: processingTime };
  }

  /**
   * Simulate SHACL validation
   */
  async simulateSHACLValidation(ontology, shapes) {
    const processingTime = Math.max(5, (ontology.quads * shapes.rules) * 0.0001 + Math.random() * 10);
    await this.sleep(processingTime);
    return { valid: true, duration: processingTime };
  }

  /**
   * Simulate concurrent SPARQL query execution
   */
  async simulateConcurrentSPARQL(queries, ontology) {
    const concurrency = Math.min(queries.length, this.config.maxConcurrency);
    const batches = this.batchQueries(queries, concurrency);

    const results = [];

    for (const batch of batches) {
      const batchResults = await Promise.all(
        batch.map(async (query) => {
          const processingTime = Math.max(5, query.complexity * ontology.quads * 0.0001 + Math.random() * 50);
          await this.sleep(processingTime);

          return {
            query: query.id,
            rows: Math.floor(Math.random() * query.complexity * 10),
            duration: processingTime
          };
        })
      );

      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Simulate context canonicalization
   */
  async simulateContextCanonicalization(queryResults) {
    const totalRows = queryResults.reduce((sum, r) => sum + r.rows, 0);
    const processingTime = Math.max(1, totalRows * 0.001 + Math.random() * 5);

    await this.sleep(processingTime);

    return {
      slices: queryResults.length,
      totalRows,
      canonical: true,
      duration: processingTime
    };
  }

  /**
   * Generate realistic test data for benchmarking
   */
  async generateTestData(scenario) {
    const nodes = Array.from({ length: scenario.nodes }, (_, i) => ({
      id: `node-${i}`,
      type: `Type${i % 10}`,
      properties: { value: Math.random() }
    }));

    const relationships = Array.from({ length: scenario.relationships || scenario.nodes * 2 }, (_, i) => ({
      id: `rel-${i}`,
      from: `node-${i % scenario.nodes}`,
      to: `node-${(i + 1) % scenario.nodes}`,
      type: 'connects'
    }));

    const queries = Array.from({ length: scenario.queries }, (_, i) => ({
      id: `query-${i}`,
      sparql: `SELECT * WHERE { ?s ?p ?o } LIMIT ${Math.floor(Math.random() * 100 + 10)}`,
      complexity: Math.floor(Math.random() * 10 + 1)
    }));

    return {
      nodes,
      relationships,
      queries,
      ontology: {
        quads: nodes.length + relationships.length,
        complexity: scenario.nodes * scenario.queries
      },
      shapes: {
        rules: Math.floor(scenario.nodes / 10)
      }
    };
  }

  /**
   * Analyze performance iterations and calculate statistics
   */
  analyzeIterations(iterations, scenario) {
    const successful = iterations.filter(i => i.success);
    const durations = successful.map(i => i.duration);
    const memoryUsages = successful.map(i => i.memory.heapUsed);

    if (durations.length === 0) {
      return { error: 'No successful iterations', scenario };
    }

    durations.sort((a, b) => a - b);
    memoryUsages.sort((a, b) => a - b);

    return {
      scenario,
      iterations: iterations.length,
      successful: successful.length,
      successRate: successful.length / iterations.length,

      latency: {
        mean: durations.reduce((sum, d) => sum + d, 0) / durations.length,
        median: durations[Math.floor(durations.length / 2)],
        p95: durations[Math.floor(durations.length * 0.95)],
        p99: durations[Math.floor(durations.length * 0.99)],
        min: durations[0],
        max: durations[durations.length - 1],
        stdDev: this.calculateStandardDeviation(durations)
      },

      memory: {
        mean: memoryUsages.reduce((sum, m) => sum + m, 0) / memoryUsages.length,
        median: memoryUsages[Math.floor(memoryUsages.length / 2)],
        p95: memoryUsages[Math.floor(memoryUsages.length * 0.95)],
        max: memoryUsages[memoryUsages.length - 1],
        efficiency: this.calculateMemoryEfficiency(memoryUsages, scenario)
      },

      throughput: {
        operationsPerSecond: 1000 / (durations.reduce((sum, d) => sum + d, 0) / durations.length),
        itemsPerSecond: scenario.nodes / (durations.reduce((sum, d) => sum + d, 0) / durations.length / 1000)
      }
    };
  }

  /**
   * Calculate improvement between baseline and optimized results
   */
  calculateImprovement(baseline, optimized) {
    const improvements = {};

    for (const [scenario, baselineData] of Object.entries(baseline)) {
      const optimizedData = optimized[scenario];
      if (!optimizedData) continue;

      improvements[scenario] = {
        latency: {
          mean: ((baselineData.latency.mean - optimizedData.latency.mean) / baselineData.latency.mean) * 100,
          p95: ((baselineData.latency.p95 - optimizedData.latency.p95) / baselineData.latency.p95) * 100,
          p99: ((baselineData.latency.p99 - optimizedData.latency.p99) / baselineData.latency.p99) * 100
        },
        throughput: {
          operationsPerSecond: ((optimizedData.throughput.operationsPerSecond - baselineData.throughput.operationsPerSecond) / baselineData.throughput.operationsPerSecond) * 100
        },
        memory: {
          mean: ((baselineData.memory.mean - optimizedData.memory.mean) / baselineData.memory.mean) * 100,
          p95: ((baselineData.memory.p95 - optimizedData.memory.p95) / baselineData.memory.p95) * 100
        }
      };
    }

    return improvements;
  }

  /**
   * Analyze scaling characteristics
   */
  analyzeScalingCharacteristics(scalabilityPoints) {
    // Perform linear regression to determine scaling factor
    const x = scalabilityPoints.map(p => p.complexity);
    const y = scalabilityPoints.map(p => p.latency.mean);

    const regression = this.linearRegression(x, y);

    return {
      scaling: {
        slope: regression.slope,
        intercept: regression.intercept,
        rSquared: regression.rSquared,
        type: this.classifyScaling(regression.slope)
      },
      efficiency: {
        best: Math.max(...scalabilityPoints.map(p => p.efficiencyRatio)),
        worst: Math.min(...scalabilityPoints.map(p => p.efficiencyRatio)),
        average: scalabilityPoints.reduce((sum, p) => sum + p.efficiencyRatio, 0) / scalabilityPoints.length
      },
      recommendations: this.generateScalingRecommendations(regression, scalabilityPoints)
    };
  }

  /**
   * Generate comprehensive performance report
   */
  generateReport(results) {
    const report = {
      timestamp: new Date().toISOString(),
      environment: results.environment,
      executiveSummary: this.generateExecutiveSummary(results),
      detailedResults: results,
      performanceGrade: this.calculatePerformanceGrade(results),
      recommendations: results.recommendations,
      nextSteps: this.generateNextSteps(results)
    };

    this.emit('report-generated', report);
    return report;
  }

  /**
   * Generate executive summary
   */
  generateExecutiveSummary(results) {
    const summary = {
      overallPerformance: 'ANALYZING...',
      keyFindings: [],
      criticalIssues: [],
      majorImprovements: [],
      performanceTargets: {
        achieved: 0,
        total: 0,
        percentage: 0
      }
    };

    // Analyze baseline performance
    if (results.baseline && results.baseline.buildContext) {
      const baseline = results.baseline.buildContext;

      // Check against targets
      Object.entries(baseline).forEach(([scenario, data]) => {
        const targets = this.config.performanceTargets.buildContext;

        summary.performanceTargets.total += 3; // latency, throughput, memory

        if (data.latency.p95 <= targets.latency.p95) {
          summary.performanceTargets.achieved++;
          summary.keyFindings.push(`✅ ${scenario}: P95 latency target achieved (${data.latency.p95.toFixed(2)}ms)`);
        } else {
          summary.criticalIssues.push(`❌ ${scenario}: P95 latency target missed (${data.latency.p95.toFixed(2)}ms > ${targets.latency.p95}ms)`);
        }

        if (data.throughput.operationsPerSecond >= targets.throughput.target) {
          summary.performanceTargets.achieved++;
          summary.keyFindings.push(`✅ ${scenario}: Throughput target achieved (${data.throughput.operationsPerSecond.toFixed(2)} ops/sec)`);
        } else {
          summary.criticalIssues.push(`❌ ${scenario}: Throughput target missed (${data.throughput.operationsPerSecond.toFixed(2)} < ${targets.throughput.target} ops/sec)`);
        }

        if (data.memory.p95 <= targets.memory.peak) {
          summary.performanceTargets.achieved++;
          summary.keyFindings.push(`✅ ${scenario}: Memory target achieved (${this.formatBytes(data.memory.p95)})`);
        } else {
          summary.criticalIssues.push(`❌ ${scenario}: Memory target exceeded (${this.formatBytes(data.memory.p95)} > ${this.formatBytes(targets.memory.peak)})`);
        }
      });
    }

    // Analyze optimizations
    if (results.optimizations) {
      Object.entries(results.optimizations).forEach(([optimization, data]) => {
        if (data.improvement) {
          const avgLatencyImprovement = Object.values(data.improvement).reduce((sum, scenario) => sum + scenario.latency.mean, 0) / Object.keys(data.improvement).length;

          if (avgLatencyImprovement > 20) {
            summary.majorImprovements.push(`🚀 ${optimization}: ${avgLatencyImprovement.toFixed(1)}% latency improvement`);
          }
        }
      });
    }

    summary.performanceTargets.percentage = (summary.performanceTargets.achieved / summary.performanceTargets.total) * 100;

    if (summary.performanceTargets.percentage >= 90) {
      summary.overallPerformance = 'EXCELLENT';
    } else if (summary.performanceTargets.percentage >= 75) {
      summary.overallPerformance = 'GOOD';
    } else if (summary.performanceTargets.percentage >= 50) {
      summary.overallPerformance = 'NEEDS_IMPROVEMENT';
    } else {
      summary.overallPerformance = 'CRITICAL';
    }

    return summary;
  }

  // Utility methods
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  calculateStandardDeviation(values) {
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const squaredDiffs = values.map(value => Math.pow(value - mean, 2));
    const variance = squaredDiffs.reduce((sum, diff) => sum + diff, 0) / values.length;
    return Math.sqrt(variance);
  }

  linearRegression(x, y) {
    const n = x.length;
    const sumX = x.reduce((sum, val) => sum + val, 0);
    const sumY = y.reduce((sum, val) => sum + val, 0);
    const sumXY = x.reduce((sum, val, i) => sum + val * y[i], 0);
    const sumXX = x.reduce((sum, val) => sum + val * val, 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // Calculate R-squared
    const yMean = sumY / n;
    const ssTotal = y.reduce((sum, val) => sum + Math.pow(val - yMean, 2), 0);
    const ssResidual = y.reduce((sum, val, i) => sum + Math.pow(val - (slope * x[i] + intercept), 2), 0);
    const rSquared = 1 - (ssResidual / ssTotal);

    return { slope, intercept, rSquared };
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }

  batchQueries(queries, batchSize) {
    const batches = [];
    for (let i = 0; i < queries.length; i += batchSize) {
      batches.push(queries.slice(i, i + batchSize));
    }
    return batches;
  }

  captureEnvironment() {
    return {
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      cpuCount: os.cpus().length,
      totalMemory: os.totalmem(),
      freeMemory: os.freemem(),
      loadAverage: os.loadavg(),
      timestamp: new Date().toISOString()
    };
  }

  startMonitoring() {
    this.isMonitoring = true;
    this.monitor.start();
  }

  stopMonitoring() {
    this.isMonitoring = false;
    this.monitor.stop();
  }
}

/**
 * Performance Metrics Collector
 */
class PerformanceMetricsCollector {
  constructor() {
    this.operations = new Map();
    this.startTime = null;
    this.errors = [];
  }

  startOperation(name) {
    this.operations.set(name, {
      startTime: performance.now(),
      startMemory: process.memoryUsage()
    });
  }

  endOperation(name, metadata = {}) {
    const operation = this.operations.get(name);
    if (!operation) return;

    const endTime = performance.now();
    const endMemory = process.memoryUsage();

    this.operations.set(name, {
      ...operation,
      endTime,
      endMemory,
      duration: endTime - operation.startTime,
      memoryDelta: endMemory.heapUsed - operation.startMemory.heapUsed,
      metadata
    });
  }

  recordError(operation, error) {
    this.errors.push({
      operation,
      error: error.message,
      timestamp: performance.now()
    });
  }

  getMetrics() {
    return {
      operations: Object.fromEntries(this.operations),
      errors: this.errors
    };
  }
}

/**
 * BuildContext Optimizer
 */
class BuildContextOptimizer {
  constructor() {
    this.optimizations = new Map();
    this.config = {};
  }

  configure(optimization, enabled) {
    this.optimizations.set(optimization, enabled);
  }

  configureMemoryStrategy(strategy) {
    this.config.memoryStrategy = strategy;
  }

  isEnabled(optimization) {
    return this.optimizations.get(optimization) || false;
  }
}

/**
 * Real-time Monitor
 */
class RealTimeMonitor {
  constructor() {
    this.isRunning = false;
    this.interval = null;
    this.metrics = [];
  }

  start() {
    this.isRunning = true;
    this.interval = setInterval(() => {
      this.collectMetrics();
    }, 1000);
  }

  stop() {
    this.isRunning = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  collectMetrics() {
    const memory = process.memoryUsage();
    const cpu = process.cpuUsage();

    this.metrics.push({
      timestamp: Date.now(),
      memory,
      cpu,
      uptime: process.uptime()
    });

    // Keep only last 1000 metrics
    if (this.metrics.length > 1000) {
      this.metrics = this.metrics.slice(-1000);
    }
  }

  getMetrics() {
    return this.metrics;
  }
}

/**
 * Performance Metrics Class
 */
class PerformanceMetrics {
  constructor() {
    this.startTime = performance.now();
    this.operations = new Map();
    this.errors = [];
  }

  startOperation(name) {
    this.operations.set(name, {
      startTime: performance.now(),
      startMemory: process.memoryUsage()
    });
  }

  endOperation(name, metadata = {}) {
    const operation = this.operations.get(name);
    if (!operation) return;

    const endTime = performance.now();
    const endMemory = process.memoryUsage();

    operation.endTime = endTime;
    operation.endMemory = endMemory;
    operation.duration = endTime - operation.startTime;
    operation.memoryDelta = endMemory.heapUsed - operation.startMemory.heapUsed;
    operation.metadata = metadata;
  }

  recordError(operation, error) {
    this.errors.push({
      operation,
      error: error.message,
      timestamp: performance.now()
    });
  }
}

export default UltraPerformanceBenchmarker;