/**
 * KGEN Performance Benchmarker
 *
 * Comprehensive performance benchmarking and optimization analysis
 * for KGEN distributed systems and test execution.
 */

import { performance } from 'perf_hooks';
import { execSync, spawn } from 'child_process';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';

class PerformanceBenchmarker {
  constructor() {
    this.benchmarkResults = new Map();
    this.memoryBaseline = process.memoryUsage();
    this.startTime = Date.now();
    this.metrics = {
      throughput: [],
      latency: [],
      memory: [],
      cpu: [],
      fileOps: [],
      gitOps: []
    };
  }

  /**
   * Run comprehensive performance benchmarks
   */
  async runComprehensiveBenchmarks() {
    console.log('🚀 Starting comprehensive performance benchmarks...');

    const results = {
      timestamp: Date.now(),
      environment: this.getEnvironmentInfo(),
      benchmarks: {}
    };

    // Run all benchmarks in parallel for speed
    const benchmarkTasks = [
      this.benchmarkTestTimeouts(),
      this.benchmarkFileSystemOperations(),
      this.benchmarkGitOperations(),
      this.benchmarkMemoryUsage(),
      this.benchmarkConcurrency()
    ];

    const benchmarkResults = await Promise.allSettled(benchmarkTasks);

    // Compile results
    benchmarkResults.forEach((result, index) => {
      const benchmarkName = ['testTimeouts', 'fileSystem', 'gitOps', 'memory', 'concurrency'][index];
      results.benchmarks[benchmarkName] = result.status === 'fulfilled' ? result.value : {
        error: result.reason?.message || 'Unknown error',
        status: 'failed'
      };
    });

    // Generate optimization recommendations
    results.optimizations = this.generateOptimizationRecommendations(results.benchmarks);

    return results;
  }

  /**
   * Benchmark test timeouts and execution speed
   */
  async benchmarkTestTimeouts() {
    console.log('📊 Benchmarking test timeout performance...');

    const testCommands = [
      'npm test --silent',
      'npm run test:bdd --silent',
      'npm run test:integration --silent'
    ];

    const results = {
      testExecutionTimes: {},
      averageTime: 0,
      timeoutOptimizations: []
    };

    for (const cmd of testCommands) {
      const startTime = performance.now();
      let success = false;
      let stderr = '';

      try {
        // Use timeout to prevent hanging
        const output = execSync(cmd, {
          timeout: 60000, // 1 minute max
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'pipe']
        });
        success = true;
      } catch (error) {
        stderr = error.stderr || error.message;
        if (error.signal === 'SIGTERM') {
          stderr = 'Test execution timed out after 60 seconds';
        }
      }

      const executionTime = performance.now() - startTime;
      results.testExecutionTimes[cmd] = {
        time: executionTime,
        success,
        error: stderr
      };

      if (executionTime > 30000) { // >30 seconds
        results.timeoutOptimizations.push({
          command: cmd,
          currentTime: executionTime,
          recommendation: 'Implement parallel test execution and optimize test isolation'
        });
      }
    }

    const times = Object.values(results.testExecutionTimes).map(r => r.time);
    results.averageTime = times.reduce((sum, time) => sum + time, 0) / times.length;

