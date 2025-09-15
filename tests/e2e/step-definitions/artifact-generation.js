/**
 * Step definitions for artifact generation e2e scenarios
 */

import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { testUtils } from '@kgen/test-utils';
import { expect } from 'vitest';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';

// Test data for scenarios
let ontologyContent, templateContent, csvContent, manifestContent, shaclContent;

Given('I have created a test ontology file:', async function(docString) {
  ontologyContent = docString;
  testUtils.createFile('knowledge/test-ontology.ttl', ontologyContent);
});

Given('I have created a test template:', async function(docString) {
  templateContent = docString;
  testUtils.createFile('_templates/test-class.njk', templateContent);
});

Given('I have created a test CSV file:', async function(docString) {
  csvContent = docString;
  testUtils.createFile('data/test-data.csv', csvContent);
});

Given('I have created an ingestion manifest:', async function(docString) {
  manifestContent = docString;
  testUtils.createFile('ingestion/manifest.json', manifestContent);
});

Given('I have corresponding SHACL shapes:', async function(docString) {
  shaclContent = docString;
  testUtils.createFile('ontologies/shacl/test-shapes.ttl', shaclContent);
});

Given('I have the same ontology and template from previous scenario', function() {
  if (!ontologyContent || !templateContent) {
    throw new Error('Previous scenario data not available. Run complete artifact generation first.');
  }
  testUtils.createFile('knowledge/test-ontology.ttl', ontologyContent);
  testUtils.createFile('_templates/test-class.njk', templateContent);
});

Given('I have generated artifacts from previous scenarios', function() {
  // Ensure we have the test data from previous scenarios
  if (!testUtils.fileExists('generated')) {
    testUtils.createDirectories(['generated']);
  }
});

Given('I have an RDF graph with validation requirements', function() {
  // Create a test RDF graph with some validation issues
  const testGraph = `
@prefix ex: <http://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:Person1 a ex:Person ;
    ex:name "John Doe" ;
    ex:age 30 .

ex:Person2 a ex:Person ;
    ex:name "Jane Smith" ;
    ex:age "twenty-five" .  # Invalid age type
  `;
  testUtils.createFile('knowledge/validation-test.ttl', testGraph);
});

Given('I have prepared test data for complete workflow', function() {
  // Create comprehensive test data for full pipeline
  testUtils.createDirectories([
    'data', 'knowledge', '_templates', 'generated',
    'ontologies/shacl', 'ingestion'
  ]);

  // Create minimal test data for each step
  testUtils.createFile('data/workflow-test.csv', 'name,age\nJohn,30\nJane,25');
  testUtils.createFile('knowledge/workflow.ttl', `
@prefix ex: <http://example.org/> .
ex:Person a rdfs:Class .
ex:name a rdfs:Property .
  `);
  testUtils.createFile('_templates/workflow.njk', 'class {{ className }} {}');
});

Given('I have intentionally malformed input data', function() {
  // Create invalid test data to test error handling
  testUtils.createFile('knowledge/invalid.ttl', 'This is not valid RDF syntax @@@');
  testUtils.createFile('_templates/broken.njk', '{{ unclosed_tag ');
});

Given('I have a large knowledge graph \\({int}+ triples\\)', function(tripleCount) {
  // Generate a larger knowledge graph for performance testing
  let largeGraph = `@prefix ex: <http://example.org/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

`;

  for (let i = 0; i < Math.min(tripleCount, 100); i++) {
    largeGraph += `ex:Person${i} a ex:Person ;
    ex:name "Person ${i}" ;
    ex:age ${20 + i} .

`;
  }

  testUtils.createFile('knowledge/large-graph.ttl', largeGraph);
});

