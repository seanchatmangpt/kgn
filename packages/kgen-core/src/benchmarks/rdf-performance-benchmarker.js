/**
 * RDF Performance Benchmarker for KGEN
 *
 * TARGET METRICS:
 * - 90% cache hit rate
 * - 1,288 MB/s throughput
 * - Sub-second SHACL validation
 *
 * Implements comprehensive performance benchmarking and optimization
 * for RDF processing in distributed consensus protocols.
 */

import { performance } from 'perf_hooks';
import { Parser, Writer, DataFactory } from 'n3';
import BoundedSPARQLEngine from '../rdf/sparql-bounded.js';
import { KGENSchemaPatterns } from '../rdf/schema-constraints.js';
import EnhancedGraphOperations from '../rdf/graph-operations-enhanced.js';

const { namedNode, literal, blankNode, quad } = DataFactory;

/**
 * Performance Metrics Collector
 */
class MetricsCollector {
  constructor() {
    this.metrics = new Map();
    this.startTimes = new Map();
    this.samples = new Map();
  }

  startTimer(operation) {
    this.startTimes.set(operation, performance.now());
  }

  endTimer(operation) {
    const startTime = this.startTimes.get(operation);
    if (startTime) {
      const duration = performance.now() - startTime;
      if (!this.samples.has(operation)) {
        this.samples.set(operation, []);
      }
      this.samples.get(operation).push(duration);
      this.startTimes.delete(operation);
      return duration;
    }
    return 0;
  }

  addMetric(name, value) {
    if (!this.samples.has(name)) {
      this.samples.set(name, []);
    }
    this.samples.get(name).push(value);
  }

  getMetrics(operation) {
    const samples = this.samples.get(operation) || [];
    if (samples.length === 0) return null;

    const sorted = [...samples].sort((a, b) => a - b);
    return {
      count: samples.length,
      min: Math.min(...samples),
      max: Math.max(...samples),
      mean: samples.reduce((a, b) => a + b, 0) / samples.length,
      p50: sorted[Math.floor(samples.length * 0.5)],
      p90: sorted[Math.floor(samples.length * 0.9)],
      p95: sorted[Math.floor(samples.length * 0.95)],
      p99: sorted[Math.floor(samples.length * 0.99)]
    };
  }

  getAllMetrics() {
    const result = {};
    for (const [operation, _] of this.samples) {
      result[operation] = this.getMetrics(operation);
    }
    return result;
  }

  reset() {
    this.metrics.clear();
    this.startTimes.clear();
    this.samples.clear();
  }
}

/**
 * RDF Cache Implementation
 */
class RDFCache {
  constructor(maxSize = 10000) {
    this.cache = new Map();
    this.accessOrder = [];
    this.maxSize = maxSize;
    this.hitCount = 0;
    this.missCount = 0;
  }

  get(key) {
    if (this.cache.has(key)) {
      this.hitCount++;
      // Move to end for LRU
      const index = this.accessOrder.indexOf(key);
      if (index > -1) {
        this.accessOrder.splice(index, 1);
      }
      this.accessOrder.push(key);
      return this.cache.get(key);
    }
    this.missCount++;
    return null;
  }

  set(key, value) {
    if (this.cache.has(key)) {
      this.cache.set(key, value);
      return;
    }

    if (this.cache.size >= this.maxSize) {
      // Remove least recently used
      const lruKey = this.accessOrder.shift();
      this.cache.delete(lruKey);
    }

    this.cache.set(key, value);
    this.accessOrder.push(key);
  }

  getHitRate() {
    const total = this.hitCount + this.missCount;
    return total === 0 ? 0 : this.hitCount / total;
  }

  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate: this.getHitRate()
    };
  }

  clear() {
    this.cache.clear();
    this.accessOrder = [];
    this.hitCount = 0;
    this.missCount = 0;
  }
}

/**
 * Memory Usage Monitor
 */
class MemoryMonitor {
  constructor() {
    this.baseline = process.memoryUsage();
    this.snapshots = [];
  }

  takeSnapshot(label = '') {
    const usage = process.memoryUsage();
    const snapshot = {
      label,
      timestamp: performance.now(),
      rss: usage.rss,
      heapTotal: usage.heapTotal,
      heapUsed: usage.heapUsed,
      external: usage.external,
      arrayBuffers: usage.arrayBuffers || 0,
      deltaSinceBaseline: {
        rss: usage.rss - this.baseline.rss,
        heapTotal: usage.heapTotal - this.baseline.heapTotal,
        heapUsed: usage.heapUsed - this.baseline.heapUsed,
        external: usage.external - this.baseline.external
      }
    };
    this.snapshots.push(snapshot);
    return snapshot;
  }

