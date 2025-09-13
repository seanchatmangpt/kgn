/**
 * Performance Benchmarking Utilities
 * Benchmark drift detection performance for large artifact sets
 */

import { performance } from 'perf_hooks';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { getDeterministicTimestamp } from './output.js';

/**
 * Performance metrics collector
 */
export class PerformanceMetrics {
  constructor() {
    this.metrics = {
      startTime: null,
      endTime: null,
      duration: 0,
      memoryUsage: {
        initial: null,
        peak: null,
        final: null
      },
      operations: {},
      throughput: {},
      errors: []
    };
    this.operations = new Map();
    this.intervals = [];
  }

  start() {
    this.metrics.startTime = performance.now();
    this.metrics.memoryUsage.initial = process.memoryUsage();
    this.startMemoryMonitoring();
    return this;
  }

  end() {
    this.metrics.endTime = performance.now();
    this.metrics.duration = this.metrics.endTime - this.metrics.startTime;
    this.metrics.memoryUsage.final = process.memoryUsage();
    this.stopMemoryMonitoring();
    return this;
  }

  startOperation(name) {
    this.operations.set(name, {
      startTime: performance.now(),
      startMemory: process.memoryUsage()
    });
  }

  endOperation(name, metadata = {}) {
    const operation = this.operations.get(name);
    if (!operation) {
      this.metrics.errors.push(`Operation '${name}' was not started`);
      return;
    }

    const endTime = performance.now();
    const endMemory = process.memoryUsage();

    this.metrics.operations[name] = {
      duration: endTime - operation.startTime,
      memoryDelta: {
        rss: endMemory.rss - operation.startMemory.rss,
        heapUsed: endMemory.heapUsed - operation.startMemory.heapUsed,
        heapTotal: endMemory.heapTotal - operation.startMemory.heapTotal
      },
      metadata
    };

    this.operations.delete(name);
  }

  recordThroughput(operation, count, unit = 'items') {
    const operationMetrics = this.metrics.operations[operation];
    if (operationMetrics) {
      this.metrics.throughput[operation] = {
        count,
        unit,
        rate: count / (operationMetrics.duration / 1000), // per second
        timePerItem: operationMetrics.duration / count
      };
    }
  }

  startMemoryMonitoring(interval = 100) {
    const monitor = setInterval(() => {
      const current = process.memoryUsage();
      if (!this.metrics.memoryUsage.peak || current.heapUsed > this.metrics.memoryUsage.peak.heapUsed) {
        this.metrics.memoryUsage.peak = current;
      }
    }, interval);
    
    this.intervals.push(monitor);
  }

  stopMemoryMonitoring() {
    this.intervals.forEach(interval => clearInterval(interval));
    this.intervals = [];
  }

  getReport() {
    return {
      ...this.metrics,
      summary: {
        totalDuration: this.metrics.duration,
        totalOperations: Object.keys(this.metrics.operations).length,
        averageOperationTime: this.getAverageOperationTime(),
        peakMemoryUsage: this.metrics.memoryUsage.peak?.heapUsed || 0,
        memoryEfficiency: this.calculateMemoryEfficiency()
      }
    };
  }

  getAverageOperationTime() {
    const operations = Object.values(this.metrics.operations);
    if (operations.length === 0) return 0;
    return operations.reduce((sum, op) => sum + op.duration, 0) / operations.length;
  }

  calculateMemoryEfficiency() {
    const initial = this.metrics.memoryUsage.initial?.heapUsed || 0;
    const peak = this.metrics.memoryUsage.peak?.heapUsed || 0;
    const final = this.metrics.memoryUsage.final?.heapUsed || 0;
    
    return {
      growth: peak - initial,
      retained: final - initial,
      efficiency: peak > 0 ? (1 - (final - initial) / peak) : 1
    };
  }
}

/**
 * Benchmark drift detection performance
 */
