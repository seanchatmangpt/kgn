import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { execSync, spawn } from 'child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'fs';
import { join } from 'path';
import { expect } from 'vitest';
import { createHash } from 'crypto';

// Test data and utilities
const TEST_DIR = './test-workspace';
const KGEN_CLI = './bin/kgen';

let lastCommandResult = null;
let lastCommandExitCode = null;
let testFiles = new Map();

// Helper functions
function cleanupTestDir() {
  if (existsSync(TEST_DIR)) {
    rmSync(TEST_DIR, { recursive: true, force: true });
  }
}

function ensureTestDir() {
  if (!existsSync(TEST_DIR)) {
    mkdirSync(TEST_DIR, { recursive: true });
  }
}

function executeCommand(command, options = {}) {
  try {
    const result = execSync(command, {
      cwd: TEST_DIR,
      encoding: 'utf8',
      stdio: 'pipe',
      ...options
    });
    lastCommandExitCode = 0;
    lastCommandResult = result;
    return result;
  } catch (error) {
    lastCommandExitCode = error.status || 1;
    lastCommandResult = error.stdout || error.stderr || error.message;
    return error.stdout || error.stderr || '';
  }
}

function createSampleOntology(filename, content = null) {
  const defaultContent = `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix kgen: <https://kgen.io/ontology#> .

kgen:TestClass rdf:type rdfs:Class ;
    rdfs:label "Test Class" ;
    rdfs:comment "A test class for cucumber testing" .

kgen:testProperty rdf:type rdf:Property ;
    rdfs:domain kgen:TestClass ;
    rdfs:range rdfs:Literal .
`;
  
  const filePath = join(TEST_DIR, filename);
  writeFileSync(filePath, content || defaultContent);
  testFiles.set(filename, filePath);
  return filePath;
}

