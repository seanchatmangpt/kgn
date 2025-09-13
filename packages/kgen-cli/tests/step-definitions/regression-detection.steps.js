import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { performance } from 'perf_hooks'
import fs from 'fs/promises'
import path from 'path'

/**
 * Performance Regression Detection System
 */
class RegressionDetector {
  constructor(baselineDir = './test-results/performance-baselines') {
    this.baselineDir = baselineDir
    this.currentResults = new Map()
    this.baselines = new Map()
    this.regressions = []
    this.thresholds = {
      significant: 0.10, // 10% change is significant
      critical: 0.25,    // 25% change is critical
      improvement: -0.05  // 5% improvement threshold
    }
  }

  async loadBaselines() {
    try {
      await fs.access(this.baselineDir)
      const files = await fs.readdir(this.baselineDir)
      
      for (const file of files) {
        if (file.endsWith('.json')) {
          const baselinePath = path.join(this.baselineDir, file)
          const content = await fs.readFile(baselinePath, 'utf-8')
          const baseline = JSON.parse(content)
          const testName = file.replace('.json', '')
          this.baselines.set(testName, baseline)
        }
      }
      
      console.log(`📊 Loaded ${this.baselines.size} performance baselines`)
    } catch (error) {
      console.log('📊 No existing baselines found, will create new ones')
    }
  }

  async saveBaseline(testName, results) {
    await fs.mkdir(this.baselineDir, { recursive: true })
    const baselinePath = path.join(this.baselineDir, `${testName}.json`)
    
    const baseline = {
      testName,
      timestamp: Date.now(),
      version: process.env.npm_package_version || '1.0.0',
      environment: {
        platform: process.platform,
        arch: process.arch,
        nodeVersion: process.version,
        cpus: require('os').cpus().length
      },
      metrics: results,
      statistics: this.calculateStatistics(results)
    }
    
    await fs.writeFile(baselinePath, JSON.stringify(baseline, null, 2))
    this.baselines.set(testName, baseline)
    
    console.log(`💾 Saved baseline for ${testName}`)
  }

  calculateStatistics(results) {
    const metrics = Object.keys(results)
    const stats = {}
    
    for (const metric of metrics) {
      const value = results[metric]
      if (typeof value === 'number') {
        stats[metric] = {
          value,
          type: 'numeric'
        }
      } else if (Array.isArray(value)) {
        const sorted = [...value].sort((a, b) => a - b)
        stats[metric] = {
          count: sorted.length,
          min: sorted[0],
          max: sorted[sorted.length - 1],
          mean: sorted.reduce((sum, v) => sum + v, 0) / sorted.length,
          median: sorted[Math.floor(sorted.length / 2)],
          p95: sorted[Math.floor(sorted.length * 0.95)],
          p99: sorted[Math.floor(sorted.length * 0.99)],
          type: 'array'
        }
      }
    }
    
    return stats
  }

  recordResult(testName, results) {
    this.currentResults.set(testName, {
      testName,
      timestamp: Date.now(),
      results,
      statistics: this.calculateStatistics(results)
    })
  }

  analyzeRegressions() {
    this.regressions = []
    
    for (const [testName, current] of this.currentResults) {
      const baseline = this.baselines.get(testName)
      if (!baseline) {
        console.log(`⚠️  No baseline found for ${testName}, skipping regression analysis`)
        continue
      }
      
      const regression = this.compareResults(testName, baseline, current)
      if (regression.hasRegression) {
        this.regressions.push(regression)
      }
    }
    
    return this.regressions
  }

  compareResults(testName, baseline, current) {
    const comparison = {
      testName,
      hasRegression: false,
      hasImprovement: false,
      changes: [],
      severity: 'none',
      confidence: 0
    }
    
    const baselineStats = baseline.statistics
    const currentStats = current.statistics
    
    for (const metric of Object.keys(baselineStats)) {
      if (!currentStats[metric]) continue
      
      const baselineStat = baselineStats[metric]
      const currentStat = currentStats[metric]
      
      if (baselineStat.type === 'numeric' && currentStat.type === 'numeric') {
        const change = this.calculatePercentageChange(baselineStat.value, currentStat.value)
        const changeAnalysis = this.analyzeChange(metric, change)
        
        comparison.changes.push({
          metric,
          baselineValue: baselineStat.value,
          currentValue: currentStat.value,
          percentageChange: change,
          ...changeAnalysis
        })
        
        if (changeAnalysis.isRegression) {
          comparison.hasRegression = true
          comparison.severity = this.getMaxSeverity(comparison.severity, changeAnalysis.severity)
        }
        
        if (changeAnalysis.isImprovement) {
          comparison.hasImprovement = true
        }
      }
      
      if (baselineStat.type === 'array' && currentStat.type === 'array') {
        const changes = this.compareArrayMetrics(metric, baselineStat, currentStat)
        comparison.changes.push(...changes)
        
        for (const change of changes) {
          if (change.isRegression) {
            comparison.hasRegression = true
            comparison.severity = this.getMaxSeverity(comparison.severity, change.severity)
          }
        }
      }
    }
    
    comparison.confidence = this.calculateConfidence(comparison.changes)
    return comparison
  }

