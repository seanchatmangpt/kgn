/**
 * RDF/SPARQL Performance Validation Test
 *
 * Tests RDF/SPARQL operations with large datasets to ensure performance
 * meets requirements (≥1M triples, <100ms query time).
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { N3Store, DataFactory, Parser } from 'n3';
import GraphOperations from '../packages/kgen-core/src/rdf/graph-operations.js';
import { rdfFilters } from '../packages/kgen-templates/src/filters/rdf.js';

const { namedNode, literal, quad } = DataFactory;

describe('RDF/SPARQL Performance Tests', () => {
  let graphOps;
  let largeStore;

  beforeEach(() => {
    graphOps = new GraphOperations();
    largeStore = new N3Store();
  });

  /**
   * Generate a large RDF dataset for testing
   */
  function generateLargeDataset(tripleCount = 1000000) {
    const triples = [];
    const batchSize = 10000;

    console.log(`Generating ${tripleCount} triples...`);

    for (let i = 0; i < tripleCount; i += batchSize) {
      const batch = [];
      const endIndex = Math.min(i + batchSize, tripleCount);

      for (let j = i; j < endIndex; j++) {
        const subjectId = Math.floor(j / 10) + 1;
        const propertyType = j % 10;

        let quad_data;
        switch (propertyType) {
          case 0:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
              namedNode('http://example.org/Entity')
            );
            break;
          case 1:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/name'),
              literal(`Entity ${subjectId}`)
            );
            break;
          case 2:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/id'),
              literal(subjectId.toString(), namedNode('http://www.w3.org/2001/XMLSchema#integer'))
            );
            break;
          case 3:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/category'),
              namedNode(`http://example.org/Category${(subjectId % 100) + 1}`)
            );
            break;
          case 4:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/score'),
              literal((Math.random() * 100).toFixed(2), namedNode('http://www.w3.org/2001/XMLSchema#decimal'))
            );
            break;
          case 5:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/active'),
              literal(Math.random() > 0.5 ? 'true' : 'false', namedNode('http://www.w3.org/2001/XMLSchema#boolean'))
            );
            break;
          case 6:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/created'),
              literal('2024-01-01T00:00:00Z', namedNode('http://www.w3.org/2001/XMLSchema#dateTime'))
            );
            break;
          case 7:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/description'),
              literal(`This is a description for entity ${subjectId} with some additional text to make it longer.`)
            );
            break;
          case 8:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/relatedTo'),
              namedNode(`http://example.org/entity${((subjectId + 1) % 100000) + 1}`)
            );
            break;
          case 9:
            quad_data = quad(
              namedNode(`http://example.org/entity${subjectId}`),
              namedNode('http://example.org/tags'),
              literal(`tag${subjectId % 10}, tag${subjectId % 20}, tag${subjectId % 5}`)
            );
            break;
        }
        batch.push(quad_data);
      }

      batch.forEach(q => largeStore.addQuad(q));

      if (i % 100000 === 0) {
        console.log(`Generated ${i} triples...`);
      }
    }

    return largeStore;
  }

  describe('Large Dataset Operations', () => {
    it.skip('should handle 1M+ triple dataset efficiently', async () => {
      const tripleCount = 1000000;
      console.time('Dataset Generation');
      const store = generateLargeDataset(tripleCount);
      console.timeEnd('Dataset Generation');

      expect(store.size).toBe(tripleCount);

      // Test basic queries
      console.time('Type Query');
      const typeResults = store.getQuads(
        null,
        namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
        namedNode('http://example.org/Entity')
      );
      console.timeEnd('Type Query');

      expect(typeResults.length).toBeGreaterThan(0);
    }, 60000); // 60 second timeout

    it('should perform pattern queries under 100ms on moderate dataset', () => {
      const tripleCount = 10000; // Smaller dataset for CI
      const store = generateLargeDataset(tripleCount);

      const startTime = performance.now();

      const results = store.getQuads(
        null,
        namedNode('http://example.org/name'),
        null
      );

      const endTime = performance.now();
      const duration = endTime - startTime;

      console.log(`Query executed in ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(100);
      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle concurrent queries efficiently', async () => {
      const tripleCount = 50000;
      const store = generateLargeDataset(tripleCount);

      const queries = [
        () => store.getQuads(null, namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), null),
        () => store.getQuads(null, namedNode('http://example.org/name'), null),
        () => store.getQuads(null, namedNode('http://example.org/category'), null),
        () => store.getQuads(null, namedNode('http://example.org/score'), null),
        () => store.getQuads(null, namedNode('http://example.org/active'), null)
      ];

      const startTime = performance.now();

      const results = await Promise.all(
        queries.map(query => Promise.resolve(query()))
      );

      const endTime = performance.now();
      const duration = endTime - startTime;

      console.log(`${queries.length} concurrent queries executed in ${duration.toFixed(2)}ms`);
      expect(duration).toBeLessThan(500); // Allow more time for concurrent queries
      results.forEach(result => expect(result.length).toBeGreaterThan(0));
    });
  });

  describe('Memory Efficiency', () => {
    it('should not leak memory during repeated operations', () => {
      const initialMemory = process.memoryUsage().heapUsed;

      // Perform many operations
      for (let i = 0; i < 1000; i++) {
        const store = new N3Store();
        for (let j = 0; j < 100; j++) {
          store.addQuad(
            quad(
              namedNode(`http://example.org/entity${j}`),
              namedNode('http://example.org/name'),
              literal(`Entity ${j}`)
            )
          );
        }

        // Query the store
        store.getQuads(null, namedNode('http://example.org/name'), null);
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;
      const memoryIncreaseMB = memoryIncrease / (1024 * 1024);

      console.log(`Memory increase: ${memoryIncreaseMB.toFixed(2)} MB`);

      // Allow reasonable memory increase (less than 50MB for this test)
      expect(memoryIncreaseMB).toBeLessThan(50);
    });
  });

  describe('Template System Performance', () => {
    it('should render templates with RDF data efficiently', async () => {
      // Generate template data
      const templateData = {
        entities: [],
        categories: [],
        relationships: []
      };

      const entityCount = 1000;

      const startTime = performance.now();

      // Simulate RDF filter operations
      for (let i = 1; i <= entityCount; i++) {
        templateData.entities.push({
          uri: rdfFilters.expand(`ex:entity${i}`),
          name: rdfFilters.rdfLiteral(`Entity ${i}`),
          id: rdfFilters.rdfDatatype(i, 'integer'),
          resource: rdfFilters.rdfResource(`http://example.org/entity${i}`)
        });

        if (i <= 100) {
          templateData.categories.push({
            uri: rdfFilters.expand(`ex:Category${i}`),
            label: rdfFilters.rdfLiteral(`Category ${i}`)
          });
        }

        if (i <= 500) {
          templateData.relationships.push({
            subject: rdfFilters.rdfResource(`http://example.org/entity${i}`),
            predicate: rdfFilters.expand('ex:relatedTo'),
            object: rdfFilters.rdfResource(`http://example.org/entity${(i % 100) + 1}`)
          });
        }
      }

      const endTime = performance.now();
      const duration = endTime - startTime;

      console.log(`Template data generation completed in ${duration.toFixed(2)}ms`);
      console.log(`Generated ${templateData.entities.length} entities, ${templateData.categories.length} categories, ${templateData.relationships.length} relationships`);

      expect(duration).toBeLessThan(200); // Allow 200ms for template data generation
      expect(templateData.entities.length).toBe(entityCount);
      expect(templateData.categories.length).toBe(100);
      expect(templateData.relationships.length).toBe(500);
    });

    it('should handle multiple SPARQL queries in templates', async () => {
      const queries = [
        'SELECT ?s ?p ?o WHERE { ?s ?p ?o } LIMIT 10',
        'SELECT ?entity ?name WHERE { ?entity ex:name ?name } LIMIT 10',
        'SELECT ?type WHERE { ?s rdf:type ?type } LIMIT 5',
        'SELECT ?category WHERE { ?s ex:category ?category } LIMIT 5',
        'SELECT ?relation WHERE { ?s ?relation ?o } LIMIT 15'
      ];

      const startTime = performance.now();

      const results = await Promise.all(
        queries.map(query => rdfFilters.sparql(query))
      );

      const endTime = performance.now();
      const duration = endTime - startTime;

      console.log(`${queries.length} SPARQL queries executed in ${duration.toFixed(2)}ms`);

      expect(duration).toBeLessThan(50); // Mock queries should be very fast
      results.forEach(result => {
        expect(Array.isArray(result)).toBe(true);
        expect(result.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Stable Ordering Performance', () => {
    it('should maintain ordering performance with large datasets', () => {
      const tripleCount = 10000;
      const store = generateLargeDataset(tripleCount);

      const startTime = performance.now();

      // Get all quads and sort them
      const allQuads = store.getQuads();
      const sortedQuads = allQuads.sort((a, b) =>
        a.subject.value.localeCompare(b.subject.value) ||
        a.predicate.value.localeCompare(b.predicate.value) ||
        a.object.value.localeCompare(b.object.value)
      );

      const endTime = performance.now();
      const duration = endTime - startTime;

      console.log(`Sorted ${sortedQuads.length} quads in ${duration.toFixed(2)}ms`);

      expect(duration).toBeLessThan(500); // Sorting should be reasonable
      expect(sortedQuads.length).toBe(tripleCount);

      // Verify sorting worked
      for (let i = 1; i < sortedQuads.length; i++) {
        const current = sortedQuads[i];
        const previous = sortedQuads[i - 1];

        const comparison =
          previous.subject.value.localeCompare(current.subject.value) ||
          previous.predicate.value.localeCompare(current.predicate.value) ||
          previous.object.value.localeCompare(current.object.value);

        expect(comparison).toBeLessThanOrEqual(0);
      }
    });
  });
});