/**
 * SHACL Mega-Scale Performance Testing Suite (>1M triples)
 *
 * Comprehensive performance testing for SHACL validation with:
 * - 1M+ triple validation
 * - Streaming validation
 * - Parallel processing with integration features
 * - Memory efficiency testing
 * - Integration with injection, inheritance, and generator features
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { performance } from 'node:perf_hooks';
import { SHACLIntegrationValidator } from '../../src/shacl/integration-validator.js';
import type {
  IntegrationValidationOptions,
  IntegrationValidationReport,
  InjectionValidationContext,
  InheritanceValidationContext,
  GeneratorValidationContext
} from '../../src/shacl/integration-validator.js';

// Enhanced test configuration for >1M triples
const MEGA_SCALE_CONFIG = {
  MILLION_TRIPLES: 1000000,
  FIVE_MILLION_TRIPLES: 5000000,
  MAX_VALIDATION_TIME_MS: 60000, // 60 seconds
  MAX_MEMORY_USAGE_MB: 2048, // 2GB
  MIN_THROUGHPUT_TRIPLES_PER_SEC: 50000,
  STREAMING_CHUNK_SIZE: 50000
};

// Test data generators for mega-scale testing
class MegaScaleDataGenerator {
  /**
   * Generate mega-scale RDF dataset with specified number of triples
   */
  static generateMegaScaleRDFDataset(tripleCount: number): string {
    const entitiesPerBatch = 10000;
    const triplesPerEntity = 7; // Adjusted for realistic entity complexity
    const entityCount = Math.floor(tripleCount / triplesPerEntity);
    const batches = Math.ceil(entityCount / entitiesPerBatch);

    let rdfContent = `
      @prefix ex: <http://example.org/> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
      @prefix owl: <http://www.w3.org/2002/07/owl#> .
      @prefix dc: <http://purl.org/dc/terms/> .
    `;

    for (let batch = 0; batch < batches; batch++) {
      const batchStart = batch * entitiesPerBatch;
      const batchEnd = Math.min(batchStart + entitiesPerBatch, entityCount);

      const batchEntities = [];
      for (let i = batchStart; i < batchEnd; i++) {
        batchEntities.push(`
          ex:entity${i} a ex:MegaEntity ;
            ex:id "${i}"^^xsd:long ;
            ex:name "MegaEntity ${i}" ;
            ex:category "category${i % 20}" ;
            ex:value "${(Math.random() * 10000).toFixed(2)}"^^xsd:decimal ;
            ex:active ${i % 2 === 0 ? 'true' : 'false'} ;
            dc:created "${new Date(Date.now() - i * 1000).toISOString()}"^^xsd:dateTime ;
            ex:metadata "Large-scale validation test entity #${i}" .
        `);
      }

      rdfContent += batchEntities.join('');
    }

    return rdfContent;
  }

  /**
   * Generate mega-scale dataset in memory-efficient chunks
   */
  static generateMegaScaleRDFDatasetInChunks(tripleCount: number, chunkSize: number): string {
    const chunks = Math.ceil(tripleCount / chunkSize);
    let combinedData = `
      @prefix ex: <http://example.org/> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
    `;

    for (let chunk = 0; chunk < chunks; chunk++) {
      const chunkTriples = Math.min(chunkSize, tripleCount - (chunk * chunkSize));
      const chunkData = this.generateMegaScaleRDFDataset(chunkTriples);
      combinedData += chunkData.replace(/@prefix[^.]+\.\s*/g, ''); // Remove duplicate prefixes
    }

    return combinedData;
  }

  /**
   * Generate injection content for mega-scale testing
   */
  static generateInjectionContent(tripleCount: number): string {
    const entityCount = Math.floor(tripleCount / 5); // 5 triples per entity

    return Array.from({ length: entityCount }, (_, i) => `
      ex:injectedEntity${i} a ex:InjectedEntity ;
        ex:injectionId "${i}"^^xsd:long ;
        ex:injectionName "Injected Entity ${i}" ;
        ex:injectionValue "${Math.random() * 1000}"^^xsd:decimal ;
        ex:injectionTimestamp "${new Date().toISOString()}"^^xsd:dateTime ;
        ex:injectionActive true .
    `).join('');
  }

  /**
   * Generate mega-scale dataset with intentional violations
   */
  static generateMegaScaleDatasetWithViolations(tripleCount: number, violationRate: number): string {
    const validTriples = Math.floor(tripleCount * (1 - violationRate));
    const violationTriples = tripleCount - validTriples;

    // Generate valid data
    let data = this.generateMegaScaleRDFDataset(validTriples);

    // Add entities with violations
    const violationEntities = Array.from({ length: Math.floor(violationTriples / 5) }, (_, i) => `
      ex:violationEntity${i} a ex:MegaEntity ;
        ex:id "invalid-id" ; # Should be xsd:long
        ex:name "" ; # Empty string violates minLength
        ex:category "invalid-category-that-is-not-in-enumeration" ;
        ex:value "-999.99"^^xsd:decimal ; # Negative value violates constraint
        ex:active "not-a-boolean" . # Invalid datatype
    `);

    data += violationEntities.join('');
    return data;
  }

  /**
   * Generate complex SHACL shapes for mega-scale testing
   */
  static generateMegaScaleSHACLShapes(): string {
    return `
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

      ex:MegaEntityShape a sh:NodeShape ;
        rdfs:label "Mega Entity Shape" ;
        rdfs:comment "Complex shape for mega-scale performance testing" ;
        sh:targetClass ex:MegaEntity ;

        # ID constraints
        sh:property [
          sh:path ex:id ;
          sh:name "entity ID" ;
          sh:minCount 1 ;
          sh:maxCount 1 ;
          sh:datatype xsd:long ;
          sh:minInclusive 0 ;
          sh:message "ID must be non-negative long integer" ;
        ] ;

        # Name constraints
        sh:property [
          sh:path ex:name ;
          sh:name "entity name" ;
          sh:minCount 1 ;
          sh:maxCount 1 ;
          sh:datatype xsd:string ;
          sh:minLength 3 ;
          sh:maxLength 100 ;
          sh:pattern "^MegaEntity [0-9]+$" ;
          sh:message "Name must follow pattern 'MegaEntity {number}'" ;
        ] ;

        # Category enumeration
        sh:property [
          sh:path ex:category ;
          sh:name "category" ;
          sh:minCount 1 ;
          sh:maxCount 1 ;
          sh:datatype xsd:string ;
          sh:in ( "category0" "category1" "category2" "category3" "category4"
                  "category5" "category6" "category7" "category8" "category9"
                  "category10" "category11" "category12" "category13" "category14"
                  "category15" "category16" "category17" "category18" "category19" ) ;
          sh:message "Category must be one of the valid 20 categories" ;
        ] ;

        # Value constraints
        sh:property [
          sh:path ex:value ;
          sh:name "entity value" ;
          sh:minCount 1 ;
          sh:maxCount 1 ;
          sh:datatype xsd:decimal ;
          sh:minInclusive 0.0 ;
          sh:maxInclusive 10000.0 ;
          sh:message "Value must be between 0 and 10,000" ;
        ] ;

        # Boolean constraint
        sh:property [
          sh:path ex:active ;
          sh:name "active status" ;
          sh:minCount 1 ;
          sh:maxCount 1 ;
          sh:datatype xsd:boolean ;
          sh:message "Active status is required" ;
        ] ;

        # Metadata validation
        sh:property [
          sh:path ex:metadata ;
          sh:name "metadata" ;
          sh:maxCount 1 ;
          sh:datatype xsd:string ;
          sh:minLength 10 ;
          sh:message "Metadata must be at least 10 characters if present" ;
        ] ;

        # Performance-intensive SPARQL constraint
        sh:sparql [
          sh:message "Entity ID should match entity number in name" ;
          sh:severity sh:Warning ;
          sh:select '''
            PREFIX ex: <http://example.org/>
            PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
            SELECT $this ?id ?name
            WHERE {
              $this ex:id ?id .
              $this ex:name ?name .
              FILTER(!REGEX(?name, CONCAT("MegaEntity ", STR(?id))))
            }
          ''' ;
        ] .

      # Injection entity shape
      ex:InjectedEntityShape a sh:NodeShape ;
        rdfs:label "Injected Entity Shape" ;
        sh:targetClass ex:InjectedEntity ;

        sh:property [
          sh:path ex:injectionId ;
          sh:minCount 1 ;
          sh:datatype xsd:long ;
          sh:minInclusive 0 ;
        ] ;

        sh:property [
          sh:path ex:injectionName ;
          sh:minCount 1 ;
          sh:datatype xsd:string ;
          sh:pattern "^Injected Entity [0-9]+$" ;
        ] ;

        sh:property [
          sh:path ex:injectionActive ;
          sh:minCount 1 ;
          sh:datatype xsd:boolean ;
          sh:hasValue true ;
        ] .
    `;
  }
}