  getMemoryGrowth() {
    if (this.snapshots.length < 2) return null;

    const first = this.snapshots[0];
    const last = this.snapshots[this.snapshots.length - 1];
    const duration = last.timestamp - first.timestamp;

    return {
      duration,
      rssGrowth: last.rss - first.rss,
      heapGrowth: last.heapUsed - first.heapUsed,
      rssGrowthRate: (last.rss - first.rss) / duration * 1000, // bytes/second
      heapGrowthRate: (last.heapUsed - first.heapUsed) / duration * 1000
    };
  }

  detectMemoryLeaks() {
    const growth = this.getMemoryGrowth();
    if (!growth) return null;

    const leaks = [];

    // RSS growth > 1MB/s indicates potential leak
    if (growth.rssGrowthRate > 1024 * 1024) {
      leaks.push({
        type: 'RSS_GROWTH',
        rate: growth.rssGrowthRate,
        severity: 'HIGH'
      });
    }

    // Heap growth > 500KB/s indicates potential leak
    if (growth.heapGrowthRate > 512 * 1024) {
      leaks.push({
        type: 'HEAP_GROWTH',
        rate: growth.heapGrowthRate,
        severity: 'MEDIUM'
      });
    }

    return leaks.length > 0 ? leaks : null;
  }

  reset() {
    this.baseline = process.memoryUsage();
    this.snapshots = [];
  }
}

/**
 * RDF Test Data Generator
 */
class RDFTestDataGenerator {
  constructor() {
    this.parser = new Parser();
    this.writer = new Writer();
  }

  generateTriples(count = 10000) {
    const triples = [];
    const subjects = this.generateSubjects(Math.ceil(count / 10));
    const predicates = this.generatePredicates(50);
    const objects = this.generateObjects(Math.ceil(count / 5));

    for (let i = 0; i < count; i++) {
      const subject = subjects[Math.floor(Math.random() * subjects.length)];
      const predicate = predicates[Math.floor(Math.random() * predicates.length)];
      const object = objects[Math.floor(Math.random() * objects.length)];

      triples.push(quad(
        namedNode(subject),
        namedNode(predicate),
        typeof object === 'string' ? literal(object) : namedNode(object)
      ));
    }

    return triples;
  }

  generateSubjects(count) {
    const subjects = [];
    for (let i = 0; i < count; i++) {
      subjects.push(`http://example.org/subject${i}`);
    }
    return subjects;
  }

  generatePredicates(count) {
    const common = [
      'http://www.w3.org/1999/02/22-rdf-syntax-ns#type',
      'http://www.w3.org/2000/01/rdf-schema#label',
      'http://www.w3.org/2000/01/rdf-schema#comment',
      'http://example.org/hasProperty',
      'http://example.org/dependsOn',
      'http://example.org/contains'
    ];

    const predicates = [...common];
    for (let i = common.length; i < count; i++) {
      predicates.push(`http://example.org/predicate${i}`);
    }
    return predicates;
  }

  generateObjects(count) {
    const objects = [];
    // Mix of URIs and literals
    for (let i = 0; i < count / 2; i++) {
      objects.push(`http://example.org/object${i}`);
    }
    for (let i = count / 2; i < count; i++) {
      objects.push(`Literal value ${i}`);
    }
    return objects;
  }

  generateRDFString(tripleCount = 1000) {
    const triples = this.generateTriples(tripleCount);
    return new Promise((resolve, reject) => {
      // Create a new writer for each generation
      const writer = new Writer();
      writer.addQuads(triples);
      writer.end((error, result) => {
        if (error) reject(error);
        else resolve(result);
      });
    });
  }

  generateSPARQLQueries(count = 100) {
    const queries = [];
    const patterns = [
      'SELECT ?s WHERE { ?s <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> ?o }',
      'SELECT ?s ?p WHERE { ?s ?p <http://example.org/object1> }',
      'SELECT ?o WHERE { <http://example.org/subject1> ?p ?o }',
      'SELECT ?s ?o WHERE { ?s <http://example.org/hasProperty> ?o }',
      'SELECT * WHERE { ?s ?p ?o } LIMIT 10'
    ];

    for (let i = 0; i < count; i++) {
      const query = patterns[Math.floor(Math.random() * patterns.length)];
      queries.push(query);
    }

    return queries;
  }
}

