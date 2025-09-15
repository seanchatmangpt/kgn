/**
 * London School TDD Step Definitions for BuildContext Determinism
 * Focus on mock-driven design and interaction verification
 */

import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { makeKgenForTesting } from '../../../packages/kgen-core/src/di/factory.js';
import { londonSchoolUtils } from '../../london-school-setup.js';

// Test state for scenario isolation
let kgenInstance;
let mockRdfStore;
let mockTemplateEngine;
let mockLogger;
let mockClock;
let buildContextResult;
let previousBuildContextResult;

// Background setup - Create mocks with contracts
Given('I have a mock RDF store with test data', function() {
  const testWorld = londonSchoolUtils.getTestWorld();

  // Define RDF store contract with London School focus on behavior
  mockRdfStore = testWorld.createMock('rdfStore', {
    store: {
      size: 0,
      getQuads: vi.fn().mockReturnValue([]),
      add: vi.fn(),
      remove: vi.fn(),
      match: vi.fn()
    },
    query: vi.fn().mockResolvedValue({ bindings: [] }),
    add: vi.fn(),
    remove: vi.fn(),
    size: vi.fn().mockResolvedValue(0),
    clear: vi.fn(),
    addNamespace: vi.fn(),
    getNamespace: vi.fn()
  });

  this.testWorld = testWorld;
});

Given('I have a mock template engine', function() {
  const testWorld = londonSchoolUtils.getTestWorld();

  mockTemplateEngine = testWorld.createMock('templateEngine', {
    render: vi.fn().mockResolvedValue('<rendered>'),
    renderString: vi.fn().mockResolvedValue('<rendered>'),
    registerHelper: vi.fn(),
    registerPartial: vi.fn()
  });
});

Given('I have a mock logger', function() {
  const testWorld = londonSchoolUtils.getTestWorld();

  mockLogger = testWorld.createMock('logger', {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn()
  });
});

Given('I have a deterministic clock', function() {
  const testWorld = londonSchoolUtils.getTestWorld();

  mockClock = testWorld.createMock('clock', {
    now: vi.fn().mockReturnValue(1640995200000),
    date: vi.fn().mockReturnValue(new Date('2022-01-01T00:00:00Z')),
    timestamp: vi.fn().mockReturnValue('2022-01-01T00:00:00.000Z')
  });
});

Given('I create a KGEN factory with these mocks', function() {
  // Create KGEN instance with all mocks for testing
  kgenInstance = makeKgenForTesting({
    rdfStore: mockRdfStore,
    templateEngine: mockTemplateEngine,
    logger: mockLogger,
    clock: mockClock
  });
});

// Test data setup
Given('the RDF store contains the following triples:', function(dataTable) {
  const testWorld = londonSchoolUtils.getTestWorld();
  const quads = [];

  dataTable.hashes().forEach(row => {
    quads.push({
      subject: { value: row.subject },
      predicate: { value: row.predicate },
      object: { value: row.object }
    });
  });

  // Set up mock behavior - London School focuses on what collaborators should do
  mockRdfStore.store.size = quads.length;
  mockRdfStore.store.getQuads.mockReturnValue(quads);

  // Record expected interaction for verification
  testWorld.interactions.push({
    setupData: 'rdf-triples',
    quadCount: quads.length,
    timestamp: Date.now()
  });
});

Given('the RDF store is empty', function() {
  mockRdfStore.store.size = 0;
  mockRdfStore.store.getQuads.mockReturnValue([]);
});

