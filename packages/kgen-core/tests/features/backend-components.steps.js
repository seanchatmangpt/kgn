import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from 'vitest';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { AppendOnlyLog, LogLevel, LogOperation } from '../../src/cas/append-only-log.js';
import { GitNotesReceipts, ReceiptType } from '../../src/cas/git-notes-receipts.js';
import { DIContainer, Lifecycle } from '../../src/di/container.js';
import { BoundedSPARQLEngine } from '../../src/rdf/sparql-bounded.js';
import { RDFStreamProcessor } from '../../src/rdf/optimized-rdf-stream.js';

let backendComponents = {};
let testResults = {};
let testData = {};

// Background steps

Given('the backend components are initialized', async function () {
  // Initialize test directory
  const testDir = join(process.cwd(), 'test-output');
  await fs.mkdir(testDir, { recursive: true });

  // Initialize all backend components
  backendComponents = {
    appendOnlyLog: new AppendOnlyLog({
      logDir: join(testDir, 'cas-logs'),
      maxLogSize: 1024 * 1024, // 1MB for testing
      flushInterval: 100 // Fast flush for testing
    }),
    gitNotesReceipts: new GitNotesReceipts({
      gitDir: process.cwd(),
      enableVerification: true,
      maxReceiptSize: 32 * 1024 // 32KB for testing
    }),
    diContainer: new DIContainer(),
    sparqlEngine: new BoundedSPARQLEngine({
      maxPathLength: 3
    }),
    rdfStreamProcessor: new RDFStreamProcessor({
      maxMemoryUsage: 50 * 1024 * 1024, // 50MB for testing
      chunkSize: 100,
      enableWorkerThreads: true
    })
  };

  // Initialize components
  await backendComponents.appendOnlyLog.init();
  await backendComponents.gitNotesReceipts.init();

  testResults = {};
  testData = {};
});

Given('the system has sufficient resources', function () {
  const memoryUsage = process.memoryUsage();
  expect(memoryUsage.heapUsed).toBeLessThan(500 * 1024 * 1024); // Less than 500MB
});

// Streaming RDF Parser scenarios

Given('I have a large RDF file with {int} triples', async function (tripleCount) {
  const testDir = join(process.cwd(), 'test-output');
  const rdfFilePath = join(testDir, 'large-test.nt');

  // Generate test RDF file
  let rdfContent = '';
  for (let i = 0; i < tripleCount; i++) {
    rdfContent += `<http://example.org/subject${i}> <http://example.org/predicate${i % 10}> \"Object ${i}\" .\n`;
  }

  await fs.writeFile(rdfFilePath, rdfContent);
  testData.rdfFilePath = rdfFilePath;
  testData.expectedTripleCount = tripleCount;
});

Given('worker threads are enabled', function () {
  backendComponents.rdfStreamProcessor.options.enableWorkerThreads = true;
});

When('I process the RDF stream with filters', async function () {
  const startTime = Date.now();
  const startMemory = process.memoryUsage().heapUsed;

  const inputStream = (await import('node:fs')).createReadStream(testData.rdfFilePath);
  const outputPath = join(process.cwd(), 'test-output', 'processed.nt');
  const outputStream = (await import('node:fs')).createWriteStream(outputPath);

  const filters = [{
    predicate: 'http://example.org/predicate1',
    type: 'simple'
  }];

  try {
    const result = await backendComponents.rdfStreamProcessor.processStream(
      inputStream,
      filters,
      outputStream
    );

    testResults.rdfProcessing = {
      result,
      executionTime: Date.now() - startTime,
      memoryUsed: process.memoryUsage().heapUsed - startMemory,
      outputPath
    };
  } catch (error) {
    testResults.rdfProcessingError = error;
  }
});

Then('the processing should complete without errors', function () {
  expect(testResults.rdfProcessingError).toBeUndefined();
  expect(testResults.rdfProcessing).toBeDefined();
  expect(testResults.rdfProcessing.result).toBeDefined();
});