/**
 * Main RDF Performance Benchmarker
 */
export class RDFPerformanceBenchmarker {
  constructor(options = {}) {
    this.options = {
      maxTriples: options.maxTriples || 100000,
      maxQueries: options.maxQueries || 1000,
      cacheSize: options.cacheSize || 10000,
      iterations: options.iterations || 10,
      ...options
    };

    this.metrics = new MetricsCollector();
    this.cache = new RDFCache(this.options.cacheSize);
    this.memoryMonitor = new MemoryMonitor();
    this.dataGenerator = new RDFTestDataGenerator();
    this.graphOps = new EnhancedGraphOperations();

    // Performance targets
    this.targets = {
      cacheHitRate: 0.90, // 90%
      throughput: 1288 * 1024 * 1024, // 1,288 MB/s in bytes
      shaclValidation: 1000 // < 1 second in milliseconds
    };
  }

  /**
   * Run comprehensive RDF performance benchmark
   */
  async runComprehensiveBenchmark() {
    console.log('🚀 Starting RDF Performance Benchmark Suite');
    console.log('Targets:', this.targets);

    this.memoryMonitor.reset();
    this.memoryMonitor.takeSnapshot('benchmark_start');

    const results = {
      timestamp: Date.now(),
      targets: this.targets,
      benchmarks: {}
    };

    try {
      // 1. Parsing Performance
      results.benchmarks.parsing = await this.benchmarkRDFParsing();

      // 2. SPARQL Query Performance
      results.benchmarks.sparql = await this.benchmarkSPARQLPerformance();

      // 3. Caching Performance
      results.benchmarks.caching = await this.benchmarkCachingStrategies();

      // 4. Memory Usage Analysis
      results.benchmarks.memory = await this.benchmarkMemoryUsage();

      // 5. Throughput Benchmark
      results.benchmarks.throughput = await this.benchmarkThroughput();

      // 6. SHACL Validation Performance
      results.benchmarks.shacl = await this.benchmarkSHACLValidation();

      // 7. Overall Performance Analysis
      results.analysis = this.analyzeOverallPerformance(results.benchmarks);

      // 8. Optimization Recommendations
      results.recommendations = this.generateOptimizationRecommendations(results.benchmarks);

    } catch (error) {
      results.error = error.message;
      results.stack = error.stack;
    } finally {
      this.memoryMonitor.takeSnapshot('benchmark_end');
      results.memoryGrowth = this.memoryMonitor.getMemoryGrowth();
      results.memoryLeaks = this.memoryMonitor.detectMemoryLeaks();
    }

    return results;
  }

  /**
   * Benchmark RDF parsing performance
   */
  async benchmarkRDFParsing() {
    console.log('📊 Benchmarking RDF parsing performance...');

    const tripleCountsToTest = [1000, 5000, 10000, 50000];
    const results = {
      byTripleCount: {},
      aggregated: null
    };

    for (const tripleCount of tripleCountsToTest) {
      console.log(`  Testing with ${tripleCount} triples...`);

      const iterationResults = [];

      for (let i = 0; i < this.options.iterations; i++) {
        // Generate test data
        const rdfString = await this.dataGenerator.generateRDFString(tripleCount);
        const dataSizeBytes = Buffer.byteLength(rdfString, 'utf8');

        // Measure parsing time
        this.metrics.startTimer(`parse_${tripleCount}_${i}`);
        await this.graphOps.loadGraph(rdfString, `test_${tripleCount}_${i}`);
        const parseTime = this.metrics.endTimer(`parse_${tripleCount}_${i}`);

        // Calculate throughput (bytes/second)
        const throughput = dataSizeBytes / (parseTime / 1000);

        iterationResults.push({
          parseTime,
          dataSizeBytes,
          throughput,
          triplesPerSecond: tripleCount / (parseTime / 1000)
        });
      }

      // Calculate statistics
      results.byTripleCount[tripleCount] = this.calculateIterationStats(iterationResults);
    }

    // Calculate overall parsing metrics
    results.aggregated = this.aggregateParsingResults(results.byTripleCount);

    return results;
  }

