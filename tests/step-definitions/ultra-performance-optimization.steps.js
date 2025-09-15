import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { UltraPerformanceBenchmarker } from '../../packages/kgen-cli/src/utils/ultra-performance-benchmarker.js'
import { performance } from 'perf_hooks'
import os from 'os'

// Ultra-Performance Optimization Test Suite
// Implements 80/20 principle for maximum performance gains

let benchmarker = null
let testContext = {}
let performanceResults = {}
let optimizationTargets = {}

// Test Setup and Configuration
Given('the ultra-performance benchmarker is initialized', () => {
  benchmarker = new UltraPerformanceBenchmarker({
    maxConcurrency: os.cpus().length,
    warmupIterations: 5,
    benchmarkIterations: 50,
    performanceTargets: {
      buildContext: {
        latency: { p50: 100, p95: 200, p99: 400, max: 800 },
        throughput: { min: 25, target: 50, excellent: 100 },
        memory: { peak: 256 * 1024 * 1024, efficiency: 0.8 }
      }
    }
  })

  expect(benchmarker).toBeDefined()
  expect(benchmarker.config.maxConcurrency).toBeGreaterThan(0)
})

Given('performance targets are set for 80/20 optimization', () => {
  optimizationTargets = {
    // Critical 80% impact optimizations
    buildContext: {
      latencyReduction: 0.70,  // 70% reduction target
      throughputIncrease: 1.60, // 160% increase target
      memoryReduction: 0.50    // 50% reduction target
    },
    uriResolution: {
      cacheHitRate: 0.95,      // 95% cache hit rate
      latencyReduction: 0.67   // 67% reduction target
    },
    sparqlExecution: {
      concurrencyImprovement: 3.0, // 3x improvement with parallelization
      queryOptimization: 0.40      // 40% query time reduction
    }
  }

  testContext.targets = optimizationTargets
})

Given('baseline performance metrics are captured', async () => {
  console.log('🔍 Capturing baseline performance metrics...')

  const baseline = await benchmarker.establishBaseline()
  testContext.baseline = baseline

  expect(baseline).toBeDefined()
  expect(baseline.buildContext).toBeDefined()
  expect(baseline.uriResolution).toBeDefined()

  console.log('✅ Baseline captured successfully')
})

// BuildContext Optimization Tests
Given('a knowledge graph with {int} nodes and {int} queries for buildContext testing', async (nodes, queries) => {
  testContext.testScenario = {
    name: `${nodes}-nodes-${queries}-queries`,
    nodes,
    queries,
    relationships: nodes * 2
  }

  // Generate test data
  testContext.testData = await benchmarker.generateTestData(testContext.testScenario)

  expect(testContext.testData.nodes).toHaveLength(nodes)
  expect(testContext.testData.queries).toHaveLength(queries)
})

When('I benchmark the current buildContext implementation', async () => {
  console.log(`🏗️  Benchmarking buildContext with ${testContext.testScenario.nodes} nodes...`)

  const results = await benchmarker.benchmarkBuildContext('current')
  testContext.currentResults = results

  expect(results).toBeDefined()
  expect(Object.keys(results).length).toBeGreaterThan(0)
})

When('I apply concurrent SPARQL execution optimization', async () => {
  console.log('⚡ Applying concurrent SPARQL optimization...')

  benchmarker.optimizer.configure('concurrent-sparql', true)
  const optimizedResults = await benchmarker.benchmarkBuildContext('concurrent-sparql')
  testContext.concurrentResults = optimizedResults

  expect(optimizedResults).toBeDefined()
})

When('I apply content-addressed URI caching optimization', async () => {
  console.log('🗂️  Applying URI caching optimization...')

  benchmarker.optimizer.configure('uri-caching', true)
  const cachedResults = await benchmarker.benchmarkBuildContext('uri-caching')
  testContext.cachedResults = cachedResults

  expect(cachedResults).toBeDefined()
})

When('I apply streaming context generation optimization', async () => {
  console.log('🌊 Applying streaming context optimization...')

  benchmarker.optimizer.configure('streaming-context', true)
  const streamingResults = await benchmarker.benchmarkBuildContext('streaming-context')
  testContext.streamingResults = streamingResults

  expect(streamingResults).toBeDefined()
})