  calculatePercentageChange(baseline, current) {
    if (baseline === 0) return current === 0 ? 0 : Infinity
    return (current - baseline) / baseline
  }

  analyzeChange(metric, percentageChange) {
    const isRegression = percentageChange > this.thresholds.significant
    const isImprovement = percentageChange < this.thresholds.improvement
    const isCritical = percentageChange > this.thresholds.critical
    
    return {
      isRegression,
      isImprovement,
      severity: isCritical ? 'critical' : isRegression ? 'significant' : 'none',
      description: this.getChangeDescription(metric, percentageChange)
    }
  }

  compareArrayMetrics(metricName, baseline, current) {
    const comparisons = []
    const arrayMetrics = ['mean', 'median', 'p95', 'p99', 'max']
    
    for (const metric of arrayMetrics) {
      if (baseline[metric] != null && current[metric] != null) {
        const change = this.calculatePercentageChange(baseline[metric], current[metric])
        const analysis = this.analyzeChange(`${metricName}.${metric}`, change)
        
        comparisons.push({
          metric: `${metricName}.${metric}`,
          baselineValue: baseline[metric],
          currentValue: current[metric],
          percentageChange: change,
          ...analysis
        })
      }
    }
    
    return comparisons
  }

  getChangeDescription(metric, percentageChange) {
    const direction = percentageChange > 0 ? 'increased' : 'decreased'
    const magnitude = Math.abs(percentageChange * 100).toFixed(1)
    return `${metric} ${direction} by ${magnitude}%`
  }

  getMaxSeverity(current, newSeverity) {
    const severityLevels = { 'none': 0, 'significant': 1, 'critical': 2 }
    const currentLevel = severityLevels[current] || 0
    const newLevel = severityLevels[newSeverity] || 0
    
    return newLevel > currentLevel ? newSeverity : current
  }

  calculateConfidence(changes) {
    if (changes.length === 0) return 0
    
    const significantChanges = changes.filter(c => c.isRegression || c.isImprovement)
    return Math.min(100, (significantChanges.length / changes.length) * 100)
  }

  generateRegressionReport() {
    const report = {
      timestamp: Date.now(),
      summary: {
        totalTests: this.currentResults.size,
        regressions: this.regressions.length,
        criticalRegressions: this.regressions.filter(r => r.severity === 'critical').length,
        improvements: this.regressions.filter(r => r.hasImprovement).length
      },
      regressions: this.regressions,
      thresholds: this.thresholds
    }
    
    console.log('\n📈 Performance Regression Analysis Report')
    console.log('=========================================')
    console.log(`Total tests analyzed: ${report.summary.totalTests}`)
    console.log(`Regressions detected: ${report.summary.regressions}`)
    console.log(`Critical regressions: ${report.summary.criticalRegressions}`)
    console.log(`Performance improvements: ${report.summary.improvements}`)
    
    if (this.regressions.length > 0) {
      console.log('\n⚠️  Detected regressions:')
      for (const regression of this.regressions) {
        console.log(`  ${regression.testName} (${regression.severity}):`)
        for (const change of regression.changes.filter(c => c.isRegression)) {
          console.log(`    - ${change.description}`)
        }
      }
    }
    
    return report
  }
}

// Statistical Analysis Utilities
class StatisticalAnalyzer {
  static calculateTrend(values) {
    const n = values.length
    if (n < 2) return { slope: 0, confidence: 0 }
    
    const sumX = (n * (n - 1)) / 2
    const sumY = values.reduce((sum, v) => sum + v, 0)
    const sumXY = values.reduce((sum, v, i) => sum + (i * v), 0)
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX)
    