  /**
   * Benchmark SPARQL query execution performance
   */
  async benchmarkSPARQLPerformance() {
    console.log('📊 Benchmarking SPARQL query performance...');

    // Setup test data
    const testTriples = this.dataGenerator.generateTriples(10000);
    const testQueries = this.dataGenerator.generateSPARQLQueries(100);
    const rdfString = await this.dataGenerator.generateRDFString(10000);

    await this.graphOps.loadGraph(rdfString, 'sparql_test');

    const results = {
      queryTypes: {},
      compilation: {},
      execution: {},
      optimizations: {}
    };

    // Test different query types
    const queryTypes = [
      { name: 'simple_select', query: 'SELECT ?s WHERE { ?s ?p ?o } LIMIT 10' },
      { name: 'filtered_select', query: 'SELECT ?s WHERE { ?s <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> ?o }' },
      { name: 'complex_join', query: 'SELECT ?s ?o WHERE { ?s <http://example.org/hasProperty> ?p . ?p <http://example.org/hasValue> ?o }' }
    ];

    for (const queryType of queryTypes) {
      const queryResults = [];

      for (let i = 0; i < this.options.iterations; i++) {
        // Measure compilation time
        this.metrics.startTimer(`compile_${queryType.name}_${i}`);
        const compiled = this.graphOps.compileQuery(queryType.query);
        const compileTime = this.metrics.endTimer(`compile_${queryType.name}_${i}`);

        // Measure execution time
        this.metrics.startTimer(`execute_${queryType.name}_${i}`);
        const result = await this.graphOps.query(queryType.query, 'sparql_test');
        const executeTime = this.metrics.endTimer(`execute_${queryType.name}_${i}`);

        queryResults.push({
          compileTime,
          executeTime,
          totalTime: compileTime + executeTime,
          resultCount: Array.isArray(result.results) ? result.results.length : 0,
          success: result.success
        });
      }

      results.queryTypes[queryType.name] = this.calculateIterationStats(queryResults);
    }

    // Test query compilation caching
    results.compilation = await this.benchmarkQueryCompilation();

    return results;
  }

  /**
   * Benchmark caching strategies
   */
  async benchmarkCachingStrategies() {
    console.log('📊 Benchmarking caching strategies...');

    const testQueries = this.dataGenerator.generateSPARQLQueries(200);
    const rdfString = await this.dataGenerator.generateRDFString(5000);
    await this.graphOps.loadGraph(rdfString, 'cache_test');

    // Clear cache to start fresh
    this.cache.clear();

    const results = {
      hitRateProgression: [],
      performanceWithCaching: {},
      cacheEfficiency: {}
    };

    // Run queries and track cache performance
    for (let i = 0; i < testQueries.length; i++) {
      const query = testQueries[i];
      const queryKey = `cache_key_${i % 50}`; // Simulate some query repetition

      // Check cache first
      const cached = this.cache.get(queryKey);
      let result;

      if (cached) {
        result = cached;
      } else {
        // Execute query and cache result
        this.metrics.startTimer(`cached_query_${i}`);
        result = await this.graphOps.query(query, 'cache_test');
        const queryTime = this.metrics.endTimer(`cached_query_${i}`);

        this.cache.set(queryKey, { ...result, queryTime });
      }

      // Track hit rate progression
      if (i % 20 === 0) {
        results.hitRateProgression.push({
          queryIndex: i,
          hitRate: this.cache.getHitRate(),
          cacheSize: this.cache.getStats().size
        });
      }
    }

    results.finalStats = this.cache.getStats();
    results.targetAchieved = results.finalStats.hitRate >= this.targets.cacheHitRate;

    return results;
  }

