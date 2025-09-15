/**
 * KGEN Performance Optimization Suite
 *
 * Main entry point for all performance optimization tools and benchmarks
 */

export { default as PerformanceBenchmarker } from './performance-benchmarker.js';
export { default as TimeoutOptimizer } from './timeout-optimizer.js';
export { default as FileSystemOptimizer, createFileSystemTestUtils } from './file-system-optimizer.js';
export { default as GitBenchmark } from './git-benchmark.js';
export { default as MemoryLeakDetector } from './memory-leak-detector.js';
export { default as CICDPerformanceMonitor } from './ci-cd-monitor.js';

/**
 * Run complete performance optimization suite
 */
export async function runCompletePerformanceOptimization(options = {}) {
  console.log('🚀 Starting complete KGEN performance optimization suite...');

  const results = {
    timestamp: Date.now(),
    optimization: {},
    benchmarks: {},
    recommendations: []
  };

  try {
    // 1. Initialize all optimizers
    const benchmarker = new (await import('./performance-benchmarker.js')).default();
    const timeoutOptimizer = new (await import('./timeout-optimizer.js')).default();
    const fileSystemOptimizer = new (await import('./file-system-optimizer.js')).default();
    const gitBenchmark = new (await import('./git-benchmark.js')).default();
    const memoryDetector = new (await import('./memory-leak-detector.js')).default();
    const cicdMonitor = new (await import('./ci-cd-monitor.js')).default();

    // 2. Initialize file system optimizer
    await fileSystemOptimizer.initialize();
    await cicdMonitor.initialize();

    console.log('✅ All performance components initialized');

    // 3. Run comprehensive benchmarks
    console.log('📊 Running comprehensive benchmarks...');
    results.benchmarks = await benchmarker.runComprehensiveBenchmarks();

    // 4. Apply timeout optimizations
    console.log('⚡ Applying timeout optimizations...');
    results.optimization.timeouts = await timeoutOptimizer.applyOptimizations();

    // 5. Run git benchmarks
    console.log('🔧 Running git benchmarks...');
    results.benchmarks.git = await gitBenchmark.runGitBenchmarks();

    // 6. Test memory leak detection
    console.log('🧠 Testing memory leak detection...');
    memoryDetector.startMonitoring({ interval: 1000 });

    // Simulate some work
    await new Promise(resolve => setTimeout(resolve, 5000));

    results.benchmarks.memory = memoryDetector.stopMonitoring();

    // 7. Collect infrastructure metrics
    console.log('💻 Collecting infrastructure metrics...');
    results.benchmarks.infrastructure = await cicdMonitor.collectInfrastructureMetrics();

    // 8. Generate comprehensive recommendations
    results.recommendations = [
      ...results.benchmarks.optimizations || [],
      ...results.benchmarks.git?.optimizations || [],
      ...cicdMonitor.generateOptimizationRecommendations()
    ];

    // 9. Cleanup
    await fileSystemOptimizer.shutdown();

    console.log('✅ Complete performance optimization suite completed');

    return results;

  } catch (error) {
    console.error('❌ Performance optimization suite failed:', error);
    results.error = error.message;
    return results;
  }
}

/**
 * Quick performance check for CI/CD pipelines
 */
export async function quickPerformanceCheck() {
  console.log('⚡ Running quick performance check...');

  const timeoutOptimizer = new (await import('./timeout-optimizer.js')).default();
  const cicdMonitor = new (await import('./ci-cd-monitor.js')).default();

  await cicdMonitor.initialize();

  const results = {
    timestamp: Date.now(),
    checks: {}
  };

  // Check if optimized timeouts are being used
  const vitestConfig = timeoutOptimizer.generateOptimizedVitestConfig();
  results.checks.timeoutOptimization = {
    status: vitestConfig.test.testTimeout < 30000 ? 'optimized' : 'needs_optimization',
    currentTimeout: vitestConfig.test.testTimeout,
    recommendation: vitestConfig.test.testTimeout >= 30000 ? 'Apply timeout optimizations' : 'Timeouts are optimized'
  };

  // Check memory usage
  const infraMetrics = await cicdMonitor.collectInfrastructureMetrics();
  results.checks.memoryUsage = {
    status: infraMetrics.memory.usagePercent < 80 ? 'good' : 'warning',
    usage: infraMetrics.memory.usagePercent,
    recommendation: infraMetrics.memory.usagePercent >= 80 ? 'Monitor memory usage closely' : 'Memory usage is normal'
  };

  // Quick git status check
  try {
    const start = Date.now();
    const { execSync } = await import('child_process');
    execSync('git status --porcelain', { encoding: 'utf8', timeout: 5000 });
    const gitTime = Date.now() - start;

    results.checks.gitPerformance = {
      status: gitTime < 1000 ? 'good' : 'warning',
      time: gitTime,
      recommendation: gitTime >= 1000 ? 'Consider optimizing git operations' : 'Git performance is good'
    };
  } catch (error) {
    results.checks.gitPerformance = {
      status: 'error',
      error: error.message,
      recommendation: 'Git operations may need optimization'
    };
  }

  console.log(`✅ Quick performance check completed: ${Object.keys(results.checks).length} checks`);

  return results;
}

