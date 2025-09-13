/**
 * Custom Test Assertions
 * 
 * Provides KGEN-specific assertions for testing
 */

import { expect } from 'vitest';
import { pathExists, readFile } from './filesystem.js';

/**
 * Assert that a file exists
 */
export async function expectFileToExist(filePath) {
  const exists = await pathExists(filePath);
  expect(exists, `Expected file to exist: ${filePath}`).toBe(true);
}

/**
 * Assert that a file does not exist
 */
export async function expectFileNotToExist(filePath) {
  const exists = await pathExists(filePath);
  expect(exists, `Expected file not to exist: ${filePath}`).toBe(false);
}

/**
 * Assert file content matches
 */
export async function expectFileContentToMatch(filePath, expectedContent) {
  await expectFileToExist(filePath);
  const content = await readFile(filePath);
  expect(content).toBe(expectedContent);
}

/**
 * Assert file content contains substring
 */
export async function expectFileContentToContain(filePath, substring) {
  await expectFileToExist(filePath);
  const content = await readFile(filePath);
  expect(content).toContain(substring);
}

/**
 * Assert file content matches regex
 */
export async function expectFileContentToMatch(filePath, pattern) {
  await expectFileToExist(filePath);
  const content = await readFile(filePath);
  expect(content).toMatch(pattern);
}

/**
 * Assert JSON file structure
 */
export async function expectJsonFileToMatch(filePath, expectedStructure) {
  await expectFileToExist(filePath);
  const content = await readFile(filePath);
  const json = JSON.parse(content);
  expect(json).toMatchObject(expectedStructure);
}

/**
 * Assert artifact structure
 */
export function expectValidArtifact(artifact) {
  expect(artifact).toHaveProperty('path');
  expect(artifact).toHaveProperty('content');
  expect(artifact).toHaveProperty('hash');
  expect(artifact).toHaveProperty('generated');
  expect(typeof artifact.path).toBe('string');
  expect(typeof artifact.content).toBe('string');
  expect(typeof artifact.hash).toBe('string');
}

/**
 * Assert knowledge graph structure
 */
export function expectValidKnowledgeGraph(graph) {
  expect(graph).toHaveProperty('@context');
  expect(graph).toHaveProperty('@graph');
  expect(Array.isArray(graph['@graph'])).toBe(true);
  
  // Each node should have @id and @type
  for (const node of graph['@graph']) {
    expect(node).toHaveProperty('@id');
    expect(node).toHaveProperty('@type');
  }
}

/**
 * Assert template structure
 */
export function expectValidTemplate(template) {
  expect(template).toHaveProperty('name');
  expect(template).toHaveProperty('path');
  expect(template).toHaveProperty('content');
  expect(typeof template.name).toBe('string');
  expect(typeof template.path).toBe('string');
  expect(typeof template.content).toBe('string');
}

/**
 * Assert configuration structure
 */
export function expectValidConfig(config) {
  expect(config).toHaveProperty('name');
  expect(config).toHaveProperty('version');
  expect(config).toHaveProperty('knowledgeGraphs');
  expect(config).toHaveProperty('templates');
  expect(Array.isArray(config.knowledgeGraphs)).toBe(true);
  expect(Array.isArray(config.templates)).toBe(true);
}

/**
 * Assert CLI command structure
 */
export function expectValidCliCommand(command) {
  expect(command).toHaveProperty('meta');
  expect(command.meta).toHaveProperty('name');
  expect(command.meta).toHaveProperty('description');
  expect(command).toHaveProperty('run');
  expect(typeof command.run).toBe('function');
}

/**
 * Assert provenance information
 */
export function expectValidProvenance(provenance) {
  expect(provenance).toHaveProperty('activity');
  expect(provenance).toHaveProperty('agent');
  expect(provenance).toHaveProperty('entity');
  expect(provenance.activity).toHaveProperty('type');
  expect(provenance.activity).toHaveProperty('startedAt');
}

/**
 * Assert validation results
 */
export function expectValidationSuccess(result) {
  expect(result).toHaveProperty('valid');
  expect(result.valid).toBe(true);
  if (result.errors) {
    expect(result.errors).toHaveLength(0);
  }
}

/**
 * Assert validation failure
 */
export function expectValidationFailure(result, expectedErrorCount = null) {
  expect(result).toHaveProperty('valid');
  expect(result.valid).toBe(false);
  expect(result).toHaveProperty('errors');
  expect(Array.isArray(result.errors)).toBe(true);
  expect(result.errors.length).toBeGreaterThan(0);
  
  if (expectedErrorCount !== null) {
    expect(result.errors).toHaveLength(expectedErrorCount);
  }
}

/**
 * Assert generation results
 */
export function expectGenerationSuccess(result) {
  expect(result).toHaveProperty('artifacts');
  expect(Array.isArray(result.artifacts)).toBe(true);
  expect(result.artifacts.length).toBeGreaterThan(0);
  
  // Each artifact should be valid
  result.artifacts.forEach(artifact => {
    expectValidArtifact(artifact);
  });
}

/**
 * Assert CLI output
 */
export function expectCliSuccess(result) {
  expect(result.exitCode).toBe(0);
  expect(result.stderr).toBe('');
}

/**
 * Assert CLI failure
 */
export function expectCliFailure(result, expectedExitCode = 1) {
  expect(result.exitCode).toBe(expectedExitCode);
}

/**
 * Assert performance metrics
 */
export function expectPerformanceMetrics(metrics) {
  expect(metrics).toHaveProperty('duration');
  expect(metrics).toHaveProperty('memory');
  expect(typeof metrics.duration).toBe('number');
  expect(typeof metrics.memory).toBe('object');
  expect(metrics.duration).toBeGreaterThan(0);
}

/**
 * Assert array contains items matching predicate
 */
export function expectArrayToContainWhere(array, predicate, message = '') {
  expect(Array.isArray(array)).toBe(true);
  const found = array.some(predicate);
  expect(found, message || 'Array should contain item matching predicate').toBe(true);
}

/**
 * Assert object has nested property
 */
export function expectNestedProperty(obj, path, expectedValue = undefined) {
  const keys = path.split('.');
  let current = obj;
  
  for (const key of keys) {
    expect(current).toHaveProperty(key);
    current = current[key];
  }
  
  if (expectedValue !== undefined) {
    expect(current).toBe(expectedValue);
  }
}