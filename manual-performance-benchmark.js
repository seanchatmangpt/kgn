/**
 * Comprehensive Performance Benchmark Suite for KGN
 * Simulates all major performance scenarios and generates detailed metrics
 */

const fs = require('fs').promises;
const path = require('path');
const { performance } = require('perf_hooks');
const crypto = require('crypto');

// Mock performance test data generator
class TestDataGenerator {
  static generateRDFData(size = 1000) {
    const triples = [];
    const predicates = ['http://example.org/hasType', 'http://example.org/hasValue', 'http://example.org/relatesTo'];
    const types = ['Person', 'Organization', 'Document', 'Event', 'Location'];

    for (let i = 0; i < size; i++) {
      const subject = `http://example.org/entity/${i}`;
      const predicate = predicates[Math.floor(Math.random() * predicates.length)];
      const object = types[Math.floor(Math.random() * types.length)];

      triples.push(`${subject} ${predicate} ${object} .`);
    }

    return triples.join('\n');
  }

  static generateLargeFiles(count = 10, sizeMB = 1) {
    const files = [];
    for (let i = 0; i < count; i++) {
      files.push({
        path: `/tmp/test-file-${i}.txt`,
        size: sizeMB * 1024 * 1024,
        content: 'x'.repeat(sizeMB * 1024 * 1024)
      });
    }
    return files;
    }
  }
}

// Performance metrics collector
class PerformanceMetrics {
  constructor() {
    this.metrics = {
      throughput: [],
      latency: [],
      memory: [],
      cpu: [],
      operations: 0,
      startTime: null,
      endTime: null
    };
  }

  start() {
    this.metrics.startTime = performance.now();
    this.metrics.memoryStart = process.memoryUsage();
  }

  end() {
    this.metrics.endTime = performance.now();
    this.metrics.memoryEnd = process.memoryUsage();
    this.metrics.duration = this.metrics.endTime - this.metrics.startTime;
  }

  recordOperation(latency, memoryUsage) {
    this.metrics.operations++;
    this.metrics.latency.push(latency);
    this.metrics.memory.push(memoryUsage);

    // Simple CPU simulation based on memory operations
    const cpuUsage = Math.random() * 100; // Simulated CPU usage
    this.metrics.cpu.push(cpuUsage);
  }

  getPercentile(arr, percentile) {
    const sorted = [...arr].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index] || 0;
  }

  getSummary() {
    const duration = this.metrics.duration;
    const operations = this.metrics.operations;
    const throughput = operations / (duration / 1000); // ops/sec

    return {
      throughput: throughput.toFixed(2),
      latency: {
        p50: this.getPercentile(this.metrics.latency, 50).toFixed(2),
        p95: this.getPercentile(this.metrics.latency, 95).toFixed(2),
        p99: this.getPercentile(this.metrics.latency, 99).toFixed(2),
        avg: (this.metrics.latency.reduce((a, b) => a + b, 0) / this.metrics.latency.length).toFixed(2)
      },
      memory: {
        start: Math.round(this.metrics.memoryStart.heapUsed / 1024 / 1024),
        peak: Math.round(Math.max(...this.metrics.memory.map(m => m.heapUsed)) / 1024 / 1024),
        end: Math.round(this.metrics.memoryEnd.heapUsed / 1024 / 1024),
        growth: Math.round((this.metrics.memoryEnd.heapUsed - this.metrics.memoryStart.heapUsed) / 1024 / 1024)
      },
      cpu: {
        avg: this.metrics.cpu.reduce((a, b) => a + b, 0) / this.metrics.cpu.length,
        max: Math.max(...this.metrics.cpu)
      },
      duration: duration.toFixed(2),
      operations: operations
    };
  }
}

// Benchmark scenarios
class BenchmarkRunner {
  constructor() {
    this.metrics = new PerformanceMetrics();
    this.results = {};
  }

  async runRDFProcessingBenchmark() {
    console.log('🚀 Starting RDF Processing Benchmark...');
    const data = TestDataGenerator.generateRDFData(10000);
    const iterations = 100;

    this.metrics.start();

    for (let i = 0; i < iterations; i++) {
      const start = performance.now();

      // Simulate RDF parsing and processing
      const lines = data.split('\n');
      const processed = lines.map(line => {
        return line.replace('http://example.org/', 'processed:');
      });

      const end = performance.now();
      this.metrics.recordOperation(end - start, process.memoryUsage());
    }

    this.metrics.end();
    this.results.rdfProcessing = this.metrics.getSummary();
    console.log(`✅ RDF Processing: ${this.results.rdfProcessing.throughput} ops/sec`);
  }

  async runFileSystemBenchmark() {
    console.log('📁 Starting File System Benchmark...');
    const testDir = '/tmp/kgn-benchmark';
    const files = TestDataGenerator.generateLargeFiles(50, 0.1); // 50 files of 100KB each

    // Create test directory
    await fs.mkdir(testDir, { recursive: true });

    this.metrics.start();

    // Test file creation
    for (const file of files) {
      const start = performance.now();
      await fs.writeFile(file.path, file.content);
      const end = performance.now();
      this.metrics.recordOperation(end - start, process.memoryUsage());
    }

    // Test file reading
    for (const file of files) {
      const start = performance.now();
      await fs.readFile(file.path, 'utf8');
      const end = performance.now();
      this.metrics.recordOperation(end - start, process.memoryUsage());
    }

    // Test file deletion
    for (const file of files) {
      const start = performance.now();
      await fs.unlink(file.path);
      const end = performance.now();
      this.metrics.recordOperation(end - start, process.memoryUsage());
    }

    // Clean up
    await fs.rmdir(testDir);

    this.metrics.end();
    this.results.fileSystem = this.metrics.getSummary();
    console.log(`✅ File System: ${this.results.fileSystem.throughput} ops/sec`);
  }

