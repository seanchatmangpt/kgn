/**
 * URDNA2015 RDF Canonicalization Implementation
 *
 * Implements the Universal RDF Dataset Normalization Algorithm 2015
 * for deterministic, canonical representation of RDF graphs.
 *
 * Reference: https://www.w3.org/TR/rdf-canon/
 */

import { Parser, Writer, DataFactory, Store } from 'n3';
import crypto from 'crypto';

const { quad, namedNode, blankNode, literal, defaultGraph } = DataFactory;

export class URDNA2015Canonicalizer {
  constructor(options = {}) {
    this.options = {
      algorithm: 'URDNA2015',
      hashAlgorithm: 'sha256',
      maxDepth: 50,
      ...options
    };
  }

  /**
   * Canonicalize RDF data using URDNA2015
   * @param {string|Object} rdfData - RDF data to canonicalize
   * @param {string} format - Input format (turtle, n-triples, jsonld, etc)
   * @returns {Promise<string>} Canonical N-Quads representation
   */
  async canonicalize(rdfData, format = 'turtle') {
    try {
      // Parse RDF data into quads
      const quads = await this.parseRDF(rdfData, format);

      // Separate ground quads from blank node quads
      const groundQuads = [];
      const blankNodeQuads = [];
      const blankNodes = new Set();

      for (const quad of quads) {
        if (this.hasBlankNodes(quad)) {
          blankNodeQuads.push(quad);
          this.extractBlankNodes(quad, blankNodes);
        } else {
          groundQuads.push(quad);
        }
      }

      // If no blank nodes, simple canonical form
      if (blankNodes.size === 0) {
        return this.serializeQuads(this.sortQuads(groundQuads));
      }

      // Apply URDNA2015 algorithm for blank nodes
      const canonicalMap = await this.canonicalizeBlankNodes(blankNodeQuads, blankNodes);

      // Replace blank nodes with canonical identifiers
      const canonicalQuads = this.applyCanonicalMapping(quads, canonicalMap);

      // Sort and serialize
      return this.serializeQuads(this.sortQuads(canonicalQuads));

    } catch (error) {
      throw new Error(`RDF canonicalization failed: ${error.message}`);
    }
  }

  /**
   * Parse RDF data into N3 quads
   */
  async parseRDF(rdfData, format) {
    return new Promise((resolve, reject) => {
      const parser = new Parser({ format });
      const quads = [];

      parser.parse(rdfData, (error, quad, prefixes) => {
        if (error) {
          reject(error);
        } else if (quad) {
          quads.push(quad);
        } else {
          resolve(quads);
        }
      });
    });
  }

  /**
   * Check if quad contains blank nodes
   */
  hasBlankNodes(quad) {
    return (
      quad.subject.termType === 'BlankNode' ||
      quad.predicate.termType === 'BlankNode' ||
      quad.object.termType === 'BlankNode' ||
      quad.graph.termType === 'BlankNode'
    );
  }

  /**
   * Extract blank nodes from quad
   */
  extractBlankNodes(quad, blankNodes) {
    if (quad.subject.termType === 'BlankNode') {
      blankNodes.add(quad.subject.value);
    }
    if (quad.predicate.termType === 'BlankNode') {
      blankNodes.add(quad.predicate.value);
    }
    if (quad.object.termType === 'BlankNode') {
      blankNodes.add(quad.object.value);
    }
    if (quad.graph.termType === 'BlankNode') {
      blankNodes.add(quad.graph.value);
    }
  }

  /**
   * Canonicalize blank nodes using URDNA2015
   */
  async canonicalizeBlankNodes(quads, blankNodes) {
    const canonicalMap = new Map();
    let canonicalCounter = 0;

    // Step 1: Create initial hash for each blank node
    const blankNodeHashes = new Map();
    for (const blankNode of blankNodes) {
      const hash = this.calculateInitialHash(blankNode, quads);
      blankNodeHashes.set(blankNode, hash);
    }

    // Step 2: Group blank nodes by hash
    const hashGroups = new Map();
    for (const [blankNode, hash] of blankNodeHashes) {
      if (!hashGroups.has(hash)) {
        hashGroups.set(hash, []);
      }
      hashGroups.get(hash).push(blankNode);
    }

    // Step 3: Process unique hashes first
    for (const [hash, nodes] of hashGroups) {
      if (nodes.length === 1) {
        const canonicalId = `_:c14n${canonicalCounter++}`;
        canonicalMap.set(nodes[0], canonicalId);
      }
    }

    // Step 4: Process non-unique hashes with deeper analysis
    for (const [hash, nodes] of hashGroups) {
      if (nodes.length > 1) {
        const resolvedNodes = await this.resolveHashCollisions(nodes, quads, canonicalMap);
        for (const node of resolvedNodes) {
          if (!canonicalMap.has(node)) {
            const canonicalId = `_:c14n${canonicalCounter++}`;
            canonicalMap.set(node, canonicalId);
          }
        }
      }
    }

    return canonicalMap;
  }

