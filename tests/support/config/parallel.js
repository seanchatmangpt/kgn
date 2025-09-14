/**
 * Parallel Test Execution Configuration
 *
 * Configures test execution for optimal performance and resource usage
 * while ensuring test isolation and reliability.
 */

/**
 * Get optimal test configuration based on system resources
 */
export function getParallelTestConfig() {
  const cpuCount = require("os").cpus().length;
  const totalMemory = require("os").totalmem();

  // Calculate optimal worker count (leave some CPU for system)
  const maxWorkers = Math.max(1, Math.min(cpuCount - 1, 8));
  const minWorkers = Math.max(1, Math.floor(maxWorkers / 2));

  // Memory per worker (in bytes)
  const memoryPerWorker = Math.floor(totalMemory * 0.1); // 10% of total memory per worker

  return {
    maxWorkers,
    minWorkers,
    timeout: 30000, // 30 seconds
    retries: 2,
    isolation: "worker",
    resourceLimits: {
      memory: memoryPerWorker,
      cpu: 100, // 100% CPU usage per worker
    },
  };
}

/**
 * Configure vitest worker options
 */
export function configureWorkerOptions() {
  const config = getParallelTestConfig();

  return {
    threads: config.isolation === "thread",
    isolate: config.isolation !== "thread",
    maxThreads: config.maxWorkers,
    minThreads: config.minWorkers,
    timeout: config.timeout,
  };
}

/**
 * Test pool configuration for cucumber tests
 */
export function configureCucumberPool() {
  return {
    // Ensure cucumber tests run in isolated workers
    isolate: true,

    // Share test world between steps in the same scenario
    singleThread: false,

    // Custom pool for cucumber features
    pool: "forks",

    // Resource management
    poolOptions: {
      forks: {
        maxForks: getParallelTestConfig().maxWorkers,
        minForks: getParallelTestConfig().minWorkers,
      },
    },
  };
}

/**
 * Detect optimal concurrency level for system
 */
export function detectOptimalConcurrency() {
  const cpus = require("os").cpus().length;
  const memory = require("os").totalmem();
  const freeMemory = require("os").freemem();

  // Base concurrency on CPU count
  let concurrency = Math.max(1, cpus - 1);

  // Adjust based on available memory (need at least 512MB per worker)
  const memoryLimit = Math.floor(freeMemory / (512 * 1024 * 1024));
  concurrency = Math.min(concurrency, memoryLimit);

  // Cap at reasonable maximum
  concurrency = Math.min(concurrency, 16);

  return concurrency;
}

/**
 * Configure test sharding for large test suites
 */
export function configureTestSharding(totalShards, currentShard) {
  if (currentShard < 1 || currentShard > totalShards) {
    throw new Error("Invalid shard configuration");
  }

  return {
    shard: {
      total: totalShards,
      current: currentShard,
    },
  };
}

/**
 * Resource monitoring for test execution
 */
export class TestResourceMonitor {
  constructor() {
    this.startTime = 0;
    this.startMemory = 0;
    this.intervalId = null;
    this.metrics = [];
  }

  start() {
    this.startTime = Date.now();
    this.startMemory = process.memoryUsage().heapUsed;

    // Monitor every 5 seconds
    this.intervalId = setInterval(() => {
      const memory = process.memoryUsage();
      this.metrics.push({
        timestamp: Date.now(),
        memory: memory.heapUsed,
        cpu: process.cpuUsage().user + process.cpuUsage().system,
      });
    }, 5000);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    const endTime = Date.now();
    const endMemory = process.memoryUsage().heapUsed;

    return {
      duration: endTime - this.startTime,
      memoryDelta: endMemory - this.startMemory,
      peakMemory: Math.max(...this.metrics.map((m) => m.memory)),
      averageMemory:
        this.metrics.reduce((sum, m) => sum + m.memory, 0) /
        this.metrics.length,
      totalCpuTime: this.metrics.reduce((sum, m) => sum + m.cpu, 0),
      samples: this.metrics.length,
    };
  }
}

/**
 * Test execution coordinator for managing parallel execution
 */
export class TestExecutionCoordinator {
  constructor() {
    this.activeWorkers = new Set();
    this.completedTests = new Map();
    this.resourceMonitor = new TestResourceMonitor();
  }

  async startExecution() {
    this.resourceMonitor.start();
    console.log(
      `🚀 Starting parallel test execution with ${
        getParallelTestConfig().maxWorkers
      } workers`
    );
  }

  registerWorker(workerId) {
    this.activeWorkers.add(workerId);
  }

  unregisterWorker(workerId) {
    this.activeWorkers.delete(workerId);
  }

  markTestCompleted(testId, success) {
    this.completedTests.set(testId, success);
  }

  async finishExecution() {
    const report = this.resourceMonitor.stop();

    const totalTests = this.completedTests.size;
    const passedTests = Array.from(this.completedTests.values()).filter(
      Boolean
    ).length;

    console.log(`✅ Test execution completed:`);
    console.log(`   Tests: ${passedTests}/${totalTests} passed`);
    console.log(`   Duration: ${report.duration}ms`);
    console.log(
      `   Peak Memory: ${Math.round(report.peakMemory / 1024 / 1024)}MB`
    );

    return report;
  }

  getExecutionStats() {
    return {
      activeWorkers: this.activeWorkers.size,
      completedTests: this.completedTests.size,
      passedTests: Array.from(this.completedTests.values()).filter(Boolean)
        .length,
    };
  }
}