export async function benchmarkDriftDetection(artifactDirectory, options = {}) {
  const {
    iterations = 5,
    warmupIterations = 1,
    includeBaseline = true,
    includeSemanticAnalysis = false,
    includeLockfileAnalysis = false,
    reportPath = null,
    progressCallback = null
  } = options;

  const benchmark = {
    configuration: {
      artifactDirectory,
      iterations,
      warmupIterations,
      includeBaseline,
      includeSemanticAnalysis,
      includeLockfileAnalysis,
      timestamp: getDeterministicTimestamp()
    },
    results: {
      warmup: [],
      iterations: [],
      statistics: {}
    }
  };

  // Import drift detection dynamically to avoid circular dependencies
  const { default: driftCommand } = await import('../commands/artifact/drift.js');

  // Warmup iterations
  if (progressCallback) progressCallback('warmup', 0, warmupIterations);
  
  for (let i = 0; i < warmupIterations; i++) {
    const metrics = new PerformanceMetrics();
    metrics.start();
    
    try {
      await driftCommand.run({
        args: {
          directory: artifactDirectory,
          threshold: 0.95,
          format: 'json'
        }
      });
    } catch (error) {
      // Ignore errors during warmup
    }
    
    metrics.end();
    benchmark.results.warmup.push(metrics.getReport());
    
    if (progressCallback) progressCallback('warmup', i + 1, warmupIterations);
  }

  // Benchmark iterations
  if (progressCallback) progressCallback('benchmark', 0, iterations);
  
  for (let i = 0; i < iterations; i++) {
    const metrics = new PerformanceMetrics();
    metrics.start();
    
    try {
      metrics.startOperation('drift_detection');
      
      const result = await driftCommand.run({
        args: {
          directory: artifactDirectory,
          threshold: 0.95,
          format: 'json'
        }
      });
      
      metrics.endOperation('drift_detection', {
        filesProcessed: result.data?.summary?.totalFiles || 0,
        driftDetected: result.data?.driftDetected || false,
        driftScore: result.data?.driftScore || 0
      });
      
      if (result.data?.summary) {
        metrics.recordThroughput('drift_detection', result.data.summary.totalFiles, 'files');
      }
      
    } catch (error) {
      metrics.metrics.errors.push(error.message);
    }
    
    metrics.end();
    benchmark.results.iterations.push(metrics.getReport());
    
    if (progressCallback) progressCallback('benchmark', i + 1, iterations);
  }

  // Calculate statistics
  benchmark.results.statistics = calculateBenchmarkStatistics(benchmark.results.iterations);

  // Save report if path provided
  if (reportPath) {
    await saveBenchmarkReport(benchmark, reportPath);
  }

  return benchmark;
}

/**
 * Benchmark large artifact set performance
 */
export async function benchmarkLargeArtifactSet(artifactDirectory, options = {}) {
  const {
    fileSizes = [100, 1000, 10000, 100000], // Number of files to test
    generateTestFiles = false,
    testFileSize = 1024, // Size of each test file in bytes
    reportPath = null
  } = options;

  const benchmark = {
    configuration: {
      artifactDirectory,
      fileSizes,
      generateTestFiles,
      testFileSize,
      timestamp: getDeterministicTimestamp()
    },
    results: {}
  };

  for (const fileCount of fileSizes) {
    const testDir = join(artifactDirectory, `test-${fileCount}-files`);
    
    if (generateTestFiles) {
      await generateTestArtifacts(testDir, fileCount, testFileSize);
    }

    const result = await benchmarkDriftDetection(testDir, {
      iterations: 3,
      warmupIterations: 1,
      progressCallback: (phase, current, total) => {
        console.log(`[${fileCount} files] ${phase}: ${current}/${total}`);
      }
    });

    benchmark.results[fileCount] = result;
  }

  // Analyze scalability
  benchmark.scalabilityAnalysis = analyzeScalability(benchmark.results);

  if (reportPath) {
    await saveBenchmarkReport(benchmark, reportPath);
  }

  return benchmark;
}

/**
 * Generate test artifacts for benchmarking
 */
async function generateTestArtifacts(directory, count, size) {
  mkdirSync(directory, { recursive: true });

  const templates = [
    () => generateJavaScriptFile(size),
    () => generatePythonFile(size),
    () => generateJavaFile(size),
    () => generateTextFile(size),
    () => generateJsonFile(size)
  ];

  for (let i = 0; i < count; i++) {
    const template = templates[i % templates.length];
    const extension = ['.js', '.py', '.java', '.txt', '.json'][i % templates.length];
    const filename = `test-file-${i.toString().padStart(6, '0')}${extension}`;
    const content = template();
    
    writeFileSync(join(directory, filename), content);
  }
}

/**
 * Generate JavaScript test file
 */
function generateJavaScriptFile(targetSize) {
  let content = `// Generated test file
function testFunction${Math.random().toString(36).substr(2, 9)}() {
  const data = [];
`;

  while (content.length < targetSize) {
    content += `  data.push(${Math.random()});\n`;
  }

  content += `  return data;
}

module.exports = testFunction${Math.random().toString(36).substr(2, 9)};
`;

  return content.substring(0, targetSize);
}

