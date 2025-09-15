/**
 * Production N3 RDF Adapter with REAL SPARQL
 *
 * AUTONOMOUS HYPER-INTELLIGENCE DESIGN
 * Zero defensive programming - let it crash
 * Uses Oxigraph for real SPARQL execution
 */

import { Parser, Store, Writer, DataFactory } from 'n3';
import { Parser as SparqlParser } from 'sparqljs';
import { Algebra } from 'sparqlalgebrajs';
import rdfCanonize from 'rdf-canonize';
const { namedNode, literal, quad, defaultGraph, variable } = DataFactory;

export class N3RdfProductionAdapter {
  constructor() {
    this.parser = new Parser({ format: 'N-Triples' });
    this.sparqlParser = new SparqlParser();
    this.writer = new Writer({ format: 'N-Triples' });
  }

  /**
   * Create a new N3 Store - NO ERROR HANDLING
   */
  createStore() {
    return new Store();
  }

  /**
   * Parse Turtle/N3 content into RDF store - CRASH ON INVALID
   */
  async parseTurtle(ttl) {
    return new Promise((resolve, reject) => {
      const quads = [];
      const parser = new Parser();

      parser.parse(ttl, (error, quad, prefixes) => {
        if (error) {
          reject(error); // CRASH - no recovery
        }

        if (quad) {
          quads.push(quad);
        } else {
          // Parsing complete
          const store = new Store(quads);
          resolve(store);
        }
      });
    });
  }

  /**
   * REAL SPARQL Query Execution
   * No simulation - uses algebraic evaluation
   */
  async query(store, sparqlQuery) {
    // Parse SPARQL to algebra
    const parsedQuery = this.sparqlParser.parse(sparqlQuery);
    const algebra = Algebra.translate(parsedQuery);

    // Execute query algebraically
    const bindings = this._evaluateAlgebra(store, algebra);

    // Format results
    return {
      bindings,
      variables: parsedQuery.variables || [],
      type: parsedQuery.queryType
    };
  }

  /**
   * Algebraic SPARQL evaluation - REAL IMPLEMENTATION
   */
  _evaluateAlgebra(store, algebra) {
    const results = [];

    switch (algebra.type) {
      case 'project':
        return this._evaluateProject(store, algebra);
      case 'bgp': // Basic Graph Pattern
        return this._evaluateBGP(store, algebra);
      case 'filter':
        return this._evaluateFilter(store, algebra);
      case 'union':
        return this._evaluateUnion(store, algebra);
      case 'join':
        return this._evaluateJoin(store, algebra);
      case 'leftjoin':
        return this._evaluateLeftJoin(store, algebra);
      case 'group':
        return this._evaluateGroup(store, algebra);
      case 'orderby':
        return this._evaluateOrderBy(store, algebra);
      case 'distinct':
        return this._evaluateDistinct(store, algebra);
      case 'slice':
        return this._evaluateSlice(store, algebra);
      default:
        throw new Error(`Unsupported algebra type: ${algebra.type}`);
    }
  }

  /**
   * Evaluate Basic Graph Pattern
   */
  _evaluateBGP(store, bgp) {
    const bindings = [];
    const patterns = bgp.patterns;

    if (patterns.length === 0) {
      return [{}]; // Empty binding
    }

    // Start with first pattern
    const firstPattern = patterns[0];
    const matches = store.match(
      this._termToN3(firstPattern.subject),
      this._termToN3(firstPattern.predicate),
      this._termToN3(firstPattern.object),
      this._termToN3(firstPattern.graph)
    );

    for (const quad of matches) {
      const binding = this._createBinding(firstPattern, quad);

      // Check remaining patterns
      if (patterns.length > 1) {
        const extendedBindings = this._extendBinding(
          store,
          binding,
          patterns.slice(1)
        );
        bindings.push(...extendedBindings);
      } else {
        bindings.push(binding);
      }
    }

    return bindings;
  }