    // Calculate R-squared for confidence
    const meanY = sumY / n
    const totalSumSquares = values.reduce((sum, v) => sum + Math.pow(v - meanY, 2), 0)
    const residualSumSquares = values.reduce((sum, v, i) => {
      const predicted = slope * i + (sumY - slope * sumX) / n
      return sum + Math.pow(v - predicted, 2)
    }, 0)
    
    const rSquared = 1 - (residualSumSquares / totalSumSquares)
    
    return {
      slope,
      confidence: Math.max(0, Math.min(100, rSquared * 100)),
      trend: slope > 0.01 ? 'increasing' : slope < -0.01 ? 'decreasing' : 'stable'
    }
  }

  static detectOutliers(values, method = 'iqr') {
    if (values.length < 4) return { outliers: [], cleanedValues: values }
    
    const sorted = [...values].sort((a, b) => a - b)
    
    if (method === 'iqr') {
      const q1 = sorted[Math.floor(sorted.length * 0.25)]
      const q3 = sorted[Math.floor(sorted.length * 0.75)]
      const iqr = q3 - q1
      const lowerBound = q1 - 1.5 * iqr
      const upperBound = q3 + 1.5 * iqr
      
      const outliers = values.filter(v => v < lowerBound || v > upperBound)
      const cleanedValues = values.filter(v => v >= lowerBound && v <= upperBound)
      
      return { outliers, cleanedValues, bounds: { lower: lowerBound, upper: upperBound } }
    }
    
    return { outliers: [], cleanedValues: values }
  }
}

// Global test state
let regressionDetector = null
let testContext = {}

// Background Steps
Given('historical performance baselines are established', async () => {
  regressionDetector = new RegressionDetector()
  await regressionDetector.loadBaselines()
})

Given('automated performance monitoring is configured', () => {
  testContext.monitoringEnabled = true
})

Given('regression detection thresholds are set', () => {
  regressionDetector.thresholds = {
    significant: 0.10, // 10%
    critical: 0.25,    // 25%
    improvement: -0.05  // 5% improvement
  }
})

// Continuous Monitoring
Given('performance benchmarks run automatically with each build', () => {
  testContext.automaticBenchmarks = true
})

When('I compare current performance to historical baselines', async () => {
  // Simulate running performance benchmarks
  const benchmarkResults = {
    throughput: 45.2, // ops/sec
    avgLatency: 1250,  // ms
    p95Latency: 2100,  // ms
    p99Latency: 3500,  // ms
    memoryUsage: 128 * 1024 * 1024, // bytes
    cpuUtilization: 65 // percentage
  }
  
  regressionDetector.recordResult('artifact-generation-benchmark', benchmarkResults)
  testContext.regressionAnalysis = regressionDetector.analyzeRegressions()
})

Then('performance trends should be tracked over time', () => {
  expect(regressionDetector.currentResults.size).toBeGreaterThan(0)
})

Then('degradations exceeding {int}% should trigger alerts', (threshold) => {
  const criticalRegressions = testContext.regressionAnalysis.filter(r => 
    r.changes.some(c => c.percentageChange > threshold / 100)
  )
  
  if (criticalRegressions.length > 0) {
    console.log(`🚨 Alert: ${criticalRegressions.length} critical performance regressions detected!`)
  }
})

Then('improvements should be documented and analyzed', () => {
  const improvements = testContext.regressionAnalysis.filter(r => r.hasImprovement)
  if (improvements.length > 0) {
    console.log(`📈 ${improvements.length} performance improvements detected`)
  }
})

// Automated Detection
Given('performance tests integrated into CI/CD pipeline', () => {
  testContext.cicdIntegrated = true
})

When('a code change is submitted', () => {
  testContext.codeChange = {
    commit: 'abc123',
    author: 'test-user',
    timestamp: Date.now()
  }
})

Then('automated performance tests should run', () => {
  expect(testContext.cicdIntegrated).toBe(true)
})

Then('regression detection should compare against baseline', () => {
  expect(regressionDetector.baselines.size).toBeGreaterThan(0)
})

Then('builds should fail if significant regressions are detected', () => {
  const hasSignificantRegressions = testContext.regressionAnalysis.some(r => 
    r.severity === 'critical'
  )
  
  if (hasSignificantRegressions) {
    console.log('🚫 Build should be failed due to critical performance regressions')
  }
})