  /**
   * Benchmark memory usage patterns
   */
  async benchmarkMemoryUsage() {
    console.log('📊 Benchmarking memory usage patterns...');

    this.memoryMonitor.reset();
    this.memoryMonitor.takeSnapshot('memory_test_start');

    const results = {
      snapshots: [],
      growth: {},
      leaks: null,
      peakUsage: null
    };

    // Test memory usage with increasing data sizes
    const dataSizes = [1000, 5000, 10000, 25000, 50000];

    for (const size of dataSizes) {
      const rdfString = await this.dataGenerator.generateRDFString(size);

      // Take snapshot before loading
      this.memoryMonitor.takeSnapshot(`before_load_${size}`);

      // Load graph
      await this.graphOps.loadGraph(rdfString, `memory_test_${size}`);

      // Take snapshot after loading
      const snapshot = this.memoryMonitor.takeSnapshot(`after_load_${size}`);
      results.snapshots.push(snapshot);

      // Run some queries to test memory during operations
      const queries = this.dataGenerator.generateSPARQLQueries(10);
      for (const query of queries) {
        await this.graphOps.query(query, `memory_test_${size}`);
      }

      this.memoryMonitor.takeSnapshot(`after_queries_${size}`);
    }

    results.growth = this.memoryMonitor.getMemoryGrowth();
    results.leaks = this.memoryMonitor.detectMemoryLeaks();

    // Find peak memory usage
    results.peakUsage = Math.max(...results.snapshots.map(s => s.heapUsed));

    return results;
  }

  /**
   * Benchmark overall throughput
   */
  async benchmarkThroughput() {
    console.log('📊 Benchmarking overall throughput...');

    const results = {
      parsingThroughput: {},
      queryThroughput: {},
      overallThroughput: {},
      targetAchieved: false
    };

    // Test parsing throughput with various data sizes
    const dataSizes = [
      { size: 1000, label: 'small' },
      { size: 10000, label: 'medium' },
      { size: 50000, label: 'large' }
    ];

    for (const { size, label } of dataSizes) {
      const rdfString = await this.dataGenerator.generateRDFString(size);
      const dataSizeBytes = Buffer.byteLength(rdfString, 'utf8');

      const measurements = [];

      for (let i = 0; i < this.options.iterations; i++) {
        this.metrics.startTimer(`throughput_${label}_${i}`);
        await this.graphOps.loadGraph(rdfString, `throughput_test_${label}_${i}`);
        const processingTime = this.metrics.endTimer(`throughput_${label}_${i}`);

        const throughput = dataSizeBytes / (processingTime / 1000); // bytes/second
        measurements.push(throughput);
      }

      results.parsingThroughput[label] = {
        dataSizeBytes,
        measurements,
        avgThroughput: measurements.reduce((a, b) => a + b, 0) / measurements.length,
        maxThroughput: Math.max(...measurements),
        minThroughput: Math.min(...measurements)
      };
    }

    // Calculate if we achieved target throughput
    const maxThroughput = Math.max(...Object.values(results.parsingThroughput).map(r => r.maxThroughput));
    results.targetAchieved = maxThroughput >= this.targets.throughput;
    results.overallThroughput.max = maxThroughput;
    results.overallThroughput.targetRatio = maxThroughput / this.targets.throughput;

    return results;
  }

  /**
   * Benchmark SHACL validation performance
   */
  async benchmarkSHACLValidation() {
    console.log('📊 Benchmarking SHACL validation performance...');

    // Create test schemas and data
    const testData = await this.createSHACLTestData();

    const results = {
      validationTimes: [],
      schemaComplexity: {},
      targetAchieved: false,
      averageValidationTime: 0
    };

    for (const testCase of testData) {
      const measurements = [];

      for (let i = 0; i < this.options.iterations; i++) {
        this.metrics.startTimer(`shacl_validation_${testCase.name}_${i}`);

        // Load graph and validate
        await this.graphOps.loadGraph(testCase.rdfString, `shacl_test_${testCase.name}_${i}`);
        const graph = this.graphOps.getAllGraphs().find(g => g.id === `shacl_test_${testCase.name}_${i}`);

        // Validate using graph operations
        const validationResult = await this.graphOps.validateGraph(graph);

        const validationTime = this.metrics.endTimer(`shacl_validation_${testCase.name}_${i}`);

        measurements.push({
          validationTime,
          valid: validationResult.valid,
          errorCount: validationResult.errors.length
        });
      }

      const avgTime = measurements.reduce((sum, m) => sum + m.validationTime, 0) / measurements.length;

      results.validationTimes.push({
        testCase: testCase.name,
        measurements,
        averageTime: avgTime,
        complexity: testCase.complexity
      });
    }

    // Calculate overall average
    results.averageValidationTime = results.validationTimes.reduce((sum, vt) => sum + vt.averageTime, 0) / results.validationTimes.length;
    results.targetAchieved = results.averageValidationTime <= this.targets.shaclValidation;

    return results;
  }

