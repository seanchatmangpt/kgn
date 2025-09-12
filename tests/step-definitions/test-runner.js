import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { beforeEach, afterEach } from 'vitest';
import { testUtils } from './common.js';

// Import all step definitions
import './background.js';
import './artifact-generation.js';
import './provenance.js';
import './drift-detection.js';
import './validation.js';
import './frontmatter.js';

/**
 * Test runner configuration and setup for KGEN cucumber tests
 */

// Global test setup
beforeEach(() => {
  // Reset test context for each scenario
  testUtils.resetContext();
});

afterEach(() => {
  // Cleanup after each test
  testUtils.cleanup();
});

// Load and describe the main feature
const feature = await loadFeature('./tests/features/kgen-core-functionality.feature');

describeFeature(feature, ({ Scenario, ScenarioOutline, Background }) => {
  
  // Handle background steps (runs before each scenario)
  Background((ctx) => {
    // Background steps are handled by background.js step definitions
  });

  // Deterministic Artifact Generation scenario
  Scenario('Deterministic Artifact Generation', ({ Given, When, Then, And }) => {
    // Steps are handled by artifact-generation.js step definitions
  });

  // Provenance Attestation scenario
  Scenario('Provenance Attestation', ({ Given, When, Then, And }) => {
    // Steps are handled by provenance.js step definitions
  });

  // Semantic Drift Detection scenario
  Scenario('Semantic Drift Detection in CI/CD', ({ Given, When, Then, And }) => {
    // Steps are handled by drift-detection.js step definitions
  });

  // SHACL Validation scenario
  Scenario('SHACL-Only Validation Gate', ({ Given, When, Then, And }) => {
    // Steps are handled by validation.js step definitions
  });

  // Multi-Format Artifact Generation scenario outline
  ScenarioOutline('Multi-Format Artifact Generation (Office & LaTeX)', ({ Given, When, Then, And }) => {
    // Steps are handled by artifact-generation.js step definitions
  });

  // Frontmatter Injection scenario
  Scenario('Frontmatter Workflow - Injection', ({ Given, When, Then, And }) => {
    // Steps are handled by frontmatter.js step definitions
  });

  // Frontmatter Conditional Skip scenario
  Scenario('Frontmatter Workflow - Conditional Skip', ({ Given, When, Then, And }) => {
    // Steps are handled by frontmatter.js step definitions
  });

});

// Additional test utilities for advanced scenarios
export class KGENTestRunner {
  static async runScenario(scenarioName, steps) {
    console.log(`Running scenario: ${scenarioName}`);
    
    try {
      testUtils.resetContext();
      
      for (const step of steps) {
        console.log(`  Executing: ${step.type} ${step.text}`);
        await step.handler();
      }
      
      console.log(`  ✓ Scenario completed: ${scenarioName}`);
    } catch (error) {
      console.error(`  ✗ Scenario failed: ${scenarioName}`);
      console.error(`    Error: ${error.message}`);
      throw error;
    } finally {
      testUtils.cleanup();
    }
  }
  
  static async runFeatureFile(featurePath) {
    console.log(`Loading feature: ${featurePath}`);
    
    try {
      const feature = await loadFeature(featurePath);
      
      describeFeature(feature, ({ Scenario, ScenarioOutline, Background }) => {
        console.log(`Describing feature: ${feature.title}`);
        
        // Dynamic scenario handling
        if (feature.scenarios) {
          feature.scenarios.forEach(scenario => {
            if (scenario.steps) {
              Scenario(scenario.title, async (ctx) => {
                await this.runScenario(scenario.title, scenario.steps);
              });
            }
          });
        }
      });
      
    } catch (error) {
      console.error(`Failed to load feature: ${featurePath}`);
      throw error;
    }
  }
  
  static generateTestReport() {
    const context = testUtils.testContext;
    
    return {
      timestamp: new Date().toISOString(),
      workingDirectory: context.workingDir,
      commandsExecuted: context.commandOutputs.length,
      filesGenerated: context.generatedFiles.length,
      hashesCalculated: context.hashes.length,
      errors: context.errors.length,
      exitCodes: context.exitCodes,
      testResults: {
        passed: context.errors.length === 0,
        commandSuccesses: context.exitCodes.filter(code => code === 0).length,
        commandFailures: context.exitCodes.filter(code => code !== 0).length
      }
    };
  }
}

// Export for advanced test scenarios
export { testUtils, KGENTestRunner };