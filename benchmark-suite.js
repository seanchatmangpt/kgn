const fs = require('fs').promises;
const path = require('path');
const { performance } = require('perf_hooks');
const crypto = require('crypto');

class BenchmarkSuite {
  constructor() {
    this.results = {};
  }

  async run() {
    console.log('🚀 Starting Comprehensive Performance Benchmark Suite\n');

    await this.runThroughputBenchmark();
    await this.runMemoryBenchmark();
    await this.runConcurrencyBenchmark();
    await this.runLoadTesting();

    this.generateReport();
  }

  async runThroughputBenchmark() {
    console.log('📊 Running Throughput Benchmark...');

    const iterations = 10000;
    const startTime = performance.now();

    for (let i = 0; i < iterations; i++) {
      // Simulate processing work
      const data = JSON.stringify({
        id: i,
        value: Math.random(),
        timestamp: Date.now()
      });

      // Parse back to simulate processing
      JSON.parse(data);
    }

    const endTime = performance.now();
    const duration = (endTime - startTime) / 1000; // seconds
    const throughput = iterations / duration;

    this.results.throughput = {
      operations: iterations,
      duration: duration.toFixed(2),
      throughput: throughput.toFixed(2),
      opsPerSecond: throughput.toFixed(2)
    };

    console.log(`✅ Throughput: ${throughput.toFixed(2)} ops/sec`);
  }

  async runMemoryBenchmark() {
    console.log('🧠 Running Memory Benchmark...');

    const objects = [];
    let memoryStart, memoryEnd;

    // Initial memory
    memoryStart = process.memoryUsage();

    for (let i = 0; i < 50000; i++) {
      objects.push({
        id: i,
        data: new Array(1000).fill(Math.random()),
        metadata: {
          created: Date.now(),
          hash: crypto.randomBytes(16).toString('hex')
        }
      });
    }

    // Peak memory
    const memoryPeak = process.memoryUsage();

    // Clean up half
    objects.splice(0, 25000);

    // Final memory
    memoryEnd = process.memoryUsage();

    this.results.memory = {
      start: Math.round(memoryStart.heapUsed / 1024 / 1024),
      peak: Math.round(memoryPeak.heapUsed / 1024 / 1024),
      end: Math.round(memoryEnd.heapUsed / 1024 / 1024),
      growth: Math.round((memoryPeak.heapUsed - memoryStart.heapUsed) / 1024 / 1024),
      objects: objects.length
    };

    console.log(`✅ Memory: ${this.results.memory.start}MB → ${this.results.memory.peak}MB → ${this.results.memory.end}MB`);
  }

  async runConcurrencyBenchmark() {
    console.log('⚡ Running Concurrency Benchmark...');

    const concurrentTasks = 100;
    const taskIterations = 1000;
    const startTime = performance.now();

    const promises = [];

    for (let i = 0; i < concurrentTasks; i++) {
      promises.push(this.runConcurrentTask(i, taskIterations));
    }

    await Promise.all(promises);
    const endTime = performance.now();

    const duration = (endTime - startTime) / 1000;
    const totalOps = concurrentTasks * taskIterations;
    const throughput = totalOps / duration;

    this.results.concurrency = {
      concurrentTasks,
      totalOps,
      duration: duration.toFixed(2),
      throughput: throughput.toFixed(2)
    };

    console.log(`✅ Concurrency: ${throughput.toFixed(2)} ops/sec with ${concurrentTasks} tasks`);
  }

  async runConcurrentTask(taskId, iterations) {
    for (let i = 0; i < iterations; i++) {
      await new Promise(resolve => setTimeout(resolve, Math.random() * 2));
    }
  }

  async runLoadTesting() {
    console.log('🔥 Running Load Testing...');

    const scenarios = [
      { users: 10, duration: 2000, name: 'Light Load' },
      { users: 50, duration: 2000, name: 'Medium Load' },
      { users: 100, duration: 2000, name: 'Heavy Load' },
      { users: 200, duration: 2000, name: 'Extreme Load' }
    ];

    this.results.loadTesting = [];

    for (const scenario of scenarios) {
      console.log(`📈 ${scenario.name}: ${scenario.users} users for ${scenario.duration}ms`);

      const result = await this.runLoadScenario(scenario);
      this.results.loadTesting.push({
        scenario: scenario.name,
        users: scenario.users,
        ...result
      });
    }
  }

  async runLoadScenario(scenario) {
    const startTime = performance.now();
    let operations = 0;

    const promises = [];

    for (let i = 0; i < scenario.users; i++) {
      promises.push(this.loadWorker(scenario.duration, () => operations++));
    }

    await Promise.all(promises);
    const endTime = performance.now();

    const duration = (endTime - startTime) / 1000;
    const throughput = operations / duration;

    return {
      duration: duration.toFixed(2),
      operations,
      throughput: throughput.toFixed(2)
    };
  }

  async loadWorker(duration, operationCallback) {
    const endTime = performance.now() + duration;

    while (performance.now() < endTime) {
      // Simulate user request
      await new Promise(resolve => setTimeout(resolve, Math.random() * 100));
      operationCallback();
    }
  }

  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        totalMemory: Math.round(require('os').totalmem() / 1024 / 1024),
        cpus: require('os').cpus().length
      },
      benchmarks: this.results,
      summary: {
        totalOperations: (this.results.throughput?.operations || 0) +
                         (this.results.concurrency?.totalOps || 0) +
                         this.results.loadTesting.reduce((sum, test) => sum + test.operations, 0),
        averageThroughput: this.calculateAverageThroughput(),
        peakMemory: this.results.memory?.peak || 0,
        maxConcurrentOps: this.results.concurrency?.throughput || 0
      }
    };

    // Save report
    const reportPath = '/tmp/kgn-benchmark-report.json';
    fs.writeFile(reportPath, JSON.stringify(report, null, 2));

    console.log('\n📊 Benchmark Report Generated:');
    console.log(`📄 Report saved to: ${reportPath}`);
    console.log(`📈 Total operations: ${report.summary.totalOperations}`);
    console.log(`⚡ Average throughput: ${report.summary.averageThroughput.toFixed(2)} ops/sec`);
    console.log(`🧠 Peak memory: ${report.summary.peakMemory} MB`);
    console.log(`🏆 Max concurrent ops: ${report.summary.maxConcurrentOps} ops/sec`);

    return report;
  }

  calculateAverageThroughput() {
    const throughputs = [
      this.results.throughput?.throughput || 0,
      this.results.concurrency?.throughput || 0,
      ...this.results.loadTesting.map(test => test.throughput)
    ];

    return throughputs.reduce((sum, t) => sum + parseFloat(t), 0) / throughputs.length;
  }
}

// Run the benchmark
if (require.main === module) {
  const suite = new BenchmarkSuite();
  suite.run().catch(console.error);
}

module.exports = BenchmarkSuite;