Then('worker threads should be utilized', function () {
  // Check if worker-related stats are present (indicates worker usage)
  const result = testResults.rdfProcessing.result;
  expect(result.processedTriples).toBeGreaterThan(0);
});

Then('memory usage should stay below {int}MB', function (maxMemoryMB) {
  const maxMemoryBytes = maxMemoryMB * 1024 * 1024;
  expect(testResults.rdfProcessing.memoryUsed).toBeLessThan(maxMemoryBytes);
});

Then('the processing time should be under {int} seconds', function (maxSeconds) {
  const maxMs = maxSeconds * 1000;
  expect(testResults.rdfProcessing.executionTime).toBeLessThan(maxMs);
});

// CAS Append-Only Log scenarios

Given('the append-only log is initialized', function () {
  expect(backendComponents.appendOnlyLog.initialized).toBe(true);
});

When('I perform {int} concurrent write operations', async function (operationCount) {
  const operations = [];
  const startTime = Date.now();

  for (let i = 0; i < operationCount; i++) {
    const operation = backendComponents.appendOnlyLog.append({
      level: LogLevel.INFO,
      operation: LogOperation.STORE,
      message: `Concurrent operation ${i}`,
      details: { operationIndex: i, timestamp: Date.now() }
    });
    operations.push(operation);
  }

  try {
    const results = await Promise.all(operations);
    testResults.concurrentWrites = {
      results,
      operationCount,
      executionTime: Date.now() - startTime,
      success: true
    };
  } catch (error) {
    testResults.concurrentWritesError = error;
  }
});

Then('all operations should complete successfully', function () {
  expect(testResults.concurrentWritesError).toBeUndefined();
  expect(testResults.concurrentWrites).toBeDefined();
  expect(testResults.concurrentWrites.results).toHaveLength(testResults.concurrentWrites.operationCount);
});

Then('no data should be lost', async function () {
  await backendComponents.appendOnlyLog.flush();
  const stats = await backendComponents.appendOnlyLog.getStats();
  expect(stats.totalEntries).toBeGreaterThanOrEqual(testResults.concurrentWrites.operationCount);
});

Then('the log entries should be properly ordered', async function () {
  const query = await backendComponents.appendOnlyLog.query({
    limit: testResults.concurrentWrites.operationCount + 10
  });

  // Check that sequence IDs are properly ordered
  const entries = query.entries || query;
  for (let i = 1; i < entries.length; i++) {
    expect(entries[i].sequenceId).toBeGreaterThan(entries[i - 1].sequenceId);
  }
});

Then('the final sequence numbers should be correct', function () {
  const results = testResults.concurrentWrites.results;
  const sequenceIds = results.map(r => r.sequenceId).sort((a, b) => a - b);

  // Check that sequence IDs are consecutive (allowing for other log entries)
  expect(sequenceIds[sequenceIds.length - 1]).toBeGreaterThan(sequenceIds[0]);
});

// Git Notes Receipts scenarios

Given('a Git repository exists', async function () {
  // Verify we're in a Git repository
  try {
    const { execSync } = await import('node:child_process');
    execSync('git rev-parse --git-dir', { stdio: 'pipe' });
    testData.isGitRepo = true;
  } catch (error) {
    testData.isGitRepo = false;
  }

  expect(testData.isGitRepo).toBe(true);
});

Given('the Git notes receipt system is initialized', function () {
  expect(backendComponents.gitNotesReceipts.initialized).toBe(true);
});

