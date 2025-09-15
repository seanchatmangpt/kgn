/**
 * SHACL Shapes Schema for KGEN
 * Validates SHACL shape definitions and constraints
 */

import Ajv from 'ajv';
import addFormats from 'ajv-formats';

// Common RDF/URI patterns
const URI_PATTERN = '^https?://[\\w\\-._~:/?#[\\]@!$&\'()*+,;=]+$';
const CURIE_PATTERN = '^[a-zA-Z][a-zA-Z0-9_-]*:[a-zA-Z][a-zA-Z0-9_-]*$';
const BLANK_NODE_PATTERN = '^_:[a-zA-Z0-9_-]+$';

// SHACL datatype mappings
const SHACL_DATATYPES = [
  'xsd:string', 'xsd:boolean', 'xsd:decimal', 'xsd:integer',
  'xsd:double', 'xsd:float', 'xsd:date', 'xsd:time', 'xsd:dateTime',
  'xsd:anyURI', 'xsd:base64Binary', 'xsd:hexBinary'
];

// SHACL severity levels
const SHACL_SEVERITIES = [
  'sh:Info', 'sh:Warning', 'sh:Violation'
];

// JSON Schema for SHACL shapes
const shaclShapeSchema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  type: 'object',
  properties: {
    '@context': {
      type: 'object',
      additionalProperties: true
    },
    '@type': {
      oneOf: [
        { type: 'string', const: 'sh:NodeShape' },
        { type: 'string', const: 'sh:PropertyShape' },
        { type: 'array', items: { type: 'string' } }
      ]
    },
    '@id': {
      type: 'string',
      pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})|(${BLANK_NODE_PATTERN})`
    },
    'sh:targetClass': {
      oneOf: [
        { type: 'string', pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})` },
        { type: 'array', items: { type: 'string' } }
      ]
    },
    'sh:targetNode': {
      oneOf: [
        { type: 'string' },
        { type: 'array', items: { type: 'string' } }
      ]
    },
    'sh:property': {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          'sh:path': {
            type: 'string',
            pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})`
          },
          'sh:datatype': {
            type: 'string',
            enum: SHACL_DATATYPES
          },
          'sh:class': {
            type: 'string',
            pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})`
          },
          'sh:minCount': {
            type: 'integer',
            minimum: 0
          },
          'sh:maxCount': {
            type: 'integer',
            minimum: 0
          },
          'sh:minLength': {
            type: 'integer',
            minimum: 0
          },
          'sh:maxLength': {
            type: 'integer',
            minimum: 0
          },
          'sh:pattern': {
            type: 'string'
          },
          'sh:severity': {
            type: 'string',
            enum: SHACL_SEVERITIES
          },
          'sh:message': {
            type: 'string'
          },
          'sh:in': {
            type: 'array',
            items: {}
          },
          'sh:hasValue': {},
          'sh:node': {
            type: 'string',
            pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})|(${BLANK_NODE_PATTERN})`
          }
        },
        additionalProperties: true
      }
    },
    'sh:closed': {
      type: 'boolean'
    },
    'sh:ignoredProperties': {
      type: 'array',
      items: {
        type: 'string',
        pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})`
      }
    },
    'rdfs:label': {
      oneOf: [
        { type: 'string' },
        { type: 'object', additionalProperties: true }
      ]
    },
    'rdfs:comment': {
      oneOf: [
        { type: 'string' },
        { type: 'object', additionalProperties: true }
      ]
    }
  },
  additionalProperties: true
};

// Schema for SHACL validation reports
const shaclReportSchema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  type: 'object',
  properties: {
    '@type': {
      type: 'string',
      const: 'sh:ValidationReport'
    },
    'sh:conforms': {
      type: 'boolean'
    },
    'sh:result': {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          '@type': {
            type: 'string',
            const: 'sh:ValidationResult'
          },
          'sh:resultSeverity': {
            type: 'string',
            enum: SHACL_SEVERITIES
          },
          'sh:focusNode': {
            type: 'string'
          },
          'sh:resultPath': {
            type: 'string',
            pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})`
          },
          'sh:value': {},
          'sh:resultMessage': {
            type: 'string'
          },
          'sh:sourceConstraintComponent': {
            type: 'string',
            pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})`
          },
          'sh:sourceShape': {
            type: 'string',
            pattern: `(${URI_PATTERN})|(${CURIE_PATTERN})|(${BLANK_NODE_PATTERN})`
          }
        },
        required: ['@type', 'sh:resultSeverity', 'sh:focusNode'],
        additionalProperties: true
      }
    }
  },
  required: ['@type', 'sh:conforms'],
  additionalProperties: true
};

