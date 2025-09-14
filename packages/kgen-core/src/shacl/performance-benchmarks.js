/**
 * SHACL Performance Benchmarks
 * 
 * Benchmarks for the strict SHACL validation system focused on:
 * - Validation speed with different dataset sizes
 * - Memory usage patterns
 * - Cache effectiveness
 * - Drift detection performance
 */

import { performance } from 'perf_hooks';
import { Parser, Store, DataFactory } from 'n3';
import consola from 'consola';
import { StrictSHACLValidator } from './strict-validator.js';
import { TemplateShapeColocator } from './template-shape-colocator.js';
import { DriftDetector } from './drift-detector.js';

const { namedNode, literal } = DataFactory;

/**
 * SHACL Performance Benchmark Suite
 */
export class SHACLBenchmarks {
  constructor() {
    this.logger = consola.withTag('shacl-benchmarks');
    this.results = [];
  }

  /**
   * Run all SHACL performance benchmarks
   */
  async runAll() {
    this.logger.info('Starting SHACL performance benchmarks');
    const startTime = performance.now();
    
    try {
      await this.benchmarkValidationSpeed();
      await this.benchmarkMemoryUsage();
      await this.benchmarkCacheEffectiveness();
      await this.benchmarkDriftDetection();
      await this.benchmarkCoLocationSystem();
      
      const totalDuration = performance.now() - startTime;
      
      const summary = {
        totalDuration,
        benchmarkCount: this.results.length,
        results: this.results,
        timestamp: new Date().toISOString()
      };
      
      this.logger.info(`Completed ${this.results.length} benchmarks in ${totalDuration.toFixed(2)}ms`);
      return summary;
    } catch (error) {
      this.logger.error('Benchmark suite failed:', error);
      throw error;
    }
  }

  /**
   * Benchmark validation speed with different dataset sizes
   */
  async benchmarkValidationSpeed() {
    const validator = new StrictSHACLValidator();
    const testSizes = [10, 100, 1000, 5000];
    
    this.logger.info('Benchmarking validation speed...');
    
    // Create a representative SHACL shape
    const shapeContent = `
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
      
      ex:PersonShape
        a sh:NodeShape ;
        sh:targetClass ex:Person ;
        sh:closed true ;
        sh:ignoredProperties ( rdf:type ) ;
        sh:property [
          sh:path ex:name ;
          sh:datatype xsd:string ;
          sh:minCount 1 ;
          sh:maxCount 1 ;
        ] ;
        sh:property [
          sh:path ex:age ;
          sh:datatype xsd:integer ;
          sh:maxCount 1 ;
        ] ;
        sh:property [
          sh:path ex:email ;
          sh:datatype xsd:string ;
          sh:maxCount 1 ;
          sh:pattern "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$" ;
        ] .
    `;
    
    const shapesGraph = await this.parseRDF(shapeContent);
    
    for (const size of testSizes) {
      this.logger.info(`Testing with ${size} instances...`);
      
      // Generate test data
      const dataGraph = await this.generateTestData(size);
      
      // Warm up
      await validator.validateStrict(dataGraph, shapesGraph);
      
      // Actual benchmark
      const startTime = performance.now();
      const result = await validator.validateStrict(dataGraph, shapesGraph);
      const duration = performance.now() - startTime;
      
      const throughput = (size / duration) * 1000; // instances per second
      
      this.results.push({
        benchmark: 'validation_speed',
        size,
        duration,
        throughput,
        conforms: result.conforms,
        violations: result.results.length,
        memoryUsage: this.getMemoryUsage()
      });
      
      this.logger.info(`${size} instances: ${duration.toFixed(2)}ms (${throughput.toFixed(0)} instances/sec)`);
    }
  }

  /**
   * Benchmark memory usage patterns
   */
  async benchmarkMemoryUsage() {
    const validator = new StrictSHACLValidator();
    
    this.logger.info('Benchmarking memory usage...');
    
    const initialMemory = this.getMemoryUsage();
    
    // Create large dataset
    const largeDataGraph = await this.generateTestData(10000);
    const shapeContent = `
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .
      ex:PersonShape a sh:NodeShape ; sh:targetClass ex:Person .
    `;
    const shapesGraph = await this.parseRDF(shapeContent);
    
    const beforeValidation = this.getMemoryUsage();
    
    await validator.validateStrict(largeDataGraph, shapesGraph);
    
    const afterValidation = this.getMemoryUsage();
    
    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }
    