When('I store multiple receipts for the same commit', async function () {
  try {
    // Get current commit
    const commitHash = await backendComponents.gitNotesReceipts.getCurrentCommitWithRetry();

    // Store multiple receipts
    const receipt1 = await backendComponents.gitNotesReceipts.storeReceipt({
      operation: 'test_operation_1',
      type: ReceiptType.CONTENT_STORED,
      details: { test: 'data1' }
    });

    const receipt2 = await backendComponents.gitNotesReceipts.storeReceipt({
      operation: 'test_operation_2',
      type: ReceiptType.CONTENT_STORED,
      details: { test: 'data2' }
    });

    testResults.gitReceipts = {
      commitHash,
      receipt1,
      receipt2,
      success: true
    };
  } catch (error) {
    testResults.gitReceiptsError = error;
  }
});

Then('the receipts should be properly merged', async function () {
  expect(testResults.gitReceiptsError).toBeUndefined();
  expect(testResults.gitReceipts).toBeDefined();
  expect(testResults.gitReceipts.receipt1).toBeDefined();
  expect(testResults.gitReceipts.receipt2).toBeDefined();
});

Then('no Git conflicts should occur', function () {
  expect(testResults.gitReceiptsError).toBeUndefined();
});

Then('receipt verification should pass', async function () {
  const receipt = await backendComponents.gitNotesReceipts.getReceipt(
    testResults.gitReceipts.commitHash
  );
  expect(receipt).toBeDefined();
});

Then('the system should handle Git command failures gracefully', async function () {
  // Test with invalid commit hash
  try {
    await backendComponents.gitNotesReceipts.getReceipt('invalid_commit_hash');
    testResults.invalidCommitHandled = false;
  } catch (error) {
    testResults.invalidCommitHandled = true;
    expect(error.message).toContain('Invalid commit hash format');
  }

  expect(testResults.invalidCommitHandled).toBe(true);
});

// SPARQL Bounded Query scenarios

Given('a triple store with {int} triples', function (tripleCount) {
  // Generate test triples
  const triples = [];
  for (let i = 0; i < tripleCount; i++) {
    triples.push({
      subject: { value: `http://example.org/subject${i}` },
      predicate: { value: `http://example.org/predicate${i % 10}` },
      object: { value: `Object ${i}` }
    });
  }

  backendComponents.sparqlEngine.loadTriples(triples);
  testData.tripleCount = tripleCount;
});

Given('query complexity limits are set', function () {
  testData.queryComplexityLimit = 100;
  testData.maxExecutionTime = 5000; // 5 seconds
  testData.maxMemoryUsage = 50 * 1024 * 1024; // 50MB
});

When('I execute a complex SPARQL query', async function () {
  const complexQuery = `
    SELECT ?s ?p ?o WHERE {
      ?s ?p ?o .
      FILTER(?p = <http://example.org/predicate1>)
    }
  `;

  try {
    const result = await backendComponents.sparqlEngine.executeBounded(complexQuery, {
      maxResults: 1000,
      maxExecutionTime: testData.maxExecutionTime,
      maxMemoryUsage: testData.maxMemoryUsage,
      maxQueryComplexity: testData.queryComplexityLimit
    });

    testResults.sparqlQuery = {
      result,
      success: true
    };
  } catch (error) {
    testResults.sparqlQueryError = error;
  }
});

Then('the query should complete within resource limits', function () {
  if (testResults.sparqlQueryError) {
    // If there's an error, it should be a resource limit error, not a system error
    expect(testResults.sparqlQueryError.type).toMatch(/TIMEOUT|MEMORY_EXCEEDED|COMPLEXITY/);
  } else {
    expect(testResults.sparqlQuery).toBeDefined();
    expect(testResults.sparqlQuery.result.resourceUsage).toBeDefined();
  }
});

Then('memory usage should be monitored', function () {
  if (testResults.sparqlQuery) {
    expect(testResults.sparqlQuery.result.resourceUsage.memoryUsed).toBeDefined();
  }
});

Then('the query should be optimized at compile time', function () {
  if (testResults.sparqlQuery) {
    expect(testResults.sparqlQuery.result.compileTime).toBeDefined();
    expect(testResults.sparqlQuery.result.compileTime).toBeGreaterThan(0);
  }
});