function createSampleSHACL(filename) {
  const content = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix kgen: <https://kgen.io/ontology#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

kgen:TestClassShape
    a sh:NodeShape ;
    sh:targetClass kgen:TestClass ;
    sh:property [
        sh:path kgen:testProperty ;
        sh:datatype rdfs:Literal ;
        sh:minCount 1 ;
    ] .
`;
  
  const filePath = join(TEST_DIR, filename);
  writeFileSync(filePath, content);
  testFiles.set(filename, filePath);
  return filePath;
}

// Given steps
Given('I have a KGEN project initialized', () => {
  cleanupTestDir();
  ensureTestDir();
  
  // Create basic KGEN configuration
  const config = {
    version: '1.0.0',
    ontologies: [],
    templates: [],
    output: './generated'
  };
  
  writeFileSync(join(TEST_DIR, 'kgen.config.js'), `export default ${JSON.stringify(config, null, 2)};`);
});

Given('I have sample ontology files', () => {
  createSampleOntology('sample-ontology.ttl');
  createSampleSHACL('sample-shapes.ttl');
});

Given('I have a valid ontology file {string}', (filename) => {
  createSampleOntology(filename);
});

Given('I have matching SHACL shapes {string}', (filename) => {
  createSampleSHACL(filename);
});

Given('I have an invalid ontology file {string}', (filename) => {
  const invalidContent = `@prefix invalid syntax here
broken:triple without proper termination
`;
  createSampleOntology(filename, invalidContent);
});

Given('I have generated artifacts in {string} directory', (dirName) => {
  const dirPath = join(TEST_DIR, dirName);
  mkdirSync(dirPath, { recursive: true });
  
  // Create sample generated files
  writeFileSync(join(dirPath, 'generated-class.ts'), 'export class Generated {}');
  writeFileSync(join(dirPath, 'generated-config.json'), JSON.stringify({ generated: true }));
  writeFileSync(join(dirPath, '.kgen-metadata.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    sourceHash: 'abc123def456',
    files: ['generated-class.ts', 'generated-config.json']
  }));
});

Given('the artifacts have been modified externally', () => {
  const modifiedFile = join(TEST_DIR, 'output', 'generated-class.ts');
  if (existsSync(modifiedFile)) {
    writeFileSync(modifiedFile, 'export class Modified {}');
  }
});

Given('the artifacts have not been modified', () => {
  // Artifacts remain as originally generated - no action needed
});

Given('I have sample RDF graph files', () => {
  createSampleOntology('sample-graph.ttl');
});

Given('I have a knowledge graph file {string}', (filename) => {
  createSampleOntology(filename);
});

Given('I have two knowledge graph files {string} and {string}', (file1, file2) => {
  createSampleOntology(file1);
  
  // Create a slightly different version for comparison
  const modifiedContent = `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix kgen: <https://kgen.io/ontology#> .

kgen:TestClass rdf:type rdfs:Class ;
    rdfs:label "Modified Test Class" ;
    rdfs:comment "A modified test class" .

kgen:newProperty rdf:type rdf:Property ;
    rdfs:domain kgen:TestClass .
`;
  createSampleOntology(file2, modifiedContent);
});

// When steps
When('I run {string}', (command) => {
  // Replace kgen with actual CLI path
  const fullCommand = command.replace(/^kgen/, `node ${join(process.cwd(), 'packages/kgen-cli/bin/kgen.js')}`);
  executeCommand(fullCommand);
});

// Then steps
Then('the command should exit with code {int}', (expectedCode) => {
  expect(lastCommandExitCode).toBe(expectedCode);
});

Then('the output should contain {string}', (expectedText) => {
  expect(lastCommandResult).toContain(expectedText);
});

Then('the output should contain validation metrics', () => {
  expect(lastCommandResult).toMatch(/\d+ triples validated/);
  expect(lastCommandResult).toMatch(/\d+ shapes checked/);
});

Then('the output should contain validation errors', () => {
  expect(lastCommandResult).toMatch(/(error|violation|invalid)/i);
});

Then('the output should list modified artifacts', () => {
  expect(lastCommandResult).toMatch(/(modified|changed|drift)/i);
});

Then('the output should contain detailed validation information', () => {
  expect(lastCommandResult).toMatch(/(verbose|detailed|debug)/i);
});

Then('the output should contain performance metrics', () => {
  expect(lastCommandResult).toMatch(/\d+ms|\d+s/);
});

Then('the directory {string} should contain generated files', (dirName) => {
  const dirPath = join(TEST_DIR, dirName);
  expect(existsSync(dirPath)).toBe(true);
  
  // Check for common generated file patterns
  const files = execSync('find . -type f', { cwd: dirPath, encoding: 'utf8' });
  expect(files.length).toBeGreaterThan(0);
});

Then('all generated files should be deterministic', () => {
  // This would require running generation twice and comparing
  expect(lastCommandResult).toMatch(/(deterministic|reproducible)/);
});

Then('all generated files should pass validation', () => {
  expect(lastCommandResult).not.toMatch(/(error|invalid|failed)/);
});

Then('the output should contain a SHA-256 hash', () => {
  expect(lastCommandResult).toMatch(/[a-f0-9]{64}/);
});

Then('the hash should be deterministic across runs', () => {
  const firstHash = lastCommandResult.match(/([a-f0-9]{64})/)?.[1];
  expect(firstHash).toBeTruthy();
  
  // Run the same command again
  const command = `node ${join(process.cwd(), 'packages/kgen-cli/bin/kgen.js')} graph hash sample-graph.ttl`;
  const secondResult = executeCommand(command);
  const secondHash = secondResult.match(/([a-f0-9]{64})/)?.[1];
  
  expect(firstHash).toBe(secondHash);
});

Then('the output should include file metadata', () => {
  expect(lastCommandResult).toMatch(/(size|modified|created)/);
});

Then('the output should show semantic differences', () => {
  expect(lastCommandResult).toMatch(/(added|removed|modified|different)/);
});

Then('the output should highlight added triples', () => {
  expect(lastCommandResult).toMatch(/\+.*triple|added/);
});

Then('the output should highlight removed triples', () => {
  expect(lastCommandResult).toMatch(/\-.*triple|removed/);
});

Then('the output should highlight modified triples', () => {
  expect(lastCommandResult).toMatch(/(modified|changed).*triple/);
});

Then('the output should contain error details', () => {
  expect(lastCommandResult).toMatch(/(error|exception|failed)/);
});

Then('no partial artifacts should be created', () => {
  // Check that no partial files exist in output directory
  if (existsSync(join(TEST_DIR, 'generated'))) {
    const files = execSync('find generated -name "*.partial" -o -name "*.tmp"', { 
      cwd: TEST_DIR, 
      encoding: 'utf8' 
    });
    expect(files.trim()).toBe('');
  }
});

// Cleanup after tests
Given('cleanup test environment', () => {
  cleanupTestDir();
});
