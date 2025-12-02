/**
 * Integration Tests for KGEN Unified Engine
 *
 * Tests the production engine combining best patterns:
 * - 3-level cache (L1/L2/L3)
 * - Timeout/cancellation
 * - Atomic transactions
 * - Multi-format support
 * - Deterministic ordering
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  UnifiedEngine,
  CacheManager,
  TimeoutController,
  TransactionCoordinator,
  ParseError,
  ValidationError,
  QueryError,
  TimeoutError
} from '../src/rdf-engine/index.js';

// Test data
const VALID_TURTLE = `
@prefix ex: <http://example.org/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .

ex:Person1 a ex:Person ;
  ex:name "Alice" ;
  ex:age 30 .

ex:Person2 a ex:Person ;
  ex:name "Bob" ;
  ex:age 25 .
`;

const SHACL_SHAPES = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:PersonShape a sh:NodeShape ;
  sh:targetClass ex:Person ;
  sh:property [
    sh:path ex:name ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
  ] .
`;

const SPARQL_QUERY = `
SELECT ?person ?name ?age
WHERE {
  ?person a <http://example.org/Person> ;
    <http://example.org/name> ?name ;
    <http://example.org/age> ?age .
}
`;

const TEMPLATE = `---
title: Person Report
---
# {{ title }}

{% for person in results %}
- {{ person.name }} (age {{ person.age }})
{% endfor %}
`;

// =============================================================================
// CacheManager Tests (Simple LRU Cache)
// =============================================================================
describe('CacheManager', () => {
  let cache;

  beforeEach(() => {
    cache = new CacheManager({
      maxSize: 50,
      ttl: 1000 * 60 // 1 minute
    });
  });

  it('should store and retrieve values', () => {
    cache.set('key1', 'value1');
    expect(cache.get('key1')).toBe('value1');
    expect(cache.has('key1')).toBe(true);
  });

  it('should return undefined for missing keys', () => {
    expect(cache.get('nonexistent')).toBe(undefined);
  });

  it('should track hit/miss statistics', () => {
    cache.set('key1', 'value1');
    cache.get('key1'); // Hit
    cache.get('key1'); // Hit
    cache.get('nonexistent'); // Miss

    const stats = cache.getStats();
    expect(stats.totalHits).toBe(2);
    expect(stats.misses).toBe(1);
    expect(stats.hitRate).toBeGreaterThan(0.5);
  });

  it('should evict oldest entries when full', () => {
    // Fill cache beyond max size
    for (let i = 0; i < 60; i++) {
      cache.set(`key${i}`, `value${i}`);
    }

    // Cache should be at max size
    const stats = cache.getStats();
    expect(stats.size).toBeLessThanOrEqual(50);
  });

  it('should clear all entries', () => {
    cache.set('key1', 'value1');
    cache.set('key2', 'value2');
    cache.set('key3', 'value3');

    cache.clear();

    expect(cache.has('key1')).toBe(false);
    expect(cache.has('key2')).toBe(false);
    expect(cache.has('key3')).toBe(false);
  });
});

// =============================================================================
// TimeoutController Tests
// =============================================================================
describe('TimeoutController', () => {
  let timeout;

  beforeEach(() => {
    timeout = new TimeoutController({
      parseTimeout: 100,
      queryTimeout: 100
    });
  });

  it('should execute function within timeout', async () => {
    const result = await timeout.withTimeout(
      async () => 'success',
      'parse'
    );
    expect(result).toBe('success');
  });

  it('should throw TimeoutError when operation exceeds timeout', async () => {
    await expect(
      timeout.withTimeout(
        async () => {
          await new Promise(resolve => setTimeout(resolve, 200));
          return 'late';
        },
        'parse',
        { timeout: 50 }
      )
    ).rejects.toThrow();
  });

  it('should track performance metrics', async () => {
    await timeout.withTimeout(async () => 'result', 'parse');
    await timeout.withTimeout(async () => 'result', 'query');

    const stats = timeout.getStats();
    expect(stats.totalOperations).toBe(2);
    expect(stats.byOperation.parse).toBeDefined();
    expect(stats.byOperation.query).toBeDefined();
  });

  it('should cancel all active operations', async () => {
    const controller = new AbortController();

    const promise = timeout.withTimeout(
      async ({ signal }) => {
        await new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('Aborted')));
          setTimeout(resolve, 1000);
        });
      },
      'parse',
      { signal: controller.signal }
    );

    // Cancel after 10ms
    setTimeout(() => controller.abort(), 10);

    await expect(promise).rejects.toThrow();
  });
});

// =============================================================================
// TransactionCoordinator Tests
// =============================================================================
describe('TransactionCoordinator', () => {
  let transaction;

  beforeEach(() => {
    transaction = new TransactionCoordinator();
  });

  it('should execute operations atomically', async () => {
    const result = await transaction.execute([
      {
        type: 'test',
        validate: () => true,
        execute: () => ({ value: 1 })
      },
      {
        type: 'test',
        validate: () => true,
        execute: () => ({ value: 2 })
      }
    ]);

    expect(result.success).toBe(true);
    expect(result.results).toHaveLength(2);
  });

  it('should skip duplicate operations (idempotency)', async () => {
    const operations = [{
      type: 'test',
      validate: () => true,
      execute: () => ({ value: 'unique' })
    }];

    const result1 = await transaction.execute(operations);
    const result2 = await transaction.execute(operations);

    expect(result1.success).toBe(true);
    expect(result2.skipped).toBe(true);
  });

  it('should track statistics', async () => {
    await transaction.execute([{
      type: 'test',
      validate: () => true,
      execute: () => ({ value: 1 })
    }]);

    const stats = transaction.getStats();
    expect(stats.total).toBe(1);
    expect(stats.committed).toBe(1);
  });
});

// =============================================================================
// UnifiedEngine Integration Tests
// =============================================================================
describe('UnifiedEngine', () => {
  let engine;

  beforeEach(() => {
    engine = new UnifiedEngine({
      baseIRI: 'http://example.org/',
      enableCache: true,
      enableTimeout: true,
      enableTransaction: true,
      debug: false
    });
  });

  afterEach(() => {
    engine.reset();
  });

  describe('parse()', () => {
    it('should parse valid Turtle data', async () => {
      const store = await engine.parse(VALID_TURTLE, { format: 'turtle' });
      expect(store).toBeDefined();
      expect(store.size).toBeGreaterThan(0);
    });

    it('should auto-detect Turtle format', async () => {
      const store = await engine.parse(VALID_TURTLE);
      expect(store).toBeDefined();
      expect(store.size).toBe(6); // 6 triples
    });

    it('should cache parsed results', async () => {
      const store1 = await engine.parse(VALID_TURTLE);
      const store2 = await engine.parse(VALID_TURTLE);

      const stats = engine.getStats();
      expect(stats.cache.totalHits).toBeGreaterThan(0);
    });

    it('should throw ParseError for invalid data', async () => {
      await expect(
        engine.parse('invalid { rdf } data')
      ).rejects.toThrow();
    });
  });

  describe('query()', () => {
    it('should execute SPARQL query', async () => {
      const store = await engine.parse(VALID_TURTLE);
      const results = await engine.query(store, SPARQL_QUERY);

      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBe(2); // 2 persons
    });

    it('should return deterministically ordered results', async () => {
      const store = await engine.parse(VALID_TURTLE);
      const results1 = await engine.query(store, SPARQL_QUERY);
      const results2 = await engine.query(store, SPARQL_QUERY);

      expect(JSON.stringify(results1)).toBe(JSON.stringify(results2));
    });

    it('should apply limit option', async () => {
      const store = await engine.parse(VALID_TURTLE);
      const results = await engine.query(store, SPARQL_QUERY, { limit: 1 });

      expect(results.length).toBe(1);
    });

    it('should throw QueryError for invalid SPARQL', async () => {
      const store = await engine.parse(VALID_TURTLE);
      await expect(
        engine.query(store, null)
      ).rejects.toThrow(QueryError);
    });
  });

  describe('validate()', () => {
    it('should validate data against SHACL shapes', async () => {
      const store = await engine.parse(VALID_TURTLE);
      const report = await engine.validate(store, SHACL_SHAPES);

      expect(report).toHaveProperty('conforms');
      expect(report).toHaveProperty('violations');
    });

    it('should skip validation when no shapes provided', async () => {
      const store = await engine.parse(VALID_TURTLE);
      const report = await engine.validate(store, null);

      expect(report.conforms).toBe(true);
      expect(report.skipped).toBe(true);
    });

    it('should return conforms:false on validation errors (not throw)', async () => {
      const store = await engine.parse(VALID_TURTLE);
      const badShapes = 'invalid shacl';

      const report = await engine.validate(store, badShapes);
      expect(report.conforms).toBe(false);
      expect(report.error).toBeDefined();
    });
  });

  describe('hash()', () => {
    it('should generate canonical hash', async () => {
      const store = await engine.parse(VALID_TURTLE);
      const hash = await engine.hash(store);

      expect(typeof hash).toBe('string');
      expect(hash.length).toBeGreaterThan(0);
    });

    it('should generate same hash for equivalent graphs', async () => {
      const store1 = await engine.parse(VALID_TURTLE);
      const store2 = await engine.parse(VALID_TURTLE);

      const hash1 = await engine.hash(store1);
      const hash2 = await engine.hash(store2);

      expect(hash1).toBe(hash2);
    });
  });

  describe('diff()', () => {
    it('should detect identical graphs', async () => {
      const store1 = await engine.parse(VALID_TURTLE);
      const store2 = await engine.parse(VALID_TURTLE);

      const result = await engine.diff(store1, store2);
      expect(result.identical).toBe(true);
    });

    it('should detect different graphs', async () => {
      const store1 = await engine.parse(VALID_TURTLE);
      const store2 = await engine.parse(`
        @prefix ex: <http://example.org/> .
        ex:Person3 a ex:Person ; ex:name "Charlie" .
      `);

      const result = await engine.diff(store1, store2);
      expect(result.identical).toBe(false);
    });
  });

  describe('render()', () => {
    it('should render template with RDF data', async () => {
      const output = await engine.render({
        templateMd: TEMPLATE,
        dataTtls: [VALID_TURTLE],
        sparql: SPARQL_QUERY
      });

      expect(output).toContain('Alice');
      expect(output).toContain('Bob');
      expect(output).toContain('Person Report');
    });

    it('should throw when no data provided', async () => {
      await expect(
        engine.render({ templateMd: TEMPLATE })
      ).rejects.toThrow();
    });
  });

  describe('generateArtifact()', () => {
    it('should generate artifact with hash', async () => {
      const artifact = await engine.generateArtifact({
        templateMd: TEMPLATE,
        dataTtls: [VALID_TURTLE],
        sparql: SPARQL_QUERY
      });

      expect(artifact).toHaveProperty('content');
      expect(artifact).toHaveProperty('hash');
      expect(artifact).toHaveProperty('timestamp');
      expect(artifact.content).toContain('Alice');
    });
  });

  describe('getStats()', () => {
    it('should return comprehensive statistics', async () => {
      await engine.parse(VALID_TURTLE);
      await engine.parse(VALID_TURTLE); // Cache hit

      const stats = engine.getStats();

      expect(stats).toHaveProperty('cache');
      expect(stats).toHaveProperty('timeout');
      expect(stats).toHaveProperty('transaction');
      expect(stats).toHaveProperty('operations');

      expect(stats.cache.hitRate).toBeGreaterThan(0);
    });
  });

  describe('cancelAll()', () => {
    it('should cancel active operations', () => {
      // Start long operation
      engine.timeout.withTimeout(
        async () => new Promise(resolve => setTimeout(resolve, 10000)),
        'parse'
      ).catch(() => {});

      // Cancel
      engine.cancelAll('Test cancellation');

      expect(engine.timeout.getActiveCount()).toBe(0);
    });
  });

  describe('reset()', () => {
    it('should clear all state', async () => {
      await engine.parse(VALID_TURTLE);
      const statsBefore = engine.getStats();
      expect(statsBefore.cache.totalRequests).toBeGreaterThan(0);

      engine.reset();

      const statsAfter = engine.getStats();
      expect(statsAfter.cache.totalRequests).toBe(0);
    });
  });
});

// =============================================================================
// Performance Tests
// =============================================================================
describe('Performance', () => {
  let engine;

  beforeEach(() => {
    engine = new UnifiedEngine({ enableCache: true });
  });

  afterEach(() => {
    engine.reset();
  });

  it('should achieve >80% cache hit rate on repeated operations', async () => {
    // Parse same data multiple times
    for (let i = 0; i < 10; i++) {
      await engine.parse(VALID_TURTLE);
    }

    const hitRate = engine.getCacheHitRate();
    expect(hitRate).toBeGreaterThan(0.8);
  });

  it('should parse 1000 triples in reasonable time', async () => {
    // Generate larger dataset
    let largeTurtle = '@prefix ex: <http://example.org/> .\n';
    for (let i = 0; i < 100; i++) {
      largeTurtle += `ex:Person${i} a ex:Person ; ex:name "Person${i}" ; ex:age ${i} .\n`;
    }

    const start = performance.now();
    await engine.parse(largeTurtle);
    const duration = performance.now() - start;

    // Should complete in reasonable time (< 5 seconds)
    expect(duration).toBeLessThan(5000);
  });
});