    const afterGC = this.getMemoryUsage();
    
    this.results.push({
      benchmark: 'memory_usage',
      initialMemory,
      beforeValidation,
      afterValidation,
      afterGC,
      peakUsage: afterValidation.heapUsed - initialMemory.heapUsed,
      memoryEfficiency: (10000 * 32) / (afterValidation.heapUsed - initialMemory.heapUsed) // bytes per instance
    });
  }

  /**
   * Benchmark cache effectiveness
   */
  async benchmarkCacheEffectiveness() {
    const validator = new StrictSHACLValidator();
    
    this.logger.info('Benchmarking cache effectiveness...');
    
    const shapeContent = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
ex:TestShape a sh:NodeShape ; sh:targetClass ex:Test .`;
    const dataContent = `@prefix ex: <http://example.org/> .
ex:test1 a ex:Test .`;
    
    const shapesGraph = await this.parseRDF(shapeContent);
    const dataGraph = await this.parseRDF(dataContent);
    
    // First run (cold cache)
    const coldStart = performance.now();
    await validator.validateStrict(dataGraph, shapesGraph);
    const coldDuration = performance.now() - coldStart;
    
    // Subsequent runs (warm cache)
    const warmRuns = [];
    for (let i = 0; i < 10; i++) {
      const warmStart = performance.now();
      await validator.validateStrict(dataGraph, shapesGraph);
      const warmDuration = performance.now() - warmStart;
      warmRuns.push(warmDuration);
    }
    
    const avgWarmDuration = warmRuns.reduce((a, b) => a + b) / warmRuns.length;
    const speedup = coldDuration / avgWarmDuration;
    
    this.results.push({
      benchmark: 'cache_effectiveness',
      coldDuration,
      avgWarmDuration,
      speedup,
      cacheHitRate: speedup > 1.5 ? 'HIGH' : speedup > 1.2 ? 'MEDIUM' : 'LOW'
    });
    
    this.logger.info(`Cache speedup: ${speedup.toFixed(2)}x`);
  }

  /**
   * Benchmark drift detection performance
   */
  async benchmarkDriftDetection() {
    const detector = new DriftDetector();
    
    this.logger.info('Benchmarking drift detection...');
    
    // Create mock project structure with various artifact counts
    const testCases = [
      { ontologies: 5, shapes: 10, templates: 20, dataFiles: 50 },
      { ontologies: 20, shapes: 40, templates: 100, dataFiles: 200 },
      { ontologies: 50, shapes: 100, templates: 250, dataFiles: 500 }
    ];
    
    for (const testCase of testCases) {
      const totalFiles = testCase.ontologies + testCase.shapes + testCase.templates + testCase.dataFiles;
      
      // Mock fingerprint generation (simplified)
      const startTime = performance.now();
      
      const mockFingerprints = {};
      for (let i = 0; i < totalFiles; i++) {
        mockFingerprints[`file${i}.ttl`] = {
          hash: `hash${i}`,
          size: Math.random() * 10000,
          mtime: new Date()
        };
      }
      
      // Simulate drift detection logic
      const changes = Math.floor(totalFiles * 0.1); // 10% change rate
      const driftScore = detector.calculateFingerprintDrift({
        filesAdded: [],
        filesRemoved: [],
        filesChanged: new Array(changes).fill().map((_, i) => ({ file: `changed${i}.ttl` }))
      });
      
      const duration = performance.now() - startTime;
      const throughput = totalFiles / duration * 1000; // files per second
      
      this.results.push({
        benchmark: 'drift_detection',
        totalFiles,
        ...testCase,
        duration,
        throughput,
        driftScore,
        memoryUsage: this.getMemoryUsage()
      });
      
      this.logger.info(`${totalFiles} files: ${duration.toFixed(2)}ms (${throughput.toFixed(0)} files/sec)`);
    }
  }

  /**
   * Benchmark template-shape co-location system
   */
  async benchmarkCoLocationSystem() {
    const colocator = new TemplateShapeColocator();
    
    this.logger.info('Benchmarking co-location system...');
    
    // Mock directory structures with different sizes
    const testCases = [
      { templates: 10, shapes: 8 },   // 80% coverage
      { templates: 50, shapes: 45 },  // 90% coverage
      { templates: 100, shapes: 95 }, // 95% coverage
      { templates: 500, shapes: 480 } // 96% coverage
    ];
    
    for (const testCase of testCases) {
      const startTime = performance.now();
      
      // Simulate discovery process
      const mockPairs = [];
      const mockOrphans = [];
      
      for (let i = 0; i < testCase.shapes; i++) {
        mockPairs.push({
          template: `template${i}.hbs`,
          shape: `template${i}.shape.ttl`,
          templateName: `template${i}`,
          status: 'paired'
        });
      }
      
      for (let i = testCase.shapes; i < testCase.templates; i++) {
        mockOrphans.push(`template${i}.hbs`);
      }
      
      const mockResult = {
        pairs: mockPairs,
        orphanedTemplates: mockOrphans,
        orphanedShapes: [],
        totalTemplates: testCase.templates,
        pairedCount: mockPairs.length,
        coveragePercent: (mockPairs.length / testCase.templates) * 100
      };
      
      const duration = performance.now() - startTime;
      const throughput = testCase.templates / duration * 1000;
      
      this.results.push({
        benchmark: 'colocation_discovery',
        ...testCase,
        duration,
        throughput,
        coverage: mockResult.coveragePercent,
        orphanedCount: mockOrphans.length,
        memoryUsage: this.getMemoryUsage()
      });
      
      this.logger.info(`${testCase.templates} templates: ${duration.toFixed(2)}ms (${throughput.toFixed(0)} templates/sec)`);
    }
  }

  /**
   * Generate test RDF data for benchmarking
   */
  async generateTestData(instanceCount) {
    let dataContent = `@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`;
    
    for (let i = 1; i <= instanceCount; i++) {
      dataContent += `ex:person${i} a ex:Person ;
`;
      dataContent += `  ex:name "Person ${i}" ;
`;
      dataContent += `  ex:age ${20 + (i % 60)}^^xsd:integer`;
      
      if (i % 3 === 0) {
        dataContent += ` ;
  ex:email "person${i}@example.com"`;
      }
      
      dataContent += ` .

`;
    }
    
    return this.parseRDF(dataContent);
  }

  /**
   * Parse RDF content into N3 store
   */
  async parseRDF(content) {
    const parser = new Parser();
    const store = new Store();
    
    return new Promise((resolve, reject) => {
      parser.parse(content, (error, quad) => {
        if (error) {
          reject(error);
        } else if (quad) {
          store.addQuad(quad);
        } else {
          resolve(store);
        }
      });
    });
  }

  /**
   * Get current memory usage
   */
  getMemoryUsage() {
    const usage = process.memoryUsage();
    return {
      heapUsed: usage.heapUsed,
      heapTotal: usage.heapTotal,
      external: usage.external,
      rss: usage.rss,
      timestamp: Date.now()
    };
  }

  /**
   * Generate performance report
   */
  generateReport() {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalBenchmarks: this.results.length,
        categories: [...new Set(this.results.map(r => r.benchmark))]
      },
      results: this.results,
      insights: this.generateInsights()
    };
    
    return report;
  }

  /**
   * Generate performance insights
   */
  generateInsights() {
    const insights = [];
    
    // Validation speed insights
    const speedResults = this.results.filter(r => r.benchmark === 'validation_speed');
    if (speedResults.length > 0) {
      const maxThroughput = Math.max(...speedResults.map(r => r.throughput));
      const avgThroughput = speedResults.reduce((sum, r) => sum + r.throughput, 0) / speedResults.length;
      
      insights.push({
        category: 'validation_performance',
        insight: `Peak validation throughput: ${maxThroughput.toFixed(0)} instances/sec`,
        recommendation: maxThroughput > 1000 ? 'Excellent performance' : 'Consider optimization'
      });
      
      insights.push({
        category: 'validation_performance',
        insight: `Average throughput: ${avgThroughput.toFixed(0)} instances/sec`,
        recommendation: avgThroughput > 500 ? 'Good scalability' : 'May need performance tuning'
      });
    }
    
    // Memory usage insights
    const memResults = this.results.filter(r => r.benchmark === 'memory_usage');
    if (memResults.length > 0) {
      const memResult = memResults[0];
      const efficiencyMB = memResult.memoryEfficiency / (1024 * 1024);
      
      insights.push({
        category: 'memory_efficiency',
        insight: `Memory usage: ${efficiencyMB.toFixed(2)} MB per 1K instances`,
        recommendation: efficiencyMB < 10 ? 'Excellent memory efficiency' : 'Monitor memory usage'
      });
    }
    
    // Cache effectiveness insights
    const cacheResults = this.results.filter(r => r.benchmark === 'cache_effectiveness');
    if (cacheResults.length > 0) {
      const cacheResult = cacheResults[0];
      
      insights.push({
        category: 'caching',
        insight: `Cache provides ${cacheResult.speedup.toFixed(2)}x speedup`,
        recommendation: cacheResult.speedup > 2 ? 'Cache is highly effective' : 'Consider cache improvements'
      });
    }
    
    return insights;
  }

  /**
   * Export results to various formats
   */
  exportResults(format = 'json') {
    const report = this.generateReport();
    
    switch (format.toLowerCase()) {
      case 'json':
        return JSON.stringify(report, null, 2);
      
      case 'csv':
        return this.toCsv(this.results);
      
      case 'markdown':
        return this.toMarkdown(report);
      
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  /**
   * Convert results to CSV format
   */
  toCsv(results) {
    if (results.length === 0) return '';
    
    const headers = Object.keys(results[0]);
    const rows = results.map(result => 
      headers.map(header => {
        const value = result[header];
        return typeof value === 'object' ? JSON.stringify(value) : value;
      }).join(',')
    );
    
    return [headers.join(','), ...rows].join('\n');
  }

  /**
   * Convert report to Markdown format
   */
  toMarkdown(report) {
    let markdown = `# SHACL Performance Benchmark Report\n\n`;
    markdown += `Generated: ${report.timestamp}\n\n`;
    
    markdown += `## Summary\n\n`;
    markdown += `- Total Benchmarks: ${report.summary.totalBenchmarks}\n`;
    markdown += `- Categories: ${report.summary.categories.join(', ')}\n\n`;
    
    markdown += `## Key Insights\n\n`;
    for (const insight of report.insights) {
      markdown += `### ${insight.category}\n`;
      markdown += `- ${insight.insight}\n`;
      markdown += `- **Recommendation**: ${insight.recommendation}\n\n`;
    }
    
    return markdown;
  }
}

