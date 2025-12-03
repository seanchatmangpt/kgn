/**
 * KGEN RDF Engine 80/20 Validation Tests
 *
 * These tests validate the 20% of features that deliver 80% of value:
 * 1. Cache hit rate (target: 90%+)
 * 2. Deterministic output (same input = same output)
 * 3. SHACL validation working
 * 4. SPARQL query execution
 * 5. Timeout handling
 * 6. 3-level cache promotion
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Engine, CacheManager, TimeoutController, TransactionCoordinator } from '../../src/rdf-engine/index.js';

describe('KGEN RDF Engine 80/20 Validation', () => {
  let engine;

  beforeEach(() => {
    engine = new Engine({
      enableCache: true,
      enableTimeout: true,
      enableTransaction: true,
      debug: false
    });
  });

  describe('1. Cache Hit Rate (Target: 90%+)', () => {
    it('should achieve 90%+ hit rate with repeated operations', async () => {
      const testData = `
        @prefix ex: <http://example.org/> .
        ex:Person1 a ex:Person ; ex:name "Alice" .
        ex:Person2 a ex:Person ; ex:name "Bob" .
      `;

      // Initial parse (cache miss)
      await engine.parse(testData);

      // Repeated parses (should be cache hits)
      for (let i = 0; i < 10; i++) {
        await engine.parse(testData);
      }

      const hitRate = engine.getCacheHitRate();
      console.log(`Cache hit rate: ${(hitRate * 100).toFixed(1)}%`);

      // After 11 parses: 1 miss + 10 hits = 90.9% hit rate
      expect(hitRate).toBeGreaterThanOrEqual(0.9);
    });

    it('should track hits per cache level', async () => {
      const testData = `@prefix ex: <http://example.org/> . ex:Test a ex:Thing .`;

      // First access (miss, stored in L3)
      await engine.parse(testData);

      // Second access (L3 hit, promoted to L2)
      await engine.parse(testData);

      // Third access (L2 hit)
      await engine.parse(testData);

      const stats = engine.getStats();
      expect(stats.cache.levels).toBeDefined();
      expect(stats.cache.hitRate).toBeGreaterThan(0);
    });
  });

  describe('2. Deterministic Output', () => {
    it('should produce identical hashes for identical input', async () => {
      const testData = `
        @prefix ex: <http://example.org/> .
        ex:Entity1 a ex:Thing ; ex:value "test" .
      `;

      const store1 = await engine.parse(testData);
      const store2 = await engine.parse(testData);

      const hash1 = await engine.hash(store1);
      const hash2 = await engine.hash(store2);

      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex
    });

    it('should order SPARQL results deterministically', async () => {
      const testData = `
        @prefix ex: <http://example.org/> .
        ex:C a ex:Item ; ex:order "3" .
        ex:A a ex:Item ; ex:order "1" .
        ex:B a ex:Item ; ex:order "2" .
      `;

      const store = await engine.parse(testData);
      const sparql = `
        PREFIX ex: <http://example.org/>
        SELECT ?item ?order WHERE {
          ?item a ex:Item ; ex:order ?order .
        }
      `;

      const results1 = await engine.query(store, sparql);
      const results2 = await engine.query(store, sparql);

      // Results should be in same order
      expect(results1.length).toBe(results2.length);
      for (let i = 0; i < results1.length; i++) {
        expect(results1[i].item?.value).toBe(results2[i].item?.value);
      }
    });

    it('should diff identical graphs as identical', async () => {
      const testData = `@prefix ex: <http://example.org/> . ex:A ex:b ex:C .`;

      const store1 = await engine.parse(testData);
      const store2 = await engine.parse(testData);

      const diff = await engine.diff(store1, store2);

      expect(diff.identical).toBe(true);
      expect(diff.hash1).toBe(diff.hash2);
    });
  });

  describe('3. SHACL Validation', () => {
    it('should pass validation when data conforms to shapes', async () => {
      const data = `
        @prefix ex: <http://example.org/> .
        ex:Person1 a ex:Person ; ex:name "Alice" .
      `;

      const shapes = `
        @prefix ex: <http://example.org/> .
        @prefix sh: <http://www.w3.org/ns/shacl#> .

        ex:PersonShape a sh:NodeShape ;
          sh:targetClass ex:Person ;
          sh:property [
            sh:path ex:name ;
            sh:datatype <http://www.w3.org/2001/XMLSchema#string> ;
          ] .
      `;

      const store = await engine.parse(data);
      const result = await engine.validate(store, shapes);

      expect(result.conforms).toBe(true);
      expect(result.violations).toHaveLength(0);
    });

    it('should skip validation when no shapes provided', async () => {
      const data = `@prefix ex: <http://example.org/> . ex:A a ex:Thing .`;
      const store = await engine.parse(data);

      const result = await engine.validate(store, null);

      expect(result.conforms).toBe(true);
      expect(result.skipped).toBe(true);
    });

    it('should handle validation errors gracefully', async () => {
      const data = `@prefix ex: <http://example.org/> . ex:A a ex:Thing .`;
      const store = await engine.parse(data);

      // Invalid SHACL shapes (missing required properties)
      const invalidShapes = `@prefix ex: <http://example.org/> . ex:InvalidShape a ex:NotSHACL .`;

      const result = await engine.validate(store, invalidShapes);

      // Should return result (not throw), may or may not conform
      expect(result).toBeDefined();
    });
  });

  describe('4. SPARQL Query Execution', () => {
    it('should execute SELECT queries', async () => {
      const data = `
        @prefix ex: <http://example.org/> .
        ex:Person1 ex:name "Alice" .
        ex:Person2 ex:name "Bob" .
      `;

      const store = await engine.parse(data);
      const sparql = `
        PREFIX ex: <http://example.org/>
        SELECT ?person ?name WHERE { ?person ex:name ?name }
      `;

      const results = await engine.query(store, sparql);

      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBe(2);
    });

    it('should reject invalid SPARQL', async () => {
      const data = `@prefix ex: <http://example.org/> . ex:A ex:b ex:C .`;
      const store = await engine.parse(data);

      await expect(engine.query(store, '')).rejects.toThrow();
    });

    it('should apply result limits', async () => {
      const data = `
        @prefix ex: <http://example.org/> .
        ex:A ex:value "1" .
        ex:B ex:value "2" .
        ex:C ex:value "3" .
        ex:D ex:value "4" .
        ex:E ex:value "5" .
      `;

      const store = await engine.parse(data);
      const sparql = `SELECT ?s ?v WHERE { ?s <http://example.org/value> ?v }`;

      const results = await engine.query(store, sparql, { limit: 3 });

      expect(results.length).toBeLessThanOrEqual(3);
    });
  });

  describe('5. Timeout Handling', () => {
    it('should complete operations within timeout', async () => {
      const data = `@prefix ex: <http://example.org/> . ex:A a ex:Thing .`;

      const startTime = Date.now();
      await engine.parse(data, { timeout: 5000 });
      const elapsed = Date.now() - startTime;

      expect(elapsed).toBeLessThan(5000);
    });

    it('should track timeout statistics', async () => {
      const data = `@prefix ex: <http://example.org/> . ex:A a ex:Thing .`;
      await engine.parse(data);

      const stats = engine.getStats();
      expect(stats.timeout.totalOperations).toBeGreaterThanOrEqual(1);
    });

    it('should cancel operations on request', () => {
      engine.cancelAll('Test cancellation');
      const stats = engine.getStats();
      // Should not throw
      expect(stats).toBeDefined();
    });
  });

  describe('6. 3-Level Cache Promotion', () => {
    let cache;

    beforeEach(() => {
      cache = new CacheManager({
        l1Size: 100,
        l2Size: 500,
        l3Size: 1000,
        promotionThresholdL2: 1,
        promotionThresholdL1: 3
      });
    });

    it('should store new items in L3', () => {
      cache.set('key1', 'value1');

      expect(cache.getLevel('key1')).toBe('L3');
      expect(cache.getSizes().L3).toBe(1);
    });

    it('should promote from L3 to L2 after access', () => {
      cache.set('key1', 'value1');

      // First access (records count=1, triggers promotion)
      cache.get('key1');

      // Second access should find it in L2
      cache.get('key1');

      expect(cache.getLevel('key1')).toBe('L2');
      expect(cache.getStats().promotions.L3toL2).toBeGreaterThanOrEqual(1);
    });

    it('should promote from L2 to L1 after 3+ accesses', () => {
      cache.set('key1', 'value1');

      // Access multiple times
      cache.get('key1'); // count=1, L3->L2
      cache.get('key1'); // count=2, still L2
      cache.get('key1'); // count=3, L2->L1
      cache.get('key1'); // count=4, stays L1

      expect(cache.getLevel('key1')).toBe('L1');
      expect(cache.getStats().promotions.L2toL1).toBeGreaterThanOrEqual(1);
    });

    it('should achieve high hit rate with hot data', () => {
      // Set up data
      for (let i = 0; i < 10; i++) {
        cache.set(`key${i}`, `value${i}`);
      }

      // Access same keys repeatedly (hot data pattern)
      for (let round = 0; round < 10; round++) {
        for (let i = 0; i < 10; i++) {
          cache.get(`key${i}`);
        }
      }

      const stats = cache.getStats();
      console.log(`3-Level Cache Hit Rate: ${(stats.hitRate * 100).toFixed(1)}%`);
      console.log(`L1 Hit Rate: ${(stats.l1HitRate * 100).toFixed(1)}%`);
      console.log(`Promotions L3->L2: ${stats.promotions.L3toL2}`);
      console.log(`Promotions L2->L1: ${stats.promotions.L2toL1}`);

      expect(stats.hitRate).toBeGreaterThanOrEqual(0.9);
    });

    it('should support cache warm-up', () => {
      const entries = [
        { key: 'hot1', value: 'data1' },
        { key: 'hot2', value: 'data2' }
      ];

      cache.warmUp(entries);

      expect(cache.getLevel('hot1')).toBe('L1');
      expect(cache.getLevel('hot2')).toBe('L1');
    });
  });

  describe('7. Transaction Coordinator', () => {
    let coordinator;

    beforeEach(() => {
      coordinator = new TransactionCoordinator();
    });

    it('should execute operations atomically', async () => {
      const operations = [
        { type: 'test', execute: async () => 'result1' },
        { type: 'test', execute: async () => 'result2' }
      ];

      const result = await coordinator.execute(operations);

      expect(result.success).toBe(true);
      expect(result.results).toHaveLength(2);
    });

    it('should track idempotency', async () => {
      const operations = [{ type: 'test', key: 'unique', execute: async () => 'done' }];

      const result1 = await coordinator.execute(operations);
      const result2 = await coordinator.execute(operations);

      expect(result1.success).toBe(true);
      expect(result2.skipped).toBe(true);
    });

    it('should track statistics', async () => {
      const operations = [{ type: 'test', execute: async () => 'done' }];
      await coordinator.execute(operations);

      const stats = coordinator.getStats();

      expect(stats.total).toBeGreaterThanOrEqual(1);
      expect(stats.committed).toBeGreaterThanOrEqual(1);
    });
  });

  describe('8. Template Rendering', () => {
    it('should render templates with RDF data', async () => {
      const data = `
        @prefix ex: <http://example.org/> .
        ex:Item1 ex:value "100" .
        ex:Item2 ex:value "200" .
      `;

      // Note: frontmatter values are merged into context
      // so {{ title }} will render the frontmatter title value
      const template = `---
title: Test Report
---
# {{ title }}

Total triples: {{ tripleCount }}`;

      const result = await engine.render({
        templateMd: template,
        dataTtls: [data]
      });

      expect(result).toContain('# Test Report');
      expect(result).toContain('Total triples:');
    });

    it('should generate artifacts with hash', async () => {
      const data = `@prefix ex: <http://example.org/> . ex:A ex:b "test" .`;
      const template = `# Generated\nData: {{ tripleCount }} triples`;

      const artifact = await engine.generateArtifact({
        templateMd: template,
        dataTtls: [data]
      });

      expect(artifact.content).toContain('# Generated');
      expect(artifact.hash).toMatch(/^[a-f0-9]{64}$/);
      expect(artifact.timestamp).toBeDefined();
    });
  });

  describe('9. Engine Statistics', () => {
    it('should track all operation counts', async () => {
      const data = `@prefix ex: <http://example.org/> . ex:A a ex:Thing .`;
      const store = await engine.parse(data);
      await engine.query(store, 'SELECT * WHERE { ?s ?p ?o }');
      await engine.hash(store);

      const stats = engine.getStats();

      expect(stats.operations.parse).toBeGreaterThanOrEqual(1);
      expect(stats.operations.query).toBeGreaterThanOrEqual(1);
      expect(stats.operations.hash).toBeGreaterThanOrEqual(1);
    });

    it('should reset all state', async () => {
      const data = `@prefix ex: <http://example.org/> . ex:A a ex:Thing .`;
      await engine.parse(data);

      engine.reset();

      const stats = engine.getStats();
      expect(stats.operations.parse).toBe(0);
    });
  });
});