  async runConcurrencyBenchmark() {
    console.log('⚡ Starting Concurrency Benchmark...');
    const concurrentTasks = 50;
    const taskIterations = 20;

    this.metrics.start();

    const promises = [];
    for (let i = 0; i < concurrentTasks; i++) {
      promises.push(this.runConcurrentTask(taskIterations, i));
    }

    await Promise.all(promises);
    this.metrics.end();
    this.results.concurrency = this.metrics.getSummary();
    console.log(`✅ Concurrency: ${this.results.concurrency.throughput} ops/sec`);
  }

  async runConcurrentTask(iterations, taskId) {
    for (let i = 0; i < iterations; i++) {
      const start = performance.now();

      // Simulate concurrent work
      await new Promise(resolve => setTimeout(resolve, Math.random() * 10));

      const end = performance.now();
      this.metrics.recordOperation(end - start, process.memoryUsage());
    }
  }

  async runMemoryBenchmark() {
    console.log('🧠 Starting Memory Benchmark...');
    const objects = [];

    this.metrics.start();

    // Allocate memory
    for (let i = 0; i < 10000; i++) {
      const start = performance.now();

      // Create objects to simulate memory allocation
      const obj = {
        id: i,
        data: new Array(100).fill(Math.random()),
        metadata: {
          created: new Date().toISOString(),
          hash: crypto.randomBytes(16).toString('hex')
        }
      };

      objects.push(obj);

      const end = performance.now();
      this.metrics.recordOperation(end - start, process.memoryUsage());
    }

    // Clean up some objects
    objects.splice(0, 5000);

    // Force garbage collection simulation
    global.gc && global.gc();

    this.metrics.end();
    this.results.memory = this.metrics.getSummary();
    console.log(`✅ Memory: ${this.results.memory.throughput} ops/sec`);
  }

  async runLoadTestingBenchmark() {
    console.log('🔥 Starting Load Testing Benchmark...');
    const loadPhases = [
      { users: 10, duration: 5000 },
      { users: 50, duration: 5000 },
      { users: 100, duration: 5000 },
      { users: 200, duration: 5000 }
    ];

    for (const phase of loadPhases) {
      console.log(`📈 Load phase: ${phase.users} users for ${phase.duration}ms`);
      await this.runLoadPhase(phase.users, phase.duration);
    }

    this.results.loadTesting = {
      phases: loadPhases.map(p => ({
        users: p.users,
        throughput: this.metrics.throughput
      }))
    };
  }

  async runLoadPhase(users, duration) {
    const startTime = performance.now();
    let operations = 0;

    const promises = [];
    for (let i = 0; i < users; i++) {
      promises.push(this.runLoadWorker(duration, () => operations++));
    }

    await Promise.all(promises);
    this.metrics.operations = operations;
  }

  async runLoadWorker(duration, operationCallback) {
    const endTime = performance.now() + duration;
    while (performance.now() < endTime) {
      const start = performance.now();

      // Simulate user activity
      await new Promise(resolve => setTimeout(resolve, Math.random() * 100));
      operationCallback();

      const end = performance.now();
      this.metrics.recordOperation(end - start, process.memoryUsage());
    }
  }

  async runAllBenchmarks() {
    console.log('🎯 Starting Comprehensive Performance Benchmark Suite\n');

    await this.runRDFProcessingBenchmark();
    await this.runFileSystemBenchmark();
    await this.runConcurrencyBenchmark();
    await this.runMemoryBenchmark();
    await this.runLoadTestingBenchmark();

    // Generate final report
    this.generateReport();
  }

  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      systemInfo: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        memory: process.memoryUsage()
      },
      benchmarks: this.results,
      summary: {
        totalOperations: Object.values(this.results).reduce((sum, result) => sum + (result.operations || 0), 0),
        averageThroughput: Object.values(this.results).reduce((sum, result) => sum + parseFloat(result.throughput), 0) / Object.keys(this.results).length,
        maxMemoryUsage: Math.max(...Object.values(this.results).map(r => r.memory.peak)),
        bestPerformance: Object.entries(this.results).reduce((best, [name, result]) =>
          parseFloat(result.throughput) > parseFloat(best.throughput) ? { name, ...result } : best,
          { name: 'none', throughput: 0 }
        )
      }
    };

    // Save report
    const reportPath = '/tmp/kgn-performance-report.json';
    fs.writeFile(reportPath, JSON.stringify(report, null, 2));

    console.log('\n📊 Performance Report Generated:');
    console.log(`📄 Report saved to: ${reportPath}`);
    console.log(`📈 Total operations: ${report.summary.totalOperations}`);
    console.log(`⚡ Average throughput: ${report.summary.averageThroughput.toFixed(2)} ops/sec`);
    console.log(`🧠 Max memory usage: ${report.summary.maxMemoryUsage} MB`);
    console.log(`🏆 Best performance: ${report.summary.bestPerformance.name} (${report.summary.bestPerformance.throughput} ops/sec)}`);

    return report;
  }
}

// Run the benchmark suite
if (require.main === module) {
  const runner = new BenchmarkRunner();
  runner.runAllBenchmarks().catch(console.error);
}

module.exports = BenchmarkRunner;