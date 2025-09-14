#!/usr/bin/env node

/**
 * Focused RDF Performance Benchmark
 * Targets the core 80/20 optimization areas
 */

import { performance } from 'perf_hooks';
import { RDFPerformanceBenchmarker } from '../src/benchmarks/rdf-performance-benchmarker.js';
import fs from 'fs/promises';

class FocusedRDFBenchmark {
  constructor() {
    this.benchmarker = new RDFPerformanceBenchmarker({
      maxTriples: 50000,
      maxQueries: 100,
      iterations: 3
    });
  }

  async runFocusedBenchmark() {
    console.log('🚀 KGEN RDF Performance - 80/20 Focused Analysis');
    console.log('='.repeat(60));

    const results = {
      timestamp: new Date().toISOString(),
      systemInfo: await this.getSystemInfo(),
      benchmarks: {},
      analysis: {},
      recommendations: []
    };

    try {
      // 1. RDF Parsing Performance (CRITICAL - biggest bottleneck)
      console.log('\n📊 1. RDF PARSING PERFORMANCE (Priority #1)');
      console.log('-'.repeat(40));
      results.benchmarks.parsing = await this.benchmarkRDFParsing();

      // 2. SPARQL Query Performance
      console.log('\n📊 2. SPARQL QUERY PERFORMANCE (Priority #2)');
      console.log('-'.repeat(40));
      results.benchmarks.sparql = await this.benchmarkSPARQLQueries();

      // 3. Cache Performance
      console.log('\n📊 3. CACHE PERFORMANCE (Priority #3)');
      console.log('-'.repeat(40));
      results.benchmarks.cache = await this.benchmarkCachePerformance();

      // 4. Memory Usage Analysis
      console.log('\n📊 4. MEMORY USAGE ANALYSIS');
      console.log('-'.repeat(40));
      results.benchmarks.memory = await this.benchmarkMemoryUsage();

      // Generate 80/20 Analysis
      results.analysis = this.analyze80_20Performance(results.benchmarks);
      results.recommendations = this.generate80_20Recommendations(results.benchmarks);

      // Save results
      await this.saveResults(results);

      // Display summary
      this.displaySummary(results);

    } catch (error) {
      console.error('❌ Benchmark failed:', error);
      results.error = {
        message: error.message,
        stack: error.stack
      };
    }

    return results;
  }

  async benchmarkRDFParsing() {
    console.log('Testing RDF parsing with various dataset sizes...');

    const dataSizes = [1000, 5000, 10000, 25000];
    const results = [];

    for (const size of dataSizes) {
      console.log(`  📈 Processing ${size} triples...`);

      // Generate test data
      const rdfString = await this.benchmarker.dataGenerator.generateRDFString(size);
      const dataSizeBytes = Buffer.byteLength(rdfString, 'utf8');

      const measurements = [];

      for (let i = 0; i < 3; i++) {
        const start = performance.now();

        try {
          await this.benchmarker.graphOps.loadGraph(rdfString, `test_${size}_${i}`);
          const parseTime = performance.now() - start;
          const throughput = dataSizeBytes / (parseTime / 1000); // bytes/sec

          measurements.push({
            parseTime,
            throughput,
            dataSizeBytes,
            triplesPerSecond: size / (parseTime / 1000)
          });

          console.log(`    Iteration ${i + 1}: ${parseTime.toFixed(1)}ms, ${this.formatBytes(throughput)}/s`);

        } catch (error) {
          console.log(`    Iteration ${i + 1}: FAILED - ${error.message}`);
          measurements.push({ error: error.message, parseTime: 0, throughput: 0 });
        }
      }

      const validMeasurements = measurements.filter(m => !m.error);
      if (validMeasurements.length > 0) {
        const avgThroughput = validMeasurements.reduce((sum, m) => sum + m.throughput, 0) / validMeasurements.length;
        const maxThroughput = Math.max(...validMeasurements.map(m => m.throughput));
        const avgParseTime = validMeasurements.reduce((sum, m) => sum + m.parseTime, 0) / validMeasurements.length;

        results.push({
          tripleCount: size,
          dataSizeBytes,
          averageThroughput: avgThroughput,
          maxThroughput,
          averageParseTime: avgParseTime,
          measurements: validMeasurements
        });

        console.log(`  ✅ ${size} triples: ${this.formatBytes(avgThroughput)}/s avg, ${avgParseTime.toFixed(1)}ms`);
      } else {
        console.log(`  ❌ ${size} triples: All iterations failed`);
      }
    }

    // Calculate overall parsing performance
    const overallMax = Math.max(...results.map(r => r.maxThroughput));
    const targetThroughput = 1288 * 1024 * 1024; // 1,288 MB/s

    console.log(`\n📊 RDF PARSING RESULTS:`);
    console.log(`  Peak throughput: ${this.formatBytes(overallMax)}/s`);
    console.log(`  Target throughput: ${this.formatBytes(targetThroughput)}/s`);
    console.log(`  Performance gap: ${((targetThroughput - overallMax) / targetThroughput * 100).toFixed(1)}%`);
    console.log(`  Optimization potential: ${(targetThroughput / overallMax).toFixed(1)}x improvement needed`);

    return {
      results,
      summary: {
        peakThroughput: overallMax,
        targetThroughput,
        performanceGapPercent: (targetThroughput - overallMax) / targetThroughput * 100,
        improvementFactorNeeded: targetThroughput / overallMax
      }
    };
  }