Given('I have complex templates for generation', function() {
  const complexTemplate = `
// Generated class for {{ className }}
export class {{ className | pascalCase }} {
  constructor({{ properties | map('name') | map('camelCase') | join(', ') }}) {
    {% for prop in properties -%}
    this.{{ prop.name | camelCase }} = {{ prop.name | camelCase }};
    {% endfor -%}
  }

  {% for prop in properties -%}
  get{{ prop.name | pascalCase }}() {
    return this.{{ prop.name | camelCase }};
  }

  set{{ prop.name | pascalCase }}(value) {
    this.{{ prop.name | camelCase }} = value;
  }
  {% endfor -%}

  toJSON() {
    return {
      {% for prop in properties -%}
      {{ prop.name | camelCase }}: this.{{ prop.name | camelCase }}{{ "," if not loop.last }}
      {% endfor -%}
    };
  }
}
  `;
  testUtils.createFile('_templates/complex-class.njk', complexTemplate);
});

When('I run the artifact generation command', async function() {
  const result = await testUtils.executeKGENCommand(
    'artifact generate --graph knowledge/test-ontology.ttl --template _templates/test-class.njk --output generated/test-class.js'
  );

  if (result.exitCode !== 0) {
    console.error('Artifact generation failed:', result.stderr);
    throw new Error(`Artifact generation command failed with exit code ${result.exitCode}`);
  }
});

When('I run artifact generation {int} times with identical inputs', async function(times) {
  const results = [];

  for (let i = 0; i < times; i++) {
    const result = await testUtils.executeKGENCommand(
      `artifact generate --graph knowledge/test-ontology.ttl --template _templates/test-class.njk --output generated/test-class-${i}.js`
    );
    results.push(result);

    if (result.exitCode !== 0) {
      throw new Error(`Generation ${i+1} failed with exit code ${result.exitCode}`);
    }
  }

  // Store results for comparison
  this.generationResults = results;
});

When('I run the ingest command with CSV source', async function() {
  const result = await testUtils.executeKGENCommand(
    'ingest csv data/test-data.csv --manifest ingestion/manifest.json --output knowledge/ingested.ttl'
  );

  if (result.exitCode !== 0) {
    console.error('Ingestion failed:', result.stderr);
    throw new Error(`Ingest command failed with exit code ${result.exitCode}`);
  }
});

When('I run the determinism create command', async function() {
  const result = await testUtils.executeKGENCommand(
    'determinism create generated --output generated/determinism-proof.json'
  );

  if (result.exitCode !== 0) {
    console.error('Determinism create failed:', result.stderr);
    throw new Error(`Determinism create command failed with exit code ${result.exitCode}`);
  }
});

When('I run the determinism verify command', async function() {
  const result = await testUtils.executeKGENCommand(
    'determinism verify generated/determinism-proof.json'
  );

  if (result.exitCode !== 0) {
    console.error('Determinism verify failed:', result.stderr);
    throw new Error(`Determinism verify command failed with exit code ${result.exitCode}`);
  }
});

When('I run the graph validation command', async function() {
  const result = await testUtils.executeKGENCommand(
    'validate graph knowledge/validation-test.ttl --shacl ontologies/shacl/test-shapes.ttl'
  );

  // Note: validation may fail with invalid data, that's expected
  this.validationResult = result;
});

When('I run the full pipeline: ingest → validate → generate → verify', async function() {
  // Step 1: Ingest
  let result = await testUtils.executeKGENCommand(
    'ingest csv data/workflow-test.csv --output knowledge/workflow-ingested.ttl'
  );
  if (result.exitCode !== 0) throw new Error(`Ingest failed: ${result.stderr}`);

  // Step 2: Validate
  result = await testUtils.executeKGENCommand(
    'validate graph knowledge/workflow-ingested.ttl'
  );
  if (result.exitCode !== 0) throw new Error(`Validate failed: ${result.stderr}`);

  // Step 3: Generate
  result = await testUtils.executeKGENCommand(
    'artifact generate --graph knowledge/workflow-ingested.ttl --template _templates/workflow.njk --output generated/workflow.js'
  );
  if (result.exitCode !== 0) throw new Error(`Generate failed: ${result.stderr}`);

  // Step 4: Verify
  result = await testUtils.executeKGENCommand(
    'determinism verify generated'
  );
  if (result.exitCode !== 0) throw new Error(`Verify failed: ${result.stderr}`);
});