/**
 * Generate Python test file
 */
function generatePythonFile(targetSize) {
  let content = `# Generated test file
def test_function_${Math.random().toString(36).substr(2, 9)}():
    data = []
`;

  while (content.length < targetSize) {
    content += `    data.append(${Math.random()})\n`;
  }

  content += `    return data

if __name__ == "__main__":
    print(test_function_${Math.random().toString(36).substr(2, 9)}())
`;

  return content.substring(0, targetSize);
}

/**
 * Generate Java test file
 */
function generateJavaFile(targetSize) {
  const className = `TestClass${Math.random().toString(36).substr(2, 9)}`;
  let content = `// Generated test file
public class ${className} {
    public static void main(String[] args) {
        double[] data = new double[1000];
`;

  while (content.length < targetSize) {
    content += `        data[${Math.floor(Math.random() * 1000)}] = ${Math.random()};\n`;
  }

  content += `    }
}
`;

  return content.substring(0, targetSize);
}

/**
 * Generate text test file
 */
function generateTextFile(targetSize) {
  const words = ['Lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do'];
  let content = '';

  while (content.length < targetSize) {
    content += words[Math.floor(Math.random() * words.length)] + ' ';
  }

  return content.substring(0, targetSize);
}

/**
 * Generate JSON test file
 */
function generateJsonFile(targetSize) {
  const data = {
    timestamp: new Date().toISOString(),
    data: []
  };

  while (JSON.stringify(data).length < targetSize) {
    data.data.push({
      id: Math.random().toString(36).substr(2, 9),
      value: Math.random(),
      timestamp: new Date().toISOString()
    });
  }

  return JSON.stringify(data, null, 2).substring(0, targetSize);
}

/**
 * Calculate benchmark statistics
 */
function calculateBenchmarkStatistics(iterations) {
  if (iterations.length === 0) return {};

  const durations = iterations.map(i => i.totalDuration);
  const memoryUsages = iterations.map(i => i.memoryUsage.peak?.heapUsed || 0);

  return {
    duration: {
      mean: durations.reduce((a, b) => a + b, 0) / durations.length,
      min: Math.min(...durations),
      max: Math.max(...durations),
      median: calculateMedian(durations),
      standardDeviation: calculateStandardDeviation(durations)
    },
    memory: {
      mean: memoryUsages.reduce((a, b) => a + b, 0) / memoryUsages.length,
      min: Math.min(...memoryUsages),
      max: Math.max(...memoryUsages),
      median: calculateMedian(memoryUsages),
      standardDeviation: calculateStandardDeviation(memoryUsages)
    },
    throughput: calculateThroughputStatistics(iterations),
    reliability: {
      successRate: iterations.filter(i => i.errors.length === 0).length / iterations.length,
      errorCount: iterations.reduce((sum, i) => sum + i.errors.length, 0)
    }
  };
}

/**
 * Calculate throughput statistics
 */
function calculateThroughputStatistics(iterations) {
  const throughputData = iterations
    .map(i => Object.values(i.throughput || {}))
    .flat()
    .map(t => t.rate);

  if (throughputData.length === 0) return {};

  return {
    mean: throughputData.reduce((a, b) => a + b, 0) / throughputData.length,
    min: Math.min(...throughputData),
    max: Math.max(...throughputData),
    median: calculateMedian(throughputData)
  };
}

/**
 * Analyze scalability across different file counts
 */
function analyzeScalability(results) {
  const fileCounts = Object.keys(results).map(Number).sort((a, b) => a - b);
  const analysis = {
    timeComplexity: {},
    memoryComplexity: {},
    throughputTrend: {},
    recommendations: []
  };

  if (fileCounts.length < 2) return analysis;

  // Analyze time complexity
  const timeData = fileCounts.map(count => ({
    fileCount: count,
    avgDuration: results[count].results.statistics.duration?.mean || 0
  }));

  analysis.timeComplexity = analyzeComplexity(timeData, 'avgDuration');

  // Analyze memory complexity
  const memoryData = fileCounts.map(count => ({
    fileCount: count,
    avgMemory: results[count].results.statistics.memory?.mean || 0
  }));

  analysis.memoryComplexity = analyzeComplexity(memoryData, 'avgMemory');

  // Generate recommendations
  if (analysis.timeComplexity.slope > 0.1) {
    analysis.recommendations.push('Consider implementing file processing optimization for large artifact sets');
  }

  if (analysis.memoryComplexity.slope > 0.05) {
    analysis.recommendations.push('Memory usage scales significantly with file count - consider streaming processing');
  }

  return analysis;
}