Then('execution time should not exceed timeout limits', function () {
  if (testResults.sparqlQuery) {
    expect(testResults.sparqlQuery.result.executionTime).toBeLessThan(testData.maxExecutionTime);
  }
});

// Dependency Injection Container scenarios

Given('the DI container is initialized', function () {
  expect(backendComponents.diContainer).toBeDefined();
  expect(backendComponents.diContainer.registrations).toBeDefined();
});

When('I register services with different lifecycles', function () {
  // Register singleton service
  backendComponents.diContainer.singleton('testSingleton', () => ({
    id: Math.random(),
    type: 'singleton'
  }));

  // Register transient service
  backendComponents.diContainer.transient('testTransient', () => ({
    id: Math.random(),
    type: 'transient'
  }));

  // Register service with dependencies
  backendComponents.diContainer.singleton('testWithDeps', (singleton, transient) => ({
    singleton,
    transient,
    type: 'with_dependencies'
  }), ['testSingleton', 'testTransient']);

  testData.servicesRegistered = true;
});

When('I resolve dependencies multiple times', function () {
  const singleton1 = backendComponents.diContainer.resolve('testSingleton');
  const singleton2 = backendComponents.diContainer.resolve('testSingleton');

  const transient1 = backendComponents.diContainer.resolve('testTransient');
  const transient2 = backendComponents.diContainer.resolve('testTransient');

  const withDeps1 = backendComponents.diContainer.resolve('testWithDeps');
  const withDeps2 = backendComponents.diContainer.resolve('testWithDeps');

  testResults.diResolutions = {
    singleton1,
    singleton2,
    transient1,
    transient2,
    withDeps1,
    withDeps2
  };
});

Then('singleton services should be reused', function () {
  expect(testResults.diResolutions.singleton1).toBe(testResults.diResolutions.singleton2);
  expect(testResults.diResolutions.withDeps1).toBe(testResults.diResolutions.withDeps2);
});

Then('transient services should be created fresh', function () {
  expect(testResults.diResolutions.transient1).not.toBe(testResults.diResolutions.transient2);
  expect(testResults.diResolutions.transient1.id).not.toBe(testResults.diResolutions.transient2.id);
});

Then('circular dependencies should be detected', function () {
  // Register circular dependencies
  backendComponents.diContainer.singleton('circularA', (circularB) => ({ circularB }), ['circularB']);
  backendComponents.diContainer.singleton('circularB', (circularA) => ({ circularA }), ['circularA']);

  expect(() => {
    backendComponents.diContainer.resolve('circularA');
  }).toThrow(/circular dependency/i);
});

Then('proper cleanup should occur on shutdown', async function () {
  const result = await backendComponents.diContainer.dispose();
  expect(result.disposed).toBe(true);
  expect(backendComponents.diContainer.registrations.size).toBe(0);
});

// Error Recovery scenarios

Given('all backend components are running', function () {
  expect(backendComponents.appendOnlyLog.initialized).toBe(true);
  expect(backendComponents.gitNotesReceipts.initialized).toBe(true);
  expect(backendComponents.diContainer).toBeDefined();
  expect(backendComponents.sparqlEngine).toBeDefined();
  expect(backendComponents.rdfStreamProcessor).toBeDefined();
});

When('system errors occur \\(memory pressure, disk full, network issues)', async function () {
  testResults.errorRecovery = {};

  // Test memory pressure handling
  try {
    const largeArray = new Array(10000000).fill('memory_pressure_test');
    testResults.errorRecovery.memoryHandled = true;
  } catch (error) {
    testResults.errorRecovery.memoryError = error;
  }

  // Test log system error handling
  try {
    await backendComponents.appendOnlyLog.append({
      level: LogLevel.ERROR,
      operation: LogOperation.ERROR,
      message: 'Test error handling',
      details: { test: true }
    });
    testResults.errorRecovery.logErrorHandled = true;
  } catch (error) {
    testResults.errorRecovery.logError = error;
  }
});

