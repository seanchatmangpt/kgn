/**
 * KPack v2 Schema for KGEN
 * Validates KPack package manifests and determinism proofs
 */

import Ajv from 'ajv';
import addFormats from 'ajv-formats';

// Blake3 hash pattern
const BLAKE3_PATTERN = '^blake3-256:[a-f0-9]{64}$';

// KPack URI pattern
const KPACK_URI_PATTERN = '^kpack://blake3-256:[a-f0-9]{64}$';

// JSON Schema for KPack v2 format
const kpackV2Schema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  type: 'object',
  properties: {
    apiVersion: {
      type: 'string',
      const: 'kpack/v2'
    },
    metadata: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        version: { type: 'string' },
        description: { type: 'string' },
        author: { type: 'string' },
        license: { type: 'string' },
        tags: {
          type: 'array',
          items: { type: 'string' }
        }
      },
      required: ['name', 'version'],
      additionalProperties: true
    },
    manifest: {
      type: 'object',
      properties: {
        inputs: {
          type: 'array',
          items: {
            type: 'string',
            pattern: BLAKE3_PATTERN
          }
        },
        outputs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              path: { type: 'string' },
              hash: {
                type: 'string',
                pattern: BLAKE3_PATTERN
              },
              size: { type: 'number', minimum: 0 }
            },
            required: ['path', 'hash'],
            additionalProperties: false
          }
        },
        determinism: {
          type: 'object',
          properties: {
            reproducible: { type: 'boolean' },
            timestamp: { type: 'string', format: 'date-time' },
            environment: {
              type: 'object',
              additionalProperties: true
            }
          },
          required: ['reproducible'],
          additionalProperties: true
        }
      },
      required: ['inputs', 'outputs', 'determinism'],
      additionalProperties: false
    },
    signature: {
      type: 'object',
      properties: {
        algorithm: { type: 'string' },
        value: { type: 'string' },
        publicKey: { type: 'string' }
      },
      additionalProperties: false
    }
  },
  required: ['apiVersion', 'metadata', 'manifest'],
  additionalProperties: false
};

// Determinism proof schema
const determinismProofSchema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  type: 'object',
  properties: {
    apiVersion: {
      type: 'string',
      const: 'kpack/determinism-v1'
    },
    determinism: {
      type: 'object',
      additionalProperties: true
    },
    inputs: {
      type: 'array',
      items: {
        type: 'string',
        pattern: BLAKE3_PATTERN
      }
    },
    outputs: {
      type: 'array',
      items: {
        type: 'string',
        pattern: BLAKE3_PATTERN
      }
    },
    proof: {
      type: 'object',
      properties: {
        merkleRoot: {
          type: 'string',
          pattern: '^[a-f0-9]{64}$'
        },
        timestamp: { type: 'string', format: 'date-time' },
        environment: {
          type: 'object',
          additionalProperties: true
        }
      },
      required: ['merkleRoot'],
      additionalProperties: true
    }
  },
  required: ['apiVersion', 'determinism', 'inputs', 'outputs', 'proof'],
  additionalProperties: false
};

// Create AJV instance
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);

// Compile schemas
const validateKPack = ajv.compile(kpackV2Schema);
const validateDeterminismProof = ajv.compile(determinismProofSchema);

/**
 * KPack v2 validation and utilities
 */
export const kpackV2 = {
  /**
   * Parse and validate a KPack v2 manifest
   * @param {object} kpackObj - The KPack object to validate
   * @returns {object} The validated KPack object
   * @throws {Error} If validation fails
   */
  parse(kpackObj) {
    if (!kpackObj || typeof kpackObj !== 'object') {
      throw new Error('KPack must be an object');
    }

    const withDefaults = {
      apiVersion: 'kpack/v2',
      ...kpackObj
    };

    const isValid = validateKPack(withDefaults);
    
    if (!isValid) {
      const errors = validateKPack.errors.map(err => 
        `${err.instancePath || 'root'}: ${err.message}`
      ).join(', ');
      throw new Error(`KPack validation failed: ${errors}`);
    }

    return withDefaults;
  },

  /**
   * Validate a determinism proof
   * @param {object} proofObj - The proof object to validate
   * @returns {object} The validated proof object
   * @throws {Error} If validation fails
   */
  parseProof(proofObj) {
    if (!proofObj || typeof proofObj !== 'object') {
      throw new Error('Determinism proof must be an object');
    }

    const withDefaults = {
      apiVersion: 'kpack/determinism-v1',
      ...proofObj
    };

    const isValid = validateDeterminismProof(withDefaults);
    
    if (!isValid) {
      const errors = validateDeterminismProof.errors.map(err => 
        `${err.instancePath || 'root'}: ${err.message}`
      ).join(', ');
      throw new Error(`Determinism proof validation failed: ${errors}`);
    }

    return withDefaults;
  },

  /**
   * Validate without throwing
   * @param {object} kpackObj - The KPack object to validate
   * @returns {object} { valid: boolean, errors: string[] }
   */
  validate(kpackObj) {
    try {
      this.parse(kpackObj);
      return { valid: true, errors: [] };
    } catch (error) {
      return { valid: false, errors: [error.message] };
    }
  },

  /**
   * Get the JSON schema for KPack v2
   * @returns {object} The JSON schema object
   */
  getSchema() {
    return kpackV2Schema;
  },

  /**
   * Get the JSON schema for determinism proofs
   * @returns {object} The JSON schema object
   */
  getProofSchema() {
    return determinismProofSchema;
  },

  /**
   * Generate a KPack URI from a blake3 hash
   * @param {string} blake3Hash - The blake3 hash (with or without prefix)
   * @returns {string} The KPack URI
   */
  generateURI(blake3Hash) {
    const hash = blake3Hash.startsWith('blake3-256:') 
      ? blake3Hash.slice(11)
      : blake3Hash;
    return `kpack://blake3-256:${hash}`;
  },

  /**
   * Parse a KPack URI to extract the hash
   * @param {string} uri - The KPack URI
   * @returns {string} The blake3 hash without prefix
   */
  parseURI(uri) {
    const match = uri.match(/^kpack:\/\/blake3-256:([a-f0-9]{64})$/);
    if (!match) {
      throw new Error(`Invalid KPack URI: ${uri}`);
    }
    return match[1];
  }
};

export default kpackV2;