Then('buildContext latency should be reduced by at least {int}%', (targetReduction) => {
  const baseline = testContext.baseline.buildContext
  const optimized = testContext.concurrentResults || testContext.currentResults

  // Calculate actual improvement across scenarios
  let totalImprovement = 0
  let scenarios = 0

  for (const [scenario, baselineData] of Object.entries(baseline)) {
    const optimizedData = optimized[scenario]
    if (optimizedData && baselineData.latency && optimizedData.latency) {
      const improvement = (baselineData.latency.p95 - optimizedData.latency.p95) / baselineData.latency.p95
      totalImprovement += improvement
      scenarios++

      console.log(`📈 ${scenario}: ${(improvement * 100).toFixed(1)}% latency improvement`)
    }
  }

  const avgImprovement = scenarios > 0 ? (totalImprovement / scenarios) * 100 : 0

  expect(avgImprovement).toBeGreaterThanOrEqual(targetReduction)
  console.log(`✅ Overall latency improvement: ${avgImprovement.toFixed(1)}%`)
})

Then('buildContext throughput should increase by at least {int}%', (targetIncrease) => {
  const baseline = testContext.baseline.buildContext
  const optimized = testContext.concurrentResults || testContext.currentResults

  let totalImprovement = 0
  let scenarios = 0

  for (const [scenario, baselineData] of Object.entries(baseline)) {
    const optimizedData = optimized[scenario]
    if (optimizedData && baselineData.throughput && optimizedData.throughput) {
      const improvement = (optimizedData.throughput.operationsPerSecond - baselineData.throughput.operationsPerSecond) / baselineData.throughput.operationsPerSecond
      totalImprovement += improvement
      scenarios++

      console.log(`🚀 ${scenario}: ${(improvement * 100).toFixed(1)}% throughput improvement`)
    }
  }

  const avgImprovement = scenarios > 0 ? (totalImprovement / scenarios) * 100 : 0

  expect(avgImprovement).toBeGreaterThanOrEqual(targetIncrease)
  console.log(`✅ Overall throughput improvement: ${avgImprovement.toFixed(1)}%`)
})

Then('memory usage should be reduced by at least {int}%', (targetReduction) => {
  const baseline = testContext.baseline.buildContext
  const optimized = testContext.streamingResults || testContext.currentResults

  let totalImprovement = 0
  let scenarios = 0

  for (const [scenario, baselineData] of Object.entries(baseline)) {
    const optimizedData = optimized[scenario]
    if (optimizedData && baselineData.memory && optimizedData.memory) {
      const improvement = (baselineData.memory.p95 - optimizedData.memory.p95) / baselineData.memory.p95
      totalImprovement += improvement
      scenarios++

      console.log(`💾 ${scenario}: ${(improvement * 100).toFixed(1)}% memory improvement`)
    }
  }

  const avgImprovement = scenarios > 0 ? (totalImprovement / scenarios) * 100 : 0

  expect(avgImprovement).toBeGreaterThanOrEqual(targetReduction)
  console.log(`✅ Overall memory improvement: ${avgImprovement.toFixed(1)}%`)
})

// Scalability Testing
Given('knowledge graphs of varying complexity for scalability testing', async () => {
  testContext.scalabilityScenarios = [
    { name: 'tiny', nodes: 100, queries: 5 },
    { name: 'small', nodes: 1000, queries: 15 },
    { name: 'medium', nodes: 5000, queries: 25 },
    { name: 'large', nodes: 20000, queries: 50 },
    { name: 'xlarge', nodes: 50000, queries: 100 }
  ]

  console.log('🔬 Preparing scalability test scenarios...')

  for (const scenario of testContext.scalabilityScenarios) {
    console.log(`  - ${scenario.name}: ${scenario.nodes} nodes, ${scenario.queries} queries`)
  }
})

When('I test buildContext scalability across different graph sizes', async () => {
  console.log('📈 Running scalability tests...')

  const scalabilityResults = await benchmarker.testScalability()
  testContext.scalabilityResults = scalabilityResults

  expect(scalabilityResults).toBeDefined()
  expect(scalabilityResults.points).toBeDefined()
  expect(scalabilityResults.analysis).toBeDefined()

  console.log('✅ Scalability tests completed')
})