describe('SHACL Mega-Scale Performance Testing Suite (>1M triples)', () => {
  let integrationValidator: SHACLIntegrationValidator;

  beforeEach(async () => {
    // Configure for mega-scale validation with integration features
    integrationValidator = new SHACLIntegrationValidator({
      timeout: 120000, // 2 minutes for mega-scale
      maxTriples: 10000000, // 10M triples limit
      enableStreamingValidation: true,
      parallelValidation: true,
      chunkSize: MEGA_SCALE_CONFIG.STREAMING_CHUNK_SIZE,
      maxConcurrency: 8,
      validationMode: 'strict',
      includeDetails: false, // Optimize for performance
      includeTrace: false
    });

    await integrationValidator.initialize();
  });

  afterEach(async () => {
    // Clean up validator resources
    integrationValidator.removeAllListeners();

    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }
  });

  describe('1M+ Triple Validation Performance', () => {
    it('should validate 1M triples within performance targets', async () => {
      const tripleCount = MEGA_SCALE_CONFIG.MILLION_TRIPLES;

      // Generate mega-scale test data efficiently
      const megaData = MegaScaleDataGenerator.generateMegaScaleRDFDataset(tripleCount);

      const startTime = performance.now();
      const memoryBefore = process.memoryUsage();

      const report = await integrationValidator.validateLargeDataset(megaData, {
        expectedTripleCount: tripleCount,
        maxValidationTime: MEGA_SCALE_CONFIG.MAX_VALIDATION_TIME_MS,
        maxMemoryUsage: MEGA_SCALE_CONFIG.MAX_MEMORY_USAGE_MB * 1024 * 1024
      });

      const endTime = performance.now();
      const memoryAfter = process.memoryUsage();

      const validationTime = endTime - startTime;
      const memoryUsed = memoryAfter.heapUsed - memoryBefore.heapUsed;
      const throughput = tripleCount / (validationTime / 1000);

      console.log(`\n🚀 Mega-Scale Validation Results (1M triples):`);
      console.log(`  ⏱️  Validation time: ${(validationTime / 1000).toFixed(1)}s`);
      console.log(`  📈 Throughput: ${throughput.toFixed(0)} triples/sec`);
      console.log(`  💾 Memory used: ${(memoryUsed / 1024 / 1024).toFixed(1)}MB`);
      console.log(`  ✅ Conforms: ${report.conforms}`);
      console.log(`  🌊 Streaming used: ${report.integration.performanceValidation?.streamingUsed}`);

      // Performance assertions for 1M triples
      expect(validationTime).toBeLessThan(MEGA_SCALE_CONFIG.MAX_VALIDATION_TIME_MS);
      expect(throughput).toBeGreaterThan(MEGA_SCALE_CONFIG.MIN_THROUGHPUT_TRIPLES_PER_SEC);
      expect(memoryUsed).toBeLessThan(MEGA_SCALE_CONFIG.MAX_MEMORY_USAGE_MB * 1024 * 1024);
      expect(report.conforms).toBe(true);
      expect(report.integration.performanceValidation?.streamingUsed).toBe(true);
    }, 180000); // 3 minute test timeout

    it('should handle 5M triples with streaming validation', async () => {
      const tripleCount = MEGA_SCALE_CONFIG.FIVE_MILLION_TRIPLES;

      // Generate 5M triple dataset in chunks for memory efficiency
      const megaData = MegaScaleDataGenerator.generateMegaScaleRDFDatasetInChunks(
        tripleCount,
        500000 // 500K per chunk
      );

      const startTime = performance.now();
      const memoryBefore = process.memoryUsage();

      const report = await integrationValidator.validateLargeDataset(megaData, {
        expectedTripleCount: tripleCount,
        maxValidationTime: 300000, // 5 minutes
        maxMemoryUsage: 4096 * 1024 * 1024 // 4GB
      });

      const endTime = performance.now();
      const memoryAfter = process.memoryUsage();

      const validationTime = endTime - startTime;
      const memoryUsed = memoryAfter.heapUsed - memoryBefore.heapUsed;
      const throughput = tripleCount / (validationTime / 1000);

      console.log(`\n🚀 Mega-Scale Validation Results (5M triples):`);
      console.log(`  ⏱️  Validation time: ${(validationTime / 1000 / 60).toFixed(1)} min`);
      console.log(`  📈 Throughput: ${throughput.toFixed(0)} triples/sec`);
      console.log(`  💾 Memory used: ${(memoryUsed / 1024 / 1024).toFixed(1)}MB`);
      console.log(`  🌊 Streaming used: ${report.integration.performanceValidation?.streamingUsed}`);

      // Performance assertions for 5M triples
      expect(validationTime).toBeLessThan(300000); // < 5 minutes
      expect(throughput).toBeGreaterThan(16666); // > 16.6k triples/sec
      expect(memoryUsed).toBeLessThan(4096 * 1024 * 1024); // < 4GB
      expect(report.conforms).toBe(true);
    }, 400000); // 6.5 minute test timeout

    it('should maintain performance with mega-scale violation detection', async () => {
      const tripleCount = MEGA_SCALE_CONFIG.MILLION_TRIPLES;
      const violationRate = 0.05; // 5% violations

      // Generate dataset with intentional violations
      const violationData = MegaScaleDataGenerator.generateMegaScaleDatasetWithViolations(
        tripleCount,
        violationRate
      );

      const startTime = performance.now();

      const report = await integrationValidator.validateLargeDataset(violationData, {
        expectedTripleCount: tripleCount,
        maxValidationTime: 90000 // 90 seconds (allows more time for violation processing)
      });

      const endTime = performance.now();
      const validationTime = endTime - startTime;
      const throughput = tripleCount / (validationTime / 1000);

      console.log(`\n🔍 Mega-Scale Violation Detection:`);
      console.log(`  📊 Total triples: ${tripleCount.toLocaleString()}`);
      console.log(`  ⚠️  Expected violations: ${Math.floor(tripleCount * violationRate).toLocaleString()}`);
      console.log(`  🚨 Actual violations: ${report.violations.length.toLocaleString()}`);
      console.log(`  ⏱️  Validation time: ${(validationTime / 1000).toFixed(1)}s`);
      console.log(`  📈 Throughput: ${throughput.toFixed(0)} triples/sec`);

      expect(validationTime).toBeLessThan(90000); // < 90 seconds
      expect(throughput).toBeGreaterThan(11111); // > 11.1k triples/sec (1M in 90s)
      expect(report.conforms).toBe(false);
      expect(report.violations.length).toBeGreaterThan(0);
      expect(report.violations.length).toBeLessThan(tripleCount * violationRate * 1.5); // Within bounds
    }, 120000);
  });

  describe('Mega-Scale Integration Feature Testing', () => {
    it('should validate mega-scale injection operations', async () => {
      const baseTriples = 500000;
      const injectionTriples = 100000;

      // Generate base dataset
      const baseData = MegaScaleDataGenerator.generateMegaScaleRDFDataset(baseTriples);

      // Generate injection data with context
      const injectionContent = MegaScaleDataGenerator.generateInjectionContent(injectionTriples);

      const injectionContext: InjectionValidationContext = {
        operationId: 'mega-scale-injection-001',
        targetFile: 'large-dataset.ttl',
        injectionMode: 'append',
        contentToInject: injectionContent,
        preserveFormatting: true,
        isAtomic: true
      };

      const startTime = performance.now();

      const report = await integrationValidator.validateInjectionOperation(injectionContext, baseData);

      const endTime = performance.now();
      const validationTime = endTime - startTime;

      console.log(`\n💉 Mega-Scale Injection Validation:`);
      console.log(`  📊 Base triples: ${baseTriples.toLocaleString()}`);
      console.log(`  ➕ Injection triples: ${injectionTriples.toLocaleString()}`);
      console.log(`  ⏱️  Validation time: ${(validationTime / 1000).toFixed(1)}s`);
      console.log(`  ✅ Conforms: ${report.conforms}`);
      console.log(`  ⚛️  Atomic: ${report.integration.injectionValidation?.atomicOperations === 1}`);

      expect(validationTime).toBeLessThan(30000); // < 30 seconds
      expect(report.conforms).toBe(true);
      expect(report.integration.injectionValidation?.targetsValidated).toBe(1);
      expect(report.integration.injectionValidation?.atomicOperations).toBe(1);
    }, 60000);

    it('should validate mega-scale template inheritance chains', async () => {
      const inheritanceContext: InheritanceValidationContext = {
        templateName: 'mega-scale-template.njk',
        parentTemplate: 'base-mega-template.njk',
        inheritanceDepth: 3,
        blocks: [
          { name: 'header', overridesParent: true, callsSuper: false },
          { name: 'content', overridesParent: true, callsSuper: true },
          { name: 'footer', overridesParent: false, callsSuper: false },
          { name: 'navigation', overridesParent: true, callsSuper: true },
          { name: 'sidebar', overridesParent: false, callsSuper: false }
        ],
        variables: Array.from({ length: 1000 }, (_, i) => ({
          name: `megaVar${i}`,
          type: 'string',
          required: i % 10 === 0,
          scope: (['global', 'inherited', 'local', 'block'] as const)[i % 4]
        }))
      };

      const startTime = performance.now();

      const report = await integrationValidator.validateTemplateInheritance(inheritanceContext);

      const endTime = performance.now();
      const validationTime = endTime - startTime;

      console.log(`\n🧬 Mega-Scale Template Inheritance Validation:`);
      console.log(`  🔤 Template variables: ${inheritanceContext.variables.length.toLocaleString()}`);
      console.log(`  🏗️  Inheritance depth: ${inheritanceContext.inheritanceDepth}`);
      console.log(`  📦 Blocks: ${inheritanceContext.blocks.length}`);
      console.log(`  ⏱️  Validation time: ${validationTime.toFixed(2)}ms`);
      console.log(`  ✅ Conforms: ${report.conforms}`);

      expect(validationTime).toBeLessThan(5000); // < 5 seconds
      expect(report.conforms).toBe(true);
      expect(report.integration.inheritanceValidation?.chainsValidated).toBe(1);
      expect(report.integration.inheritanceValidation?.blockOverridesValidated).toBe(5);
    });

    it('should handle mega-scale generator validation', async () => {
      const generatorContext: GeneratorValidationContext = {
        generatorName: 'mega-scale-generator',
        templates: Array.from({ length: 100 }, (_, i) => ({
          path: `templates/mega-template-${i}.njk`,
          outputPattern: `output/mega-${i}/{{name}}.ts`
        })),
        variables: Array.from({ length: 500 }, (_, i) => ({
          name: `genVar${i}`,
          type: (['string', 'number', 'boolean', 'array', 'object'] as const)[i % 5],
          required: i % 5 === 0,
          validation: i % 10 === 0 ? '^[A-Z][a-z]+$' : undefined
        })),
        targetOntologies: [
          'http://schema.org/',
          'http://www.w3.org/2002/07/owl#',
          'http://www.w3.org/2004/02/skos/core#',
          'http://purl.org/dc/terms/',
          'http://xmlns.com/foaf/0.1/'
        ]
      };

      const startTime = performance.now();

      const report = await integrationValidator.validateGeneratorConfig(generatorContext);

      const endTime = performance.now();
      const validationTime = endTime - startTime;

      console.log(`\n⚙️ Mega-Scale Generator Validation:`);
      console.log(`  📄 Templates: ${generatorContext.templates.length}`);
      console.log(`  🔤 Variables: ${generatorContext.variables.length}`);
      console.log(`  🌐 Target ontologies: ${generatorContext.targetOntologies.length}`);
      console.log(`  ⏱️  Validation time: ${validationTime.toFixed(2)}ms`);
      console.log(`  ✅ Conforms: ${report.conforms}`);

      expect(validationTime).toBeLessThan(10000); // < 10 seconds
      expect(report.conforms).toBe(true);
      expect(report.integration.generatorValidation?.generatorsValidated).toBe(1);
      expect(report.integration.generatorValidation?.templatesValidated).toBe(100);
      expect(report.integration.generatorValidation?.variablesValidated).toBe(500);
    });
  });

  describe('Mega-Scale Memory Efficiency', () => {
    it('should demonstrate memory efficiency with streaming validation', async () => {
      const tripleCount = 2000000; // 2M triples

      // Configure for maximum memory efficiency
      const streamingValidator = new SHACLIntegrationValidator({
        enableStreamingValidation: true,
        chunkSize: MEGA_SCALE_CONFIG.STREAMING_CHUNK_SIZE,
        parallelValidation: true,
        maxConcurrency: 4,
        validationMode: 'soft', // Allow warnings for better performance analysis
        timeout: 180000
      });

      await streamingValidator.initialize();

      const testData = MegaScaleDataGenerator.generateMegaScaleRDFDataset(tripleCount);

      // Monitor memory usage during validation
      const memoryReadings: number[] = [];
      const interval = setInterval(() => {
        memoryReadings.push(process.memoryUsage().heapUsed);
      }, 1000); // Sample every second

      const startTime = performance.now();
      const memoryBefore = process.memoryUsage();

      const report = await streamingValidator.validateLargeDataset(testData, {
        expectedTripleCount: tripleCount,
        maxMemoryUsage: 1024 * 1024 * 1024 // 1GB limit
      });

      const endTime = performance.now();
      const memoryAfter = process.memoryUsage();

      clearInterval(interval);

      const validationTime = endTime - startTime;
      const memoryUsed = memoryAfter.heapUsed - memoryBefore.heapUsed;
      const maxMemory = Math.max(...memoryReadings);
      const minMemory = Math.min(...memoryReadings);
      const memoryVariance = maxMemory - minMemory;

      console.log(`\n💾 Mega-Scale Memory Efficiency Test (2M triples):`);
      console.log(`  ⏱️  Validation time: ${(validationTime / 1000).toFixed(1)}s`);
      console.log(`  📊 Memory used: ${(memoryUsed / 1024 / 1024).toFixed(1)}MB`);
      console.log(`  📈 Peak memory: ${(maxMemory / 1024 / 1024).toFixed(1)}MB`);
      console.log(`  📉 Memory variance: ${(memoryVariance / 1024 / 1024).toFixed(1)}MB`);
      console.log(`  🌊 Streaming efficiency: ${report.integration.performanceValidation?.streamingUsed}`);

      expect(validationTime).toBeLessThan(180000); // < 3 minutes
      expect(memoryUsed).toBeLessThan(1024 * 1024 * 1024); // < 1GB
      expect(memoryVariance).toBeLessThan(512 * 1024 * 1024); // < 512MB variance
      expect(report.conforms).toBe(true);
    }, 240000); // 4 minute timeout

    it('should not have memory leaks with repeated mega-scale validations', async () => {
      const tripleCount = 100000; // 100K per iteration
      const iterations = 5;

      const initialMemory = process.memoryUsage().heapUsed;
      const memoryReadings: number[] = [];

      for (let i = 0; i < iterations; i++) {
        console.log(`  🔄 Mega-scale iteration ${i + 1}/${iterations}...`);

        const testData = MegaScaleDataGenerator.generateMegaScaleRDFDataset(tripleCount);

        const report = await integrationValidator.validateLargeDataset(testData, {
          expectedTripleCount: tripleCount
        });

        expect(report.conforms).toBe(true);

        // Force garbage collection
        if (global.gc) {
          global.gc();
        }

        memoryReadings.push(process.memoryUsage().heapUsed);
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = (finalMemory - initialMemory) / 1024 / 1024;
      const maxMemoryIncrease = Math.max(...memoryReadings.map(reading =>
        (reading - initialMemory) / 1024 / 1024
      ));

      console.log(`\n🔍 Memory Leak Detection (${iterations} × ${tripleCount.toLocaleString()} triples):`);
      console.log(`  📊 Final memory increase: ${memoryIncrease.toFixed(1)}MB`);
      console.log(`  📈 Peak memory increase: ${maxMemoryIncrease.toFixed(1)}MB`);

      // Should not leak more than 100MB after multiple mega-scale validations
      expect(memoryIncrease).toBeLessThan(100);
      expect(maxMemoryIncrease).toBeLessThan(200);
    }, 300000); // 5 minute timeout
  });

  describe('Mega-Scale Performance Benchmarks', () => {
    it('should achieve throughput benchmarks across different scales', async () => {
      const testConfigs = [
        { name: '100K', size: 100000, minThroughput: 100000, maxTime: 5000 },
        { name: '500K', size: 500000, minThroughput: 75000, maxTime: 15000 },
        { name: '1M', size: 1000000, minThroughput: 50000, maxTime: 30000 },
        { name: '2M', size: 2000000, minThroughput: 40000, maxTime: 60000 }
      ];

      const results: Array<{
        name: string;
        size: number;
        time: number;
        throughput: number;
        memoryMB: number;
      }> = [];

      console.log(`\n📊 Mega-Scale Throughput Benchmark Suite:`);

      for (const config of testConfigs) {
        console.log(`  🚀 Testing ${config.name} triples...`);

        const testData = MegaScaleDataGenerator.generateMegaScaleRDFDataset(config.size);

        const startTime = performance.now();
        const memoryBefore = process.memoryUsage();

        const report = await integrationValidator.validateLargeDataset(testData, {
          expectedTripleCount: config.size,
          maxValidationTime: config.maxTime
        });

        const endTime = performance.now();
        const memoryAfter = process.memoryUsage();

        const validationTime = endTime - startTime;
        const memoryUsed = (memoryAfter.heapUsed - memoryBefore.heapUsed) / 1024 / 1024;
        const throughput = config.size / (validationTime / 1000);

        results.push({
          name: config.name,
          size: config.size,
          time: validationTime,
          throughput,
          memoryMB: memoryUsed
        });

        console.log(`    ✅ ${config.name}: ${throughput.toFixed(0)} triples/sec, ${(validationTime/1000).toFixed(1)}s, ${memoryUsed.toFixed(1)}MB`);

        expect(report.conforms).toBe(true);
        expect(validationTime).toBeLessThan(config.maxTime);
        expect(throughput).toBeGreaterThan(config.minThroughput);
      }

      console.log(`\n📈 Benchmark Summary:`);
      results.forEach(r => {
        console.log(`    ${r.name}: ${r.throughput.toFixed(0)} triples/sec`);
      });

      // Verify throughput doesn't degrade too much with scale
      const throughputRatio = results[3].throughput / results[0].throughput;
      expect(throughputRatio).toBeGreaterThan(0.3); // Should maintain at least 30% of small-scale throughput
    }, 600000); // 10 minute timeout for full benchmark suite

    it('should demonstrate scalability with parallel processing', async () => {
      const tripleCount = 1000000;
      const concurrencyLevels = [1, 2, 4, 8];

      console.log(`\n⚡ Parallel Processing Scalability Test (${tripleCount.toLocaleString()} triples):`);

      const results: Array<{
        concurrency: number;
        time: number;
        speedup: number;
      }> = [];

      let baselineTime = 0;

      for (const concurrency of concurrencyLevels) {
        const parallelValidator = new SHACLIntegrationValidator({
          parallelValidation: concurrency > 1,
          maxConcurrency: concurrency,
          enableStreamingValidation: true,
          chunkSize: MEGA_SCALE_CONFIG.STREAMING_CHUNK_SIZE,
          timeout: 180000
        });

        await parallelValidator.initialize();

        const testData = MegaScaleDataGenerator.generateMegaScaleRDFDataset(tripleCount);

        const startTime = performance.now();
        const report = await parallelValidator.validateLargeDataset(testData);
        const endTime = performance.now();

        const validationTime = endTime - startTime;

        if (concurrency === 1) {
          baselineTime = validationTime;
        }

        const speedup = baselineTime / validationTime;

        results.push({
          concurrency,
          time: validationTime,
          speedup
        });

        console.log(`    ${concurrency} cores: ${(validationTime/1000).toFixed(1)}s, ${speedup.toFixed(2)}x speedup`);

        expect(report.conforms).toBe(true);
      }

      // Verify we get some benefit from parallelization
      const maxSpeedup = Math.max(...results.map(r => r.speedup));
      expect(maxSpeedup).toBeGreaterThan(1.2); // At least 20% improvement with parallelization
    }, 480000); // 8 minute timeout
  });
});