// Create AJV instance
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);

// Compile schemas
const validateShape = ajv.compile(shaclShapeSchema);
const validateReport = ajv.compile(shaclReportSchema);

/**
 * SHACL shapes validation utilities
 */
export const shapes = {
  /**
   * Parse and validate a SHACL shape
   * @param {object} shapeObj - The SHACL shape object to validate
   * @returns {object} The validated shape object
   * @throws {Error} If validation fails
   */
  parseShape(shapeObj) {
    if (!shapeObj || typeof shapeObj !== 'object') {
      throw new Error('SHACL shape must be an object');
    }

    const isValid = validateShape(shapeObj);
    
    if (!isValid) {
      const errors = validateShape.errors.map(err => 
        `${err.instancePath || 'root'}: ${err.message}`
      ).join(', ');
      throw new Error(`SHACL shape validation failed: ${errors}`);
    }

    return shapeObj;
  },

  /**
   * Parse and validate a SHACL validation report
   * @param {object} reportObj - The validation report to validate
   * @returns {object} The validated report object
   * @throws {Error} If validation fails
   */
  parseReport(reportObj) {
    if (!reportObj || typeof reportObj !== 'object') {
      throw new Error('SHACL validation report must be an object');
    }

    const isValid = validateReport(reportObj);
    
    if (!isValid) {
      const errors = validateReport.errors.map(err => 
        `${err.instancePath || 'root'}: ${err.message}`
      ).join(', ');
      throw new Error(`SHACL report validation failed: ${errors}`);
    }

    return reportObj;
  },

  /**
   * Validate a shape without throwing
   * @param {object} shapeObj - The shape object to validate
   * @returns {object} { valid: boolean, errors: string[] }
   */
  validateShape(shapeObj) {
    try {
      this.parseShape(shapeObj);
      return { valid: true, errors: [] };
    } catch (error) {
      return { valid: false, errors: [error.message] };
    }
  },

  /**
   * Validate a report without throwing
   * @param {object} reportObj - The report object to validate
   * @returns {object} { valid: boolean, errors: string[] }
   */
  validateReport(reportObj) {
    try {
      this.parseReport(reportObj);
      return { valid: true, errors: [] };
    } catch (error) {
      return { valid: false, errors: [error.message] };
    }
  },

  /**
   * Get the JSON schema for SHACL shapes
   * @returns {object} The JSON schema object
   */
  getShapeSchema() {
    return shaclShapeSchema;
  },

  /**
   * Get the JSON schema for validation reports
   * @returns {object} The JSON schema object
   */
  getReportSchema() {
    return shaclReportSchema;
  },

  /**
   * Check if an object looks like a valid SHACL shape
   * @param {object} obj - Object to check
   * @returns {boolean} True if it has SHACL shape structure
   */
  isValidShapeStructure(obj) {
    return obj &&
           typeof obj === 'object' &&
           (obj['@type'] === 'sh:NodeShape' || 
            obj['@type'] === 'sh:PropertyShape' ||
            (Array.isArray(obj['@type']) && obj['@type'].includes('sh:NodeShape')));
  },

  /**
   * Extract property constraints from a node shape
   * @param {object} nodeShape - The node shape object
   * @returns {object[]} Array of property constraint objects
   */
  extractPropertyConstraints(nodeShape) {
    const properties = nodeShape['sh:property'] || [];
    return properties.map(prop => ({
      path: prop['sh:path'],
      datatype: prop['sh:datatype'],
      class: prop['sh:class'],
      minCount: prop['sh:minCount'],
      maxCount: prop['sh:maxCount'],
      pattern: prop['sh:pattern'],
      message: prop['sh:message'],
      severity: prop['sh:severity'] || 'sh:Violation'
    }));
  },

  /**
   * Create a simple property shape
   * @param {string} path - The property path
   * @param {object} constraints - The constraints to apply
   * @returns {object} A property shape object
   */
  createPropertyShape(path, constraints = {}) {
    const shape = {
      'sh:path': path
    };

    if (constraints.datatype) shape['sh:datatype'] = constraints.datatype;
    if (constraints.class) shape['sh:class'] = constraints.class;
    if (constraints.minCount !== undefined) shape['sh:minCount'] = constraints.minCount;
    if (constraints.maxCount !== undefined) shape['sh:maxCount'] = constraints.maxCount;
    if (constraints.pattern) shape['sh:pattern'] = constraints.pattern;
    if (constraints.message) shape['sh:message'] = constraints.message;
    if (constraints.severity) shape['sh:severity'] = constraints.severity;

    return shape;
  }
};

export default shapes;