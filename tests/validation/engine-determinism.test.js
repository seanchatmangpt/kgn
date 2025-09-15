/**
 * CRITICAL: Engine Determinism Validation Suite
 * Ensures buildContext produces identical outputs across multiple runs
 *
 * @fileoverview Production validation for KGEN engine determinism
 * @requires Real implementations only - no mocks
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createEngine } from '@kgen/core/engine.mjs';
import { createTestPorts } from '../fixtures/test-ports.js';
import { performance } from 'perf_hooks';

describe('Engine Determinism Validation', () => {
  let deterministicCtx;
  let testPorts;

  beforeEach(() => {
    deterministicCtx = {
      seed: 'test-seed-42',
      tz: 'UTC',
      toolchain: 'kgen-v1.0.0'
    };
    testPorts = createTestPorts();
  });

  describe('buildContext Determinism', () => {
    it('produces identical results across multiple runs', async () => {
      const engine = createEngine(testPorts, deterministicCtx);

      // Real frontmatter contract
      const contract = {
        ontologies: {
          'test': 'content://blake3-256:abcd1234567890abcdef1234567890abcdef1234567890abcdef1234567890ab'
        },
        shapes: {
          'test': 'content://blake3-256:efgh5678901234567890abcdef1234567890abcdef1234567890abcdef123456'
        },
        queries: {
          'test': 'content://blake3-256:ijkl9012345678901234567890abcdef1234567890abcdef1234567890abcdef'
        }
      };

      const resolved = engine.loadContract(contract);

      // Build context 5 times - must be identical
      const contexts = await Promise.all([
        engine.buildContext(resolved),
        engine.buildContext(resolved),
        engine.buildContext(resolved),
        engine.buildContext(resolved),
        engine.buildContext(resolved)
      ]);

      // Verify byte-for-byte identical canonical JSON
      const baseline = contexts[0].canonJson;
      contexts.forEach((ctx, i) => {
        expect(ctx.canonJson).toBe(baseline,
          `Context ${i} differs from baseline - determinism violation detected`);
      });

      // Verify content addressing integrity
      const contextHash = testPorts.hash.b3hex(baseline);
      expect(contextHash).toMatch(/^[0-9a-f]{64}$/);
      expect(contextHash).toBe(testPorts.hash.b3hex(contexts[1].canonJson));

      // Verify metadata consistency
      contexts.forEach((ctx, i) => {
        expect(ctx.context.meta.determinism.seed).toBe('test-seed-42');
        expect(ctx.context.meta.determinism.tz).toBe('UTC');
        expect(ctx.context.meta.determinism.toolchain).toBe('kgen-v1.0.0');
      });
    });

    it('maintains determinism after engine restart', async () => {
      // First engine instance
      const engine1 = createEngine(testPorts, deterministicCtx);
      const contract = {
        ontologies: { 'test': 'content://blake3-256:abc123...' },
        shapes: { 'test': 'content://blake3-256:def456...' },
        queries: { 'test': 'content://blake3-256:ghi789...' }
      };

      const resolved1 = engine1.loadContract(contract);
      const context1 = await engine1.buildContext(resolved1);

      // Second engine instance (simulating restart)
      const engine2 = createEngine(createTestPorts(), deterministicCtx);
      const resolved2 = engine2.loadContract(contract);
      const context2 = await engine2.buildContext(resolved2);

      // Must be identical across engine instances
      expect(context2.canonJson).toBe(context1.canonJson,
        'Context changes after engine restart - state leakage detected');
    });

    it('validates no timestamp or random elements in output', async () => {
      const engine = createEngine(testPorts, deterministicCtx);
      const contract = { ontologies: { 'test': 'content://blake3-256:test123...' } };

      const resolved = engine.loadContract(contract);
      const context = await engine.buildContext(resolved);

      // Scan for non-deterministic elements
      const canonJson = context.canonJson;

      // Should not contain current timestamps
      expect(canonJson).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);

      // Should not contain random UUIDs
      expect(canonJson).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);

      // Should not contain Date.now() values
      expect(canonJson).not.toMatch(/\d{13,}/); // 13+ digit numbers

      // Should contain deterministic seed
      expect(canonJson).toContain('test-seed-42');
    });
  });

  describe('Merkle Tree Determinism', () => {
    it('produces identical merkle roots regardless of input order', async () => {
      const engine = createEngine(testPorts, deterministicCtx);

      const testSlices = [
        { key: 'aaa111', type: 'select', head: ['name'], rows: [] },
        { key: 'bbb222', type: 'ask', boolean: true },
        { key: 'ccc333', type: 'select', head: ['age'], rows: [] }
      ];

      // Test different orderings
      const orderings = [
        [testSlices[0], testSlices[1], testSlices[2]], // original
        [testSlices[2], testSlices[0], testSlices[1]], // rotated
        [testSlices[1], testSlices[2], testSlices[0]], // different rotation
        [testSlices[2], testSlices[1], testSlices[0]]  // reversed
      ];

      const merkleRoots = orderings.map(sliceOrder => {
        const keys = sliceOrder.map(s => s.key);
        // Use internal merkle function (exposed for testing)
        return engine.computeMerkleRoot(keys);
      });

      // All merkle roots must be identical
      const baseline = merkleRoots[0];
      merkleRoots.forEach((root, i) => {
        expect(root).toBe(baseline,
          `Merkle root ${i} differs - ordering affects determinism`);
      });

      expect(baseline).toMatch(/^[0-9a-f]{64}$/);
    });

    it('handles edge cases in merkle construction', async () => {
      const engine = createEngine(testPorts, deterministicCtx);

      // Empty array
      const emptyMerkle = engine.computeMerkleRoot([]);
      expect(emptyMerkle).toBe(testPorts.hash.b3hex(''));

      // Single element
      const singleMerkle = engine.computeMerkleRoot(['abc123']);
      expect(singleMerkle).toBe('abc123');

      // Odd number of elements
      const oddMerkle = engine.computeMerkleRoot(['aaa', 'bbb', 'ccc']);
      expect(oddMerkle).toMatch(/^[0-9a-f]{64}$/);

      // Even number of elements
      const evenMerkle = engine.computeMerkleRoot(['aaa', 'bbb', 'ccc', 'ddd']);
      expect(evenMerkle).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  describe('SPARQL Query Determinism', () => {
    it('produces consistent results across multiple executions', async () => {
      const ontologyTtl = `
        @prefix ex: <http://example.org/> .
        @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

        ex:Person a rdfs:Class .
        ex:name a rdfs:Property ; rdfs:domain ex:Person .
        ex:John a ex:Person ; ex:name "John Doe" .
        ex:Jane a ex:Person ; ex:name "Jane Smith" .
        ex:Bob a ex:Person ; ex:name "Bob Johnson" .
      `;

      const query = `
        SELECT ?name WHERE {
          ?person a ex:Person .
          ?person ex:name ?name .
        }
        ORDER BY ?name
      `;

      const store = testPorts.rdf.parseTurtle(ontologyTtl);

      // Execute query multiple times
      const results = await Promise.all([
        testPorts.rdf.runSparql(query, store),
        testPorts.rdf.runSparql(query, store),
        testPorts.rdf.runSparql(query, store)
      ]);

      // Results must be identical
      const baseline = results[0];
      results.forEach((result, i) => {
        expect(result.type).toBe(baseline.type);
        expect(result.head).toEqual(baseline.head);
        expect(result.rows).toEqual(baseline.rows);
      });

      // Verify deterministic ordering
      expect(baseline.rows.length).toBe(3);
      expect(baseline.rows[0].name.value).toBe('Bob Johnson');
      expect(baseline.rows[1].name.value).toBe('Jane Smith');
      expect(baseline.rows[2].name.value).toBe('John Doe');
    });

    it('normalizes RDF terms consistently', async () => {
      const engine = createEngine(testPorts, deterministicCtx);

      // Test different RDF term types
      const testTerms = [
        { termType: 'Literal', value: 'John Doe', language: 'en' },
        { termType: 'Literal', value: '30', datatype: { value: 'http://www.w3.org/2001/XMLSchema#integer' } },
        { termType: 'NamedNode', value: 'http://example.org/Person' },
        { termType: 'BlankNode', value: '_:b1' }
      ];

      const normalized = testTerms.map(term => engine.normalizeScalar(term));

      // Verify normalization structure
      expect(normalized[0]).toEqual({
        type: 'literal',
        value: 'John Doe',
        lang: 'en',
        dt: ''
      });

      expect(normalized[1]).toEqual({
        type: 'literal',
        value: '30',
        lang: '',
        dt: 'http://www.w3.org/2001/XMLSchema#integer'
      });

      expect(normalized[2]).toEqual({
        type: 'namednode',
        value: 'http://example.org/Person'
      });

      // Re-normalize should be identical
      const renormalized = testTerms.map(term => engine.normalizeScalar(term));
      expect(normalized).toEqual(renormalized);
    });
  });

  describe('Performance Impact of Determinism', () => {
    it('maintains acceptable performance with deterministic processing', async () => {
      const engine = createEngine(testPorts, deterministicCtx);

      // Medium complexity contract
      const contract = {
        ontologies: { 'test': 'content://blake3-256:large-ontology...' },
        shapes: { 'test': 'content://blake3-256:complex-shapes...' },
        queries: {
          'q1': 'content://blake3-256:query1...',
          'q2': 'content://blake3-256:query2...',
          'q3': 'content://blake3-256:query3...'
        }
      };

      const resolved = engine.loadContract(contract);

      const startTime = performance.now();
      const startMemory = process.memoryUsage().heapUsed;

      await engine.buildContext(resolved);

      const duration = performance.now() - startTime;
      const memoryUsed = process.memoryUsage().heapUsed - startMemory;

      // Performance targets
      expect(duration).toBeLessThan(5000); // 5 seconds max
      expect(memoryUsed).toBeLessThan(200 * 1024 * 1024); // 200MB max
    });

    it('handles concurrent deterministic processing', async () => {
      const concurrency = 5;
      const startTime = performance.now();

      const promises = Array.from({ length: concurrency }, (_, i) => {
        const engine = createEngine(createTestPorts(), deterministicCtx);
        const contract = { ontologies: { [`test${i}`]: `content://blake3-256:test${i}...` } };
        const resolved = engine.loadContract(contract);
        return engine.buildContext(resolved);
      });

      const results = await Promise.all(promises);

      const duration = performance.now() - startTime;
      const avgDuration = duration / concurrency;

      expect(avgDuration).toBeLessThan(2000); // 2 seconds average
      expect(results).toHaveLength(concurrency);

      // Each result should be deterministic for its input
      results.forEach((result, i) => {
        expect(result.canonJson).toBeTruthy();
        expect(result.context.meta.determinism.seed).toBe('test-seed-42');
      });
    });
  });
});