  async benchmarkSPARQLQueries() {
    console.log('Testing SPARQL query performance...');

    // Setup test data
    const testData = await this.benchmarker.dataGenerator.generateRDFString(10000);
    await this.benchmarker.graphOps.loadGraph(testData, 'sparql_test');

    const queryTypes = [
      { name: 'simple_select', query: 'SELECT ?s WHERE { ?s ?p ?o } LIMIT 10' },
      { name: 'filtered_select', query: 'SELECT ?s WHERE { ?s <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> ?o }' },
      { name: 'pattern_match', query: 'SELECT ?s ?o WHERE { ?s <http://example.org/hasProperty> ?o }' }
    ];

    const results = {};

    for (const queryType of queryTypes) {
      console.log(`  📈 Testing ${queryType.name}...`);

      const measurements = [];

      for (let i = 0; i < 5; i++) {
        const start = performance.now();

        try {
          const result = await this.benchmarker.graphOps.query(queryType.query, 'sparql_test');
          const queryTime = performance.now() - start;

          measurements.push({
            queryTime,
            resultCount: Array.isArray(result.results) ? result.results.length : 0,
            success: result.success
          });

        } catch (error) {
          measurements.push({
            error: error.message,
            queryTime: 0,
            success: false
          });
        }
      }

      const validMeasurements = measurements.filter(m => m.success);
      if (validMeasurements.length > 0) {
        const avgTime = validMeasurements.reduce((sum, m) => sum + m.queryTime, 0) / validMeasurements.length;
        console.log(`    Average: ${avgTime.toFixed(2)}ms`);

        results[queryType.name] = {
          averageTime: avgTime,
          measurements: validMeasurements,
          successRate: validMeasurements.length / measurements.length
        };
      } else {
        console.log(`    Failed: All queries failed`);
        results[queryType.name] = { error: 'All queries failed' };
      }
    }

    const targetTime = 100; // 100ms target
    const avgQueryTime = Object.values(results)
      .filter(r => !r.error)
      .reduce((sum, r) => sum + r.averageTime, 0) / Object.keys(results).length;

    console.log(`\n📊 SPARQL QUERY RESULTS:`);
    console.log(`  Average query time: ${avgQueryTime.toFixed(2)}ms`);
    console.log(`  Target time: ${targetTime}ms`);
    console.log(`  Performance status: ${avgQueryTime <= targetTime ? '✅ TARGET MET' : '⚠️  ABOVE TARGET'}`);

    return {
      queryResults: results,
      summary: {
        averageQueryTime: avgQueryTime,
        targetTime,
        targetMet: avgQueryTime <= targetTime
      }
    };
  }

  async benchmarkCachePerformance() {
    console.log('Testing cache performance...');

    const cache = this.benchmarker.cache;
    cache.clear();

    // Simulate realistic access patterns
    const hotKeys = Array.from({length: 100}, (_, i) => `hot_key_${i}`);
    const coldKeys = Array.from({length: 500}, (_, i) => `cold_key_${i}`);

    // Populate cache with hot data
    for (const key of hotKeys) {
      cache.set(key, { data: `hot_data_${key}`, timestamp: Date.now() });
    }

    // Populate with cold data
    for (const key of coldKeys) {
      cache.set(key, { data: `cold_data_${key}`, timestamp: Date.now() });
    }

    // Test access patterns (80% hot, 20% cold)
    const testAccesses = 1000;
    let hits = 0;
    const accessTimes = [];

    for (let i = 0; i < testAccesses; i++) {
      const isHotAccess = Math.random() < 0.8;
      const targetKeys = isHotAccess ? hotKeys : coldKeys;
      const key = targetKeys[Math.floor(Math.random() * targetKeys.length)];

      const start = performance.now();
      const result = cache.get(key);
      const accessTime = performance.now() - start;

      accessTimes.push(accessTime);
      if (result) hits++;
    }

    const hitRate = hits / testAccesses;
    const avgAccessTime = accessTimes.reduce((sum, time) => sum + time, 0) / accessTimes.length;
    const cacheStats = cache.getStats();

    console.log(`  Hit rate: ${(hitRate * 100).toFixed(1)}%`);
    console.log(`  Average access time: ${avgAccessTime.toFixed(4)}ms`);
    console.log(`  Cache size: ${cacheStats.size}`);

    const targetHitRate = 0.90; // 90%

    console.log(`\n📊 CACHE PERFORMANCE RESULTS:`);
    console.log(`  Hit rate: ${(hitRate * 100).toFixed(1)}%`);
    console.log(`  Target hit rate: ${(targetHitRate * 100)}%`);
    console.log(`  Performance status: ${hitRate >= targetHitRate ? '✅ TARGET MET' : '⚠️  BELOW TARGET'}`);

    return {
      hitRate,
      averageAccessTime: avgAccessTime,
      cacheStats,
      summary: {
        hitRate,
        targetHitRate,
        targetMet: hitRate >= targetHitRate
      }
    };
  }