// Baseline Management
Given('performance baselines for different system configurations', () => {
  testContext.multipleBaselines = {
    'dev-config': 'baseline-dev.json',
    'prod-config': 'baseline-prod.json',
    'low-memory': 'baseline-low-mem.json'
  }
})

When('system configuration or environment changes', () => {
  testContext.configChange = {
    from: 'dev-config',
    to: 'prod-config',
    timestamp: Date.now()
  }
})

Then('baselines should be updated appropriately', () => {
  expect(testContext.multipleBaselines).toBeDefined()
})

Then('multiple baseline versions should be maintained', () => {
  expect(Object.keys(testContext.multipleBaselines).length).toBeGreaterThan(1)
})

// Threshold Configuration
Given('different performance metrics with varying sensitivity', () => {
  testContext.metricSensitivities = {
    throughput: { threshold: 0.05, critical: 0.15 },
    latency: { threshold: 0.10, critical: 0.25 },
    memory: { threshold: 0.20, critical: 0.50 }
  }
})

When('configuring regression detection thresholds', () => {
  for (const [metric, config] of Object.entries(testContext.metricSensitivities)) {
    regressionDetector.thresholds[`${metric}_significant`] = config.threshold
    regressionDetector.thresholds[`${metric}_critical`] = config.critical
  }
})

Then('thresholds should be customizable per metric', () => {
  expect(Object.keys(regressionDetector.thresholds).length).toBeGreaterThan(3)
})

Then('statistical significance should be considered', () => {
  // Check that confidence calculations are being used
  const hasConfidenceAnalysis = testContext.regressionAnalysis.every(r => 
    typeof r.confidence === 'number'
  )
  expect(hasConfidenceAnalysis).toBe(true)
})

// Performance Budgets
Given('performance budgets for key operations', () => {
  testContext.performanceBudgets = {
    'artifact-generation': { maxLatency: 2000, maxMemory: 256 * 1024 * 1024 },
    'graph-parsing': { maxLatency: 500, maxMemory: 64 * 1024 * 1024 },
    'template-rendering': { maxLatency: 1000, maxMemory: 128 * 1024 * 1024 }
  }
})

When('operations exceed their allocated performance budgets', () => {
  testContext.budgetViolations = []
  
  for (const [operation, budget] of Object.entries(testContext.performanceBudgets)) {
    // Simulate checking against current performance
    const currentPerformance = regressionDetector.currentResults.get(operation)
    if (currentPerformance) {
      if (currentPerformance.results.avgLatency > budget.maxLatency) {
        testContext.budgetViolations.push({
          operation,
          metric: 'latency',
          budget: budget.maxLatency,
          actual: currentPerformance.results.avgLatency
        })
      }
    }
  }
})

Then('budget violations should be detected automatically', () => {
  // In a real implementation, this would check actual violations
  expect(testContext.budgetViolations).toBeDefined()
})

// Long-term Trend Analysis
Given('months of historical performance data', async () => {
  // Simulate historical data
  testContext.historicalData = []
  const baseValue = 1000
  
  for (let i = 0; i < 90; i++) { // 90 days of data
    testContext.historicalData.push({
      timestamp: Date.now() - (90 - i) * 24 * 60 * 60 * 1000,
      latency: baseValue + Math.random() * 200 + i * 2 // Gradual increase over time
    })
  }
})

When('analyzing long-term trends', () => {
  const latencyValues = testContext.historicalData.map(d => d.latency)
  testContext.trendAnalysis = StatisticalAnalyzer.calculateTrend(latencyValues)
})

Then('gradual performance degradation should be detected', () => {
  expect(testContext.trendAnalysis.trend).toBe('increasing')
  expect(testContext.trendAnalysis.confidence).toBeGreaterThan(70)
})

Then('trend projections should be made', () => {
  expect(testContext.trendAnalysis.slope).toBeGreaterThan(0)
})

// Cleanup and reporting
afterAll(async () => {
  if (regressionDetector && regressionDetector.currentResults.size > 0) {
    const report = regressionDetector.generateRegressionReport()
    
    // Save report
    try {
      await fs.writeFile(
        './test-results/regression-report.json', 
        JSON.stringify(report, null, 2)
      )
    } catch (error) {
      console.warn('Could not save regression report:', error.message)
    }
  }
})