/**
 * Analyze complexity (linear, quadratic, etc.)
 */
function analyzeComplexity(data, metric) {
  if (data.length < 2) return { type: 'insufficient_data' };

  // Simple linear regression
  const n = data.length;
  const sumX = data.reduce((sum, d) => sum + d.fileCount, 0);
  const sumY = data.reduce((sum, d) => sum + d[metric], 0);
  const sumXY = data.reduce((sum, d) => sum + d.fileCount * d[metric], 0);
  const sumXX = data.reduce((sum, d) => sum + d.fileCount * d.fileCount, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  // Calculate R-squared
  const meanY = sumY / n;
  const ssTotal = data.reduce((sum, d) => sum + Math.pow(d[metric] - meanY, 2), 0);
  const ssResidual = data.reduce((sum, d) => {
    const predicted = slope * d.fileCount + intercept;
    return sum + Math.pow(d[metric] - predicted, 2);
  }, 0);
  const rSquared = 1 - (ssResidual / ssTotal);

  return {
    type: 'linear_regression',
    slope,
    intercept,
    rSquared,
    correlation: rSquared > 0.8 ? 'strong' : rSquared > 0.5 ? 'moderate' : 'weak'
  };
}

/**
 * Calculate median
 */
function calculateMedian(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * Calculate standard deviation
 */
function calculateStandardDeviation(values) {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Save benchmark report
 */
async function saveBenchmarkReport(benchmark, reportPath) {
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, JSON.stringify(benchmark, null, 2));
  
  // Also generate a human-readable summary
  const summaryPath = reportPath.replace('.json', '-summary.txt');
  const summary = generateBenchmarkSummary(benchmark);
  writeFileSync(summaryPath, summary);
}

/**
 * Generate human-readable benchmark summary
 */
function generateBenchmarkSummary(benchmark) {
  let summary = `KGEN Drift Detection Performance Benchmark\n`;
  summary += `Generated: ${benchmark.configuration.timestamp}\n`;
  summary += `Directory: ${benchmark.configuration.artifactDirectory}\n\n`;

  if (benchmark.results.statistics) {
    const stats = benchmark.results.statistics;
    summary += `Performance Statistics:\n`;
    summary += `  Duration (ms):\n`;
    summary += `    Mean: ${stats.duration?.mean?.toFixed(2) || 'N/A'}\n`;
    summary += `    Min: ${stats.duration?.min?.toFixed(2) || 'N/A'}\n`;
    summary += `    Max: ${stats.duration?.max?.toFixed(2) || 'N/A'}\n`;
    summary += `    Std Dev: ${stats.duration?.standardDeviation?.toFixed(2) || 'N/A'}\n\n`;

    summary += `  Memory Usage (bytes):\n`;
    summary += `    Mean: ${formatBytes(stats.memory?.mean || 0)}\n`;
    summary += `    Min: ${formatBytes(stats.memory?.min || 0)}\n`;
    summary += `    Max: ${formatBytes(stats.memory?.max || 0)}\n\n`;

    if (stats.throughput) {
      summary += `  Throughput (files/sec):\n`;
      summary += `    Mean: ${stats.throughput.mean?.toFixed(2) || 'N/A'}\n`;
      summary += `    Max: ${stats.throughput.max?.toFixed(2) || 'N/A'}\n\n`;
    }

    summary += `  Reliability:\n`;
    summary += `    Success Rate: ${(stats.reliability?.successRate * 100 || 0).toFixed(1)}%\n`;
    summary += `    Error Count: ${stats.reliability?.errorCount || 0}\n\n`;
  }

  if (benchmark.scalabilityAnalysis) {
    const analysis = benchmark.scalabilityAnalysis;
    summary += `Scalability Analysis:\n`;
    
    if (analysis.timeComplexity.type === 'linear_regression') {
      summary += `  Time Complexity: ${analysis.timeComplexity.correlation} correlation (R² = ${analysis.timeComplexity.rSquared.toFixed(3)})\n`;
    }
    
    if (analysis.memoryComplexity.type === 'linear_regression') {
      summary += `  Memory Complexity: ${analysis.memoryComplexity.correlation} correlation (R² = ${analysis.memoryComplexity.rSquared.toFixed(3)})\n`;
    }

    if (analysis.recommendations.length > 0) {
      summary += `\nRecommendations:\n`;
      analysis.recommendations.forEach(rec => {
        summary += `  - ${rec}\n`;
      });
    }
  }

  return summary;
}

/**
 * Format bytes to human readable string
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}