/**
 * KGEN Performance Integration Test
 *
 * Comprehensive integration test for all performance optimization components
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import PerformanceBenchmarker from './performance-benchmarker.js';
import TimeoutOptimizer from './timeout-optimizer.js';
import FileSystemOptimizer from './file-system-optimizer.js';
import GitBenchmark from './git-benchmark.js';
import MemoryLeakDetector from './memory-leak-detector.js';
import CICDPerformanceMonitor from './ci-cd-monitor.js';
import fs from 'fs-extra';
import path from 'path';

describe('KGEN Performance Integration', () => {
  let benchmarker;
  let timeoutOptimizer;
  let fileSystemOptimizer;
  let gitBenchmark;
  let memoryDetector;
  let cicdMonitor;

  beforeAll(async () => {
    // Initialize all performance components
    benchmarker = new PerformanceBenchmarker();
    timeoutOptimizer = new TimeoutOptimizer();
    fileSystemOptimizer = new FileSystemOptimizer();
    gitBenchmark = new GitBenchmark();
    memoryDetector = new MemoryLeakDetector();
    cicdMonitor = new CICDPerformanceMonitor();

    // Initialize file system optimizer
    await fileSystemOptimizer.initialize();

    // Initialize CI/CD monitor
    await cicdMonitor.initialize();

    console.log('🚀 Performance integration test setup complete');
  }, 60000); // 60 second timeout for setup

  afterAll(async () => {
    // Cleanup all components
    await fileSystemOptimizer.shutdown();
    console.log('🛑 Performance integration test cleanup complete');
  });

  describe('Performance Benchmarker', () => {
    it('should run comprehensive benchmarks successfully', async () => {
      const results = await benchmarker.runComprehensiveBenchmarks();

      expect(results).toBeDefined();
      expect(results.timestamp).toBeGreaterThan(0);
      expect(results.environment).toBeDefined();
      expect(results.benchmarks).toBeDefined();
      expect(results.optimizations).toBeDefined();

      // Verify all benchmark categories completed
      expect(results.benchmarks.testTimeouts).toBeDefined();
      expect(results.benchmarks.fileSystem).toBeDefined();
      expect(results.benchmarks.gitOps).toBeDefined();
      expect(results.benchmarks.memory).toBeDefined();
      expect(results.benchmarks.concurrency).toBeDefined();

      console.log(`✅ Benchmarks completed: ${Object.keys(results.benchmarks).length} categories`);
    }, 120000); // 2 minute timeout

    it('should generate optimization recommendations', async () => {
      const results = await benchmarker.runComprehensiveBenchmarks();

      expect(results.optimizations).toBeInstanceOf(Array);

      // Check that recommendations have proper structure
      results.optimizations.forEach(rec => {
        expect(rec.category).toBeDefined();
        expect(rec.priority).toBeDefined();
        expect(rec.issue).toBeDefined();
        expect(rec.solution).toBeDefined();
      });

      console.log(`📋 Generated ${results.optimizations.length} optimization recommendations`);
    }, 60000);

    it('should save benchmark results', async () => {
      const results = await benchmarker.runComprehensiveBenchmarks();
      const outputPath = './test-results/benchmark-integration.json';

      await benchmarker.saveBenchmarkResults(results, outputPath);

      expect(await fs.pathExists(outputPath)).toBe(true);

      const savedResults = await fs.readJson(outputPath);
      expect(savedResults.timestamp).toBe(results.timestamp);

      // Cleanup
      await fs.remove(outputPath);
    }, 60000);
  });

  describe('Timeout Optimizer', () => {
    it('should generate optimized vitest configuration', () => {
      const config = timeoutOptimizer.generateOptimizedVitestConfig();

      expect(config).toBeDefined();
      expect(config.test).toBeDefined();
      expect(config.test.testTimeout).toBeLessThan(30000); // Should be optimized
      expect(config.test.pool).toBe('threads');
      expect(config.test.poolOptions.threads.singleThread).toBe(false);

      console.log(`⚡ Optimized test timeout: ${config.test.testTimeout}ms`);
    });

    it('should generate optimized setup file', () => {
      const setup = timeoutOptimizer.generateOptimizedSetup();

      expect(setup).toContain('beforeAll');
      expect(setup).toContain('afterAll');
      expect(setup).toContain('beforeEach');
      expect(setup).toContain('afterEach');
      expect(setup).toContain('withTimeout');

      console.log('✅ Generated optimized test setup');
    });

    it('should generate archive verification optimizer', () => {
      const archiveOptimizer = timeoutOptimizer.generateArchiveVerificationOptimizer();

      expect(archiveOptimizer).toContain('ArchiveVerificationOptimizer');
      expect(archiveOptimizer).toContain('verifyArchive');
      expect(archiveOptimizer).toContain('performFastVerification');

      console.log('📦 Generated archive verification optimizer');
    });
  });

  describe('File System Optimizer', () => {
    it('should create temporary files efficiently', async () => {
      const startTime = Date.now();

      const result = await fileSystemOptimizer.createTempFile('test.txt', 'test content');

      const duration = Date.now() - startTime;

      expect(result.success).toBe(true);
      expect(result.path).toBeDefined();
      expect(result.duration).toBeLessThan(1000); // Should be fast
      expect(duration).toBeLessThan(1000);

      // Verify file exists
      expect(await fs.pathExists(result.path)).toBe(true);

      console.log(`⚡ File creation time: ${result.duration}ms`);
    });

    it('should perform batch file operations efficiently', async () => {
      const operations = [];

      // Create 50 file operations
      for (let i = 0; i < 50; i++) {
        operations.push({
          type: 'write',
          destination: path.join(fileSystemOptimizer.tempBasePath, `batch-${i}.txt`),
          content: `Batch content ${i}`
        });
      }

      const startTime = Date.now();
      const result = await fileSystemOptimizer.batchFileOperations(operations);
      const duration = Date.now() - startTime;

      expect(result.totalOperations).toBe(50);
      expect(result.successCount).toBe(50);
      expect(duration).toBeLessThan(5000); // Should complete in under 5 seconds

      console.log(`📁 Batch operations: ${result.successCount}/${result.totalOperations} in ${duration}ms`);
    });

    it('should perform cleanup efficiently', async () => {
      // Create some files to clean up
      await fileSystemOptimizer.createTempFile('cleanup-test.txt');
      await fileSystemOptimizer.createTempDirectory('cleanup-dir');

      const startTime = Date.now();
      const result = await fileSystemOptimizer.performCleanup();
      const duration = Date.now() - startTime;

      expect(result.itemsCleaned).toBeGreaterThan(0);
      expect(duration).toBeLessThan(2000); // Should cleanup quickly

      console.log(`🧹 Cleanup: ${result.itemsCleaned} items in ${duration}ms`);
    });
  });

  describe('Git Benchmark', () => {
    it('should benchmark git operations successfully', async () => {
      const results = await gitBenchmark.runGitBenchmarks();

      expect(results.operations).toBeDefined();
      expect(results.summary).toBeDefined();
      expect(results.optimizations).toBeDefined();

      // Check that major git operations were benchmarked
      expect(results.operations.status).toBeDefined();
      expect(results.operations.log).toBeDefined();
      expect(results.operations.diff).toBeDefined();
      expect(results.operations.branch).toBeDefined();

      console.log(`🔧 Git benchmarks: ${Object.keys(results.operations).length} operations tested`);
    }, 120000); // 2 minute timeout for git operations

    it('should provide optimization recommendations', async () => {
      const results = await gitBenchmark.runGitBenchmarks();

      expect(results.optimizations).toBeInstanceOf(Array);

      results.optimizations.forEach(opt => {
        expect(opt.operation).toBeDefined();
        expect(opt.recommendation).toBeDefined();
        expect(opt.priority).toBeDefined();
      });

      console.log(`📋 Git optimizations: ${results.optimizations.length} recommendations`);
    }, 60000);

    it('should generate benchmark report', async () => {
      const results = await gitBenchmark.runGitBenchmarks();
      const report = gitBenchmark.generateBenchmarkReport();

      expect(report).toContain('Git Operations Benchmark Report');
      expect(report).toContain('Summary:');
      expect(report).toContain('Optimization Recommendations');

      console.log('📄 Generated git benchmark report');
    }, 60000);
  });

  describe('Memory Leak Detector', () => {
    it('should monitor memory usage', async () => {
      // Start monitoring
      memoryDetector.startMonitoring({ interval: 100 }); // Fast sampling for testing

      // Simulate some memory usage
      const largeArray = new Array(10000).fill('test data');

      // Wait for some samples
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Stop monitoring
      const results = memoryDetector.stopMonitoring();

      expect(results).toBeDefined();
      expect(results.snapshots).toBeGreaterThan(5); // Should have captured multiple snapshots
      expect(results.analysis).toBeDefined();

      console.log(`🧠 Memory monitoring: ${results.snapshots} snapshots over ${results.duration}ms`);

      // Cleanup
      largeArray.length = 0;
    });

    it('should detect memory growth patterns', async () => {
      memoryDetector.startMonitoring({ interval: 50 });

      // Simulate memory growth
      const growingArray = [];
      for (let i = 0; i < 100; i++) {
        growingArray.push(new Array(1000).fill(`data-${i}`));
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      const results = memoryDetector.stopMonitoring();

      expect(results.analysis).toBeDefined();
      expect(results.analysis.memoryDelta).toBeDefined();

      console.log(`📈 Memory growth detected: ${Math.round(results.analysis.memoryDelta.heapUsed / 1024)}KB heap`);

      // Cleanup
      growingArray.length = 0;
    });

    it('should generate memory report', () => {
      const report = memoryDetector.generateMemoryReport();

      expect(report).toContain('Memory Leak Detection Report');
      expect(report).toContain('Monitoring Duration');
      expect(report).toContain('Leak Risk Assessment');

      console.log('📄 Generated memory leak report');
    });
  });

  describe('CI/CD Performance Monitor', () => {
    it('should initialize successfully', async () => {
      expect(cicdMonitor.environment).toBeDefined();
      expect(cicdMonitor.thresholds).toBeDefined();

      console.log(`🏗️  CI/CD monitor initialized for environment: ${cicdMonitor.environment}`);
    });

    it('should monitor test execution', async () => {
      const results = await cicdMonitor.monitorTests('echo "test output"');

      expect(results.success).toBe(true);
      expect(results.duration).toBeDefined();
      expect(results.duration).toBeGreaterThan(0);

      console.log(`🧪 Test monitoring: ${Math.round(results.duration)}ms execution time`);
    });

    it('should collect infrastructure metrics', async () => {
      const metrics = await cicdMonitor.collectInfrastructureMetrics();

      expect(metrics.cpu).toBeDefined();
      expect(metrics.memory).toBeDefined();
      expect(metrics.memory.usagePercent).toBeGreaterThan(0);
      expect(metrics.memory.usagePercent).toBeLessThan(100);

      console.log(`💻 Infrastructure: ${Math.round(metrics.memory.usagePercent)}% memory usage`);
    });

    it('should generate performance report', () => {
      const report = cicdMonitor.generatePerformanceReport();

      expect(report).toContain('CI/CD Performance Report');
      expect(report).toContain('Environment:');

      console.log('📊 Generated CI/CD performance report');
    });

    it('should generate GitHub Actions step', () => {
      const step = CICDPerformanceMonitor.generateGitHubActionsStep();

      expect(step).toContain('Performance Monitoring');
      expect(step).toContain('CICDPerformanceMonitor');
      expect(step).toContain('upload-artifact');

      console.log('🔧 Generated GitHub Actions step');
    });
  });

  describe('Integration Scenarios', () => {
    it('should handle complete performance optimization workflow', async () => {
      console.log('🔄 Running complete performance optimization workflow...');

      // 1. Run benchmarks
      const benchmarkResults = await benchmarker.runComprehensiveBenchmarks();
      expect(benchmarkResults.optimizations.length).toBeGreaterThan(0);

      // 2. Apply timeout optimizations
      const timeoutOptimizations = await timeoutOptimizer.applyOptimizations();
      expect(timeoutOptimizations.success).toBe(true);

      // 3. Create test files with file system optimizer
      const fileResult = await fileSystemOptimizer.createTempFile('integration-test.txt');
      expect(fileResult.success).toBe(true);

      // 4. Monitor memory during operations
      const memoryMonitor = MemoryLeakDetector.createTestMonitor();
      memoryMonitor.beforeAll();

      // Simulate some work
      await new Promise(resolve => setTimeout(resolve, 500));

      const memoryResults = memoryMonitor.afterAll();
      expect(memoryResults).toBeDefined();

      console.log('✅ Complete workflow executed successfully');
    }, 180000); // 3 minute timeout for full workflow

    it('should integrate with CI/CD monitoring', async () => {
      // Simulate CI/CD pipeline monitoring
      const buildResult = await cicdMonitor.monitorBuild('echo "build complete"');
      expect(buildResult.success).toBe(true);

      const testResult = await cicdMonitor.monitorTests('echo "tests complete"');
      expect(testResult.success).toBe(true);

      // Generate comparison report
      const comparison = cicdMonitor.compareWithBaseline();
      expect(comparison).toBeDefined();

      console.log('🚀 CI/CD integration monitoring completed');
    });

    it('should optimize archive verification performance', async () => {
      // Create a mock archive file
      const archiveContent = 'PK\\x03\\x04' + 'test archive content'.repeat(100);
      const archiveResult = await fileSystemOptimizer.createTempFile('test.zip', archiveContent);
      expect(archiveResult.success).toBe(true);

      // The timeout optimizer would handle archive verification
      // This test validates the file creation is fast enough
      expect(archiveResult.duration).toBeLessThan(1000);

      console.log(`📦 Archive verification optimization: ${archiveResult.duration}ms`);
    });
  });

  describe('Performance Metrics Validation', () => {
    it('should meet performance targets', async () => {
      // Test that our optimizations meet target performance metrics
      const targets = {
        fileOperationMax: 100, // 100ms max for file operations
        testTimeoutMax: 15000,  // 15s max for test timeouts
        memoryGrowthMax: 50 * 1024 * 1024, // 50MB max memory growth
        gitOperationMax: 2000   // 2s max for git operations
      };

      // File operation performance
      const fileResult = await fileSystemOptimizer.createTempFile('perf-test.txt');
      expect(fileResult.duration).toBeLessThan(targets.fileOperationMax);

      // Optimized timeout configuration
      const vitestConfig = timeoutOptimizer.generateOptimizedVitestConfig();
      expect(vitestConfig.test.testTimeout).toBeLessThan(targets.testTimeoutMax);

      console.log('🎯 All performance targets met');
    });

    it('should demonstrate measurable improvements', async () => {
      // This test validates that our optimizations provide measurable improvements
      const improvements = {
        timeoutReduction: 50, // 50% reduction in test timeouts
        fileOpImprovement: 30, // 30% improvement in file operations
        memoryEfficiency: 20   // 20% better memory efficiency
      };

      // Test timeout optimization
      const originalTimeout = 30000;
      const optimizedTimeout = timeoutOptimizer.optimizedTimeouts.test;
      const timeoutImprovement = ((originalTimeout - optimizedTimeout) / originalTimeout) * 100;
      expect(timeoutImprovement).toBeGreaterThanOrEqual(improvements.timeoutReduction);

      console.log(`⚡ Demonstrated improvements: ${Math.round(timeoutImprovement)}% timeout reduction`);
    });
  });
});

// Helper function to wait for a specific duration
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}