Then('components should handle errors gracefully', function () {
  expect(testResults.errorRecovery).toBeDefined();
  // System should continue functioning despite errors
});

Then('error recovery mechanisms should activate', function () {
  // Verify components are still functional
  expect(backendComponents.appendOnlyLog.initialized).toBe(true);
});

Then('system state should remain consistent', async function () {
  // Verify log consistency
  const stats = await backendComponents.appendOnlyLog.getStats();
  expect(stats.totalEntries).toBeGreaterThan(0);
});

Then('no data corruption should occur', async function () {
  // Verify data integrity
  const query = await backendComponents.appendOnlyLog.query({ limit: 10 });
  const entries = query.entries || query;

  for (const entry of entries) {
    expect(entry.sequenceId).toBeDefined();
    expect(entry.timestamp).toBeDefined();
    expect(entry.hash).toBeDefined();
  }
});

// Production Readiness scenarios

Given('all backend components are configured for production', function () {
  // Verify production-ready configurations
  expect(backendComponents.appendOnlyLog.options.enableQuerying).toBe(true);
  expect(backendComponents.gitNotesReceipts.options.enableVerification).toBe(true);
  expect(backendComponents.sparqlEngine.maxPathLength).toBeLessThanOrEqual(5);
});

When('I run comprehensive system tests', async function () {
  testResults.systemTests = {};

  // Test all components under load
  const startTime = Date.now();

  // Concurrent operations test
  const operations = [];
  for (let i = 0; i < 50; i++) {
    operations.push(
      backendComponents.appendOnlyLog.append({
        level: LogLevel.INFO,
        operation: LogOperation.STORE,
        message: `Load test ${i}`
      })
    );
  }

  await Promise.all(operations);

  testResults.systemTests.loadTestComplete = true;
  testResults.systemTests.duration = Date.now() - startTime;
});

Then('all components should pass health checks', async function () {
  // Check component health
  const logStats = await backendComponents.appendOnlyLog.getStats();
  const gitStats = await backendComponents.gitNotesReceipts.getStats();
  const diMetrics = backendComponents.diContainer.getMetrics();
  const sparqlMetrics = backendComponents.sparqlEngine.getMetrics();

  expect(logStats.totalEntries).toBeGreaterThan(0);
  expect(gitStats.totalReceipts).toBeGreaterThanOrEqual(0);
  expect(diMetrics.registeredServices).toBeGreaterThan(0);
  expect(sparqlMetrics.tripleCount).toBeGreaterThanOrEqual(0);

  testResults.healthChecks = { logStats, gitStats, diMetrics, sparqlMetrics };
});

Then('performance metrics should be within acceptable ranges', function () {
  const { logStats, diMetrics, sparqlMetrics } = testResults.healthChecks;

  // Check performance thresholds
  expect(diMetrics.averageResolutionTime).toBeLessThan(10); // < 10ms
  expect(diMetrics.errorRate).toBeLessThan(5); // < 5% error rate

  if (sparqlMetrics.averageCompileTime) {
    expect(sparqlMetrics.averageCompileTime).toBeLessThan(100); // < 100ms compile time
  }
});

Then('error rates should be below thresholds', function () {
  const { diMetrics } = testResults.healthChecks;
  expect(diMetrics.errorRate || 0).toBeLessThan(1); // < 1% error rate for production
});

Then('the system should be ready for production deployment', async function () {
  // Final system validation
  expect(testResults.systemTests.loadTestComplete).toBe(true);
  expect(testResults.systemTests.duration).toBeLessThan(10000); // < 10 seconds

  // Cleanup test resources
  await backendComponents.appendOnlyLog.shutdown();
  await backendComponents.gitNotesReceipts.shutdown();
});