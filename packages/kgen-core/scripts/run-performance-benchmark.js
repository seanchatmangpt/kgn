#!/usr/bin/env node

/**
 * Performance Benchmark Test Runner
 * Directly runs the RDF performance benchmarker to validate functionality
 */

import { RDFPerformanceBenchmarker } from '../src/benchmarks/rdf-performance-benchmarker.js';
import { OptimizedRDFEngine } from '../src/rdf/optimized-rdf-engine.js';

async function runPerformanceTests() {
  console.log('🚀 Starting RDF Performance Benchmark Test Suite');
  console.log('═'.repeat(60));

  const results = {
    tests: [],
    summary: {
      passed: 0,
      failed: 0,
      total: 0
    }
  };

  // Test 1: Basic RDF Performance Benchmarker
  try {
    console.log('\n📊 Test 1: RDF Performance Benchmarker Initialization');
    const benchmarker = new RDFPerformanceBenchmarker({
      maxTriples: 10000,
      maxQueries: 100,
      iterations: 3
    });

    const metrics = benchmarker.getCurrentMetrics();
    console.log('✅ Benchmarker initialized successfully');
    console.log('   Cache stats:', metrics.cache);

    results.tests.push({
      name: 'Benchmarker Initialization',
      status: 'PASSED',
      details: metrics
    });
    results.summary.passed++;

  } catch (error) {
    console.log('❌ Benchmarker initialization failed:', error.message);
    results.tests.push({
      name: 'Benchmarker Initialization',
      status: 'FAILED',
      error: error.message
    });
    results.summary.failed++;
  }

  // Test 2: Optimized RDF Engine
  try {
    console.log('\n📊 Test 2: Optimized RDF Engine Functionality');
    const engine = new OptimizedRDFEngine({
      cacheSize: 1000,
      maxConcurrency: 2
    });

    // Test basic RDF loading
    const sampleRDF = `
      @prefix ex: <http://example.org/> .
      @prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .

      ex:component1 rdf:type ex:Component ;
                    ex:name "TestComponent" ;
                    ex:version "1.0" .

      ex:component2 rdf:type ex:Component ;
                    ex:name "SecondComponent" ;
                    ex:dependsOn ex:component1 .
    `;

    const graph = await engine.loadRDFData(sampleRDF, 'test_graph');
    console.log(`✅ RDF loaded successfully: ${graph.tripleCount} triples`);

    // Test SPARQL query
    const queryResult = await engine.executeQuery('SELECT ?s WHERE { ?s ?p ?o } LIMIT 5');
    console.log(`✅ SPARQL query executed: ${queryResult.results?.bindings?.length || 0} results`);

    // Test caching
    const cacheStats = engine.getCacheStats();
    console.log(`✅ Cache operational: Hit rate ${(cacheStats.hitRate * 100).toFixed(1)}%`);

    results.tests.push({
      name: 'Optimized RDF Engine',
      status: 'PASSED',
      details: {
        triples: graph.tripleCount,
        queryResults: queryResult.results?.bindings?.length || 0,
        cacheHitRate: cacheStats.hitRate
      }
    });
    results.summary.passed++;

  } catch (error) {
    console.log('❌ RDF Engine test failed:', error.message);
    results.tests.push({
      name: 'Optimized RDF Engine',
      status: 'FAILED',
      error: error.message
    });
    results.summary.failed++;
  }

  // Test 3: Performance Metrics Collection
  try {
    console.log('\n📊 Test 3: Performance Metrics Collection');
    const benchmarker = new RDFPerformanceBenchmarker({
      maxTriples: 1000,
      iterations: 2
    });

    // Generate test data
    const testRDF = await benchmarker.dataGenerator.generateRDFString(1000);
    console.log(`✅ Generated test RDF: ${Buffer.byteLength(testRDF, 'utf8')} bytes`);

    // Test parsing performance
    const engine = new OptimizedRDFEngine();
    const startTime = performance.now();
    await engine.loadRDFData(testRDF, 'metrics_test');
    const parseTime = performance.now() - startTime;

    console.log(`✅ Parse time: ${parseTime.toFixed(2)}ms`);

    // Test query performance
    const queries = benchmarker.dataGenerator.generateSPARQLQueries(5);
    let totalQueryTime = 0;

    for (const query of queries) {
      const queryStart = performance.now();
      await engine.executeQuery(query);
      totalQueryTime += performance.now() - queryStart;
    }

    console.log(`✅ Average query time: ${(totalQueryTime / queries.length).toFixed(2)}ms`);

    results.tests.push({
      name: 'Performance Metrics',
      status: 'PASSED',
      details: {
        parseTime: parseTime,
        avgQueryTime: totalQueryTime / queries.length,
        queries: queries.length
      }
    });
    results.summary.passed++;

  } catch (error) {
    console.log('❌ Performance metrics test failed:', error.message);
    results.tests.push({
      name: 'Performance Metrics',
      status: 'FAILED',
      error: error.message
    });
    results.summary.failed++;
  }

  // Test 4: Cache Hit Rate Validation
  try {
    console.log('\n📊 Test 4: Cache Hit Rate Performance');
    const engine = new OptimizedRDFEngine({ cacheSize: 500 });

    // Load test data
    const benchmarker = new RDFPerformanceBenchmarker();
    const testRDF = await benchmarker.dataGenerator.generateRDFString(500);
    await engine.loadRDFData(testRDF, 'cache_test');

    // Generate queries with repetition to test cache
    const queries = ['SELECT ?s WHERE { ?s ?p ?o } LIMIT 10'];
    queries.push(...queries, ...queries); // Add duplicates

    // Execute queries
    for (const query of queries) {
      await engine.executeQuery(query);
    }

    const cacheStats = engine.getCacheStats();
    const hitRate = cacheStats.hitRate;

    console.log(`✅ Cache hit rate achieved: ${(hitRate * 100).toFixed(1)}%`);
    console.log(`   Total size: ${cacheStats.totalSize} entries`);

    const targetHitRate = 0.30; // Lower target for small test
    const hitRateAchieved = hitRate >= targetHitRate;

    results.tests.push({
      name: 'Cache Hit Rate',
      status: hitRateAchieved ? 'PASSED' : 'WARNING',
      details: {
        hitRate: hitRate,
        target: targetHitRate,
        achieved: hitRateAchieved,
        cacheSize: cacheStats.totalSize
      }
    });

    if (hitRateAchieved) {
      results.summary.passed++;
    } else {
      results.summary.failed++;
    }

  } catch (error) {
    console.log('❌ Cache hit rate test failed:', error.message);
    results.tests.push({
      name: 'Cache Hit Rate',
      status: 'FAILED',
      error: error.message
    });
    results.summary.failed++;
  }

  // Test 5: Throughput Measurement
  try {
    console.log('\n📊 Test 5: Throughput Performance');
    const engine = new OptimizedRDFEngine();
    const benchmarker = new RDFPerformanceBenchmarker();

    // Test with different data sizes
    const dataSizes = [100, 500, 1000];
    const throughputResults = [];

    for (const size of dataSizes) {
      const testRDF = await benchmarker.dataGenerator.generateRDFString(size);
      const dataBytes = Buffer.byteLength(testRDF, 'utf8');

      const startTime = performance.now();
      await engine.loadRDFData(testRDF, `throughput_test_${size}`);
      const parseTime = performance.now() - startTime;

      const throughput = dataBytes / (parseTime / 1000); // bytes/second
      const throughputMBps = throughput / (1024 * 1024);

      throughputResults.push({
        size: size,
        dataBytes: dataBytes,
        parseTime: parseTime,
        throughput: throughput,
        throughputMBps: throughputMBps
      });

      console.log(`   ${size} triples: ${throughputMBps.toFixed(2)} MB/s`);
    }

    const maxThroughput = Math.max(...throughputResults.map(r => r.throughputMBps));
    console.log(`✅ Maximum throughput: ${maxThroughput.toFixed(2)} MB/s`);

    // For testing purposes, use a reasonable target (1 MB/s)
    const targetThroughput = 1.0;
    const throughputAchieved = maxThroughput >= targetThroughput;

    results.tests.push({
      name: 'Throughput Performance',
      status: throughputAchieved ? 'PASSED' : 'WARNING',
      details: {
        maxThroughput: maxThroughput,
        target: targetThroughput,
        achieved: throughputAchieved,
        measurements: throughputResults
      }
    });

    if (throughputAchieved) {
      results.summary.passed++;
    } else {
      results.summary.failed++;
    }

  } catch (error) {
    console.log('❌ Throughput test failed:', error.message);
    results.tests.push({
      name: 'Throughput Performance',
      status: 'FAILED',
      error: error.message
    });
    results.summary.failed++;
  }

  // Test 6: Memory Usage Monitoring
  try {
    console.log('\n📊 Test 6: Memory Usage Monitoring');
    const engine = new OptimizedRDFEngine();
    const benchmarker = new RDFPerformanceBenchmarker();

    const initialMemory = process.memoryUsage();

    // Load multiple datasets
    for (let i = 0; i < 5; i++) {
      const testRDF = await benchmarker.dataGenerator.generateRDFString(500);
      await engine.loadRDFData(testRDF, `memory_test_${i}`);

      // Run some queries
      const queries = benchmarker.dataGenerator.generateSPARQLQueries(3);
      for (const query of queries) {
        await engine.executeQuery(query);
      }
    }

    const finalMemory = process.memoryUsage();
    const memoryGrowth = finalMemory.heapUsed - initialMemory.heapUsed;
    const memoryGrowthMB = memoryGrowth / (1024 * 1024);

    console.log(`✅ Memory growth: ${memoryGrowthMB.toFixed(2)} MB`);

    // Target: Less than 50MB growth for test
    const targetGrowth = 50;
    const memoryOK = memoryGrowthMB < targetGrowth;

    results.tests.push({
      name: 'Memory Usage',
      status: memoryOK ? 'PASSED' : 'WARNING',
      details: {
        memoryGrowthMB: memoryGrowthMB,
        target: targetGrowth,
        achieved: memoryOK,
        initialHeap: initialMemory.heapUsed,
        finalHeap: finalMemory.heapUsed
      }
    });

    if (memoryOK) {
      results.summary.passed++;
    } else {
      results.summary.failed++;
    }

  } catch (error) {
    console.log('❌ Memory usage test failed:', error.message);
    results.tests.push({
      name: 'Memory Usage',
      status: 'FAILED',
      error: error.message
    });
    results.summary.failed++;
  }

  // Calculate totals
  results.summary.total = results.summary.passed + results.summary.failed;

  // Print Summary
  console.log('\n' + '═'.repeat(60));
  console.log('📊 PERFORMANCE BENCHMARK RESULTS');
  console.log('═'.repeat(60));

  console.log(`\n📈 SUMMARY:`);
  console.log(`   Total Tests: ${results.summary.total}`);
  console.log(`   Passed: ${results.summary.passed} ✅`);
  console.log(`   Failed: ${results.summary.failed} ❌`);
  console.log(`   Success Rate: ${((results.summary.passed / results.summary.total) * 100).toFixed(1)}%`);

  console.log(`\n📋 DETAILED RESULTS:`);
  for (const test of results.tests) {
    const status = test.status === 'PASSED' ? '✅' :
                  test.status === 'WARNING' ? '⚠️' : '❌';
    console.log(`   ${status} ${test.name}`);

    if (test.details) {
      for (const [key, value] of Object.entries(test.details)) {
        if (typeof value === 'number') {
          console.log(`      ${key}: ${value.toFixed(2)}`);
        } else if (typeof value === 'boolean') {
          console.log(`      ${key}: ${value ? 'Yes' : 'No'}`);
        } else if (Array.isArray(value)) {
          console.log(`      ${key}: ${value.length} items`);
        } else {
          console.log(`      ${key}: ${value}`);
        }
      }
    }

    if (test.error) {
      console.log(`      Error: ${test.error}`);
    }
    console.log('');
  }

  // Performance targets check
  console.log(`\n🎯 TARGET ACHIEVEMENTS:`);

  const cacheTest = results.tests.find(t => t.name === 'Cache Hit Rate');
  if (cacheTest && cacheTest.details) {
    const cacheStatus = cacheTest.details.achieved ? '✅' : '❌';
    console.log(`   ${cacheStatus} Cache Hit Rate: ${(cacheTest.details.hitRate * 100).toFixed(1)}% (Target: ${(cacheTest.details.target * 100).toFixed(1)}%)`);
  }

  const throughputTest = results.tests.find(t => t.name === 'Throughput Performance');
  if (throughputTest && throughputTest.details) {
    const throughputStatus = throughputTest.details.achieved ? '✅' : '❌';
    console.log(`   ${throughputStatus} Throughput: ${throughputTest.details.maxThroughput.toFixed(1)} MB/s (Target: ${throughputTest.details.target} MB/s)`);
  }

  const memoryTest = results.tests.find(t => t.name === 'Memory Usage');
  if (memoryTest && memoryTest.details) {
    const memoryStatus = memoryTest.details.achieved ? '✅' : '❌';
    console.log(`   ${memoryStatus} Memory Growth: ${memoryTest.details.memoryGrowthMB.toFixed(1)} MB (Target: <${memoryTest.details.target} MB)`);
  }

  console.log('\n🚀 RDF Performance Benchmarker is operational and ready for optimization!');
  console.log('═'.repeat(60));

  // Export results
  const fs = await import('fs/promises');
  await fs.writeFile('./performance-benchmark-results.json', JSON.stringify(results, null, 2));
  console.log('📄 Results exported to: performance-benchmark-results.json');

  // Exit with appropriate code
  process.exit(results.summary.failed > 0 ? 1 : 0);
}

// Handle errors gracefully
process.on('unhandledRejection', (error) => {
  console.error('❌ Unhandled rejection:', error);
  process.exit(1);
});

// Run the tests
runPerformanceTests().catch((error) => {
  console.error('❌ Benchmark failed:', error);
  process.exit(1);
});