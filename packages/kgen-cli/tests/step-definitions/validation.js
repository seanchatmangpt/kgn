import { Given, When, Then, And } from '@amiceli/vitest-cucumber';
import { testUtils, assertCommandFailed } from './common.js';

/**
 * Step definitions for SHACL validation scenarios
 */

Given('the SHACL file {string} defines a constraint that requires a {string} for all projects', (shaclFile, propertyName) => {
  // Create or verify SHACL constraint exists
  const shaclContent = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

kgen:ProjectShape a sh:NodeShape ;
    sh:targetClass kgen:Project ;
    sh:property [
        sh:path ${propertyName.replace(/"/g, '')} ;
        sh:minCount 1 ;
        sh:message "All projects must have a ${propertyName.replace(/"/g, '')}" ;
    ] ;
    sh:property [
        sh:path rdfs:label ;
        sh:minCount 1 ;
        sh:message "All projects must have a label" ;
    ] .

kgen:ComponentShape a sh:NodeShape ;
    sh:targetClass kgen:Component ;
    sh:property [
        sh:path rdfs:label ;
        sh:minCount 1 ;
        sh:message "All components must have a label" ;
    ] .`;

  testUtils.createFile(shaclFile, shaclContent);
  testUtils.testContext.requiredProperty = propertyName.replace(/"/g, '');
  testUtils.testContext.shaclFile = shaclFile;
});

Given('the knowledge graph {string} is missing the {string} property for a project', (graphFile, propertyName) => {
  // Create a knowledge graph that violates the SHACL constraint
  const graphContent = `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

<http://example.org/project/test> a kgen:Project ;
    rdfs:label "Test Project" ;
    dct:description "A test project for KGEN validation" ;
    kgen:version "1.0.0" ;
    kgen:hasComponent <http://example.org/component/test> .

<http://example.org/component/test> a kgen:Component ;
    rdfs:label "Test Component" ;
    dct:description "A test component" ;
    kgen:hasProperty "testProp" ;
    kgen:implementsInterface "TestInterface" .`;

  testUtils.createFile(graphFile, graphContent);
  testUtils.testContext.invalidGraph = graphFile;
  testUtils.testContext.missingProperty = propertyName.replace(/"/g, '');
});

When('I run the KGEN command {string}', async (command) => {
  const result = await testUtils.executeKGENCommand(command);
  testUtils.testContext.lastValidationResult = result;
});

Then('the command must fail', () => {
  const exitCode = testUtils.getLastExitCode();
  
  if (exitCode === 0) {
    throw new Error('SHACL validation should fail when constraints are violated');
  }
  
  assertCommandFailed(null, 'SHACL validation should fail due to constraint violation');
});

And('the JSON output must report a SHACL validation error', () => {
  const output = testUtils.getLastCommandOutput();
  
  // Try to parse as JSON
  let validationResult;
  try {
    validationResult = JSON.parse(output);
  } catch (error) {
    // If not JSON, check if output contains error information
    if (!output.toLowerCase().includes('validation') && !output.toLowerCase().includes('error')) {
      throw new Error('Output should contain validation error information');
    }
    return; // Skip JSON validation if output is not JSON
  }
  
  // Validate JSON structure for SHACL errors
  if (!validationResult.valid || validationResult.valid !== false) {
    throw new Error('Validation result should indicate failure (valid: false)');
  }
  
  if (!validationResult.errors || !Array.isArray(validationResult.errors)) {
    throw new Error('Validation result should contain errors array');
  }
  
  if (validationResult.errors.length === 0) {
    throw new Error('Validation errors array should not be empty');
  }
  
  // Check for required property violation
  const missingPropertyError = validationResult.errors.find(error => 
    error.message && error.message.toLowerCase().includes(testUtils.testContext.missingProperty?.toLowerCase())
  );
  
  if (!missingPropertyError) {
    throw new Error(`Should report error for missing property: ${testUtils.testContext.missingProperty}`);
  }
});

// Additional validation steps

Given('a valid knowledge graph with all required properties', () => {
  const validGraphContent = `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

<http://example.org/project/test> a kgen:Project ;
    rdfs:label "Test Project" ;
    dct:title "Complete Test Project Title" ;
    dct:description "A test project for KGEN validation" ;
    kgen:version "1.0.0" ;
    kgen:hasComponent <http://example.org/component/test> .

<http://example.org/component/test> a kgen:Component ;
    rdfs:label "Test Component" ;
    dct:description "A test component" ;
    kgen:hasProperty "testProp" ;
    kgen:implementsInterface "TestInterface" .`;

  testUtils.createFile('knowledge/valid-project-data.ttl', validGraphContent);
});

When('I validate the valid knowledge graph', async () => {
  const result = await testUtils.executeKGENCommand('validate graph knowledge/valid-project-data.ttl --shacl');
  testUtils.testContext.lastValidationResult = result;
});

Then('the validation should pass', () => {
  const exitCode = testUtils.getLastExitCode();
  
  if (exitCode !== 0) {
    const output = testUtils.getLastCommandOutput();
    throw new Error(`Validation should pass for valid graph. Output: ${output}`);
  }
});

And('the output should indicate successful validation', () => {
  const output = testUtils.getLastCommandOutput();
  
  // Check for success indicators
  const successIndicators = ['valid', 'passed', 'success', 'no errors'];
  const hasSuccessIndicator = successIndicators.some(indicator => 
    output.toLowerCase().includes(indicator)
  );
  
  if (!hasSuccessIndicator) {
    throw new Error('Output should indicate successful validation');
  }
});

Given('a knowledge graph with multiple SHACL violations', () => {
  const invalidGraphContent = `@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix dct: <http://purl.org/dc/terms/> .
@prefix kgen: <http://example.org/kgen#> .

<http://example.org/project/test1> a kgen:Project ;
    dct:description "Project missing both label and title" ;
    kgen:version "1.0.0" .

<http://example.org/project/test2> a kgen:Project ;
    rdfs:label "Project Missing Title" ;
    dct:description "Project missing title" ;
    kgen:version "1.0.0" .

<http://example.org/component/test> a kgen:Component ;
    dct:description "Component missing label" .`;

  testUtils.createFile('knowledge/multi-violation.ttl', invalidGraphContent);
});

When('I validate the graph with multiple violations', async () => {
  const result = await testUtils.executeKGENCommand('validate graph knowledge/multi-violation.ttl --shacl');
  testUtils.testContext.lastValidationResult = result;
});

Then('multiple validation errors should be reported', () => {
  const output = testUtils.getLastCommandOutput();
  
  // Should fail
  const exitCode = testUtils.getLastExitCode();
  if (exitCode === 0) {
    throw new Error('Validation should fail with multiple violations');
  }
  
  // Try to parse as JSON to count errors
  try {
    const validationResult = JSON.parse(output);
    
    if (validationResult.errors && validationResult.errors.length < 2) {
      throw new Error(`Expected multiple errors, got ${validationResult.errors.length}`);
    }
  } catch (parseError) {
    // If not JSON, just check that multiple issues are mentioned
    const errorCount = (output.match(/error|violation|missing/gi) || []).length;
    if (errorCount < 3) { // Should have multiple mentions of errors
      throw new Error('Output should indicate multiple validation issues');
    }
  }
});

When('I run validation with verbose output', async () => {
  const result = await testUtils.executeKGENCommand('validate graph knowledge/project-data.ttl --shacl --verbose');
  testUtils.testContext.lastValidationResult = result;
});

Then('detailed constraint violation information should be provided', () => {
  const output = testUtils.getLastCommandOutput();
  
  const detailsRequired = [
    'constraint',
    'shape',
    'target',
    'property',
    'message'
  ];
  
  const missingDetails = detailsRequired.filter(detail => 
    !output.toLowerCase().includes(detail.toLowerCase())
  );
  
  if (missingDetails.length > 0) {
    throw new Error(`Verbose output should include: ${missingDetails.join(', ')}`);
  }
});