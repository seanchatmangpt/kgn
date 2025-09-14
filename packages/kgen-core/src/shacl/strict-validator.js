/**
 * Strict SHACL Validator - 80/20 Implementation
 * 
 * Focuses on the essential SHACL features that provide 80% of validation:
 * - Closed shapes (sh:closed true)
 * - Cardinality constraints (sh:minCount, sh:maxCount)
 * - Datatype constraints (sh:datatype)
 * - No heavy SHACL engines - lightweight, fast validation
 */

import { Parser, Store, DataFactory, Writer } from 'n3';
import consola from 'consola';
import { readFile } from 'fs/promises';
import { join } from 'path';

const { namedNode, literal, quad } = DataFactory;

/**
 * Strict SHACL Validation Engine
 * Implements fail-closed validation with essential constraints
 */
export class StrictSHACLValidator {
  constructor() {
    this.logger = consola.withTag('shacl-validator');
    this.shaclNamespace = 'http://www.w3.org/ns/shacl#';
    this.validationResults = [];
    this.conformsCache = new Map();
  }

  /**
   * Validate RDF data against SHACL shapes with strict closed-world semantics
   * @param {Store} dataGraph - N3 Store containing data to validate
   * @param {Store} shapesGraph - N3 Store containing SHACL shapes
   * @param {Object} options - Validation options
   * @returns {Object} Validation report with conforms flag and results
   */
  async validateStrict(dataGraph, shapesGraph, options = {}) {
    const startTime = performance.now();
    this.validationResults = [];
    
    try {
      // Extract all node shapes from shapes graph
      const nodeShapes = this.extractNodeShapes(shapesGraph);
      
      if (nodeShapes.length === 0) {
        this.logger.warn('No node shapes found - validation will pass by default');
        return this.createValidationReport(true, [], performance.now() - startTime);
      }

      // Validate each node shape
      for (const shape of nodeShapes) {
        await this.validateNodeShape(dataGraph, shapesGraph, shape);
      }

      const conforms = this.validationResults.length === 0;
      const duration = performance.now() - startTime;
      
      this.logger.info(`Strict validation ${conforms ? 'passed' : 'failed'} in ${duration.toFixed(2)}ms`);
      
      return this.createValidationReport(conforms, this.validationResults, duration);
    } catch (error) {
      this.logger.error('Validation failed with error:', error);
      throw new SHACLValidationError(`Strict validation failed: ${error.message}`, error);
    }
  }

  /**
   * Extract all node shapes from the shapes graph
   */
  extractNodeShapes(shapesGraph) {
    const shapes = [];
    const nodeShapeQuads = shapesGraph.getQuads(null, namedNode(`${this.shaclNamespace}targetClass`), null);
    
    for (const quad of nodeShapeQuads) {
      shapes.push({
        shapeNode: quad.subject,
        targetClass: quad.object,
        properties: this.extractShapeProperties(shapesGraph, quad.subject)
      });
    }
    
    return shapes;
  }

  /**
   * Extract property constraints for a shape
   */
  extractShapeProperties(shapesGraph, shapeNode) {
    const properties = [];
    const propertyQuads = shapesGraph.getQuads(shapeNode, namedNode(`${this.shaclNamespace}property`), null);
    
    for (const propertyQuad of propertyQuads) {
      const propertyNode = propertyQuad.object;
      properties.push(this.extractPropertyConstraints(shapesGraph, propertyNode));
    }
    
    return properties;
  }

  /**
   * Extract constraints for a single property
   */
  extractPropertyConstraints(shapesGraph, propertyNode) {
    const constraints = {
      propertyNode,
      path: null,
      minCount: null,
      maxCount: null,
      datatype: null,
      nodeKind: null,
      class: null,
      pattern: null,
      message: null,
      closed: false
    };

    // Extract path
    const pathQuads = shapesGraph.getQuads(propertyNode, namedNode(`${this.shaclNamespace}path`), null);
    if (pathQuads.length > 0) {
      constraints.path = pathQuads[0].object;
    }

    // Extract cardinality constraints
    const minCountQuads = shapesGraph.getQuads(propertyNode, namedNode(`${this.shaclNamespace}minCount`), null);
    if (minCountQuads.length > 0) {
      constraints.minCount = parseInt(minCountQuads[0].object.value);
    }

    const maxCountQuads = shapesGraph.getQuads(propertyNode, namedNode(`${this.shaclNamespace}maxCount`), null);
    if (maxCountQuads.length > 0) {
      constraints.maxCount = parseInt(maxCountQuads[0].object.value);
    }

    // Extract datatype constraint
    const datatypeQuads = shapesGraph.getQuads(propertyNode, namedNode(`${this.shaclNamespace}datatype`), null);
    if (datatypeQuads.length > 0) {
      constraints.datatype = datatypeQuads[0].object;
    }

    // Extract class constraint
    const classQuads = shapesGraph.getQuads(propertyNode, namedNode(`${this.shaclNamespace}class`), null);
    if (classQuads.length > 0) {
      constraints.class = classQuads[0].object;
    }

    // Extract pattern constraint
    const patternQuads = shapesGraph.getQuads(propertyNode, namedNode(`${this.shaclNamespace}pattern`), null);
    if (patternQuads.length > 0) {
      constraints.pattern = patternQuads[0].object.value;
    }

    // Extract message
    const messageQuads = shapesGraph.getQuads(propertyNode, namedNode(`${this.shaclNamespace}message`), null);
    if (messageQuads.length > 0) {
      constraints.message = messageQuads[0].object.value;
    }

    return constraints;
  }