  async benchmarkMemoryUsage() {
    console.log('Testing memory usage patterns...');

    const memoryMonitor = this.benchmarker.memoryMonitor;
    memoryMonitor.reset();

    const initialSnapshot = memoryMonitor.takeSnapshot('initial');
    console.log(`  Initial memory: ${this.formatBytes(initialSnapshot.heapUsed)}`);

    // Load progressively larger datasets
    const dataSizes = [1000, 5000, 10000];
    const snapshots = [initialSnapshot];

    for (const size of dataSizes) {
      const rdfString = await this.benchmarker.dataGenerator.generateRDFString(size);
      await this.benchmarker.graphOps.loadGraph(rdfString, `memory_test_${size}`);

      const snapshot = memoryMonitor.takeSnapshot(`loaded_${size}`);
      snapshots.push(snapshot);

      console.log(`  After ${size} triples: ${this.formatBytes(snapshot.heapUsed)} (+${this.formatBytes(snapshot.deltaSinceBaseline.heapUsed)})`);
    }

    const growth = memoryMonitor.getMemoryGrowth();
    const leaks = memoryMonitor.detectMemoryLeaks();

    console.log(`\n📊 MEMORY USAGE RESULTS:`);
    console.log(`  Memory growth: ${this.formatBytes(growth.heapGrowth)}`);
    console.log(`  Growth rate: ${this.formatBytes(growth.heapGrowthRate)}/s`);
    console.log(`  Memory leaks detected: ${leaks ? leaks.length : 0}`);
    console.log(`  Memory efficiency: ${growth.heapGrowth < 50 * 1024 * 1024 ? '✅ EFFICIENT' : '⚠️  HIGH USAGE'}`);

    return {
      snapshots,
      growth,
      leaks,
      summary: {
        memoryGrowth: growth.heapGrowth,
        growthRate: growth.heapGrowthRate,
        leaksDetected: leaks ? leaks.length : 0,
        isEfficient: growth.heapGrowth < 50 * 1024 * 1024
      }
    };
  }

  analyze80_20Performance(benchmarks) {
    const analysis = {
      criticalBottlenecks: [],
      highImpactAreas: [],
      currentPerformance: {},
      targetGaps: {}
    };

    // RDF Parsing Analysis (Biggest bottleneck - 80% of the problem)
    if (benchmarks.parsing) {
      const parsing = benchmarks.parsing.summary;
      analysis.currentPerformance.rdfParsing = parsing.peakThroughput;
      analysis.targetGaps.rdfParsing = parsing.performanceGapPercent;

      if (parsing.performanceGapPercent > 90) {
        analysis.criticalBottlenecks.push({
          area: 'RDF Parsing',
          impact: 'CRITICAL',
          gap: `${parsing.performanceGapPercent.toFixed(1)}%`,
          improvementNeeded: `${parsing.improvementFactorNeeded.toFixed(0)}x`,
          priority: 1
        });
      }
    }

    // SPARQL Query Analysis
    if (benchmarks.sparql && !benchmarks.sparql.summary.targetMet) {
      analysis.highImpactAreas.push({
        area: 'SPARQL Queries',
        impact: 'HIGH',
        currentTime: `${benchmarks.sparql.summary.averageQueryTime.toFixed(2)}ms`,
        targetTime: `${benchmarks.sparql.summary.targetTime}ms`,
        priority: 2
      });
    }

    // Cache Analysis
    if (benchmarks.cache && !benchmarks.cache.summary.targetMet) {
      analysis.highImpactAreas.push({
        area: 'Cache Hit Rate',
        impact: 'MEDIUM',
        currentRate: `${(benchmarks.cache.summary.hitRate * 100).toFixed(1)}%`,
        targetRate: `${(benchmarks.cache.summary.targetHitRate * 100)}%`,
        priority: 3
      });
    }

    return analysis;
  }