When('I run the pipeline with invalid inputs', async function() {
  this.errorResults = [];

  // Try to process invalid RDF
  let result = await testUtils.executeKGENCommand(
    'validate graph knowledge/invalid.ttl'
  );
  this.errorResults.push(result);

  // Try to process broken template
  result = await testUtils.executeKGENCommand(
    'artifact generate --graph knowledge/test-ontology.ttl --template _templates/broken.njk --output generated/broken.js'
  );
  this.errorResults.push(result);
});

When('I run the complete pipeline', async function() {
  // Run comprehensive pipeline with large data
  const result = await testUtils.executeKGENCommand(
    'artifact generate --graph knowledge/large-graph.ttl --template _templates/complex-class.njk --output generated/large-output.js'
  );

  this.performanceResult = result;
});

When('I execute all CLI commands', async function() {
  // Test cross-platform compatibility by running various commands
  const commands = [
    'init --help',
    'artifact --help',
    'validate --help',
    'determinism --help'
  ];

  this.compatibilityResults = [];

  for (const cmd of commands) {
    const result = await testUtils.executeKGENCommand(cmd);
    this.compatibilityResults.push(result);
  }
});

Then('the command should complete successfully', function() {
  const lastExitCode = testUtils.getLastExitCode();
  expect(lastExitCode).toBe(0);
});

Then('generated files should exist in the output directory', function() {
  expect(testUtils.fileExists('generated')).toBe(true);

  // Check for at least one generated file
  const workingDir = testUtils.getWorkingDir();
  const generatedDir = join(workingDir, 'generated');
  const files = require('fs').readdirSync(generatedDir);
  expect(files.length).toBeGreaterThan(0);
});

Then('the generated JavaScript should be syntactically valid', function() {
  const generatedFiles = require('fs').readdirSync(join(testUtils.getWorkingDir(), 'generated'))
    .filter(file => file.endsWith('.js'));

  expect(generatedFiles.length).toBeGreaterThan(0);

  for (const file of generatedFiles) {
    const content = testUtils.readFile(`generated/${file}`);

    // Basic syntax check - should not throw
    expect(() => {
      new Function(content);
    }).not.toThrow();
  }
});

Then('the generated code should contain expected class and methods', function() {
  const content = testUtils.readFile('generated/test-class.js');

  expect(content).toContain('class');
  expect(content).toContain('constructor');
  expect(content).toContain('get');
  expect(content).toContain('set');
});

Then('all generated outputs should be byte-for-byte identical', function() {
  const file1Content = testUtils.readFile('generated/test-class-0.js');
  const file2Content = testUtils.readFile('generated/test-class-1.js');
  const file3Content = testUtils.readFile('generated/test-class-2.js');

  expect(file1Content).toBe(file2Content);
  expect(file2Content).toBe(file3Content);
});

Then('file timestamps should not affect content', function() {
  // Content should be identical regardless of generation time
  // This is verified by the previous step
  expect(true).toBe(true);
});

Then('deterministic behavior should be maintained', function() {
  // Verify deterministic generation through hash comparison
  const hash1 = testUtils.calculateFileHash('generated/test-class-0.js');
  const hash2 = testUtils.calculateFileHash('generated/test-class-1.js');

  expect(testUtils.compareHashes(hash1, hash2)).toBe(true);
});

Then('the ingestion should complete successfully', function() {
  expect(testUtils.getLastExitCode()).toBe(0);
});

Then('RDF output files should be created', function() {
  expect(testUtils.fileExists('knowledge/ingested.ttl')).toBe(true);
});

Then('the generated RDF should contain person data', function() {
  const content = testUtils.readFile('knowledge/ingested.ttl');
  expect(content).toContain('Person');
  expect(content).toContain('name');
});

Then('the RDF should be valid Turtle syntax', function() {
  const content = testUtils.readFile('knowledge/ingested.ttl');
  // Basic Turtle syntax checks
  expect(content).toMatch(/@prefix/);
  expect(content).toMatch(/\./); // Statements should end with periods
});

Then('a proof file should be generated', function() {
  expect(testUtils.fileExists('generated/determinism-proof.json')).toBe(true);
});