Given('the RDF store contains test data', function() {
  const quads = [
    {
      subject: { value: 'http://example.org/Person1' },
      predicate: { value: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' },
      object: { value: 'http://example.org/Person' }
    },
    {
      subject: { value: 'http://example.org/Person1' },
      predicate: { value: 'http://example.org/name' },
      object: { value: 'John Doe' }
    }
  ];

  mockRdfStore.store.size = quads.length;
  mockRdfStore.store.getQuads.mockReturnValue(quads);
});

Given('the RDF store contains person and organization data', function() {
  const quads = [
    {
      subject: { value: 'http://example.org/Person1' },
      predicate: { value: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' },
      object: { value: 'http://example.org/Person' }
    },
    {
      subject: { value: 'http://example.org/Org1' },
      predicate: { value: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' },
      object: { value: 'http://example.org/Organization' }
    },
    {
      subject: { value: 'http://example.org/Person1' },
      predicate: { value: 'http://example.org/worksFor' },
      object: { value: 'http://example.org/Org1' }
    }
  ];

  mockRdfStore.store.size = quads.length;
  mockRdfStore.store.getQuads.mockReturnValue(quads);
});

Given('the RDF store throws an error when queried', function() {
  mockRdfStore.store.getQuads.mockImplementation(() => {
    throw new Error('RDF store connection failed');
  });
});

// Actions - Focus on interactions
When('I call buildContext with base context {}', async function() {
  const templateRenderer = kgenInstance.templates;
  buildContextResult = await templateRenderer.buildGraphContext({});
});

When('I call buildContext with base context {string}', async function(contextJson) {
  const templateRenderer = kgenInstance.templates;
  const baseContext = JSON.parse(contextJson.replace(/'/g, '"'));
  buildContextResult = await templateRenderer.buildGraphContext(baseContext);
});

When('I call buildContext', async function() {
  const templateRenderer = kgenInstance.templates;
  buildContextResult = await templateRenderer.buildGraphContext({});
});

When('I call buildContext and get the context', async function() {
  const templateRenderer = kgenInstance.templates;
  buildContextResult = await templateRenderer.buildGraphContext({});
});

// Verifications - London School focuses on behavior and interactions
Then('the context should contain entities in deterministic order', function() {
  expect(buildContextResult).toHaveProperty('entities');
  expect(Array.isArray(buildContextResult.entities)).toBe(true);

  // Verify entities are sorted deterministically by URI
  const entityUris = buildContextResult.entities.map(e => e.uri);
  const sortedUris = [...entityUris].sort();
  expect(entityUris).toEqual(sortedUris);
});

Then('the context should have exactly {int} entities', function(expectedCount) {
  expect(buildContextResult.entities).toHaveLength(expectedCount);
});

Then('the context should have exactly {int} type', function(expectedCount) {
  expect(buildContextResult.types).toHaveLength(expectedCount);
});

Then('the totalTriples should be {int}', function(expectedCount) {
  expect(buildContextResult.totalTriples).toBe(expectedCount);
});

Then('calling buildContext again should produce identical results', async function() {
  const templateRenderer = kgenInstance.templates;
  previousBuildContextResult = buildContextResult;
  buildContextResult = await templateRenderer.buildGraphContext({});

  // Deep equality check for determinism
  expect(buildContextResult).toEqual(previousBuildContextResult);
});

Then('the context should contain empty entities array', function() {
  expect(buildContextResult.entities).toEqual([]);
});

Then('the context should contain empty types array', function() {
  expect(buildContextResult.types).toEqual([]);
});

Then('the customData should be preserved as {string}', function(expectedValue) {
  expect(buildContextResult.customData).toBe(expectedValue);
});

// Interaction verification - Core of London School TDD
Then('it should interact with the RDF store exactly once to get quads', function() {
  const testWorld = londonSchoolUtils.getTestWorld();
  testWorld.verifyInteraction('rdfStore', 'store');
  expect(mockRdfStore.store.getQuads).toHaveBeenCalledTimes(1);
});

Then('it should interact with the clock exactly once to get timestamp', function() {
  const testWorld = londonSchoolUtils.getTestWorld();
  testWorld.verifyInteraction('clock', 'timestamp');
  expect(mockClock.timestamp).toHaveBeenCalledTimes(1);
});

Then('it should interact with the logger for debug messages', function() {
  const testWorld = londonSchoolUtils.getTestWorld();
  expect(mockLogger.debug).toHaveBeenCalled();

  // Verify specific debug messages for buildContext
  const debugCalls = mockLogger.debug.mock.calls;
  const buildContextDebugCall = debugCalls.find(call =>
    call[0].includes('Building graph context')
  );
  expect(buildContextDebugCall).toBeDefined();
});

Then('the interactions should occur in the expected sequence', function() {
  const testWorld = londonSchoolUtils.getTestWorld();

  // Verify collaboration sequence using London School patterns
  const expectedSequence = [
    { mock: 'logger', method: 'debug' },
    { mock: 'rdfStore', method: 'store' },
    { mock: 'clock', method: 'timestamp' }
  ];

  testWorld.verifyCollaborationSequence(expectedSequence);
});

Then('it should return a minimal context with error information', function() {
  expect(buildContextResult).toHaveProperty('error');
  expect(buildContextResult.entities).toEqual([]);
  expect(buildContextResult.types).toEqual([]);
  expect(buildContextResult.totalTriples).toBe(0);
});

Then('the error context should still be deterministic', async function() {
  const templateRenderer = kgenInstance.templates;
  const secondResult = await templateRenderer.buildGraphContext({ fallback: true });

  expect(secondResult).toEqual(buildContextResult);
});

Then('the fallback data should be preserved', function() {
  expect(buildContextResult.fallback).toBe(true);
});

Then('it should log the error appropriately', function() {
  expect(mockLogger.error).toHaveBeenCalled();
  const errorCall = mockLogger.error.mock.calls.find(call =>
    call[0].includes('Failed to build graph context')
  );
  expect(errorCall).toBeDefined();
});

// Utility function verification
Then('the utils.entitiesByType function should work consistently', function() {
  expect(buildContextResult.utils).toHaveProperty('entitiesByType');
  expect(typeof buildContextResult.utils.entitiesByType).toBe('function');

  // Test deterministic behavior
  const result1 = buildContextResult.utils.entitiesByType('http://example.org/Person');
  const result2 = buildContextResult.utils.entitiesByType('http://example.org/Person');
  expect(result1).toEqual(result2);
});

Then('the utils.getProperty function should return stable results', function() {
  expect(buildContextResult.utils).toHaveProperty('getProperty');
  expect(typeof buildContextResult.utils.getProperty).toBe('function');

  // Test stability
  const result1 = buildContextResult.utils.getProperty('http://example.org/Person1', 'http://example.org/name');
  const result2 = buildContextResult.utils.getProperty('http://example.org/Person1', 'http://example.org/name');
  expect(result1).toBe(result2);
});

Then('the utils.getAllProperties function should maintain property order', function() {
  expect(buildContextResult.utils).toHaveProperty('getAllProperties');
  expect(typeof buildContextResult.utils.getAllProperties).toBe('function');

  // Test property order consistency
  const result1 = buildContextResult.utils.getAllProperties('http://example.org/Person1');
  const result2 = buildContextResult.utils.getAllProperties('http://example.org/Person1');
  expect(Object.keys(result1)).toEqual(Object.keys(result2));
});

Then('the utils.entitiesWithProperty function should filter consistently', function() {
  expect(buildContextResult.utils).toHaveProperty('entitiesWithProperty');
  expect(typeof buildContextResult.utils.entitiesWithProperty).toBe('function');

  // Test filtering consistency
  const result1 = buildContextResult.utils.entitiesWithProperty('http://example.org/worksFor');
  const result2 = buildContextResult.utils.entitiesWithProperty('http://example.org/worksFor');
  expect(result1).toEqual(result2);
});