  generate80_20Recommendations(benchmarks) {
    const recommendations = [];

    // Priority 1: RDF Parsing (80% of performance impact)
    if (benchmarks.parsing?.summary.performanceGapPercent > 50) {
      recommendations.push({
        priority: 1,
        area: 'RDF Parsing',
        title: 'Implement Streaming RDF Parser',
        impact: 'CRITICAL - 50-100x throughput improvement',
        effort: 'Medium (1-2 weeks)',
        implementation: [
          'Replace N3.js synchronous parser with streaming implementation',
          'Add worker thread pool for parallel processing',
          'Implement backpressure handling for large files',
          'Add memory-mapped file access for zero-copy parsing'
        ],
        expectedGain: `Throughput: ${this.formatBytes(benchmarks.parsing.summary.peakThroughput)}/s → ${this.formatBytes(benchmarks.parsing.summary.targetThroughput)}/s`,
        justification: 'Single largest performance bottleneck - addresses 80% of performance gap'
      });
    }

    // Priority 2: SPARQL Parallel Execution
    if (benchmarks.sparql && benchmarks.sparql.summary.averageQueryTime > 10) {
      recommendations.push({
        priority: 2,
        area: 'SPARQL Execution',
        title: 'Parallel Query Processing',
        impact: 'HIGH - 4-8x query performance improvement',
        effort: 'Medium (1 week)',
        implementation: [
          'Implement worker thread pool for SPARQL queries',
          'Add query result caching with intelligent invalidation',
          'Implement compile-time query optimization',
          'Add query batching for bulk operations'
        ],
        expectedGain: `Query time: ${benchmarks.sparql.summary.averageQueryTime.toFixed(2)}ms → <${benchmarks.sparql.summary.targetTime}ms`,
        justification: 'Second largest bottleneck - critical for user experience'
      });
    }

    // Priority 3: Cache Optimization
    if (benchmarks.cache && benchmarks.cache.summary.hitRate < 0.90) {
      recommendations.push({
        priority: 3,
        area: 'Caching Strategy',
        title: 'Intelligent Cache Pre-warming',
        impact: 'MEDIUM - 20-50% response time improvement',
        effort: 'Low (2-3 days)',
        implementation: [
          'Implement access pattern analysis',
          'Add predictive cache warming on startup',
          'Increase cache size to 50,000 entries',
          'Implement cache partitioning by query type'
        ],
        expectedGain: `Hit rate: ${(benchmarks.cache.summary.hitRate * 100).toFixed(1)}% → 95%+`,
        justification: 'Low effort, high impact optimization for user experience'
      });
    }

    return recommendations;
  }

  displaySummary(results) {
    console.log('\n🎯 80/20 PERFORMANCE ANALYSIS SUMMARY');
    console.log('='.repeat(60));

    // Critical Bottlenecks
    if (results.analysis.criticalBottlenecks.length > 0) {
      console.log('🚨 CRITICAL BOTTLENECKS (Address First):');
      for (const bottleneck of results.analysis.criticalBottlenecks) {
        console.log(`  ${bottleneck.priority}. ${bottleneck.area} - ${bottleneck.gap} performance gap`);
        console.log(`     Improvement needed: ${bottleneck.improvementNeeded}`);
      }
    }

    // High Impact Areas
    if (results.analysis.highImpactAreas.length > 0) {
      console.log('\n⚡ HIGH IMPACT AREAS:');
      for (const area of results.analysis.highImpactAreas) {
        console.log(`  ${area.priority}. ${area.area} - Priority: ${area.impact}`);
      }
    }

    // Top 3 Recommendations
    console.log('\n🎯 TOP 3 RECOMMENDATIONS (80/20 RULE):');
    for (const rec of results.recommendations.slice(0, 3)) {
      console.log(`\n${rec.priority}. ${rec.title}`);
      console.log(`   Impact: ${rec.impact}`);
      console.log(`   Effort: ${rec.effort}`);
      console.log(`   Expected Gain: ${rec.expectedGain}`);
      console.log(`   Justification: ${rec.justification}`);
    }

    console.log('\n📊 NEXT STEPS:');
    console.log('1. Implement streaming RDF parser (Priority #1)');
    console.log('2. Add parallel SPARQL execution (Priority #2)');
    console.log('3. Optimize caching strategy (Priority #3)');
    console.log('\n📄 Full analysis saved to: rdf-performance-80-20-analysis.json');
  }

  async saveResults(results) {
    const filename = 'rdf-performance-80-20-analysis.json';
    await fs.writeFile(filename, JSON.stringify(results, null, 2));
  }

  async getSystemInfo() {
    const os = await import('os');
    return {
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      cpuCount: os.cpus().length,
      totalMemory: os.totalmem(),
      freeMemory: os.freemem()
    };
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
  }
}

// Run benchmark if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const benchmark = new FocusedRDFBenchmark();
  benchmark.runFocusedBenchmark().catch(console.error);
}

export { FocusedRDFBenchmark };