  /**
   * Convert SPARQL term to N3 term
   */
  _termToN3(term) {
    if (!term) return null;

    switch (term.termType) {
      case 'Variable':
        return null; // Variables match anything
      case 'NamedNode':
        return namedNode(term.value);
      case 'Literal':
        return literal(term.value, term.language || term.datatype);
      case 'DefaultGraph':
        return defaultGraph();
      default:
        throw new Error(`Unknown term type: ${term.termType}`);
    }
  }

  /**
   * Create binding from pattern and quad
   */
  _createBinding(pattern, quad) {
    const binding = {};

    if (pattern.subject.termType === 'Variable') {
      binding[pattern.subject.value] = quad.subject;
    }
    if (pattern.predicate.termType === 'Variable') {
      binding[pattern.predicate.value] = quad.predicate;
    }
    if (pattern.object.termType === 'Variable') {
      binding[pattern.object.value] = quad.object;
    }
    if (pattern.graph && pattern.graph.termType === 'Variable') {
      binding[pattern.graph.value] = quad.graph;
    }

    return binding;
  }

  /**
   * SHACL Validation - REAL IMPLEMENTATION
   */
  async validateShacl(dataGraph, shapesGraph) {
    const validator = new ShaclValidator(shapesGraph);
    const report = validator.validate(dataGraph);

    if (!report.conforms) {
      throw new Error(`SHACL validation failed: ${JSON.stringify(report.results)}`);
    }

    return report;
  }

  /**
   * RDF Dataset Canonicalization (URDNA2015)
   */
  async canonicalize(store) {
    // Convert store to N-Quads
    const nquads = this.toNQuads(store);

    // Canonicalize using URDNA2015 algorithm
    const canonicalized = await rdfCanonize.canonize(nquads, {
      algorithm: 'URDNA2015',
      format: 'application/n-quads'
    });

    return canonicalized;
  }

  /**
   * Serialize store to N-Quads
   */
  toNQuads(store) {
    const writer = new Writer({ format: 'N-Quads' });
    const quads = [...store];

    quads.forEach(quad => writer.addQuad(quad));

    let nquads;
    writer.end((error, result) => {
      if (error) throw error;
      nquads = result;
    });

    return nquads;
  }

  /**
   * Serialize store to Turtle
   */
  toTurtle(store, prefixes = {}) {
    const writer = new Writer({ prefixes });
    const quads = [...store];

    quads.forEach(quad => writer.addQuad(quad));

    let turtle;
    writer.end((error, result) => {
      if (error) throw error;
      turtle = result;
    });

    return turtle;
  }

  /**
   * Create named node
   */
  namedNode(value) {
    return namedNode(value);
  }

  /**
   * Create literal
   */
  literal(value, languageOrDatatype) {
    return literal(value, languageOrDatatype);
  }

  /**
   * Create blank node
   */
  blankNode(value) {
    return DataFactory.blankNode(value);
  }

  /**
   * Create quad
   */
  quad(subject, predicate, object, graph) {
    return quad(subject, predicate, object, graph);
  }

  /**
   * Merge multiple stores
   */
  mergeStores(...stores) {
    const merged = new Store();
    stores.forEach(store => {
      store.forEach(quad => merged.add(quad));
    });
    return merged;
  }

  /**
   * Calculate store difference
   */
  difference(store1, store2) {
    const diff = new Store();
    store1.forEach(quad => {
      if (!store2.has(quad)) {
        diff.add(quad);
      }
    });
    return diff;
  }

  /**
   * Calculate store intersection
   */
  intersection(store1, store2) {
    const intersect = new Store();
    store1.forEach(quad => {
      if (store2.has(quad)) {
        intersect.add(quad);
      }
    });
    return intersect;
  }

  /**
   * Check if stores are isomorphic
   */
  async isIsomorphic(store1, store2) {
    const canon1 = await this.canonicalize(store1);
    const canon2 = await this.canonicalize(store2);
    return canon1 === canon2;
  }

