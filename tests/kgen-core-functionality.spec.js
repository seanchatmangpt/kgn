import { describe, it, beforeEach, afterEach } from 'vitest';
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { testUtils } from './step-definitions/common.js';

// Import all step definition files to register the steps
import './step-definitions/background.js';
import './step-definitions/artifact-generation.js';
import './step-definitions/provenance.js';
import './step-definitions/drift-detection.js';
import './step-definitions/validation.js';
import './step-definitions/frontmatter.js';

/**
 * KGEN Core Functionality Test Suite
 * 
 * This test suite validates all critical KGEN capabilities using Cucumber/Gherkin
 * scenarios to ensure the migration from prototype to v1 is complete and correct.
 */

describe('KGEN Core Functionality Migration and Validation', () => {
  
  beforeEach(() => {
    // Reset test utilities before each scenario
    testUtils.resetContext();
  });
  
  afterEach(() => {
    // Clean up test environment after each scenario
    testUtils.cleanup();
  });
  
  // Load the main feature file
  const feature = await loadFeature('./tests/features/kgen-core-functionality.feature');
  
  describeFeature(feature, ({ Scenario, ScenarioOutline, Background }) => {
    
    // Background steps run before each scenario
    Background('Common test setup', ({ Given, And }) => {
      // These steps are implemented in background.js
    });
    
    Scenario('Deterministic Artifact Generation', ({ Given, When, Then, And }) => {
      // Validates that KGEN generates identical artifacts from the same inputs
      // This ensures deterministic behavior for CI/CD pipelines
    });
    
    Scenario('Provenance Attestation', ({ Given, When, Then, And }) => {
      // Validates that KGEN creates cryptographically signed attestation files
      // that prove the provenance chain from knowledge graph to artifact
    });
    
    Scenario('Semantic Drift Detection in CI/CD', ({ Given, When, Then, And }) => {
      // Validates that KGEN can detect when knowledge graphs change
      // and artifacts need to be regenerated
    });
    
    Scenario('SHACL-Only Validation Gate', ({ Given, When, Then, And }) => {
      // Validates that KGEN enforces SHACL constraints on knowledge graphs
      // and fails generation when constraints are violated
    });
    
    ScenarioOutline('Multi-Format Artifact Generation (Office & LaTeX)', ({ Given, When, Then, And }) => {
      // Validates that KGEN can generate artifacts in multiple formats
      // including Office documents and LaTeX files
    });
    
    Scenario('Frontmatter Workflow - Injection', ({ Given, When, Then, And }) => {
      // Validates that KGEN can inject generated content into existing files
      // using frontmatter directives
    });
    
    Scenario('Frontmatter Workflow - Conditional Skip', ({ Given, When, Then, And }) => {
      // Validates that KGEN can conditionally skip generation based on
      // frontmatter conditions and context variables
    });
    
  });
  
});

/**
 * Additional test scenarios for edge cases and advanced features
 */
describe('KGEN Extended Scenarios', () => {
  
  beforeEach(() => {
    testUtils.resetContext();
  });
  
  afterEach(() => {
    testUtils.cleanup();
  });
  
  it('should handle malformed knowledge graphs gracefully', async () => {
    // Test KGEN's error handling with invalid RDF/TTL input
    const projectDir = testUtils.createTestProject('malformed-graph-test');
    
    // Create malformed TTL file
    testUtils.createFile('knowledge/malformed.ttl', `
      @prefix invalid syntax here
      <malformed> triple without proper syntax
    `);
    
    const result = await testUtils.executeKGENCommand('validate graph knowledge/malformed.ttl --shacl');
    
    // Should fail gracefully with informative error
    if (result.exitCode === 0) {
      throw new Error('Should fail when validating malformed graph');
    }
    
    if (!result.stderr.includes('parse') && !result.stderr.includes('syntax')) {
      throw new Error('Error message should indicate parsing/syntax issue');
    }
  });
  
  it('should validate template syntax before generation', async () => {
    // Test KGEN's template validation capabilities
    const projectDir = testUtils.createTestProject('template-syntax-test');
    
    // Create valid knowledge graph
    testUtils.createFile('knowledge/project.ttl', `
      @prefix kgen: <http://example.org/kgen#> .
      <project> a kgen:Project ; kgen:name "test" .
    `);
    
    // Create template with invalid Nunjucks syntax
    testUtils.createFile('_templates/invalid.njk', `
      {% invalid syntax here %}
      {% unclosed block
      {{ missing closing braces
    `);
    
    const result = await testUtils.executeKGENCommand('artifact generate --graph knowledge/project.ttl --template invalid');
    
    // Should fail with template syntax error
    if (result.exitCode === 0) {
      throw new Error('Should fail when using malformed template');
    }
  });
  
  it('should support complex SPARQL-like queries in templates', async () => {
    // Test advanced template features
    const projectDir = testUtils.createTestProject('advanced-templates-test');
    
    // Create rich knowledge graph
    testUtils.createFile('knowledge/complex.ttl', `
      @prefix kgen: <http://example.org/kgen#> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
      
      <project> a kgen:Project ;
        rdfs:label "Complex Project" ;
        kgen:hasComponent <comp1>, <comp2> .
      
      <comp1> a kgen:Component ;
        rdfs:label "Component 1" ;
        kgen:dependsOn <comp2> .
      
      <comp2> a kgen:Component ;
        rdfs:label "Component 2" .
    `);
    
    // Create template that queries relationships
    testUtils.createFile('_templates/complex-query.njk', `
      {% set dependencies = components | selectattr('dependsOn') | list %}
      // Components with dependencies: {{ dependencies | length }}
      {% for comp in dependencies %}
      // {{ comp.label }} depends on {{ comp.dependsOn.label }}
      {% endfor %}
    `);
    
    await testUtils.executeKGENCommand('artifact generate --graph knowledge/complex.ttl --template complex-query');
    
    // Verify generation succeeded
    const exitCode = testUtils.getLastExitCode();
    if (exitCode !== 0) {
      throw new Error('Complex template queries should work correctly');
    }
  });
  
});