  /**
   * Validate all instances of a target class against a node shape
   */
  async validateNodeShape(dataGraph, shapesGraph, shape) {
    // Find all instances of the target class
    const instances = dataGraph.getQuads(null, namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), shape.targetClass);
    
    for (const instanceQuad of instances) {
      const instance = instanceQuad.subject;
      await this.validateInstance(dataGraph, shapesGraph, instance, shape);
    }
  }

  /**
   * Validate a single instance against a shape
   */
  async validateInstance(dataGraph, shapesGraph, instance, shape) {
    // Check closed shape constraint
    const isClosedQuads = shapesGraph.getQuads(shape.shapeNode, namedNode(`${this.shaclNamespace}closed`), null);
    const isClosed = isClosedQuads.length > 0 && isClosedQuads[0].object.value === 'true';
    
    if (isClosed) {
      this.validateClosedShape(dataGraph, instance, shape);
    }

    // Validate each property constraint
    for (const propertyConstraint of shape.properties) {
      this.validatePropertyConstraint(dataGraph, instance, propertyConstraint);
    }
  }

  /**
   * Validate closed shape constraint - no properties beyond those defined
   */
  validateClosedShape(dataGraph, instance, shape) {
    // Get all properties actually present on the instance
    const instanceQuads = dataGraph.getQuads(instance, null, null);
    const actualProperties = new Set(instanceQuads.map(q => q.predicate.value));
    
    // Get allowed properties from the shape
    const allowedProperties = new Set(shape.properties.map(p => p.path ? p.path.value : null).filter(Boolean));
    
    // Always allow rdf:type
    allowedProperties.add('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
    
    // Find unauthorized properties
    const unauthorizedProperties = [...actualProperties].filter(prop => !allowedProperties.has(prop));
    
    if (unauthorizedProperties.length > 0) {
      this.addValidationResult({
        type: 'ClosedShapeViolation',
        focusNode: instance,
        shape: shape.shapeNode,
        message: `Closed shape violation: unauthorized properties [${unauthorizedProperties.join(', ')}]`,
        severity: 'Violation',
        unauthorizedProperties
      });
    }
  }

  /**
   * Validate property constraint (cardinality, datatype, etc.)
   */
  validatePropertyConstraint(dataGraph, instance, constraint) {
    if (!constraint.path) return;
    
    const propertyValues = dataGraph.getQuads(instance, constraint.path, null);
    const valueCount = propertyValues.length;
    
    // Validate minCount
    if (constraint.minCount !== null && valueCount < constraint.minCount) {
      this.addValidationResult({
        type: 'MinCountConstraintViolation',
        focusNode: instance,
        property: constraint.path,
        message: constraint.message || `Property requires at least ${constraint.minCount} values, found ${valueCount}`,
        severity: 'Violation',
        expectedCount: constraint.minCount,
        actualCount: valueCount
      });
    }
    
    // Validate maxCount
    if (constraint.maxCount !== null && valueCount > constraint.maxCount) {
      this.addValidationResult({
        type: 'MaxCountConstraintViolation',
        focusNode: instance,
        property: constraint.path,
        message: constraint.message || `Property allows at most ${constraint.maxCount} values, found ${valueCount}`,
        severity: 'Violation',
        expectedCount: constraint.maxCount,
        actualCount: valueCount
      });
    }
    
    // Validate datatype for each value
    if (constraint.datatype) {
      for (const valueQuad of propertyValues) {
        if (!this.validateDatatype(valueQuad.object, constraint.datatype)) {
          this.addValidationResult({
            type: 'DatatypeConstraintViolation',
            focusNode: instance,
            property: constraint.path,
            value: valueQuad.object,
            message: constraint.message || `Value does not match required datatype ${constraint.datatype.value}`,
            severity: 'Violation',
            expectedDatatype: constraint.datatype
          });
        }
      }
    }
    
    // Validate class constraint
    if (constraint.class) {
      for (const valueQuad of propertyValues) {
        if (!this.validateClass(dataGraph, valueQuad.object, constraint.class)) {
          this.addValidationResult({
            type: 'ClassConstraintViolation',
            focusNode: instance,
            property: constraint.path,
            value: valueQuad.object,
            message: constraint.message || `Value is not an instance of required class ${constraint.class.value}`,
            severity: 'Violation',
            expectedClass: constraint.class
          });
        }
      }
    }
    
    // Validate pattern constraint
    if (constraint.pattern) {
      const regex = new RegExp(constraint.pattern);
      for (const valueQuad of propertyValues) {
        if (valueQuad.object.termType === 'Literal' && !regex.test(valueQuad.object.value)) {
          this.addValidationResult({
            type: 'PatternConstraintViolation',
            focusNode: instance,
            property: constraint.path,
            value: valueQuad.object,
            message: constraint.message || `Value does not match required pattern: ${constraint.pattern}`,
            severity: 'Violation',
            expectedPattern: constraint.pattern
          });
        }
      }
    }
  }

  /**
   * Validate datatype constraint
   */
  validateDatatype(value, expectedDatatype) {
    if (value.termType !== 'Literal') return false;
    
    // If value has explicit datatype, check if it matches
    if (value.datatype) {
      return value.datatype.value === expectedDatatype.value;
    }
    
    // For string literals without explicit datatype, check against xsd:string
    const xsdString = 'http://www.w3.org/2001/XMLSchema#string';
    return expectedDatatype.value === xsdString;
  }

  /**
   * Validate class constraint
   */
  validateClass(dataGraph, value, expectedClass) {
    if (value.termType !== 'NamedNode') return false;
    
    // Check if value is an instance of the expected class
    const typeQuads = dataGraph.getQuads(value, namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), expectedClass);
    return typeQuads.length > 0;
  }

  /**
   * Add a validation result
   */
  addValidationResult(result) {
    this.validationResults.push({
      ...result,
      timestamp: new Date().toISOString(),
      id: `violation-${this.validationResults.length + 1}`
    });
  }

  /**
   * Create standardized validation report
   */
  createValidationReport(conforms, results, duration) {
    return {
      conforms,
      results,
      duration,
      timestamp: new Date().toISOString(),
      resultCount: results.length,
      violationCount: results.filter(r => r.severity === 'Violation').length,
      warningCount: results.filter(r => r.severity === 'Warning').length
    };
  }

  /**
   * Load SHACL shapes from file
   */
  async loadShapes(shapesPath) {
    try {
      const shapesContent = await readFile(shapesPath, 'utf-8');
      const parser = new Parser();
      const store = new Store();
      
      return new Promise((resolve, reject) => {
        parser.parse(shapesContent, (error, quad, prefixes) => {
          if (error) {
            reject(new SHACLValidationError(`Failed to parse shapes: ${error.message}`));
          } else if (quad) {
            store.addQuad(quad);
          } else {
            resolve(store);
          }
        });
      });
    } catch (error) {
      throw new SHACLValidationError(`Failed to load shapes from ${shapesPath}: ${error.message}`);
    }
  }

  /**
   * Load RDF data from file
   */
  async loadData(dataPath) {
    try {
      const dataContent = await readFile(dataPath, 'utf-8');
      const parser = new Parser();
      const store = new Store();
      
      return new Promise((resolve, reject) => {
        parser.parse(dataContent, (error, quad, prefixes) => {
          if (error) {
            reject(new SHACLValidationError(`Failed to parse data: ${error.message}`));
          } else if (quad) {
            store.addQuad(quad);
          } else {
            resolve(store);
          }
        });
      });
    } catch (error) {
      throw new SHACLValidationError(`Failed to load data from ${dataPath}: ${error.message}`);
    }
  }

  /**
   * Validate file pair (data + shapes)
   */
  async validateFiles(dataPath, shapesPath, options = {}) {
    const dataGraph = await this.loadData(dataPath);
    const shapesGraph = await this.loadShapes(shapesPath);
    
    return this.validateStrict(dataGraph, shapesGraph, options);
  }
}

/**
 * Custom error class for SHACL validation errors
 */
export class SHACLValidationError extends Error {
  constructor(message, cause = null) {
    super(message);
    this.name = 'SHACLValidationError';
    this.cause = cause;
  }
}

/**
 * Factory function for creating validator instances
 */
export function createStrictValidator() {
  return new StrictSHACLValidator();
}

/**
 * Quick validation utility
 */
export async function validateStrictSHACL(dataPath, shapesPath, options = {}) {
  const validator = createStrictValidator();
  return validator.validateFiles(dataPath, shapesPath, options);
}
