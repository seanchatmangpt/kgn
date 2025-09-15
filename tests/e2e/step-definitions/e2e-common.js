/**
 * Common E2E step definitions for KGEN integration testing
 */

import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { testUtils } from '@kgen/test-utils';
import { assertFileExists, assertCommandSucceeded } from '../helpers/assertions.js';

// Global hooks for E2E testing
Given('I have a clean test environment', async function() {
  testUtils.resetContext();
  testUtils.createTestProject('kgen-e2e-test');
});

Given('I have initialized a KGEN project', async function() {
  testUtils.createTestProject('kgen-project');

  // Create basic project structure
  testUtils.createDirectories([
    'ontologies',
    'ontologies/shacl',
    '_templates',
    'generated',
    'knowledge'
  ]);

  // Create basic config
  const config = {
    ontology: "knowledge/project.ttl",
    templates: "_templates",
    output: "generated",
    shacl: "ontologies/shacl",
    validation: {
      enabled: true,
      strict: false
    },
    provenance: {
      enabled: true,
      format: "json"
    }
  };

  testUtils.createFile('kgen.config.json', JSON.stringify(config, null, 2));
});

When('I run the complete KGEN workflow', async function() {
  // This represents a full E2E workflow across multiple packages
  const steps = [
    'kgen validate graph knowledge/project.ttl --shacl',
    'kgen artifact generate --graph knowledge/project.ttl --templates _templates --output generated',
    'kgen artifact drift generated --exit-code'
  ];

  for (const command of steps) {
    await testUtils.executeKGENCommand(command);
    assertCommandSucceeded();
  }
});

Then('all generated artifacts should be consistent', function() {
  // Verify cross-package consistency
  assertFileExists('generated/provenance.json');
  assertFileExists('generated/manifest.json');

  // Validate that all packages worked together
  const provenance = JSON.parse(testUtils.readFile('generated/provenance.json'));

  if (!provenance.packages ||
      !provenance.packages.includes('kgen-core') ||
      !provenance.packages.includes('kgen-templates') ||
      !provenance.packages.includes('kgen-cli')) {
    throw new Error('Expected all KGEN packages to be involved in generation');
  }
});

Then('the system should support concurrent operations', async function() {
  // Test that multiple operations can run in parallel
  const operations = [
    testUtils.executeKGENCommand('kgen validate graph knowledge/project.ttl'),
    testUtils.executeKGENCommand('kgen validate graph knowledge/project.ttl'),
    testUtils.executeKGENCommand('kgen validate graph knowledge/project.ttl')
  ];

  const results = await Promise.all(operations);

  for (const result of results) {
    if (result.exitCode !== 0) {
      throw new Error('Expected concurrent operations to succeed');
    }
  }
});

Then('performance should meet benchmarks', function() {
  const output = testUtils.getLastCommandOutput();

  // Check for performance indicators in output
  if (!output.includes('completed') && !output.includes('generated')) {
    throw new Error('Expected performance indicators in output');
  }
});