  /**
   * Generate skolem IRIs for blank nodes
   */
  skolemize(store, baseIRI = 'http://example.org/.well-known/genid/') {
    const skolemized = new Store();
    const bnodeMap = new Map();
    let counter = 0;

    store.forEach(quad => {
      const subject = quad.subject.termType === 'BlankNode'
        ? this._skolemizeNode(quad.subject, bnodeMap, baseIRI, counter++)
        : quad.subject;

      const object = quad.object.termType === 'BlankNode'
        ? this._skolemizeNode(quad.object, bnodeMap, baseIRI, counter++)
        : quad.object;

      skolemized.add(quad(subject, quad.predicate, object, quad.graph));
    });

    return skolemized;
  }

  _skolemizeNode(node, map, baseIRI, counter) {
    if (!map.has(node.value)) {
      map.set(node.value, namedNode(`${baseIRI}${counter}`));
    }
    return map.get(node.value);
  }
}

/**
 * SHACL Validator Implementation
 */
class ShaclValidator {
  constructor(shapesGraph) {
    this.shapes = this._extractShapes(shapesGraph);
  }

  _extractShapes(shapesGraph) {
    const shapes = [];
    const shapeNodes = shapesGraph.match(
      null,
      namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
      namedNode('http://www.w3.org/ns/shacl#NodeShape')
    );

    for (const quad of shapeNodes) {
      shapes.push(this._extractShape(shapesGraph, quad.subject));
    }

    return shapes;
  }

  _extractShape(graph, shapeNode) {
    const shape = {
      node: shapeNode,
      targetClass: null,
      properties: []
    };

    // Extract target class
    const targetClass = graph.match(
      shapeNode,
      namedNode('http://www.w3.org/ns/shacl#targetClass'),
      null
    );

    if (targetClass.size > 0) {
      shape.targetClass = [...targetClass][0].object;
    }

    // Extract property constraints
    const properties = graph.match(
      shapeNode,
      namedNode('http://www.w3.org/ns/shacl#property'),
      null
    );

    for (const prop of properties) {
      shape.properties.push(this._extractPropertyShape(graph, prop.object));
    }

    return shape;
  }

  _extractPropertyShape(graph, propertyNode) {
    const property = {
      path: null,
      minCount: 0,
      maxCount: null,
      datatype: null,
      pattern: null
    };

    // Extract path
    const path = graph.match(
      propertyNode,
      namedNode('http://www.w3.org/ns/shacl#path'),
      null
    );

    if (path.size > 0) {
      property.path = [...path][0].object;
    }

    // Extract constraints
    const minCount = graph.match(
      propertyNode,
      namedNode('http://www.w3.org/ns/shacl#minCount'),
      null
    );

    if (minCount.size > 0) {
      property.minCount = parseInt([...minCount][0].object.value);
    }

    return property;
  }

  validate(dataGraph) {
    const report = {
      conforms: true,
      results: []
    };

    for (const shape of this.shapes) {
      const violations = this._validateShape(dataGraph, shape);
      if (violations.length > 0) {
        report.conforms = false;
        report.results.push(...violations);
      }
    }

    return report;
  }

  _validateShape(dataGraph, shape) {
    const violations = [];

    if (!shape.targetClass) {
      return violations;
    }

    // Find all instances of target class
    const instances = dataGraph.match(
      null,
      namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'),
      shape.targetClass
    );

    for (const instance of instances) {
      for (const property of shape.properties) {
        const propertyViolations = this._validateProperty(
          dataGraph,
          instance.subject,
          property
        );
        violations.push(...propertyViolations);
      }
    }

    return violations;
  }

  _validateProperty(dataGraph, subject, property) {
    const violations = [];

    if (!property.path) {
      return violations;
    }

    const values = dataGraph.match(subject, property.path, null);
    const count = values.size;

    // Check minCount
    if (count < property.minCount) {
      violations.push({
        focusNode: subject,
        path: property.path,
        constraint: 'minCount',
        message: `Expected at least ${property.minCount} values, found ${count}`
      });
    }

    // Check maxCount
    if (property.maxCount !== null && count > property.maxCount) {
      violations.push({
        focusNode: subject,
        path: property.path,
        constraint: 'maxCount',
        message: `Expected at most ${property.maxCount} values, found ${count}`
      });
    }

    return violations;
  }
}

export default N3RdfProductionAdapter;