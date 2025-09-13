/**
 * KGEN Step Definitions Index
 * 
 * This file exports all step definitions for easy importing in test files.
 * It also provides utilities for step definition registration and management.
 */

// Import all step definition modules
import './background.js';
import './artifact-generation.js';
import './provenance.js';
import './drift-detection.js';
import './validation.js';
import './frontmatter.js';

// Export common utilities
export { 
  testUtils, 
  assertFileExists, 
  assertFileNotEmpty, 
  assertCommandSucceeded,
  assertCommandFailed,
  assertHashesMatch 
} from './common.js';

// Export test runner utilities
export { KGENTestRunner } from './test-runner.js';

/**
 * Step definition registry for debugging and introspection
 */
export const stepDefinitions = {
  background: [
    'a clean KGEN project directory named {string}',
    'the directory contains a {string} file',
    'the directory contains a knowledge graph file at {string}',
    'the directory contains a SHACL rules file at {string}',
    'the directory contains a templates folder at {string}'
  ],
  
  artifactGeneration: [
    'the template {string} exists',
    'I run the KGEN command {string} and capture the output file path',
    'I run the KGEN command {string}',
    'I record the SHA256 hash of the generated artifact',
    'I run the KGEN command {string} a second time',
    'I record the SHA256 hash of the second generated artifact',
    'the first hash must be identical to the second hash',
    'an artifact with the extension {string} must be generated',
    'the generated artifact file must not be empty'
  ],
  
  provenance: [
    'an attestation file with a {string} extension must be created alongside the artifact',
    'the attestation file must be valid JSON',
    'the attestation JSON must contain a {string} matching the hash of {string}',
    'the attestation JSON must contain a {string} matching the hash of the generated artifact',
    'the attestation JSON must contain generation metadata',
    'the attestation JSON must contain artifact metadata',
    'the attestation JSON must contain provenance chain',
    'the attestation signature must be valid'
  ],
  
  driftDetection: [
    'a set of artifacts has been generated from {string}',
    'a project lockfile exists',
    'I make a semantic change to the {string} file',
    'the command must exit with code {int}',
    'the lockfile contains baseline artifact hashes',
    'I modify an existing generated artifact',
    'the drift detection should report the modified artifact',
    'I run drift detection with verbose output',
    'the output should contain drift details',
    'no lockfile exists',
    'the command should create a new lockfile',
    'the command should exit with code 0',
    'I regenerate artifacts without changing the graph',
    'drift detection should pass with no changes detected'
  ],
  
  validation: [
    'the SHACL file {string} defines a constraint that requires a {string} for all projects',
    'the knowledge graph {string} is missing the {string} property for a project',
    'the command must fail',
    'the JSON output must report a SHACL validation error',
    'a valid knowledge graph with all required properties',
    'I validate the valid knowledge graph',
    'the validation should pass',
    'the output should indicate successful validation',
    'a knowledge graph with multiple SHACL violations',
    'I validate the graph with multiple violations',
    'multiple validation errors should be reported',
    'I run validation with verbose output',
    'detailed constraint violation information should be provided'
  ],
  
  frontmatter: [
    'the template {string} contains frontmatter with {string} and {string}',
    'a target file {string} exists with the content {string}',
    'the file {string} must be modified',
    'its content must contain the rendered template output after the {string} marker',
    'the generation context includes the variable {string} set to {string}',
    'no new artifact file should be created',
    'the template {string} contains frontmatter with multiple conditions',
    'the generation context has mixed condition values',
    'the template should be processed normally',
    'a template with custom output path frontmatter',
    'I generate with custom output path',
    'the file should be created at the custom path'
  ]
};

/**
 * Utility function to list all available step definitions
 */
export function listStepDefinitions() {
  const allSteps = [];
  
  Object.entries(stepDefinitions).forEach(([category, steps]) => {
    allSteps.push(`\n=== ${category.toUpperCase()} ===`);
    steps.forEach(step => {
      allSteps.push(`  ${step}`);
    });
  });
  
  return allSteps.join('\n');
}

/**
 * Utility function to search for step definitions by pattern
 */
export function findStepDefinitions(pattern) {
  const regex = new RegExp(pattern, 'i');
  const matches = [];
  
  Object.entries(stepDefinitions).forEach(([category, steps]) => {
    steps.forEach(step => {
      if (regex.test(step)) {
        matches.push({ category, step });
      }
    });
  });
  
  return matches;
}

/**
 * Validation function to ensure all step definitions are properly registered
 */
export function validateStepDefinitions() {
  const issues = [];
  
  // Check for duplicate patterns
  const allSteps = Object.values(stepDefinitions).flat();
  const duplicates = allSteps.filter((step, index, arr) => arr.indexOf(step) !== index);
  
  if (duplicates.length > 0) {
    issues.push(`Duplicate step definitions found: ${duplicates.join(', ')}`);
  }
  
  // Check for malformed patterns
  const malformedPatterns = allSteps.filter(step => {
    // Basic validation for Cucumber step patterns
    return !(step.includes('{') && step.includes('}')) && 
           !step.match(/^[a-zA-Z\s]+$/) &&
           step.includes('{') !== step.includes('}');
  });
  
  if (malformedPatterns.length > 0) {
    issues.push(`Malformed step patterns: ${malformedPatterns.join(', ')}`);
  }
  
  return issues;
}