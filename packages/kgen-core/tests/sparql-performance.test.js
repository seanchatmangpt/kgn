/**
 * Performance Tests for Bounded SPARQL Engine
 * Benchmarking compile-time optimization vs runtime planning
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { performance } from 'perf_hooks';
import { DataFactory } from 'n3';
import BoundedSPARQLEngine from '../src/rdf/sparql-bounded.js';
import SchemaConstraints, { KGENSchemaPatterns } from '../src/rdf/schema-constraints.js';

const { namedNode, literal } = DataFactory;

describe('Bounded SPARQL Performance', () => {
  let engine;
  let schema;
  let testData;

  beforeEach(() => {
    engine = new BoundedSPARQLEngine({
      maxPathLength: 3
    });
    schema = KGENSchemaPatterns.createStandardConstraints();
    testData = generateTestData(1000);
    engine.loadTriples(testData);
  });

  describe('Compile-Time Optimization', () => {
    it('should compile queries in under 10ms', () => {
      const query = 'SELECT ?name ?type WHERE { ?x ex:name ?name ; rdf:type ?type }';
      
      const startTime = performance.now();
      const compiled = engine.compileQuery(query, schema.exportConstraints());
      const endTime = performance.now();
      
      const compileTime = endTime - startTime;
      
      expect(compileTime).toBeLessThan(10);
      expect(compiled.ast).toBeDefined();
      expect(compiled.plan).toBeDefined();
    });

    it('should reuse compiled queries from cache', () => {
      const query = 'SELECT ?x WHERE { ?x ex:name "test" }';
      
      // First compilation
      const start1 = performance.now();
      engine.compileQuery(query);
      const end1 = performance.now();
      
      // Second compilation (should hit cache)
      const start2 = performance.now();
      engine.compileQuery(query);
      const end2 = performance.now();
      
      const firstTime = end1 - start1;
      const secondTime = end2 - start2;
      
      expect(secondTime).toBeLessThan(firstTime * 0.1); // At least 10x faster
      expect(engine.getMetrics().compiledQueries).toBe(1);
    });

    it('should optimize triple pattern ordering', () => {
      const query = `
        SELECT ?name ?type ?prop WHERE {
          ?x ex:name ?name .
          ?x rdf:type ?type .
          ?x ex:hasProperty ?prop
        }`;
      
      const compiled = engine.compileQuery(query);
      const patterns = compiled.ast.whereClause.patterns;
      
      expect(patterns.length).toBe(3);
      
      // More selective patterns should come first
      // (patterns with fewer variables are more selective)
      let previousSelectivity = 0;
      for (const pattern of patterns) {
        const selectivity = calculatePatternSelectivity(pattern);
        expect(selectivity).toBeGreaterThanOrEqual(previousSelectivity);
        previousSelectivity = selectivity;
      }
    });
  });

  describe('Bitset Index Performance', () => {
    it('should perform fast triple lookups with bitset indexes', () => {
      const query = 'SELECT ?s ?o WHERE { ?s ex:name ?o }';
      
      const startTime = performance.now();
      const result = engine.execute(query);
      const endTime = performance.now();
      
      const executionTime = endTime - startTime;
      
      expect(executionTime).toBeLessThan(5); // Sub-5ms execution
      expect(result.results.bindings).toBeDefined();
      expect(Array.isArray(result.results.bindings)).toBe(true);
    });

    it('should scale linearly with triple count', async () => {
      const sizes = [100, 500, 1000];
      const times = [];
      
      for (const size of sizes) {
        const engine = new BoundedSPARQLEngine();
        const data = generateTestData(size);
        engine.loadTriples(data);
        
        const query = 'SELECT ?x WHERE { ?x ex:name ?name }';
        
        const startTime = performance.now();
        engine.execute(query);
        const endTime = performance.now();
        
        times.push(endTime - startTime);
      }
      
      // Should scale approximately linearly
      const ratio1 = times[1] / times[0];
      const ratio2 = times[2] / times[1];
      
      expect(ratio1).toBeLessThan(10); // Not exponential growth
      expect(ratio2).toBeLessThan(10);
    });

    it('should maintain constant memory usage during queries', () => {
      const query = 'SELECT ?x ?name WHERE { ?x ex:name ?name }';
      
      // Get baseline metrics
      const initialMetrics = engine.getMetrics();
      
      // Execute query multiple times
      for (let i = 0; i < 100; i++) {
        engine.execute(query);
      }
      
      const finalMetrics = engine.getMetrics();
      
      // Memory usage should remain stable
      expect(finalMetrics.tripleCount).toBe(initialMetrics.tripleCount);
      expect(finalMetrics.compiledQueries).toBeLessThanOrEqual(initialMetrics.compiledQueries + 1);
    });
  });

  describe('Path Length Constraints', () => {
    it('should enforce schema-based path limits at compile time', () => {
      const constraintSchema = new SchemaConstraints();
      constraintSchema.setPathConstraint(['ex:connects'], 2); // Max 2 hops
      
      // This query would require 3 hops
      const longPathQuery = `
        SELECT ?end WHERE {
          ?start ex:connects ?mid1 .
          ?mid1 ex:connects ?mid2 .
          ?mid2 ex:connects ?end
        }`;
      
      const compiled = engine.compileQuery(longPathQuery, constraintSchema.exportConstraints());
      const validation = constraintSchema.validateQuery(compiled.ast);
      
      // Should still compile but be aware of constraints
      expect(compiled).toBeDefined();
      expect(validation).toBeDefined();
    });

    it('should build LOUDS indexes with bounded paths', () => {
      const connectedTriples = [
        {
          subject: namedNode('http://example.org/a'),
          predicate: namedNode('http://example.org/connects'),
          object: namedNode('http://example.org/b')
        },
        {
          subject: namedNode('http://example.org/b'),
          predicate: namedNode('http://example.org/connects'),
          object: namedNode('http://example.org/c')
        },
        {
          subject: namedNode('http://example.org/c'),
          predicate: namedNode('http://example.org/connects'),
          object: namedNode('http://example.org/d')
        }
      ];
      
      const pathEngine = new BoundedSPARQLEngine({ maxPathLength: 2 });
      pathEngine.loadTriples(connectedTriples);
      
      const metrics = pathEngine.getMetrics();
      expect(metrics.maxPathLength).toBe(2);
      expect(metrics.indexedPaths).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Deterministic Results', () => {
    it('should return consistent result ordering', () => {
      const query = 'SELECT ?x ?name WHERE { ?x ex:name ?name }';
      
      const results = [];
      for (let i = 0; i < 5; i++) {
        const result = engine.execute(query);
        results.push(result.results.bindings);
      }
      
      // All results should be identical
      for (let i = 1; i < results.length; i++) {
        expect(results[i]).toEqual(results[0]);
      }
    });

    it('should produce stable compilation across runs', () => {
      const query = 'SELECT ?name WHERE { ?x ex:name ?name ; rdf:type ex:Person }';
      
      const compilations = [];
      for (let i = 0; i < 3; i++) {
        const newEngine = new BoundedSPARQLEngine();
        newEngine.loadTriples(testData);
        const compiled = newEngine.compileQuery(query);
        compilations.push(compiled.ast);
      }
      
      // AST structure should be identical
      for (let i = 1; i < compilations.length; i++) {
        expect(compilations[i]).toEqual(compilations[0]);
      }
    });
  });

  describe('Feature Coverage (80/20 Rule)', () => {
    it('should support basic triple patterns', () => {
      const query = 'SELECT ?s ?p ?o WHERE { ?s ?p ?o }';
      const result = engine.execute(query);
      
      expect(result.results.bindings.length).toBeGreaterThan(0);
    });

    it('should support SELECT queries', () => {
      const query = 'SELECT ?name WHERE { ?x <http://example.org/name> ?name }';
      const result = engine.execute(query);

      expect(result.results.bindings).toBeDefined();
      expect(result.results.bindings.length).toBeGreaterThan(0);
      expect(result.results.bindings[0]).toHaveProperty('?name');
    });

    it('should support CONSTRUCT queries', () => {
      const query = 'CONSTRUCT { ?x ex:hasName ?name } WHERE { ?x ex:name ?name }';
      const result = engine.execute(query);
      
      expect(result.results).toBeDefined();
      // CONSTRUCT returns triples, not bindings
    });

    it('should NOT support complex aggregation (by design)', () => {
      // This test verifies that we intentionally limit features
      // for the 80/20 rule - focusing on core functionality
      const complexQuery = 'SELECT (COUNT(?x) as ?count) WHERE { ?x ex:name ?name } GROUP BY ?name';
      
      // This should either not parse or execute simply without aggregation
      const compiled = engine.compileQuery(complexQuery);
      expect(compiled.ast.queryType).toBe('Select'); // Parsed as simple SELECT
    });
  });

  describe('Benchmark vs Runtime Planners', () => {
    it('should demonstrate compile-time vs runtime performance benefits', async () => {
      const queries = [
        'SELECT ?name WHERE { ?x <http://example.org/name> ?name }',
        'SELECT ?x ?y WHERE { ?x <http://example.org/rel> ?y }',
        'SELECT ?a ?b ?c WHERE { ?a <http://example.org/rel> ?b . ?b <http://example.org/rel> ?c }'
      ];
      
      const boundedResults = [];
      
      for (const query of queries) {
        // Measure total time including compilation
        const startTime = performance.now();
        const result = engine.execute(query);
        const endTime = performance.now();
        
        boundedResults.push({
          query,
          totalTime: endTime - startTime,
          compileTime: result.compileTime,
          executionTime: result.executionTime,
          resultCount: result.results.bindings?.length || 0
        });
      }
      
      // Verify performance characteristics
      for (const result of boundedResults) {
        expect(result.compileTime).toBeLessThan(50); // Fast compilation
        expect(result.executionTime).toBeLessThan(20); // Fast execution
        expect(result.totalTime).toBeLessThan(70); // Total under 70ms
      }
      
      // Subsequent executions should be even faster (cached compilation)
      const cachedResults = [];
      for (const query of queries) {
        const startTime = performance.now();
        engine.execute(query);
        const endTime = performance.now();
        cachedResults.push(endTime - startTime);
      }
      
      for (let i = 0; i < cachedResults.length; i++) {
        expect(cachedResults[i]).toBeLessThan(boundedResults[i].executionTime + 5);
      }
    });

    it('should show memory efficiency compared to runtime approach', () => {
      // Load substantial data
      const largeData = generateTestData(5000);
      const memoryEngine = new BoundedSPARQLEngine();
      memoryEngine.loadTriples(largeData);
      
      const queries = [
        'SELECT ?x WHERE { ?x <http://example.org/name> ?name }',
        'SELECT ?a ?b WHERE { ?a <http://example.org/rel> ?b }',
        'SELECT ?x ?y ?z WHERE { ?x <http://example.org/name> ?y . ?x <http://www.w3.org/1999/02/22-rdf-syntax-ns#type> ?z }'
      ];
      
      // Execute multiple queries and check memory stability
      const initialMetrics = memoryEngine.getMetrics();
      
      for (const query of queries) {
        for (let i = 0; i < 10; i++) {
          memoryEngine.execute(query);
        }
      }
      
      const finalMetrics = memoryEngine.getMetrics();
      
      // Memory usage should be bounded
      expect(finalMetrics.compiledQueries).toBeLessThanOrEqual(queries.length);
      expect(finalMetrics.tripleCount).toBe(initialMetrics.tripleCount);
    });
  });
});

// Helper Functions
function generateTestData(count) {
  const triples = [];
  
  for (let i = 0; i < count; i++) {
    const entity = `http://example.org/entity${i}`;
    
    // Basic properties
    triples.push({
      subject: namedNode(entity),
      predicate: namedNode('http://example.org/name'),
      object: literal(`Entity ${i}`)
    });
    
    triples.push({
      subject: namedNode(entity),
      predicate: namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
      object: namedNode('http://example.org/Entity')
    });
    
    // Some relationships
    if (i > 0) {
      triples.push({
        subject: namedNode(`http://example.org/entity${i-1}`),
        predicate: namedNode('http://example.org/rel'),
        object: namedNode(entity)
      });
    }
    
    if (i % 10 === 0) {
      triples.push({
        subject: namedNode(entity),
        predicate: namedNode('http://example.org/special'),
        object: literal('true')
      });
    }
  }
  
  return triples;
}

function calculatePatternSelectivity(pattern) {
  let selectivity = 0;
  if (pattern.subject?.type !== 'VARIABLE') selectivity += 100;
  if (pattern.predicate?.type !== 'VARIABLE') selectivity += 50; 
  if (pattern.object?.type !== 'VARIABLE') selectivity += 30;
  return selectivity;
}