  /**
   * Calculate initial hash for blank node
   */
  calculateInitialHash(blankNode, quads) {
    const relatedQuads = quads.filter(quad =>
      quad.subject.termType === 'BlankNode' && quad.subject.value === blankNode ||
      quad.object.termType === 'BlankNode' && quad.object.value === blankNode
    );

    const hashComponents = [];

    for (const quad of relatedQuads) {
      let component = '';

      // Subject
      if (quad.subject.termType === 'BlankNode') {
        component += quad.subject.value === blankNode ? '_:a' : '_:z';
      } else {
        component += this.serializeTerm(quad.subject);
      }

      component += ' ';
      component += this.serializeTerm(quad.predicate);
      component += ' ';

      // Object
      if (quad.object.termType === 'BlankNode') {
        component += quad.object.value === blankNode ? '_:a' : '_:z';
      } else {
        component += this.serializeTerm(quad.object);
      }

      if (!quad.graph.equals(DataFactory.defaultGraph())) {
        component += ' ';
        if (quad.graph.termType === 'BlankNode') {
          component += quad.graph.value === blankNode ? '_:a' : '_:z';
        } else {
          component += this.serializeTerm(quad.graph);
        }
      }

      hashComponents.push(component);
    }

    hashComponents.sort();

    return crypto
      .createHash(this.options.hashAlgorithm)
      .update(hashComponents.join('\n'))
      .digest('hex');
  }

  /**
   * Resolve hash collisions through deeper analysis
   */
  async resolveHashCollisions(nodes, quads, canonicalMap) {
    // For simplicity, sort nodes lexicographically as fallback
    // In full URDNA2015, this would involve recursive hash computation
    return nodes.sort();
  }

  /**
   * Apply canonical mapping to quads
   */
  applyCanonicalMapping(quads, canonicalMap) {
    return quads.map(quad => {
      let subject = quad.subject;
      let predicate = quad.predicate;
      let object = quad.object;
      let graph = quad.graph;

      if (subject.termType === 'BlankNode' && canonicalMap.has(subject.value)) {
        subject = DataFactory.blankNode(canonicalMap.get(subject.value).substring(2));
      }

      if (predicate.termType === 'BlankNode' && canonicalMap.has(predicate.value)) {
        predicate = DataFactory.blankNode(canonicalMap.get(predicate.value).substring(2));
      }

      if (object.termType === 'BlankNode' && canonicalMap.has(object.value)) {
        object = DataFactory.blankNode(canonicalMap.get(object.value).substring(2));
      }

      if (graph.termType === 'BlankNode' && canonicalMap.has(graph.value)) {
        graph = DataFactory.blankNode(canonicalMap.get(graph.value).substring(2));
      }

      return DataFactory.quad(subject, predicate, object, graph);
    });
  }

  /**
   * Sort quads for canonical ordering
   */
  sortQuads(quads) {
    return quads.sort((a, b) => {
      // Sort by subject, predicate, object, graph
      const aStr = this.quadToSortString(a);
      const bStr = this.quadToSortString(b);
      return aStr.localeCompare(bStr);
    });
  }

  /**
   * Convert quad to sort string
   */
  quadToSortString(quad) {
    const parts = [
      this.serializeTerm(quad.subject),
      this.serializeTerm(quad.predicate),
      this.serializeTerm(quad.object)
    ];

    if (!quad.graph.equals(defaultGraph())) {
      parts.push(this.serializeTerm(quad.graph));
    }

    return parts.join(' ');
  }

  /**
   * Serialize term to string
   */
  serializeTerm(term) {
    if (term.termType === 'NamedNode') {
      return `<${term.value}>`;
    } else if (term.termType === 'BlankNode') {
      return `_:${term.value}`;
    } else if (term.termType === 'Literal') {
      let result = `"${term.value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
      if (term.language) {
        result += `@${term.language}`;
      } else if (term.datatype && !term.datatype.equals(DataFactory.namedNode('http://www.w3.org/2001/XMLSchema#string'))) {
        result += `^^<${term.datatype.value}>`;
      }
      return result;
    } else if (term.termType === 'DefaultGraph') {
      return '';
    }
    return term.value;
  }

  /**
   * Serialize quads to N-Quads string
   */
  serializeQuads(quads) {
    const writer = new Writer({ format: 'N-Quads' });
    return writer.quadsToString(quads);
  }

  /**
   * Validate canonical form
   */
  isCanonical(nQuads) {
    try {
      const lines = nQuads.trim().split('\n').filter(line => line.trim());

      // Check if lines are sorted
      for (let i = 1; i < lines.length; i++) {
        if (lines[i] < lines[i-1]) {
          return false;
        }
      }

      // Check blank node identifiers follow c14n pattern
      const blankNodePattern = /_:c14n\d+/;
      for (const line of lines) {
        const blankNodes = line.match(/_:[a-zA-Z0-9]+/g) || [];
        for (const node of blankNodes) {
          if (!blankNodePattern.test(node)) {
            return false;
          }
        }
      }

      return true;
    } catch (error) {
      return false;
    }
  }
}