Then('performance should scale sub-linearly with graph complexity', () => {
  const analysis = testContext.scalabilityResults.analysis

  expect(analysis.scaling).toBeDefined()
  expect(analysis.scaling.type).toBeDefined()

  // Sub-linear scaling means slope should be less than 1 in log-log space
  // or efficiency ratio should not degrade linearly
  const efficiencyDegradation = analysis.efficiency.worst / analysis.efficiency.best

  expect(efficiencyDegradation).toBeGreaterThan(0.5) // Should not degrade by more than 50%

  console.log(`📊 Scaling characteristics: ${analysis.scaling.type}`)
  console.log(`📊 Efficiency degradation: ${((1 - efficiencyDegradation) * 100).toFixed(1)}%`)
})

Then('the largest graph should process within {int} seconds', (maxSeconds) => {
  const scalabilityPoints = testContext.scalabilityResults.points
  const largestGraph = scalabilityPoints[scalabilityPoints.length - 1]

  expect(largestGraph.latency.p95).toBeLessThan(maxSeconds * 1000)

  console.log(`🏁 Largest graph (${largestGraph.nodes} nodes) processed in ${largestGraph.latency.p95.toFixed(2)}ms`)
})

// Concurrency Optimization Tests
When('I test concurrent processing with {int} workers', async (workerCount) => {
  console.log(`🔄 Testing concurrent processing with ${workerCount} workers...`)

  const concurrencyResults = await benchmarker.testConcurrency()
  testContext.concurrencyResults = concurrencyResults

  expect(concurrencyResults).toBeDefined()
  expect(concurrencyResults.results).toBeDefined()

  console.log('✅ Concurrency tests completed')
})

Then('optimal concurrency should be identified', () => {
  const optimalConcurrency = testContext.concurrencyResults.optimalConcurrency

  expect(optimalConcurrency).toBeDefined()
  expect(optimalConcurrency.level).toBeGreaterThan(0)
  expect(optimalConcurrency.level).toBeLessThanOrEqual(os.cpus().length * 2)

  console.log(`🎯 Optimal concurrency level: ${optimalConcurrency.level}`)
  console.log(`🎯 Optimal throughput: ${optimalConcurrency.throughput.toFixed(2)} ops/sec`)
})

Then('concurrent throughput should exceed {int} operations per second', (minThroughput) => {
  const results = testContext.concurrencyResults.results
  const optimalResult = Object.values(results).reduce((best, current) =>
    current.throughput > best.throughput ? current : best
  )

  expect(optimalResult.throughput).toBeGreaterThanOrEqual(minThroughput)

  console.log(`⚡ Peak concurrent throughput: ${optimalResult.throughput.toFixed(2)} ops/sec`)
})

// Memory Efficiency Tests
When('I test memory efficiency with different strategies', async () => {
  console.log('💾 Testing memory efficiency strategies...')

  const memoryResults = await benchmarker.testMemoryEfficiency()
  testContext.memoryResults = memoryResults

  expect(memoryResults).toBeDefined()
  expect(Object.keys(memoryResults).length).toBeGreaterThan(0)

  console.log('✅ Memory efficiency tests completed')
})

Then('streaming strategy should reduce peak memory usage', () => {
  const memoryResults = testContext.memoryResults
  const baseline = memoryResults.baseline
  const streaming = memoryResults.streaming

  expect(streaming).toBeDefined()
  expect(baseline).toBeDefined()

  const memoryReduction = (baseline.peakMemory - streaming.peakMemory) / baseline.peakMemory

  expect(memoryReduction).toBeGreaterThan(0.1) // At least 10% reduction

  console.log(`🌊 Streaming memory reduction: ${(memoryReduction * 100).toFixed(1)}%`)
})

Then('memory pooling should improve allocation efficiency', () => {
  const memoryResults = testContext.memoryResults
  const baseline = memoryResults.baseline
  const pooled = memoryResults.pooled

  if (pooled && baseline) {
    const allocationEfficiency = pooled.allocationEfficiency / baseline.allocationEfficiency

    expect(allocationEfficiency).toBeGreaterThan(1.1) // At least 10% improvement

    console.log(`🏊 Pooling efficiency improvement: ${((allocationEfficiency - 1) * 100).toFixed(1)}%`)
  }
})

// Regression Detection Tests
When('I run regression detection analysis', async () => {
  console.log('🔍 Running regression detection...')

  const regressionResults = await benchmarker.detectRegressions()
  testContext.regressionResults = regressionResults

  if (regressionResults) {
    expect(regressionResults).toBeDefined()
    console.log('✅ Regression detection completed')
  } else {
    console.log('ℹ️  No baseline available for regression detection')
  }
})