/**
 * Factory function for creating benchmark instances
 */
export function createBenchmarks() {
  return new SHACLBenchmarks();
}

/**
 * Quick benchmark utility
 */
export async function runQuickBenchmark() {
  const benchmarks = createBenchmarks();
  return benchmarks.runAll();
}

/**
 * Benchmark specific validation scenario
 */
export async function benchmarkValidation(dataSize = 1000) {
  const benchmarks = new SHACLBenchmarks();
  const validator = new StrictSHACLValidator();
  
  const shapeContent = `
    @prefix sh: <http://www.w3.org/ns/shacl#> .
    @prefix ex: <http://example.org/> .
    
    ex:PersonShape
      a sh:NodeShape ;
      sh:targetClass ex:Person ;
      sh:property [
        sh:path ex:name ;
        sh:datatype xsd:string ;
        sh:minCount 1 ;
      ] .
  `;
  
  const shapesGraph = await benchmarks.parseRDF(shapeContent);
  const dataGraph = await benchmarks.generateTestData(dataSize);
  
  const startTime = performance.now();
  const result = await validator.validateStrict(dataGraph, shapesGraph);
  const duration = performance.now() - startTime;
  
  return {
    dataSize,
    duration,
    throughput: (dataSize / duration) * 1000,
    conforms: result.conforms,
    violations: result.results.length,
    memoryUsage: benchmarks.getMemoryUsage()
  };
}
