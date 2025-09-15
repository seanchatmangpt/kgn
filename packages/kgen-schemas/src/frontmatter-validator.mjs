/**
 * Frontmatter Validator for KGEN
 * Ensures frontmatter conforms to v1 specification
 */

export class FrontmatterValidator {
  constructor() {
    // Match the pattern from frontmatter-v1.mjs
    this.uriPattern = /^[a-zA-Z][a-zA-Z0-9-]*:\/\/[a-f0-9]{64}$/;
    this.requiredSections = ['ontologies', 'shapes', 'queries'];
  }

  validate(frontmatter) {
    const errors = [];
    const warnings = [];

    // Check structure
    if (!frontmatter || typeof frontmatter !== 'object') {
      errors.push('Frontmatter must be an object');
      return { valid: false, errors, warnings };
    }

    // Check sections
    this.requiredSections.forEach(section => {
      if (!(section in frontmatter)) {
        warnings.push(`Missing section: ${section} (will use empty object)`);
        frontmatter[section] = {};
      }
    });

    // Validate URIs
    ['ontologies', 'shapes', 'queries'].forEach(section => {
      if (frontmatter[section]) {
        Object.entries(frontmatter[section]).forEach(([key, uri]) => {
          if (!this.isValidContentURI(uri)) {
            errors.push(`Invalid URI in ${section}.${key}: ${uri}`);
          }
        });
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      normalized: this.normalize(frontmatter)
    };
  }

  isValidContentURI(uri) {
    if (typeof uri !== 'string') return false;
    return this.uriPattern.test(uri);
  }

  normalize(frontmatter) {
    return {
      ontologies: frontmatter.ontologies || {},
      shapes: frontmatter.shapes || {},
      queries: frontmatter.queries || {}
    };
  }

  generateExample() {
    const hash = 'a'.repeat(64);
    return {
      ontologies: {
        main: `blake3-256://${hash}`,
        schema: `blake3-256://${'b'.repeat(64)}`
      },
      shapes: {
        validation: `blake3-256://${'c'.repeat(64)}`
      },
      queries: {
        extract: `blake3-256://${'d'.repeat(64)}`,
        transform: `blake3-256://${'e'.repeat(64)}`
      }
    };
  }
}

export const validator = new FrontmatterValidator();