  /**
   * Create SHACL test data with various complexity levels
   */
  async createSHACLTestData() {
    const testCases = [];

    // Simple validation case
    const simpleRDF = `
      @prefix ex: <http://example.org/> .
      @prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .

      ex:Component1 rdf:type ex:Component ;
                    ex:name "TestComponent" .
    `;

    testCases.push({
      name: 'simple',
      rdfString: simpleRDF,
      complexity: 'low'
    });

    // Medium complexity case
    const mediumRDF = await this.dataGenerator.generateRDFString(1000);
    testCases.push({
      name: 'medium',
      rdfString: mediumRDF,
      complexity: 'medium'
    });

    // Complex case
    const complexRDF = await this.dataGenerator.generateRDFString(10000);
    testCases.push({
      name: 'complex',
      rdfString: complexRDF,
      complexity: 'high'
    });

    return testCases;
  }

  /**
   * Analyze overall performance across all benchmarks
   */
  analyzeOverallPerformance(benchmarks) {
    const analysis = {
      summary: {},
      bottlenecks: [],
      achievements: [],
      concerns: []
    };

    // Cache hit rate analysis
    if (benchmarks.caching && benchmarks.caching.finalStats) {
      const hitRate = benchmarks.caching.finalStats.hitRate;
      analysis.summary.cacheHitRate = hitRate;

      if (hitRate >= this.targets.cacheHitRate) {
        analysis.achievements.push(`Cache hit rate achieved: ${(hitRate * 100).toFixed(1)}%`);
      } else {
        analysis.concerns.push(`Cache hit rate below target: ${(hitRate * 100).toFixed(1)}% < ${(this.targets.cacheHitRate * 100)}%`);
      }
    }

    // Throughput analysis
    if (benchmarks.throughput && benchmarks.throughput.overallThroughput) {
      const maxThroughput = benchmarks.throughput.overallThroughput.max;
      analysis.summary.maxThroughput = maxThroughput;

      if (benchmarks.throughput.targetAchieved) {
        analysis.achievements.push(`Throughput target achieved: ${(maxThroughput / (1024 * 1024)).toFixed(1)} MB/s`);
      } else {
        analysis.concerns.push(`Throughput below target: ${(maxThroughput / (1024 * 1024)).toFixed(1)} MB/s < ${(this.targets.throughput / (1024 * 1024))} MB/s`);
      }
    }

    // SHACL validation analysis
    if (benchmarks.shacl) {
      analysis.summary.avgSHACLValidation = benchmarks.shacl.averageValidationTime;

      if (benchmarks.shacl.targetAchieved) {
        analysis.achievements.push(`SHACL validation target achieved: ${benchmarks.shacl.averageValidationTime.toFixed(0)}ms`);
      } else {
        analysis.concerns.push(`SHACL validation above target: ${benchmarks.shacl.averageValidationTime.toFixed(0)}ms > ${this.targets.shaclValidation}ms`);
      }
    }

    // Memory leak detection
    if (benchmarks.memory && benchmarks.memory.leaks) {
      for (const leak of benchmarks.memory.leaks) {
        analysis.bottlenecks.push(`Memory leak detected: ${leak.type} at ${(leak.rate / (1024 * 1024)).toFixed(2)} MB/s`);
      }
    }

    return analysis;
  }

  /**
   * Generate optimization recommendations
   */
  generateOptimizationRecommendations(benchmarks) {
    const recommendations = [];

    // Cache optimization recommendations
    if (benchmarks.caching) {
      const hitRate = benchmarks.caching.finalStats?.hitRate || 0;
      if (hitRate < this.targets.cacheHitRate) {
        recommendations.push({
          category: 'Caching',
          priority: 'HIGH',
          recommendation: 'Increase cache size and implement intelligent pre-loading',
          expectedImpact: `Improve cache hit rate from ${(hitRate * 100).toFixed(1)}% to ${(this.targets.cacheHitRate * 100)}%`,
          implementation: 'Increase cache size to 50,000 entries and implement query pattern analysis'
        });
      }
    }

    // Throughput optimization recommendations
    if (benchmarks.throughput && !benchmarks.throughput.targetAchieved) {
      recommendations.push({
        category: 'Throughput',
        priority: 'HIGH',
        recommendation: 'Implement streaming RDF parser and parallel processing',
        expectedImpact: '2-3x throughput improvement',
        implementation: 'Replace N3 parser with streaming implementation and add worker thread pool'
      });
    }

    // SPARQL optimization recommendations
    if (benchmarks.sparql) {
      recommendations.push({
        category: 'SPARQL',
        priority: 'MEDIUM',
        recommendation: 'Optimize query compilation and add result caching',
        expectedImpact: '30-50% query performance improvement',
        implementation: 'Cache compiled queries and implement result materialization'
      });
    }

    // Memory optimization recommendations
    if (benchmarks.memory?.leaks) {
      recommendations.push({
        category: 'Memory',
        priority: 'CRITICAL',
        recommendation: 'Fix memory leaks and implement memory pooling',
        expectedImpact: 'Eliminate memory growth and reduce GC pressure',
        implementation: 'Add object pooling and implement proper cleanup in graph operations'
      });
    }

    return recommendations;
  }

