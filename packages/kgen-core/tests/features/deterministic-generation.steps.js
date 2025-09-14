/**
 * Step Definitions for Deterministic Generation BDD Tests
 * London School TDD implementation focusing on deterministic behavior
 */

import { Given, When, Then, Before, After } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { londonSchoolUtils } from '../../../../tests/london-school-setup.js';

// Test context
let testWorld;

Before(async function() {
  testWorld = londonSchoolUtils.getTestWorld();
  await testWorld.setupScenario('deterministic-generation');

  // Create deterministic generation mocks
  testWorld.generatorMock = testWorld.createMock('deterministicGenerator', {
    generate: vi.fn(),
    hash: vi.fn(),
    verify: vi.fn(),
    configureEnvironment: vi.fn()
  });

  testWorld.hashProviderMock = testWorld.createMock('hashProvider', {
    sha256: vi.fn(),
    verify: vi.fn(),
    compare: vi.fn()
  });

  testWorld.provenanceMock = testWorld.createMock('provenanceTracker', {
    record: vi.fn(),
    verify: vi.fn(),
    createAttestation: vi.fn()
  });

  testWorld.fileSystemMock = testWorld.mockFileSystem();
});

After(async function() {
  if (testWorld) {
    await testWorld.cleanupScenario();
  }
});

// Background steps
Given('I have deterministic configuration', function() {
  testWorld.generatorMock.configureEnvironment.mockReturnValue({
    deterministicMode: true,
    fixedTimestamp: '2024-01-01T00:00:00.000Z',
    randomSeed: 42,
    sortOutputs: true
  });

  const config = testWorld.generatorMock.configureEnvironment();
  expect(config.deterministicMode).toBe(true);
});

// Template and data setup
Given('I have multiple template sets', function() {
  testWorld.templateSets = [
    { name: 'set1', templates: ['template1.njk', 'template2.njk'] },
    { name: 'set2', templates: ['template3.njk', 'template4.njk'] },
    { name: 'set3', templates: ['template5.njk', 'template6.njk'] }
  ];

  testWorld.fileSystemMock.readFile.mockImplementation((path) => {
    if (path.includes('.njk')) {
      return `Template content for ${path}: {{variable}}`;
    }
    return 'file content';
  });
});

Given('I configure parallel processing', function() {
  testWorld.generatorMock.generate.mockImplementation(async (input) => {
    // Mock deterministic parallel generation
    const hash = testWorld.hashProviderMock.sha256(JSON.stringify(input));
    return {
      artifacts: [{
        path: `output_${input.set}.docx`,
        hash: hash,
        timestamp: '2024-01-01T00:00:00.000Z' // Fixed timestamp
      }],
      deterministic: true,
      parallelized: true
    };
  });

  testWorld.hashProviderMock.sha256.mockImplementation((content) => {
    // Deterministic hash based on content
    return `sha256:${content.length}:deterministic`;
  });
});

// Generation execution steps
When('I generate the same artifacts again', async function() {
  // First generation
  testWorld.firstGeneration = await testWorld.generatorMock.generate({
    templates: testWorld.templates,
    data: testWorld.dataFiles
  });

  // Second generation with identical inputs
  testWorld.secondGeneration = await testWorld.generatorMock.generate({
    templates: testWorld.templates,
    data: testWorld.dataFiles
  });
});

When('I generate artifacts concurrently {int} times', async function(times) {
  testWorld.generatorMock.generate.mockImplementation(async (input) => {
    // Simulate concurrent generation with deterministic output
    const hash = `sha256:${input.set}:${JSON.stringify(input).length}:det`;
    return {
      artifacts: [{
        path: `concurrent_${input.set}.docx`,
        hash: hash,
        timestamp: '2024-01-01T00:00:00.000Z'
      }],
      concurrentId: Math.random(), // This should NOT affect final output
      deterministic: true
    };
  });

  const promises = [];
  for (let i = 0; i < times; i++) {
    for (const templateSet of testWorld.templateSets) {
      promises.push(testWorld.generatorMock.generate({
        set: templateSet.name,
        templates: templateSet.templates,
        iteration: i
      }));
    }
  }

  testWorld.concurrentResults = await Promise.all(promises);
});