Then('no significant performance regressions should be detected', () => {
  const regressionResults = testContext.regressionResults

  if (regressionResults) {
    const significantRegressions = regressionResults.filter(r =>
      r.significance === 'critical' || r.significance === 'major'
    )

    expect(significantRegressions).toHaveLength(0)

    if (regressionResults.length > 0) {
      console.log(`📊 Total regressions found: ${regressionResults.length}`)
      console.log(`⚠️  Significant regressions: ${significantRegressions.length}`)
    }
  }
})

// Comprehensive Performance Report
When('I generate a comprehensive performance report', async () => {
  console.log('📋 Generating comprehensive performance report...')

  const allResults = {
    baseline: testContext.baseline,
    optimizations: {
      concurrent: testContext.concurrentResults,
      cached: testContext.cachedResults,
      streaming: testContext.streamingResults
    },
    scalability: testContext.scalabilityResults,
    concurrency: testContext.concurrencyResults,
    memory: testContext.memoryResults,
    regression: testContext.regressionResults
  }

  const report = benchmarker.generateReport(allResults)
  testContext.performanceReport = report

  expect(report).toBeDefined()
  expect(report.executiveSummary).toBeDefined()
  expect(report.performanceGrade).toBeDefined()

  console.log('✅ Performance report generated')
})

Then('the performance grade should be {string} or better', (minimumGrade) => {
  const report = testContext.performanceReport
  const grades = ['D', 'C', 'B', 'A', 'A+']

  const actualGradeIndex = grades.indexOf(report.performanceGrade)
  const minimumGradeIndex = grades.indexOf(minimumGrade)

  expect(actualGradeIndex).toBeGreaterThanOrEqual(minimumGradeIndex)

  console.log(`🏆 Performance Grade: ${report.performanceGrade}`)
})

Then('at least {int}% of performance targets should be achieved', (targetPercentage) => {
  const report = testContext.performanceReport
  const achievementPercentage = report.executiveSummary.performanceTargets.percentage

  expect(achievementPercentage).toBeGreaterThanOrEqual(targetPercentage)

  console.log(`🎯 Performance targets achieved: ${achievementPercentage.toFixed(1)}%`)
})

// 80/20 Optimization Validation
Then('the 80/20 optimization principle should be validated', () => {
  const results = testContext.performanceReport

  // Validate that the top optimizations provide most of the benefit
  const optimizationImpacts = []

  if (testContext.concurrentResults && testContext.baseline) {
    const improvement = benchmarker.calculateImprovement(
      testContext.baseline.buildContext,
      testContext.concurrentResults
    )
    optimizationImpacts.push({ name: 'concurrent-sparql', impact: improvement })
  }

  if (testContext.cachedResults && testContext.baseline) {
    const improvement = benchmarker.calculateImprovement(
      testContext.baseline.buildContext,
      testContext.cachedResults
    )
    optimizationImpacts.push({ name: 'uri-caching', impact: improvement })
  }

  // Verify that major optimizations provide significant benefit
  const majorOptimizations = optimizationImpacts.filter(opt => {
    const avgImprovement = Object.values(opt.impact).reduce((sum, scenario) => {
      return sum + Math.abs(scenario.latency.mean || 0)
    }, 0) / Object.keys(opt.impact).length

    return avgImprovement > 20 // 20% improvement threshold
  })

  expect(majorOptimizations.length).toBeGreaterThanOrEqual(1)

  console.log(`🎯 Major optimizations (>20% improvement): ${majorOptimizations.length}`)
  majorOptimizations.forEach(opt => {
    console.log(`  - ${opt.name}: Significant performance improvement`)
  })
})

// Performance Monitoring Integration
Given('continuous performance monitoring is enabled', () => {
  benchmarker.startMonitoring()
  testContext.monitoringEnabled = true

  expect(benchmarker.isMonitoring).toBe(true)
})

Then('performance metrics should be continuously collected', () => {
  expect(testContext.monitoringEnabled).toBe(true)
  expect(benchmarker.monitor).toBeDefined()

  const metrics = benchmarker.monitor.getMetrics()
  expect(metrics.length).toBeGreaterThan(0)

  console.log(`📊 Collected ${metrics.length} monitoring data points`)
})

When('performance monitoring is stopped', () => {
  benchmarker.stopMonitoring()
  testContext.monitoringEnabled = false

  expect(benchmarker.isMonitoring).toBe(false)
})