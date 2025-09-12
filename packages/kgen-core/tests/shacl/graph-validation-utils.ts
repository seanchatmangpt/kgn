/**
 * Graph Validation Utilities
 * 
 * Utility functions for preparing test data, creating graph assertions,
 * and validating RDF graphs in SHACL testing scenarios.
 */

import { Store, Parser, Writer, DataFactory, Util } from 'n3';
import type { Quad, NamedNode, Literal, BlankNode, Term } from '@rdfjs/types';
import { expect } from 'vitest';
import crypto from 'node:crypto';

const { namedNode, literal, defaultGraph, quad, blankNode } = DataFactory;

/**
 * Graph builder for creating test RDF data
 */
export class GraphBuilder {
  private store = new Store();
  private prefixes = new Map<string, string>();

  constructor() {
    // Default prefixes
    this.addPrefix('rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#');
    this.addPrefix('rdfs', 'http://www.w3.org/2000/01/rdf-schema#');
    this.addPrefix('xsd', 'http://www.w3.org/2001/XMLSchema#');
    this.addPrefix('sh', 'http://www.w3.org/ns/shacl#');
    this.addPrefix('ex', 'http://example.org/');
  }

  /**
   * Add a prefix mapping
   */
  addPrefix(prefix: string, uri: string): this {
    this.prefixes.set(prefix, uri);
    return this;
  }

  /**
   * Add a triple to the graph
   */
  addTriple(subject: string, predicate: string, object: string | number | boolean): this {
    const s = this.createTerm(subject);
    const p = this.createTerm(predicate) as NamedNode;
    const o = this.createTerm(object);
    
    this.store.addQuad(quad(s, p, o, defaultGraph()));
    return this;
  }

  /**
   * Add multiple triples for the same subject
   */
  addSubject(subject: string, properties: Record<string, any>): this {
    for (const [predicate, value] of Object.entries(properties)) {
      if (Array.isArray(value)) {
        value.forEach(v => this.addTriple(subject, predicate, v));
      } else {
        this.addTriple(subject, predicate, value);
      }
    }
    return this;
  }

  /**
   * Add a class instance
   */
  addClass(subject: string, className: string, properties: Record<string, any> = {}): this {
    this.addTriple(subject, 'rdf:type', className);
    this.addSubject(subject, properties);
    return this;
  }

  /**
   * Create a literal with datatype
   */
  createTypedLiteral(value: any, datatype: string): Literal {
    const datatypeUri = this.expandPrefix(datatype);
    return literal(value.toString(), namedNode(datatypeUri));
  }

  /**
   * Create a language-tagged literal
   */
  createLangLiteral(value: string, language: string): Literal {
    return literal(value, language);
  }

  /**
   * Generate test data with patterns
   */
  generateTestData(pattern: {
    classType: string;
    count: number;
    properties: Record<string, {
      type: 'string' | 'integer' | 'decimal' | 'boolean' | 'uri';
      values?: any[];
      generator?: () => any;
    }>;
  }): this {
    for (let i = 0; i < pattern.count; i++) {
      const subject = `ex:item${i}`;
      const properties: Record<string, any> = {};

      for (const [prop, config] of Object.entries(pattern.properties)) {
        if (config.values) {
          properties[prop] = config.values[i % config.values.length];
        } else if (config.generator) {
          properties[prop] = config.generator();
        } else {
          // Default generators
          switch (config.type) {
            case 'string':
              properties[prop] = `value${i}`;
              break;
            case 'integer':
              properties[prop] = this.createTypedLiteral(i, 'xsd:integer');
              break;
            case 'decimal':
              properties[prop] = this.createTypedLiteral((i * 1.5).toFixed(2), 'xsd:decimal');
              break;
            case 'boolean':
              properties[prop] = this.createTypedLiteral(i % 2 === 0, 'xsd:boolean');
              break;
            case 'uri':
              properties[prop] = `ex:ref${i}`;
              break;
          }
        }
      }

      this.addClass(subject, pattern.classType, properties);
    }
    return this;
  }

