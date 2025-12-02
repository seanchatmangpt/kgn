/**
 * Validate graph command - Validate RDF graphs
 * Usage: kgen validate graph <file.ttl> [options]
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync } from 'fs';
import { parseTurtle, validateShacl, formatValidationReport } from '@kgen/core/rdf/unrdf-wrapper';

import { success, error, output } from '../../utils/output.js';

export default defineCommand({
  meta: {
    name: 'graph',
    description: 'Validate RDF graphs for syntax and semantics'
  },
  args: {
    file: {
      type: 'positional',
      description: 'Path to RDF file',
      required: true
    },
    format: {
      type: 'string',
      description: 'RDF format (turtle, ntriples, rdfxml)',
      default: 'turtle',
      alias: 'f'
    },
    strict: {
      type: 'boolean',
      description: 'Enable strict validation mode',
      default: false
    },
    shacl: {
      type: 'string',
      description: 'Path to SHACL shapes file for validation',
      alias: 's'
    }
  },
  async run({ args }) {
    try {
      const startTime = performance.now();
      
      if (!existsSync(args.file)) {
        throw new Error(`File not found: ${args.file}`);
      }
      
      // Read RDF content
      const content = readFileSync(args.file, 'utf8');
      
      // Basic syntax validation
      const syntaxValidation = validateSyntax(content, args.format);
      
      // Semantic validation
      const semanticValidation = validateSemantics(content);
      
      // SHACL validation if shapes provided
      let shaclValidation = null;
      if (args.shacl) {
        if (existsSync(args.shacl)) {
          const shapesContent = readFileSync(args.shacl, 'utf8');
          shaclValidation = await validateWithShacl(content, shapesContent);
        } else {
          throw new Error(`SHACL shapes file not found: ${args.shacl}`);
        }
      }
      
      const processingTime = Math.round(performance.now() - startTime);
      
      // Determine overall validity
      const isValid = syntaxValidation.valid && 
                     semanticValidation.valid && 
                     (!shaclValidation || shaclValidation.valid);
      
      const result = success('validate:graph', {
        file: args.file,
        format: args.format,
        valid: isValid,
        validations: {
          syntax: syntaxValidation,
          semantic: semanticValidation,
          shacl: shaclValidation
        },
        metrics: {
          processingTime,
          fileSize: content.length
        }
      });
      
      output(result, 'json');
      
      // Set exit code based on validity
      process.exitCode = isValid ? 0 : 1;
      return result;
      
    } catch (err) {
      const result = error('validate:graph', 'VALIDATION_FAILED', err.message, {
        file: args.file
      });
      
      output(result, 'json');
      process.exitCode = 1;
      return result;
    }
  }
});

/**
 * Basic syntax validation for RDF
 */
function validateSyntax(content, format) {
  const errors = [];
  const warnings = [];
  
  // Basic checks for Turtle format
  if (format === 'turtle') {
    const lines = content.split('\n');
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      if (line && !line.startsWith('#')) {
        // Check for basic Turtle syntax issues
        if (line.includes('^^') && !line.match(/"\^\^<[^>]+>/)) {
          errors.push(`Line ${i + 1}: Invalid datatype syntax`);
        }
        
        // Check for unclosed strings
        if ((line.match(/"/g) || []).length % 2 !== 0) {
          errors.push(`Line ${i + 1}: Unclosed string literal`);
        }
      }
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Basic semantic validation
 */
function validateSemantics(content) {
  const errors = [];
  const warnings = [];
  
  // Check for common semantic issues
  const prefixMatches = content.match(/@prefix\s+([^:]+):\s*<([^>]+)>/g) || [];
  const usedPrefixes = new Set();
  
  // Find used prefixes in content
  const lines = content.split('\n');
  for (const line of lines) {
    const prefixUse = line.match(/(\w+):/g);
    if (prefixUse) {
      prefixUse.forEach(match => {
        const prefix = match.slice(0, -1);
        if (prefix !== 'http' && prefix !== 'https') {
          usedPrefixes.add(prefix);
        }
      });
    }
  }
  
  // Check for undefined prefixes
  const definedPrefixes = new Set();
  prefixMatches.forEach(match => {
    const prefix = match.match(/@prefix\s+([^:]+):/)[1];
    definedPrefixes.add(prefix);
  });
  
  for (const usedPrefix of usedPrefixes) {
    if (!definedPrefixes.has(usedPrefix)) {
      errors.push(`Undefined prefix used: ${usedPrefix}`);
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * SHACL validation using unrdf
 */
async function validateWithShacl(data, shapes) {
  try {
    // Parse data graph
    const dataStore = await parseTurtle(data, 'http://example.org/');

    // Parse shapes graph
    const shapesStore = await parseTurtle(shapes, 'http://example.org/');

    // Validate with unrdf
    const validationResult = validateShacl(dataStore, shapesStore, {});

    // Format results
    return {
      valid: validationResult.conforms,
      violations: validationResult.results.map(r => ({
        message: r.message || 'Validation error',
        path: r.path ? r.path.value : null,
        focusNode: r.focusNode ? r.focusNode.value : null,
        severity: r.severity ? r.severity.value : 'Violation',
        sourceConstraintComponent: r.sourceConstraintComponent ? r.sourceConstraintComponent.value : null
      })),
      violationsCount: validationResult.results.length,
      formattedReport: formatValidationReport(validationResult, {
        includeSummary: true,
        groupBySeverity: true
      })
    };

  } catch (shaclError) {
    return {
      valid: false,
      violations: [{
        message: `SHACL validation error: ${shaclError.message}`,
        severity: 'Error'
      }],
      violationsCount: 1,
      error: shaclError.message
    };
  }
}