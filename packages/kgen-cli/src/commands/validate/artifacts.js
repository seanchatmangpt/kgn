/**
 * Validate artifacts command - Validate generated artifacts
 * Usage: kgen validate artifacts <directory> [options]
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';

import { success, error, output } from '../../utils/output.js';

export default defineCommand({
  meta: {
    name: 'artifacts',
    description: 'Validate generated artifacts against schemas and expectations'
  },
  args: {
    directory: {
      type: 'positional',
      description: 'Directory containing artifacts to validate',
      required: true
    },
    schema: {
      type: 'string',
      description: 'Path to validation schema file',
      alias: 's'
    },
    recursive: {
      type: 'boolean',
      description: 'Recursively validate subdirectories',
      default: true,
      alias: 'r'
    },
    maxErrors: {
      type: 'number',
      description: 'Maximum number of errors to report',
      default: 50,
      alias: 'max'
    }
  },
  async run({ args }) {
    try {
      const startTime = performance.now();
      
      if (!existsSync(args.directory)) {
        throw new Error(`Directory not found: ${args.directory}`);
      }
      
      // Find all artifacts
      const artifacts = findArtifacts(args.directory, args.recursive);
      
      // Load validation schema if provided
      let schema = null;
      if (args.schema) {
        if (existsSync(args.schema)) {
          const schemaContent = readFileSync(args.schema, 'utf8');
          schema = JSON.parse(schemaContent);
        } else {
          throw new Error(`Schema file not found: ${args.schema}`);
        }
      }
      
      // Validate each artifact
      const results = [];
      let totalErrors = 0;
      let totalWarnings = 0;
      
      for (const artifactPath of artifacts) {
        const validation = validateArtifact(artifactPath, schema);
        results.push({
          file: artifactPath,
          valid: validation.valid,
          errors: validation.errors,
          warnings: validation.warnings
        });
        
        totalErrors += validation.errors.length;
        totalWarnings += validation.warnings.length;
        
        if (totalErrors >= args.maxErrors) {
          break;
        }
      }
      
      const processingTime = Math.round(performance.now() - startTime);
      const allValid = results.every(r => r.valid);
      
      const result = success('validate:artifacts', {
        directory: args.directory,
        valid: allValid,
        summary: {
          totalArtifacts: artifacts.length,
          validatedArtifacts: results.length,
          validArtifacts: results.filter(r => r.valid).length,
          invalidArtifacts: results.filter(r => !r.valid).length,
          totalErrors,
          totalWarnings
        },
        results: results.slice(0, 20), // Limit results in output
        schema: schema ? {
          provided: true,
          path: args.schema
        } : {
          provided: false,
          message: 'Basic validation only - no schema provided'
        },
        metrics: {
          processingTime
        }
      });
      
      output(result, 'json');
      
      // Set exit code based on validation results
      process.exitCode = allValid ? 0 : 1;
      return result;
      
    } catch (err) {
      const result = error('validate:artifacts', 'VALIDATION_FAILED', err.message, {
        directory: args.directory
      });
      
      output(result, 'json');
      process.exitCode = 1;
      return result;
    }
  }
});

/**
 * Find artifact files in directory
 */
function findArtifacts(directory, recursive) {
  const artifacts = [];
  const artifactExtensions = ['.js', '.ts', '.py', '.java', '.go', '.rs', '.cpp', '.txt', '.md', '.json', '.yaml'];
  
  function scanDirectory(dir) {
    try {
      const entries = readdirSync(dir);
      
      for (const entry of entries) {
        const fullPath = join(dir, entry);
        const stat = statSync(fullPath);
        
        if (stat.isFile()) {
          const ext = extname(entry).toLowerCase();
          if (artifactExtensions.includes(ext) && !entry.endsWith('.attest.json')) {
            artifacts.push(fullPath);
          }
        } else if (stat.isDirectory() && recursive && !entry.startsWith('.') && entry !== 'node_modules') {
          scanDirectory(fullPath);
        }
      }
    } catch (scanError) {
      // Ignore directory scan errors
    }
  }
  
  scanDirectory(directory);
  return artifacts;
}

/**
 * Validate individual artifact
 */
function validateArtifact(artifactPath, schema) {
  const errors = [];
  const warnings = [];
  
  try {
    const content = readFileSync(artifactPath, 'utf8');
    const stats = statSync(artifactPath);
    
    // Basic validation checks
    
    // Check file size
    if (stats.size === 0) {
      errors.push('File is empty');
    } else if (stats.size > 10 * 1024 * 1024) { // 10MB
      warnings.push('File is very large (>10MB)');
    }
    
    // Check for common encoding issues
    if (content.includes('\uFFFD')) {
      errors.push('File contains invalid UTF-8 characters');
    }
    
    // Check line endings
    if (content.includes('\r\n') && content.includes('\n')) {
      warnings.push('Mixed line endings detected');
    }
    
    // File type specific validation
    const ext = extname(artifactPath).toLowerCase();
    
    if (ext === '.json') {
      try {
        JSON.parse(content);
      } catch (jsonError) {
        errors.push(`Invalid JSON: ${jsonError.message}`);
      }
    }
    
    if (ext === '.js' || ext === '.ts') {
      // Basic JavaScript/TypeScript syntax checks
      if (content.includes('eval(')) {
        warnings.push('Contains potentially dangerous eval() call');
      }
      
      if (!content.includes('use strict') && ext === '.js') {
        warnings.push('Missing "use strict" directive');
      }
    }
    
    // Schema validation if provided
    if (schema) {
      const schemaErrors = validateAgainstSchema(content, schema, ext);
      errors.push(...schemaErrors);
    }
    
  } catch (readError) {
    errors.push(`Could not read file: ${readError.message}`);
  }
  
  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

/**
 * Validate against provided schema (simplified)
 */
function validateAgainstSchema(content, schema, fileExtension) {
  // This is a placeholder - real schema validation would depend on the schema format
  const errors = [];
  
  if (schema.requiredStrings) {
    for (const requiredString of schema.requiredStrings) {
      if (!content.includes(requiredString)) {
        errors.push(`Required string not found: ${requiredString}`);
      }
    }
  }
  
  if (schema.forbiddenStrings) {
    for (const forbiddenString of schema.forbiddenStrings) {
      if (content.includes(forbiddenString)) {
        errors.push(`Forbidden string found: ${forbiddenString}`);
      }
    }
  }
  
  return errors;
}