/**
 * Generate performance optimization script for package.json
 */
export function generatePerformanceScripts() {
  return {
    "perf:benchmark": "node -e \"import('./tests/performance/index.js').then(m => m.runCompletePerformanceOptimization())\"",
    "perf:quick": "node -e \"import('./tests/performance/index.js').then(m => m.quickPerformanceCheck())\"",
    "perf:memory": "node --expose-gc -e \"import('./tests/performance/memory-leak-detector.js').then(({ default: M }) => { const m = M.createTestMonitor(); m.beforeAll(); setTimeout(() => m.afterAll(), 10000); })\"",
    "perf:git": "node -e \"import('./tests/performance/git-benchmark.js').then(({ default: G }) => new G().runGitBenchmarks())\"",
    "perf:optimize": "node -e \"import('./tests/performance/timeout-optimizer.js').then(({ default: T }) => new T().applyOptimizations())\"",
    "test:optimized": "vitest run --config=vitest.optimized.config.js",
    "test:performance": "vitest run tests/performance/performance-integration.test.js"
  };
}

/**
 * Create performance monitoring configuration for different environments
 */
export function createPerformanceConfig(environment = 'development') {
  const configs = {
    development: {
      timeout: {
        test: 15000,
        hook: 5000,
        teardown: 5000
      },
      memory: {
        threshold: 100 * 1024 * 1024, // 100MB
        interval: 1000
      },
      fileSystem: {
        cleanupInterval: 5000,
        batchSize: 50
      }
    },
    ci: {
      timeout: {
        test: 30000,
        hook: 10000,
        teardown: 10000
      },
      memory: {
        threshold: 512 * 1024 * 1024, // 512MB
        interval: 2000
      },
      fileSystem: {
        cleanupInterval: 10000,
        batchSize: 100
      }
    },
    production: {
      timeout: {
        test: 60000,
        hook: 15000,
        teardown: 15000
      },
      memory: {
        threshold: 1024 * 1024 * 1024, // 1GB
        interval: 5000
      },
      fileSystem: {
        cleanupInterval: 30000,
        batchSize: 200
      }
    }
  };

  return configs[environment] || configs.development;
}

/**
 * Performance optimization utilities
 */
export const performanceUtils = {
  /**
   * Format duration in human-readable format
   */
  formatDuration(ms) {
    if (ms < 1000) return `${Math.round(ms)}ms`;
    if (ms < 60000) return `${Math.round(ms / 1000)}s`;
    return `${Math.round(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
  },

  /**
   * Format bytes in human-readable format
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  },

  /**
   * Calculate performance improvement percentage
   */
  calculateImprovement(before, after) {
    if (before === 0) return 0;
    return Math.round(((before - after) / before) * 100);
  },

  /**
   * Check if performance meets threshold
   */
  meetsThreshold(value, threshold, type = 'under') {
    return type === 'under' ? value <= threshold : value >= threshold;
  }
};

// Import all modules for default export
import PerformanceBenchmarker from './performance-benchmarker.js';
import TimeoutOptimizer from './timeout-optimizer.js';
import FileSystemOptimizer, { createFileSystemTestUtils } from './file-system-optimizer.js';
import GitBenchmark from './git-benchmark.js';
import MemoryLeakDetector from './memory-leak-detector.js';
import CICDPerformanceMonitor from './ci-cd-monitor.js';

// Default export with all components
export default {
  PerformanceBenchmarker,
  TimeoutOptimizer,
  FileSystemOptimizer,
  GitBenchmark,
  MemoryLeakDetector,
  CICDPerformanceMonitor,
  runCompletePerformanceOptimization,
  quickPerformanceCheck,
  generatePerformanceScripts,
  createPerformanceConfig,
  performanceUtils,
  createFileSystemTestUtils
};