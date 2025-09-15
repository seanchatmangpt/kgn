/**
 * Frontmatter v1 Schema
 * Validates frontmatter for KGEN artifact generation
 */

const CONTENT_URI_PATTERN = /^[a-zA-Z][a-zA-Z0-9-]*:(?:\/\/)?[a-f0-9]{64}$/;

/**
 * Frontmatter v1 validation and parsing utilities
 */
export const frontmatterV1 = {
  /**
   * Parse and validate frontmatter
   * @param {Object} obj - Frontmatter object
   * @returns {Object} Validated frontmatter
   */
  parse(obj) {
    // Handle null/undefined
    if (!obj || typeof obj !== 'object') {
      throw new Error('Frontmatter must be a non-null object');
    }

    // Check required sections exist
    const requiredSections = ['ontologies', 'shapes', 'queries'];
    for (const section of requiredSections) {
      if (!obj[section]) {
        throw new Error(`Frontmatter is missing required section: ${section}`);
      }
      if (typeof obj[section] !== 'object' || Array.isArray(obj[section])) {
        throw new Error(`Frontmatter.${section} must be an object`);
      }
    }

    // Initialize sections
    const result = {
      ontologies: obj.ontologies,
      shapes: obj.shapes,
      queries: obj.queries
    };

    // Validate each section
    ['ontologies', 'shapes', 'queries'].forEach(section => {
      const sectionData = result[section];

      // Validate key formats (must start with letter, can contain letters, numbers, underscore, dash)
      Object.keys(sectionData).forEach(key => {
        if (!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key)) {
          throw new Error(`Invalid key '${key}' in ${section}. Keys must start with a letter and contain only letters, numbers, underscores, and dashes.`);
        }
      });

      // Validate each URI
      Object.entries(sectionData).forEach(([key, uri]) => {
        if (typeof uri !== 'string') {
          throw new Error(`Frontmatter.${section}.${key} must be a string URI`);
        }

        if (!CONTENT_URI_PATTERN.test(uri)) {
          throw new Error(
            `Invalid content URI in ${section}.${key}: ${uri}. \n` +
            `Expected format: scheme:[//]<64 hex chars> (e.g., blake3-256:abc123... or blake3-256://abc123...)`
          );
        }
      });
    });

    return result;
  },

  /**
   * Validate without throwing
   * @param {Object} obj - Frontmatter object
   * @returns {Object} Validation result
   */
  validate(obj) {
    try {
      const parsed = this.parse(obj);
      return { valid: true, data: parsed };
    } catch (error) {
      return { valid: false, error: error.message };
    }
  },

  /**
   * Get the JSON schema for frontmatter v1
   * @returns {object} The JSON schema object
   */
  getSchema() {
    return {
      type: 'object',
      properties: {
        ontologies: {
          type: 'object',
          patternProperties: {
            '^[a-zA-Z][a-zA-Z0-9_-]*$': {
              type: 'string',
              pattern: '^blake3-256:[a-f0-9]{64}$'
            }
          },
          additionalProperties: false
        },
        shapes: {
          type: 'object',
          patternProperties: {
            '^[a-zA-Z][a-zA-Z0-9_-]*$': {
              type: 'string',
              pattern: '^blake3-256:[a-f0-9]{64}$'
            }
          },
          additionalProperties: false
        },
        queries: {
          type: 'object',
          patternProperties: {
            '^[a-zA-Z][a-zA-Z0-9_-]*$': {
              type: 'string',
              pattern: '^blake3-256:[a-f0-9]{64}$'
            }
          },
          additionalProperties: false
        }
      },
      required: ['ontologies', 'shapes', 'queries'],
      additionalProperties: false
    };
  },

  /**
   * Check if an object looks like valid frontmatter v1
   * @param {object} obj - Object to check
   * @returns {boolean} True if it has the required structure
   */
  isValidStructure(obj) {
    return obj &&
           typeof obj === 'object' &&
           typeof obj.ontologies === 'object' &&
           typeof obj.shapes === 'object' &&
           typeof obj.queries === 'object';
  },

  /**
   * Check if a URI is valid content URI
   * @param {string} uri - URI to check
   * @returns {boolean} True if valid content URI
   */
  isValidContentUri(uri) {
    return typeof uri === 'string' && CONTENT_URI_PATTERN.test(uri);
  }
};

export default frontmatterV1;