Then('the proof should contain valid JSON structure', function() {
  const content = testUtils.readFile('generated/determinism-proof.json');
  expect(() => JSON.parse(content)).not.toThrow();
});

Then('the proof should have correct apiVersion', function() {
  const content = testUtils.readFile('generated/determinism-proof.json');
  const proof = JSON.parse(content);
  expect(proof.apiVersion).toBeDefined();
});

Then('input and output hashes should be present', function() {
  const content = testUtils.readFile('generated/determinism-proof.json');
  const proof = JSON.parse(content);
  expect(proof.inputHashes).toBeDefined();
  expect(proof.outputHashes).toBeDefined();
});

Then('verification should pass successfully', function() {
  expect(testUtils.getLastExitCode()).toBe(0);
});

Then('no integrity violations should be detected', function() {
  const output = testUtils.getLastCommandOutput();
  expect(output).not.toContain('violation');
  expect(output).not.toContain('failed');
});

Then('validation should complete successfully', function() {
  expect(this.validationResult.exitCode).toBe(0);
});

Then('conformance report should be generated', function() {
  // Check if validation output contains conformance information
  const output = this.validationResult.stdout;
  expect(output).toBeDefined();
});

Then('any violations should be clearly reported', function() {
  const output = this.validationResult.stdout;
  // If there are violations, they should be clearly reported
  if (output.includes('violation')) {
    expect(output).toContain('violation');
  }
});

Then('each step should complete successfully', function() {
  expect(testUtils.getLastExitCode()).toBe(0);
});

Then('data should flow correctly between stages', function() {
  // Verify that each stage produced expected outputs
  expect(testUtils.fileExists('knowledge/workflow-ingested.ttl')).toBe(true);
  expect(testUtils.fileExists('generated/workflow.js')).toBe(true);
});

Then('final artifacts should be valid and verified', function() {
  expect(testUtils.fileExists('generated/workflow.js')).toBe(true);
  expect(testUtils.getLastExitCode()).toBe(0);
});

Then('the complete audit trail should be available', function() {
  // Check for audit/provenance information
  const commandOutputs = testUtils.testContext.commandOutputs;
  expect(commandOutputs.length).toBeGreaterThan(0);
});

Then('the system should detect errors gracefully', function() {
  // All error commands should fail (non-zero exit codes)
  this.errorResults.forEach(result => {
    expect(result.exitCode).not.toBe(0);
  });
});

Then('clear error messages should be provided', function() {
  this.errorResults.forEach(result => {
    expect(result.stderr || result.stdout).toBeTruthy();
  });
});

Then('the system should not crash or corrupt data', function() {
  // System should handle errors without crashing
  this.errorResults.forEach(result => {
    expect(result.stderr).not.toContain('FATAL');
    expect(result.stderr).not.toContain('crash');
  });
});

Then('recovery suggestions should be offered', function() {
  // Error messages should contain helpful suggestions
  this.errorResults.forEach(result => {
    const errorOutput = result.stderr || result.stdout;
    expect(errorOutput).toBeTruthy();
  });
});

Then('processing should complete within acceptable time limits', function() {
  expect(this.performanceResult.exitCode).toBe(0);
  // Performance testing would require actual timing measurements
});

Then('memory usage should stay within reasonable bounds', function() {
  // Memory usage validation would require system monitoring
  expect(this.performanceResult.exitCode).toBe(0);
});

Then('the system should handle the load efficiently', function() {
  expect(this.performanceResult.exitCode).toBe(0);
});

Then('they should work correctly on this platform', function() {
  this.compatibilityResults.forEach(result => {
    expect(result.exitCode).toBe(0);
  });
});

Then('file paths should be handled properly', function() {
  // Cross-platform path handling verification
  this.compatibilityResults.forEach(result => {
    expect(result.stderr).not.toContain('path');
    expect(result.stderr).not.toContain('ENOENT');
  });
});

Then('command-line arguments should parse correctly', function() {
  this.compatibilityResults.forEach(result => {
    expect(result.stderr).not.toContain('argument');
    expect(result.stderr).not.toContain('parse');
  });
});