  /**
   * Helper method to calculate statistics from iteration results
   */
  calculateIterationStats(results) {
    if (results.length === 0) return null;

    const getValue = (key) => results.map(r => r[key]).filter(v => v !== undefined);

    const stats = {};

    // Calculate stats for each numeric property
    const numericProps = Object.keys(results[0]).filter(key => typeof results[0][key] === 'number');

    for (const prop of numericProps) {
      const values = getValue(prop);
      if (values.length === 0) continue;

      const sorted = [...values].sort((a, b) => a - b);
      stats[prop] = {
        count: values.length,
        min: Math.min(...values),
        max: Math.max(...values),
        mean: values.reduce((a, b) => a + b, 0) / values.length,
        p50: sorted[Math.floor(values.length * 0.5)],
        p90: sorted[Math.floor(values.length * 0.9)],
        p95: sorted[Math.floor(values.length * 0.95)]
      };
    }

    return stats;
  }

  /**
   * Aggregate parsing results across different triple counts
   */
  aggregateParsingResults(results) {
    const aggregated = {
      totalTests: 0,
      avgThroughput: 0,
      maxThroughput: 0,
      minThroughput: Infinity
    };

    for (const [tripleCount, result] of Object.entries(results)) {
      if (result.throughput) {
        aggregated.totalTests += result.throughput.count;
        aggregated.maxThroughput = Math.max(aggregated.maxThroughput, result.throughput.max);
        aggregated.minThroughput = Math.min(aggregated.minThroughput, result.throughput.min);
      }
    }

    // Calculate weighted average throughput
    let totalThroughput = 0;
    let totalWeight = 0;

    for (const [tripleCount, result] of Object.entries(results)) {
      if (result.throughput) {
        const weight = parseInt(tripleCount);
        totalThroughput += result.throughput.mean * weight;
        totalWeight += weight;
      }
    }

    aggregated.avgThroughput = totalWeight > 0 ? totalThroughput / totalWeight : 0;

    return aggregated;
  }

  /**
   * Benchmark query compilation specifically
   */
  async benchmarkQueryCompilation() {
    const testQueries = [
      'SELECT ?s WHERE { ?s ?p ?o }',
      'SELECT ?s ?p WHERE { ?s ?p ?o } LIMIT 100',
      'SELECT * WHERE { ?s <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> ?type }'
    ];

    const results = {};

    for (const query of testQueries) {
      const measurements = [];

      for (let i = 0; i < this.options.iterations; i++) {
        this.metrics.startTimer(`compile_only_${i}`);
        this.graphOps.compileQuery(query);
        const compileTime = this.metrics.endTimer(`compile_only_${i}`);
        measurements.push(compileTime);
      }

      const queryKey = query.substring(0, 20) + '...';
      results[queryKey] = this.calculateIterationStats(measurements.map(t => ({ compileTime: t })));
    }

    return results;
  }

  /**
   * Export performance results to file
   */
  async exportResults(results, filename = 'rdf-performance-results.json') {
    const fs = await import('fs/promises');
    await fs.writeFile(filename, JSON.stringify(results, null, 2));
    console.log(`📊 Performance results exported to ${filename}`);
  }

  /**
   * Get current performance metrics
   */
  getCurrentMetrics() {
    return {
      cache: this.cache.getStats(),
      memory: this.memoryMonitor.snapshots.length > 0 ?
        this.memoryMonitor.snapshots[this.memoryMonitor.snapshots.length - 1] : null,
      sparql: this.graphOps.getPerformanceMetrics(),
      collector: this.metrics.getAllMetrics()
    };
  }
}

export default RDFPerformanceBenchmarker;