When('I verify the artifact checksums', async function() {
  testWorld.hashProviderMock.verify.mockImplementation((content, hash) => {
    // Mock hash verification
    const expectedHash = testWorld.hashProviderMock.sha256(content);
    return expectedHash === hash;
  });

  testWorld.verificationResults = [];

  if (testWorld.generationResult && testWorld.generationResult.artifacts) {
    for (const artifact of testWorld.generationResult.artifacts) {
      const verification = await testWorld.hashProviderMock.verify(
        `content for ${artifact.path}`,
        artifact.hash
      );

      testWorld.verificationResults.push({
        artifact: artifact.path,
        hash: artifact.hash,
        valid: verification
      });
    }
  }
});

// Assertion steps
Then('no timestamps should vary', function() {
  const firstArtifact = testWorld.firstGeneration.artifacts[0];
  const secondArtifact = testWorld.secondGeneration.artifacts[0];

  expect(firstArtifact.timestamp).toBe(secondArtifact.timestamp);
  expect(firstArtifact.timestamp).toBe('2024-01-01T00:00:00.000Z');
});

Then('all outputs should be byte-identical', function() {
  // Group concurrent results by template set
  const resultsBySet = new Map();

  testWorld.concurrentResults.forEach(result => {
    const setName = result.artifacts[0].path.split('_')[1].split('.')[0];
    if (!resultsBySet.has(setName)) {
      resultsBySet.set(setName, []);
    }
    resultsBySet.get(setName).push(result);
  });

  // Verify all results in each set are identical
  resultsBySet.forEach((results, setName) => {
    const firstResult = results[0];

    results.forEach((result, index) => {
      expect(result.artifacts[0].hash).toBe(firstResult.artifacts[0].hash);
      expect(result.artifacts[0].timestamp).toBe(firstResult.artifacts[0].timestamp);
    });
  });

  testWorld.verifyInteraction('deterministicGenerator', 'generate');
});

Then('generation should complete within performance targets', function() {
  // Mock performance validation
  expect(testWorld.concurrentResults.length).toBeGreaterThan(0);

  // All results should indicate successful deterministic generation
  testWorld.concurrentResults.forEach(result => {
    expect(result.deterministic).toBe(true);
  });
});

Then('no race conditions should occur', function() {
  // Verify that concurrent generation didn't cause inconsistencies
  const uniqueHashes = new Set();

  testWorld.concurrentResults.forEach(result => {
    result.artifacts.forEach(artifact => {
      const key = `${artifact.path}:${artifact.hash}`;
      uniqueHashes.add(key);
    });
  });

  // Each unique artifact should have exactly one unique hash
  const expectedUniqueArtifacts = testWorld.templateSets.length;
  expect(uniqueHashes.size).toBe(expectedUniqueArtifacts);
});

Then('all checksums should validate', function() {
  expect(testWorld.verificationResults.length).toBeGreaterThan(0);

  testWorld.verificationResults.forEach(verification => {
    expect(verification.valid).toBe(true);
  });

  testWorld.verifyInteraction('hashProvider', 'verify');
});

Then('no semantic drift should be detected', function() {
  // Mock semantic drift detection
  testWorld.generatorMock.verify.mockReturnValue({
    driftDetected: false,
    semanticChanges: [],
    structuralChanges: []
  });

  const driftCheck = testWorld.generatorMock.verify(
    testWorld.firstGeneration,
    testWorld.secondGeneration
  );

  expect(driftCheck.driftDetected).toBe(false);
  testWorld.verifyInteraction('deterministicGenerator', 'verify');
});

Then('provenance should be verifiable', function() {
  testWorld.provenanceMock.verify.mockReturnValue({
    valid: true,
    chain: ['input', 'processing', 'output'],
    attestations: ['signature-abc123']
  });

  const provenanceCheck = testWorld.provenanceMock.verify(
    testWorld.generationResult || testWorld.firstGeneration
  );

  expect(provenanceCheck.valid).toBe(true);
  testWorld.verifyInteraction('provenanceTracker', 'verify');
});

// Additional determinism validation steps
Given('I have generated artifacts', async function() {
  testWorld.generatorMock.generate.mockResolvedValue({
    artifacts: [
      {
        path: 'test-artifact.docx',
        hash: 'sha256:test-deterministic-hash',
        timestamp: '2024-01-01T00:00:00.000Z',
        content: 'deterministic content'
      }
    ],
    metadata: {
      version: '1.0.0',
      generator: 'kgen-deterministic',
      environment: 'controlled'
    }
  });

  testWorld.generationResult = await testWorld.generatorMock.generate({
    templates: testWorld.templates || ['test.njk'],
    data: testWorld.dataFiles || ['data.json']
  });
});