    return results;
  }

  /**
   * Benchmark file system operations
   */
  async benchmarkFileSystemOperations() {
    console.log('💾 Benchmarking file system operations...');

    const tempDir = path.join(os.tmpdir(), `kgen-perf-${Date.now()}`);
    await fs.ensureDir(tempDir);

    const results = {
      createFile: await this.benchmarkFileOperation('create', tempDir),
      readFile: await this.benchmarkFileOperation('read', tempDir),
      deleteFile: await this.benchmarkFileOperation('delete', tempDir),
      tempCleanup: await this.benchmarkTempCleanup(tempDir),
      optimizations: []
    };

    // Cleanup test directory
    await fs.remove(tempDir);

    // Generate optimization recommendations
    if (results.tempCleanup.averageTime > 1000) { // >1 second
      results.optimizations.push({
        operation: 'temp-cleanup',
        issue: 'Slow temporary file cleanup detected',
        recommendation: 'Implement batch deletion and async cleanup patterns'
      });
    }

    if (results.createFile.averageTime > 100) { // >100ms
      results.optimizations.push({
        operation: 'file-creation',
        issue: 'Slow file creation operations',
        recommendation: 'Use fs.promises for better async performance'
      });
    }

    return results;
  }

  /**
   * Benchmark specific file operation
   */
  async benchmarkFileOperation(operation, tempDir) {
    const iterations = 100;
    const times = [];

    for (let i = 0; i < iterations; i++) {
      const filePath = path.join(tempDir, `test-${i}.txt`);
      const startTime = performance.now();

      switch (operation) {
        case 'create':
          await fs.writeFile(filePath, `Test content ${i}`);
          break;
        case 'read':
          if (await fs.pathExists(filePath)) {
            await fs.readFile(filePath, 'utf8');
          }
          break;
        case 'delete':
          if (await fs.pathExists(filePath)) {
            await fs.remove(filePath);
          }
          break;
      }

      times.push(performance.now() - startTime);
    }

    return {
      operation,
      iterations,
      averageTime: times.reduce((sum, time) => sum + time, 0) / times.length,
      minTime: Math.min(...times),
      maxTime: Math.max(...times),
      p95Time: this.calculatePercentile(times, 95)
    };
  }

  /**
   * Benchmark temporary file cleanup
   */
  async benchmarkTempCleanup(baseDir) {
    const testDirs = [];
    const fileCount = 1000;

    // Create multiple temp directories with files
    for (let dirIdx = 0; dirIdx < 5; dirIdx++) {
      const tempSubDir = path.join(baseDir, `temp-${dirIdx}`);
      await fs.ensureDir(tempSubDir);

      // Create many files
      for (let fileIdx = 0; fileIdx < fileCount; fileIdx++) {
        await fs.writeFile(
          path.join(tempSubDir, `file-${fileIdx}.tmp`),
          `Test data ${fileIdx}`
        );
      }

      testDirs.push(tempSubDir);
    }

    // Benchmark cleanup
    const startTime = performance.now();
    await Promise.all(testDirs.map(dir => fs.remove(dir)));
    const cleanupTime = performance.now() - startTime;

    return {
      filesCleaned: testDirs.length * fileCount,
      averageTime: cleanupTime,
      filesPerSecond: (testDirs.length * fileCount) / (cleanupTime / 1000)
    };
  }

  /**
   * Benchmark git operations
   */
  async benchmarkGitOperations() {
    console.log('🔧 Benchmarking git operations...');

    const gitCommands = [
      'git status --porcelain',
      'git log --oneline -10',
      'git diff --name-only',
      'git branch --list'
    ];

    const results = {
      operations: {},
      averageTime: 0,
      optimizations: []
    };

    for (const cmd of gitCommands) {
      const iterations = 10;
      const times = [];

      for (let i = 0; i < iterations; i++) {
        const startTime = performance.now();

        try {
          execSync(cmd, {
            encoding: 'utf8',
            stdio: 'pipe',
            timeout: 10000 // 10 second timeout
          });
        } catch (error) {
          // Some commands might fail in test environment
        }

        times.push(performance.now() - startTime);
      }

      const avgTime = times.reduce((sum, time) => sum + time, 0) / times.length;
      results.operations[cmd] = {
        averageTime: avgTime,
        minTime: Math.min(...times),
        maxTime: Math.max(...times)
      };

      if (avgTime > 1000) { // >1 second
        results.optimizations.push({
          command: cmd,
          issue: 'Slow git operation detected',
          recommendation: 'Consider caching git status and using shallow operations'
        });
      }
    }

    const allTimes = Object.values(results.operations).map(op => op.averageTime);
    results.averageTime = allTimes.reduce((sum, time) => sum + time, 0) / allTimes.length;

    return results;
  }

  /**
   * Benchmark memory usage and detect leaks
   */
  async benchmarkMemoryUsage() {
    console.log('🧠 Benchmarking memory usage and leak detection...');

    const initialMemory = process.memoryUsage();
    const memorySnapshots = [initialMemory];

    // Simulate typical KGEN operations
    for (let i = 0; i < 50; i++) {
      // Simulate graph processing
      const largeObject = new Array(10000).fill(0).map((_, idx) => ({
        id: `node-${idx}`,
        data: `test-data-${idx}`,
        connections: new Array(10).fill(0).map((_, connIdx) => `connection-${connIdx}`)
      }));

      // Simulate template processing
      const templates = new Map();
      for (let j = 0; j < 100; j++) {
        templates.set(`template-${j}`, `Template content for ${j}`);
      }

      // Take memory snapshot
      memorySnapshots.push(process.memoryUsage());

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      // Small delay to allow processing
      await new Promise(resolve => setTimeout(resolve, 10));
    }

    const finalMemory = process.memoryUsage();

    return {
      initialMemory,
      finalMemory,
      memoryGrowth: {
        heapUsed: finalMemory.heapUsed - initialMemory.heapUsed,
        heapTotal: finalMemory.heapTotal - initialMemory.heapTotal,
        rss: finalMemory.rss - initialMemory.rss
      },
      snapshots: memorySnapshots.length,
      leakDetection: this.detectMemoryLeaks(memorySnapshots),
      optimizations: []
    };
  }

  /**
   * Detect potential memory leaks
   */
  detectMemoryLeaks(snapshots) {
    if (snapshots.length < 10) {
      return { status: 'insufficient_data' };
    }

    const heapGrowth = snapshots.map((snapshot, index) => {
      if (index === 0) return 0;
      return snapshot.heapUsed - snapshots[0].heapUsed;
    });

    const steadyGrowth = heapGrowth.slice(-10).every(growth => growth > 0);
    const avgGrowthRate = heapGrowth.slice(-5).reduce((sum, growth) => sum + growth, 0) / 5;

    return {
      status: steadyGrowth && avgGrowthRate > 1024 * 1024 ? 'potential_leak' : 'normal', // 1MB threshold
      avgGrowthRate,
      totalGrowth: heapGrowth[heapGrowth.length - 1],
      recommendation: steadyGrowth && avgGrowthRate > 1024 * 1024
        ? 'Monitor for memory leaks - consistent growth detected'
        : 'Memory usage appears normal'
    };
  }

  /**
   * Benchmark concurrency performance
   */
  async benchmarkConcurrency() {
    console.log('⚡ Benchmarking concurrency performance...');

    const concurrencyLevels = [1, 2, 4, 8, 16];
    const results = {
      levels: {},
      optimalConcurrency: 1,
      optimizations: []
    };

    for (const level of concurrencyLevels) {
      const startTime = performance.now();

      // Simulate concurrent operations
      const tasks = Array(level).fill(0).map(async (_, index) => {
        // Simulate I/O bound work
        await new Promise(resolve => setTimeout(resolve, 100));

        // Simulate CPU work
        let sum = 0;
        for (let i = 0; i < 100000; i++) {
          sum += Math.random();
        }

        return sum;
      });

      await Promise.all(tasks);
      const totalTime = performance.now() - startTime;

      results.levels[level] = {
        concurrency: level,
        totalTime,
        throughput: level / (totalTime / 1000), // operations per second
        efficiency: level / totalTime // higher is better
      };
    }

    // Find optimal concurrency level
    let bestEfficiency = 0;
    for (const [level, data] of Object.entries(results.levels)) {
      if (data.efficiency > bestEfficiency) {
        bestEfficiency = data.efficiency;
        results.optimalConcurrency = parseInt(level);
      }
    }

    results.optimizations.push({
      type: 'concurrency',
      recommendation: `Optimal concurrency level detected: ${results.optimalConcurrency}`,
      currentDefault: os.cpus().length,
      suggestedValue: results.optimalConcurrency
    });

    return results;
  }

  /**
   * Generate optimization recommendations
   */
  generateOptimizationRecommendations(benchmarks) {
    const recommendations = [];

    // Test timeout optimizations
    if (benchmarks.testTimeouts?.averageTime > 30000) {
      recommendations.push({
        category: 'test-performance',
        priority: 'high',
        issue: 'Test execution times exceed 30 seconds',
        solution: 'Implement parallel test execution and optimize test isolation',
        implementation: [
          'Configure vitest with pool: "threads" and poolOptions.threads.singleThread: false',
          'Split large test suites into smaller, focused test files',
          'Use test.concurrent() for independent tests',
          'Implement proper test cleanup to prevent memory leaks'
        ]
      });
    }

    // File system optimizations
    const fileSystemIssues = benchmarks.fileSystem?.optimizations || [];
    if (fileSystemIssues.length > 0) {
      recommendations.push({
        category: 'filesystem',
        priority: 'medium',
        issue: 'File system operations are suboptimal',
        solution: 'Optimize file I/O patterns and cleanup procedures',
        implementation: [
          'Use fs.promises for better async performance',
          'Implement batch file operations',
          'Use streaming for large files',
          'Implement proper temp file cleanup with timeouts'
        ]
      });
    }

    // Git operations optimizations
    if (benchmarks.gitOps?.averageTime > 1000) {
      recommendations.push({
        category: 'git-performance',
        priority: 'medium',
        issue: 'Git operations are slower than optimal',
        solution: 'Optimize git command usage and implement caching',
        implementation: [
          'Cache git status results for repeated queries',
          'Use git plumbing commands for better performance',
          'Implement shallow clone operations where applicable',
          'Batch git operations when possible'
        ]
      });
    }

    // Memory optimizations
    if (benchmarks.memory?.leakDetection?.status === 'potential_leak') {
      recommendations.push({
        category: 'memory',
        priority: 'high',
        issue: 'Potential memory leak detected',
        solution: 'Implement proper memory management and monitoring',
        implementation: [
          'Add memory monitoring to CI/CD pipeline',
          'Implement WeakMap/WeakSet for cache management',
          'Add proper cleanup in test teardown',
          'Use memory profiling tools for detailed analysis'
        ]
      });
    }

    // Concurrency optimizations
    if (benchmarks.concurrency) {
      const optimal = benchmarks.concurrency.optimalConcurrency;
      const current = os.cpus().length;
      if (optimal !== current) {
        recommendations.push({
          category: 'concurrency',
          priority: 'low',
          issue: `Current concurrency (${current}) differs from optimal (${optimal})`,
          solution: 'Adjust concurrency settings for optimal performance',
          implementation: [
            `Set maxConcurrency to ${optimal} in performance config`,
            'Configure vitest pool options based on workload',
            'Implement adaptive concurrency for different operations'
          ]
        });
      }
    }

    return recommendations;
  }

  /**
   * Get environment information
   */
  getEnvironmentInfo() {
    return {
      platform: os.platform(),
      arch: os.arch(),
      nodeVersion: process.version,
      cpuCount: os.cpus().length,
      totalMemory: os.totalmem(),
      freeMemory: os.freemem(),
      loadAverage: os.loadavg()
    };
  }

  /**
   * Calculate percentile
   */
  calculatePercentile(values, percentile) {
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Save benchmark results
   */
  async saveBenchmarkResults(results, outputPath = './test-results/performance-benchmark.json') {
    await fs.ensureDir(path.dirname(outputPath));
    await fs.writeJson(outputPath, results, { spaces: 2 });
    console.log(`📊 Benchmark results saved to ${outputPath}`);
  }

  /**
   * Generate performance report
   */
  generatePerformanceReport(results) {
    let report = '# KGEN Performance Benchmark Report\n\n';
    report += `**Generated:** ${new Date(results.timestamp).toISOString()}\n`;
    report += `**Environment:** ${results.environment.platform} ${results.environment.arch}\n`;
    report += `**Node.js:** ${results.environment.nodeVersion}\n`;
    report += `**CPUs:** ${results.environment.cpuCount}\n\n`;

    // Test Performance
    if (results.benchmarks.testTimeouts) {
      report += '## Test Performance\n\n';
      const testResults = results.benchmarks.testTimeouts;
      report += `**Average Test Time:** ${Math.round(testResults.averageTime)}ms\n`;

      for (const [cmd, data] of Object.entries(testResults.testExecutionTimes)) {
        const status = data.success ? '✅' : '❌';
        report += `- ${cmd}: ${Math.round(data.time)}ms ${status}\n`;
      }
      report += '\n';
    }

    // File System Performance
    if (results.benchmarks.fileSystem) {
      report += '## File System Performance\n\n';
      const fsResults = results.benchmarks.fileSystem;

      ['createFile', 'readFile', 'deleteFile'].forEach(op => {
        if (fsResults[op]) {
          report += `**${op}:** avg ${Math.round(fsResults[op].averageTime)}ms, `;
          report += `p95 ${Math.round(fsResults[op].p95Time)}ms\n`;
        }
      });

      if (fsResults.tempCleanup) {
        report += `**Temp Cleanup:** ${Math.round(fsResults.tempCleanup.averageTime)}ms `;
        report += `(${Math.round(fsResults.tempCleanup.filesPerSecond)} files/sec)\n`;
      }
      report += '\n';
    }

    // Optimization Recommendations
    if (results.optimizations && results.optimizations.length > 0) {
      report += '## Optimization Recommendations\n\n';

      results.optimizations.forEach((rec, index) => {
        report += `### ${index + 1}. ${rec.category} (${rec.priority} priority)\n\n`;
        report += `**Issue:** ${rec.issue}\n`;
        report += `**Solution:** ${rec.solution}\n\n`;

        if (rec.implementation) {
          report += '**Implementation Steps:**\n';
          rec.implementation.forEach(step => {
            report += `- ${step}\n`;
          });
          report += '\n';
        }
      });
    }

    return report;
  }
}

export default PerformanceBenchmarker;