  /**
   * Build and return the graph as Turtle
   */
  build(): string {
    const writer = new Writer({ prefixes: Object.fromEntries(this.prefixes) });
    const quads = this.store.getQuads(null, null, null, null);
    
    return new Promise<string>((resolve, reject) => {
      writer.quadWriter.end(quads, (error: Error | null, result: string) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      });
    }) as any;
  }

  /**
   * Get the internal store
   */
  getStore(): Store {
    return this.store;
  }

  /**
   * Get quads array
   */
  getQuads(): Quad[] {
    return this.store.getQuads(null, null, null, null);
  }

  /**
   * Clear the graph
   */
  clear(): this {
    this.store.removeQuads(this.store.getQuads(null, null, null, null));
    return this;
  }

  private createTerm(value: any): Term {
    if (typeof value === 'string') {
      if (value.startsWith('http://') || value.startsWith('https://')) {
        return namedNode(value);
      } else if (value.includes(':')) {
        return namedNode(this.expandPrefix(value));
      } else if (value.startsWith('_:')) {
        return blankNode(value.substring(2));
      } else {
        return literal(value);
      }
    } else if (typeof value === 'number') {
      const datatype = Number.isInteger(value) ? 'xsd:integer' : 'xsd:decimal';
      return this.createTypedLiteral(value, datatype);
    } else if (typeof value === 'boolean') {
      return this.createTypedLiteral(value, 'xsd:boolean');
    } else {
      return literal(value.toString());
    }
  }

  private expandPrefix(prefixed: string): string {
    if (!prefixed.includes(':')) return prefixed;
    
    const [prefix, local] = prefixed.split(':', 2);
    const baseUri = this.prefixes.get(prefix);
    
    if (baseUri) {
      return baseUri + local;
    }
    
    return prefixed;
  }
}

/**
 * SHACL Shape builder for creating test shapes
 */
export class ShapeBuilder {
  private store = new Store();
  private prefixes = new Map<string, string>();
  private shapeCounter = 0;

  constructor() {
    this.addPrefix('sh', 'http://www.w3.org/ns/shacl#');
    this.addPrefix('ex', 'http://example.org/');
    this.addPrefix('xsd', 'http://www.w3.org/2001/XMLSchema#');
    this.addPrefix('rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#');
  }

  addPrefix(prefix: string, uri: string): this {
    this.prefixes.set(prefix, uri);
    return this;
  }

  /**
   * Create a node shape
   */
  nodeShape(config: {
    id?: string;
    targetClass?: string;
    targetNode?: string;
    constraints?: ConstraintConfig[];
    properties?: PropertyShapeConfig[];
  }): this {
    const shapeId = config.id || `ex:Shape${this.shapeCounter++}`;
    
    this.addTriple(shapeId, 'rdf:type', 'sh:NodeShape');
    
    if (config.targetClass) {
      this.addTriple(shapeId, 'sh:targetClass', config.targetClass);
    }
    
    if (config.targetNode) {
      this.addTriple(shapeId, 'sh:targetNode', config.targetNode);
    }
    
    if (config.constraints) {
      this.addConstraints(shapeId, config.constraints);
    }
    
    if (config.properties) {
      config.properties.forEach(prop => {
        const propShapeId = `_:prop${this.shapeCounter++}`;
        this.addTriple(shapeId, 'sh:property', propShapeId);
        this.propertyShapeInternal(propShapeId, prop);
      });
    }
    
    return this;
  }

  /**
   * Create a property shape
   */
  propertyShape(config: PropertyShapeConfig): this {
    const shapeId = config.id || `ex:PropertyShape${this.shapeCounter++}`;
    this.propertyShapeInternal(shapeId, config);
    return this;
  }

  private propertyShapeInternal(shapeId: string, config: PropertyShapeConfig): void {
    this.addTriple(shapeId, 'rdf:type', 'sh:PropertyShape');
    
    if (config.path) {
      this.addTriple(shapeId, 'sh:path', config.path);
    }
    
    if (config.constraints) {
      this.addConstraints(shapeId, config.constraints);
    }
  }

