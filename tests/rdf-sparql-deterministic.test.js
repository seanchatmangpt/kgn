/**
 * RDF/SPARQL Deterministic Behavior Validation Test
 *
 * This test validates that RDF/SPARQL operations produce deterministic results
 * across multiple executions, ensuring stable template generation.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { N3Store, DataFactory, Parser, Writer } from 'n3';
import { rdfFilters } from '../packages/kgen-templates/src/filters/rdf.js';

// Mock GraphOperations for testing
class GraphOperations {
  constructor() {
    this.graphs = new Map();
  }

  async loadGraph(rdfString, graphId = 'default') {
    const graph = {
      id: graphId,
      content: rdfString,
      triples: this.parseBasicTriples(rdfString),
      timestamp: Date.now()
    };

    this.graphs.set(graphId, graph);
    return graph;
  }

  parseBasicTriples(rdfString) {
    const lines = rdfString.split('\n');
    const triples = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('@') && !trimmed.startsWith('#')) {
        if (trimmed.includes(' ') && trimmed.endsWith('.')) {
          const parts = trimmed.slice(0, -1).split(' ');
          if (parts.length >= 3) {
            triples.push({
              subject: parts[0],
              predicate: parts[1],
              object: parts.slice(2).join(' ')
            });
          }
        }
      }
    }

    return triples;
  }
}

const { namedNode, literal, quad } = DataFactory;

describe('RDF/SPARQL Deterministic Behavior', () => {
  let graphOps;
  let n3Store;

  beforeEach(() => {
    graphOps = new GraphOperations();
    n3Store = new N3Store();
  });

  describe('Deterministic Triple Ordering', () => {
    it('should produce consistent ordering for identical RDF graphs', async () => {
      const rdfContent = `
        @prefix ex: <http://example.org/> .
        @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

        ex:Person a rdfs:Class ;
          rdfs:label "Person" .

        ex:Component a rdfs:Class ;
          rdfs:label "Component" .

        ex:john a ex:Person ;
          ex:name "John Doe" ;
          ex:age 30 .
      `;

      // Load the same graph multiple times
      const graph1 = await graphOps.loadGraph(rdfContent, 'test1');
      const graph2 = await graphOps.loadGraph(rdfContent, 'test2');
      const graph3 = await graphOps.loadGraph(rdfContent, 'test3');

      // Verify identical triple structures
      expect(graph1.triples.length).toBe(graph2.triples.length);
      expect(graph2.triples.length).toBe(graph3.triples.length);

      // Verify identical ordering
      for (let i = 0; i < graph1.triples.length; i++) {
        expect(graph1.triples[i]).toEqual(graph2.triples[i]);
        expect(graph2.triples[i]).toEqual(graph3.triples[i]);
      }
    });

    it('should maintain consistent ordering with N3 library', () => {
      const triples = [
        quad(namedNode('http://example.org/john'), namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode('http://example.org/Person')),
        quad(namedNode('http://example.org/john'), namedNode('http://example.org/name'), literal('John Doe')),
        quad(namedNode('http://example.org/john'), namedNode('http://example.org/age'), literal('30', namedNode('http://www.w3.org/2001/XMLSchema#integer'))),
        quad(namedNode('http://example.org/Person'), namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode('http://www.w3.org/2000/01/rdf-schema#Class')),
        quad(namedNode('http://example.org/Person'), namedNode('http://www.w3.org/2000/01/rdf-schema#label'), literal('Person'))
      ];

      // Add triples in different orders
      const store1 = new N3Store();
      const store2 = new N3Store();

      // Forward order
      triples.forEach(triple => store1.addQuad(triple));

      // Reverse order
      [...triples].reverse().forEach(triple => store2.addQuad(triple));

      // Get all quads and sort for comparison
      const quads1 = store1.getQuads().sort((a, b) => a.subject.value.localeCompare(b.subject.value));
      const quads2 = store2.getQuads().sort((a, b) => a.subject.value.localeCompare(b.subject.value));

      expect(quads1.length).toBe(quads2.length);
      expect(quads1).toEqual(quads2);
    });
  });

  describe('Deterministic SPARQL Query Results', () => {
    it('should produce consistent mock SPARQL results', async () => {
      const query = 'SELECT ?s ?p ?o WHERE { ?s ?p ?o }';

      // Execute the same query multiple times
      const results1 = await rdfFilters.sparql(query);
      const results2 = await rdfFilters.sparql(query);
      const results3 = await rdfFilters.sparql(query);

      // Verify identical results
      expect(results1).toEqual(results2);
      expect(results2).toEqual(results3);
      expect(results1.length).toBeGreaterThan(0);
    });

    it('should produce different but consistent results for different queries', async () => {
      const query1 = 'SELECT ?s ?p ?o WHERE { ?s ?p ?o }';
      const query2 = 'SELECT * WHERE { ?s rdf:type ?type }';

      // Get results for both queries multiple times
      const results1a = await rdfFilters.sparql(query1);
      const results1b = await rdfFilters.sparql(query1);
      const results2a = await rdfFilters.sparql(query2);
      const results2b = await rdfFilters.sparql(query2);

      // Same query should produce same results
      expect(results1a).toEqual(results1b);
      expect(results2a).toEqual(results2b);

      // Different queries should produce different results
      expect(results1a).not.toEqual(results2a);
    });

    it('should handle known queries with predefined results', async () => {
      const knownQuery = 'SELECT ?s ?p ?o WHERE { ?s ?p ?o }';
      const results = await rdfFilters.sparql(knownQuery);

      // Should return the predefined mock results
      expect(results).toEqual([
        { s: 'ex:Subject1', p: 'rdf:type', o: 'ex:Class1' },
        { s: 'ex:Subject2', p: 'rdfs:label', o: '"Example Label"' }
      ]);
    });
  });

  describe('RDF Filter Deterministic Behavior', () => {
    it('should produce consistent URI expansion', () => {
      const curie = 'rdf:type';

      const expanded1 = rdfFilters.expand(curie);
      const expanded2 = rdfFilters.expand(curie);
      const expanded3 = rdfFilters.expand(curie);

      expect(expanded1).toBe(expanded2);
      expect(expanded2).toBe(expanded3);
      expect(expanded1).toBe('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
    });

    it('should produce consistent URI contraction', () => {
      const uri = 'http://www.w3.org/2000/01/rdf-schema#label';

      const contracted1 = rdfFilters.contract(uri);
      const contracted2 = rdfFilters.contract(uri);
      const contracted3 = rdfFilters.contract(uri);

      expect(contracted1).toBe(contracted2);
      expect(contracted2).toBe(contracted3);
      expect(contracted1).toBe('rdfs:label');
    });

    it('should produce consistent blank node identifiers', () => {
      // Without ID - should be deterministic based on timestamp
      const blank1 = rdfFilters.blankNode();
      const blank2 = rdfFilters.blankNode();

      expect(blank1).toBe(blank2); // Should be same due to fixed timestamp
      expect(blank1).toMatch(/^_:blank\d+$/);

      // With ID - should be consistent
      const blankWithId1 = rdfFilters.blankNode('test');
      const blankWithId2 = rdfFilters.blankNode('test');

      expect(blankWithId1).toBe(blankWithId2);
      expect(blankWithId1).toBe('_:test');
    });

    it('should produce consistent RDF literals', () => {
      const value = 'Hello World';

      const literal1 = rdfFilters.rdfLiteral(value);
      const literal2 = rdfFilters.rdfLiteral(value);

      expect(literal1).toBe(literal2);
      expect(literal1).toBe('"Hello World"');

      // With language tag
      const litLang1 = rdfFilters.rdfLiteral(value, 'en');
      const litLang2 = rdfFilters.rdfLiteral(value, 'en');

      expect(litLang1).toBe(litLang2);
      expect(litLang1).toBe('"Hello World"@en');

      // With datatype
      const litType1 = rdfFilters.rdfLiteral('42', 'xsd:integer');
      const litType2 = rdfFilters.rdfLiteral('42', 'xsd:integer');

      expect(litType1).toBe(litType2);
      expect(litType1).toBe('"42"^^xsd:integer');
    });
  });

  describe('N3/Turtle Parsing Deterministic Behavior', () => {
    it('should parse Turtle consistently', () => {
      const turtleContent = `
        @prefix ex: <http://example.org/> .
        @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

        ex:Person a rdfs:Class ;
          rdfs:label "Person" .

        ex:john a ex:Person ;
          ex:name "John Doe" ;
          ex:age 30 .
      `;

      const parser1 = new Parser();
      const parser2 = new Parser();

      const quads1 = parser1.parse(turtleContent);
      const quads2 = parser2.parse(turtleContent);

      // Sort for consistent comparison
      const sortQuads = (quads) => quads.sort((a, b) =>
        a.subject.value.localeCompare(b.subject.value) ||
        a.predicate.value.localeCompare(b.predicate.value) ||
        a.object.value.localeCompare(b.object.value)
      );

      const sorted1 = sortQuads(quads1);
      const sorted2 = sortQuads(quads2);

      expect(sorted1).toEqual(sorted2);
      expect(sorted1.length).toBeGreaterThan(0);
    });

    it('should serialize to Turtle consistently', () => {
      const quads = [
        quad(namedNode('http://example.org/john'), namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode('http://example.org/Person')),
        quad(namedNode('http://example.org/john'), namedNode('http://example.org/name'), literal('John Doe')),
        quad(namedNode('http://example.org/Person'), namedNode('http://www.w3.org/2000/01/rdf-schema#label'), literal('Person'))
      ];

      const writer1 = new Writer();
      const writer2 = new Writer();

      quads.forEach(q => writer1.addQuad(q));
      quads.forEach(q => writer2.addQuad(q));

      const turtle1 = writer1.end();
      const turtle2 = writer2.end();

      // Normalize whitespace for comparison
      const normalize = (str) => str.replace(/\s+/g, ' ').trim();

      expect(normalize(turtle1)).toBe(normalize(turtle2));
    });
  });

  describe('Integration with Template System', () => {
    it('should provide consistent data to templates', async () => {
      const rdfData = `
        @prefix ex: <http://example.org/> .
        ex:Component a ex:Class ;
          ex:name "Button" ;
          ex:description "Interactive button element" .
      `;

      // Simulate template rendering with RDF data multiple times
      const templateData1 = {
        components: await rdfFilters.sparql('SELECT ?name ?desc WHERE { ?comp ex:name ?name ; ex:description ?desc }'),
        expandedUri: rdfFilters.expand('ex:Component'),
        literal: rdfFilters.rdfLiteral('Button'),
        resource: rdfFilters.rdfResource('http://example.org/Button')
      };

      const templateData2 = {
        components: await rdfFilters.sparql('SELECT ?name ?desc WHERE { ?comp ex:name ?name ; ex:description ?desc }'),
        expandedUri: rdfFilters.expand('ex:Component'),
        literal: rdfFilters.rdfLiteral('Button'),
        resource: rdfFilters.rdfResource('http://example.org/Button')
      };

      expect(templateData1).toEqual(templateData2);
    });
  });
});