  private addConstraints(shapeId: string, constraints: ConstraintConfig[]): void {
    constraints.forEach(constraint => {
      const property = `sh:${constraint.type}`;\n      \n      if (Array.isArray(constraint.value)) {\n        // Handle list values (e.g., sh:in)\n        const listId = `_:list${this.shapeCounter++}`;\n        this.addTriple(shapeId, property, listId);\n        this.addList(listId, constraint.value);\n      } else {\n        this.addTriple(shapeId, property, constraint.value);\n      }\n    });\n  }\n\n  private addList(listId: string, values: any[]): void {\n    if (values.length === 0) {\n      this.addTriple(listId, 'rdf:first', 'rdf:nil');\n      return;\n    }\n    \n    let currentNode = listId;\n    \n    for (let i = 0; i < values.length; i++) {\n      this.addTriple(currentNode, 'rdf:first', values[i]);\n      \n      if (i === values.length - 1) {\n        this.addTriple(currentNode, 'rdf:rest', 'rdf:nil');\n      } else {\n        const nextNode = `_:list${this.shapeCounter++}`;\n        this.addTriple(currentNode, 'rdf:rest', nextNode);\n        currentNode = nextNode;\n      }\n    }\n  }\n\n  private addTriple(subject: string, predicate: string, object: any): void {\n    const s = this.createTerm(subject);\n    const p = this.createTerm(predicate) as NamedNode;\n    const o = this.createTerm(object);\n    \n    this.store.addQuad(quad(s, p, o, defaultGraph()));\n  }\n\n  private createTerm(value: any): Term {\n    if (typeof value === 'string') {\n      if (value.startsWith('http://') || value.startsWith('https://')) {\n        return namedNode(value);\n      } else if (value.includes(':')) {\n        return namedNode(this.expandPrefix(value));\n      } else if (value.startsWith('_:')) {\n        return blankNode(value.substring(2));\n      } else {\n        return literal(value);\n      }\n    } else if (typeof value === 'number') {\n      return literal(value.toString(), namedNode('http://www.w3.org/2001/XMLSchema#decimal'));\n    } else if (typeof value === 'boolean') {\n      return literal(value.toString(), namedNode('http://www.w3.org/2001/XMLSchema#boolean'));\n    } else {\n      return literal(value.toString());\n    }\n  }\n\n  private expandPrefix(prefixed: string): string {\n    if (!prefixed.includes(':')) return prefixed;\n    \n    const [prefix, local] = prefixed.split(':', 2);\n    const baseUri = this.prefixes.get(prefix);\n    \n    if (baseUri) {\n      return baseUri + local;\n    }\n    \n    return prefixed;\n  }\n\n  /**\n   * Build the shapes graph as Turtle\n   */\n  build(): string {\n    const writer = new Writer({ prefixes: Object.fromEntries(this.prefixes) });\n    const quads = this.store.getQuads(null, null, null, null);\n    \n    return new Promise<string>((resolve, reject) => {\n      writer.quadWriter.end(quads, (error: Error | null, result: string) => {\n        if (error) {\n          reject(error);\n        } else {\n          resolve(result);\n        }\n      });\n    }) as any;\n  }\n\n  getQuads(): Quad[] {\n    return this.store.getQuads(null, null, null, null);\n  }\n\n  clear(): this {\n    this.store.removeQuads(this.store.getQuads(null, null, null, null));\n    this.shapeCounter = 0;\n    return this;\n  }\n}\n\n/**\n * Constraint configuration interface\n */\nexport interface ConstraintConfig {\n  type: string;\n  value: any;\n}\n\n/**\n * Property shape configuration interface\n */\nexport interface PropertyShapeConfig {\n  id?: string;\n  path?: string;\n  constraints?: ConstraintConfig[];\n}\n\n/**\n * Graph validation utilities\n */\nexport class GraphValidator {\n  /**\n   * Parse RDF data into quads\n   */\n  static async parseRDF(rdfData: string, format: string = 'turtle'): Promise<Quad[]> {\n    return new Promise((resolve, reject) => {\n      const parser = new Parser({ format });\n      const quads: Quad[] = [];\n      \n      parser.parse(rdfData, (error, quad, prefixes) => {\n        if (error) {\n          reject(error);\n        } else if (quad) {\n          quads.push(quad);\n        } else {\n          resolve(quads);\n        }\n      });\n    });\n  }\n\n  /**\n   * Convert quads to Turtle format\n   */\n  static async quadsToTurtle(quads: Quad[], prefixes: Record<string, string> = {}): Promise<string> {\n    return new Promise((resolve, reject) => {\n      const writer = new Writer({ prefixes });\n      \n      writer.quadWriter.end(quads, (error: Error | null, result: string) => {\n        if (error) {\n          reject(error);\n        } else {\n          resolve(result);\n        }\n      });\n    });\n  }\n\n  /**\n   * Count triples in a graph\n   */\n  static countTriples(rdfData: string): Promise<number> {\n    return this.parseRDF(rdfData).then(quads => quads.length);\n  }\n\n  /**\n   * Find subjects of a specific type\n   */\n  static async findSubjectsByType(rdfData: string, classType: string): Promise<string[]> {\n    const quads = await this.parseRDF(rdfData);\n    const typeProperty = namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');\n    const typeUri = namedNode(classType.startsWith('http') ? classType : `http://example.org/${classType}`);\n    \n    return quads\n      .filter(quad => quad.predicate.equals(typeProperty) && quad.object.equals(typeUri))\n      .map(quad => quad.subject.value);\n  }\n\n  /**\n   * Get all properties of a subject\n   */\n  static async getSubjectProperties(rdfData: string, subject: string): Promise<Record<string, any[]>> {\n    const quads = await this.parseRDF(rdfData);\n    const subjectNode = namedNode(subject.startsWith('http') ? subject : `http://example.org/${subject}`);\n    \n    const properties: Record<string, any[]> = {};\n    \n    quads\n      .filter(quad => quad.subject.equals(subjectNode))\n      .forEach(quad => {\n        const prop = quad.predicate.value;\n        if (!properties[prop]) {\n          properties[prop] = [];\n        }\n        properties[prop].push(quad.object.value);\n      });\n    \n    return properties;\n  }\n\n  /**\n   * Validate graph structure\n   */\n  static async validateGraphStructure(rdfData: string, expectedStructure: {\n    minTriples?: number;\n    maxTriples?: number;\n    requiredClasses?: string[];\n    requiredProperties?: string[];\n  }): Promise<{ valid: boolean; issues: string[] }> {\n    const issues: string[] = [];\n    const quads = await this.parseRDF(rdfData);\n    \n    // Check triple count\n    if (expectedStructure.minTriples && quads.length < expectedStructure.minTriples) {\n      issues.push(`Expected at least ${expectedStructure.minTriples} triples, found ${quads.length}`);\n    }\n    \n    if (expectedStructure.maxTriples && quads.length > expectedStructure.maxTriples) {\n      issues.push(`Expected at most ${expectedStructure.maxTriples} triples, found ${quads.length}`);\n    }\n    \n    // Check required classes\n    if (expectedStructure.requiredClasses) {\n      for (const requiredClass of expectedStructure.requiredClasses) {\n        const instances = await this.findSubjectsByType(rdfData, requiredClass);\n        if (instances.length === 0) {\n          issues.push(`No instances of required class: ${requiredClass}`);\n        }\n      }\n    }\n    \n    // Check required properties\n    if (expectedStructure.requiredProperties) {\n      const allPredicates = new Set(quads.map(q => q.predicate.value));\n      for (const requiredProp of expectedStructure.requiredProperties) {\n        const propUri = requiredProp.startsWith('http') ? requiredProp : `http://example.org/${requiredProp}`;\n        if (!allPredicates.has(propUri)) {\n          issues.push(`Required property not found: ${requiredProp}`);\n        }\n      }\n    }\n    \n    return {\n      valid: issues.length === 0,\n      issues\n    };\n  }\n}\n\n/**\n * Test data factory for common testing scenarios\n */\nexport class TestDataFactory {\n  /**\n   * Create a person with standard properties\n   */\n  static createPerson(id: string, name: string, age?: number): GraphBuilder {\n    const builder = new GraphBuilder();\n    const properties: Record<string, any> = { 'ex:name': name };\n    \n    if (age !== undefined) {\n      properties['ex:age'] = builder.createTypedLiteral(age, 'xsd:integer');\n    }\n    \n    return builder.addClass(`ex:${id}`, 'ex:Person', properties);\n  }\n\n  /**\n   * Create a product with standard properties\n   */\n  static createProduct(id: string, sku: string, price: number, category: string): GraphBuilder {\n    const builder = new GraphBuilder();\n    return builder.addClass(`ex:${id}`, 'ex:Product', {\n      'ex:sku': sku,\n      'ex:price': builder.createTypedLiteral(price, 'xsd:decimal'),\n      'ex:category': category\n    });\n  }\n\n  /**\n   * Create an organization hierarchy\n   */\n  static createOrganization(config: {\n    departments: Array<{ id: string; name: string; employees: Array<{ id: string; name: string; role?: string }> }>;\n  }): GraphBuilder {\n    const builder = new GraphBuilder();\n    \n    config.departments.forEach(dept => {\n      builder.addClass(`ex:${dept.id}`, 'ex:Department', {\n        'ex:name': dept.name\n      });\n      \n      dept.employees.forEach(emp => {\n        const empProps: Record<string, any> = {\n          'ex:name': emp.name,\n          'ex:memberOf': `ex:${dept.id}`\n        };\n        \n        if (emp.role) {\n          empProps['ex:role'] = emp.role;\n        }\n        \n        builder.addClass(`ex:${emp.id}`, 'ex:Employee', empProps);\n      });\n    });\n    \n    return builder;\n  }\n\n  /**\n   * Generate random test data\n   */\n  static generateRandomData(config: {\n    classType: string;\n    count: number;\n    properties: Record<string, {\n      type: 'string' | 'integer' | 'decimal' | 'boolean' | 'enum';\n      range?: [number, number]; // for numeric types\n      values?: any[]; // for enum types\n      prefix?: string; // for string types\n    }>;\n  }): GraphBuilder {\n    const builder = new GraphBuilder();\n    \n    for (let i = 0; i < config.count; i++) {\n      const subject = `ex:item${i}`;\n      const properties: Record<string, any> = {};\n      \n      for (const [propName, propConfig] of Object.entries(config.properties)) {\n        switch (propConfig.type) {\n          case 'string':\n            properties[`ex:${propName}`] = `${propConfig.prefix || 'value'}${i}`;\n            break;\n          case 'integer':\n            const [minInt, maxInt] = propConfig.range || [0, 100];\n            properties[`ex:${propName}`] = builder.createTypedLiteral(\n              Math.floor(Math.random() * (maxInt - minInt + 1)) + minInt,\n              'xsd:integer'\n            );\n            break;\n          case 'decimal':\n            const [minDec, maxDec] = propConfig.range || [0, 100];\n            properties[`ex:${propName}`] = builder.createTypedLiteral(\n              (Math.random() * (maxDec - minDec) + minDec).toFixed(2),\n              'xsd:decimal'\n            );\n            break;\n          case 'boolean':\n            properties[`ex:${propName}`] = builder.createTypedLiteral(\n              Math.random() > 0.5,\n              'xsd:boolean'\n            );\n            break;\n          case 'enum':\n            if (propConfig.values) {\n              properties[`ex:${propName}`] = propConfig.values[i % propConfig.values.length];\n            }\n            break;\n        }\n      }\n      \n      builder.addClass(subject, config.classType, properties);\n    }\n    \n    return builder;\n  }\n}\n\n/**\n * Graph assertion helpers for testing\n */\nexport class GraphAssertions {\n  /**\n   * Assert that a graph contains specific triples\n   */\n  static async assertContainsTriple(rdfData: string, subject: string, predicate: string, object: string): Promise<void> {\n    const quads = await GraphValidator.parseRDF(rdfData);\n    const found = quads.some(quad => \n      quad.subject.value.includes(subject) &&\n      quad.predicate.value.includes(predicate) &&\n      quad.object.value.includes(object)\n    );\n    \n    expect(found, `Graph should contain triple: ${subject} ${predicate} ${object}`).toBe(true);\n  }\n\n  /**\n   * Assert that a graph has a specific number of subjects of a given type\n   */\n  static async assertInstanceCount(rdfData: string, classType: string, expectedCount: number): Promise<void> {\n    const instances = await GraphValidator.findSubjectsByType(rdfData, classType);\n    expect(instances.length, `Expected ${expectedCount} instances of ${classType}`).toBe(expectedCount);\n  }\n\n  /**\n   * Assert that a subject has specific property values\n   */\n  static async assertSubjectHasProperties(rdfData: string, subject: string, expectedProperties: Record<string, any>): Promise<void> {\n    const properties = await GraphValidator.getSubjectProperties(rdfData, subject);\n    \n    for (const [prop, expectedValue] of Object.entries(expectedProperties)) {\n      const propUri = prop.startsWith('http') ? prop : `http://example.org/${prop}`;\n      \n      expect(properties[propUri], `Subject ${subject} should have property ${prop}`).toBeDefined();\n      \n      if (Array.isArray(expectedValue)) {\n        expect(properties[propUri], `Property ${prop} values mismatch`).toEqual(expectedValue);\n      } else {\n        expect(properties[propUri], `Property ${prop} should contain value`).toContain(expectedValue);\n      }\n    }\n  }\n\n  /**\n   * Assert graph statistics\n   */\n  static async assertGraphStats(rdfData: string, stats: {\n    tripleCount?: number;\n    subjectCount?: number;\n    predicateCount?: number;\n    objectCount?: number;\n  }): Promise<void> {\n    const quads = await GraphValidator.parseRDF(rdfData);\n    \n    if (stats.tripleCount !== undefined) {\n      expect(quads.length, `Expected ${stats.tripleCount} triples`).toBe(stats.tripleCount);\n    }\n    \n    if (stats.subjectCount !== undefined) {\n      const subjects = new Set(quads.map(q => q.subject.value));\n      expect(subjects.size, `Expected ${stats.subjectCount} unique subjects`).toBe(stats.subjectCount);\n    }\n    \n    if (stats.predicateCount !== undefined) {\n      const predicates = new Set(quads.map(q => q.predicate.value));\n      expect(predicates.size, `Expected ${stats.predicateCount} unique predicates`).toBe(stats.predicateCount);\n    }\n    \n    if (stats.objectCount !== undefined) {\n      const objects = new Set(quads.map(q => q.object.value));\n      expect(objects.size, `Expected ${stats.objectCount} unique objects`).toBe(stats.objectCount);\n    }\n  }\n}\n\n/**\n * Generate unique identifiers for test data\n */\nexport function generateTestId(prefix: string = 'test'): string {\n  return `${prefix}-${crypto.randomUUID().substring(0, 8)}`;\n}\n\n/**\n * Create minimal valid RDF graph\n */\nexport function createMinimalGraph(): string {\n  return `\n    @prefix ex: <http://example.org/> .\n    ex:subject ex:predicate ex:object .\n  `;\n}\n\n/**\n * Create invalid RDF (syntax error)\n */\nexport function createInvalidRDF(): string {\n  return `\n    @prefix ex: <http://example.org/> .\n    ex:subject ex:predicate // missing object\n  `;\n}"