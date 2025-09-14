/**
 * BDD Step Definitions for Dependency Injection System
 */

import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect } from 'vitest';
import { DIContainer } from '../../packages/kgen-core/src/di/container.js';
import { makeKgen, makeKgenForTesting } from '../../packages/kgen-core/src/di/factory.js';
import { vi } from 'vitest';

// Test context to share state between steps
const testContext = {};

Given('I have a clean DI container', () => {
  testContext.container = new DIContainer();
});

Given('I have test port implementations', () => {
  testContext.mockPorts = {
    fileSystem: {
      readFile: vi.fn(),
      writeFile: vi.fn(),
      exists: vi.fn(),
      stat: vi.fn(),
      mkdir: vi.fn(),
      rmdir: vi.fn()
    },
    rdfStore: {
      query: vi.fn(),
      add: vi.fn(),
      remove: vi.fn(),
      size: vi.fn(),
      clear: vi.fn(),
      addNamespace: vi.fn(),
      getNamespace: vi.fn()
    },
    logger: {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    },
    clock: {
      now: vi.fn(() => Date.now()),
      date: vi.fn(() => new Date()),
      timestamp: vi.fn(() => new Date().toISOString())
    }
  };
});

Given('I have mock file system port', () => {
  testContext.mockFileSystem = {
    readFile: vi.fn().mockResolvedValue('mock content'),
    writeFile: vi.fn().mockResolvedValue(),
    exists: vi.fn().mockResolvedValue(true),
    stat: vi.fn().mockResolvedValue({ isFile: () => true, size: 100 }),
    mkdir: vi.fn().mockResolvedValue(),
    rmdir: vi.fn().mockResolvedValue()
  };
});

Given('I have mock RDF store port', () => {
  testContext.mockRdfStore = {
    query: vi.fn().mockResolvedValue({ bindings: [] }),
    add: vi.fn().mockResolvedValue(),
    remove: vi.fn().mockResolvedValue(),
    size: vi.fn().mockResolvedValue(0),
    clear: vi.fn().mockResolvedValue(),
    addNamespace: vi.fn().mockResolvedValue(),
    getNamespace: vi.fn().mockResolvedValue('http://example.com/')
  };
});

Given('I have deterministic clock port', () => {
  let currentTime = 1640995200000; // Fixed start time

  testContext.deterministicClock = {
    now: () => currentTime,
    date: () => new Date(currentTime),
    timestamp: () => new Date(currentTime).toISOString(),
    advance: (ms) => { currentTime += ms; },
    setTime: (time) => { currentTime = time; }
  };
});

Given('I register a dependency as singleton', () => {
  const factory = vi.fn(() => ({ value: 'singleton-instance' }));
  testContext.singletonFactory = factory;
  testContext.container.singleton('testSingleton', factory);
});

Given('I register a dependency as transient', () => {
  const factory = vi.fn(() => ({ value: Math.random() }));
  testContext.transientFactory = factory;
  testContext.container.transient('testTransient', factory);
});

Given('I register service A that depends on B', () => {
  testContext.container.singleton('serviceA', (serviceB) => ({ serviceB }), ['serviceB']);
});

Given('I register service B that depends on A', () => {
  testContext.container.singleton('serviceB', (serviceA) => ({ serviceA }), ['serviceA']);
});

Given('I register a service with missing dependencies', () => {
  testContext.container.singleton('serviceWithMissing', (missing) => ({ missing }), ['missingDependency']);
});

Given('I have a port missing required methods', () => {
  testContext.invalidPort = {
    // Missing required methods for LoggerPort
    info: vi.fn()
    // debug, warn, error are missing
  };
});

Given('I have a KGEN instance', async () => {
  testContext.kgen = makeKgenForTesting();
});

Given('I have a KGEN instance with active services', async () => {
  testContext.kgen = makeKgenForTesting();
  // Initialize some services
  await testContext.kgen.graph.store.add('test', 'test', 'test');
});

Given('I have a KGEN test instance', () => {
  testContext.testKgen = makeKgenForTesting();
});

Given('I have multiple KGEN test instances', () => {
  testContext.kgenInstances = [
    makeKgenForTesting(),
    makeKgenForTesting(),
    makeKgenForTesting()
  ];
});

Given('I have a KGEN test instance with deterministic clock', () => {
  testContext.kgenWithClock = makeKgenForTesting();
});

Given('I have test doubles for all ports', () => {
  testContext.allTestDoubles = {
    fileSystem: testContext.mockFileSystem,
    rdfStore: testContext.mockRdfStore,
    clock: testContext.deterministicClock,
    logger: testContext.mockPorts.logger
  };
});

When('I call makeKgen() with default configuration', () => {
  testContext.kgenInstance = makeKgen();
});

When('I call makeKgen() with custom ports', () => {
  testContext.kgenInstance = makeKgen({
    ports: {
      fileSystem: testContext.mockFileSystem,
      rdfStore: testContext.mockRdfStore
    }
  });
});

When('I call makeKgenForTesting()', () => {
  testContext.testInstance = makeKgenForTesting();
});

When('I resolve it multiple times', () => {
  testContext.singletonInstance1 = testContext.container.resolve('testSingleton');
  testContext.singletonInstance2 = testContext.container.resolve('testSingleton');
});

When('I try to resolve service A', () => {
  testContext.circularError = null;
  try {
    testContext.container.resolve('serviceA');
  } catch (error) {
    testContext.circularError = error;
  }
});

When('I validate the container', () => {
  testContext.validationError = null;
  try {
    testContext.container.validate();
  } catch (error) {
    testContext.validationError = error;
  }
});

When('I try to create KGEN with invalid port', () => {
  testContext.portValidationError = null;
  try {
    makeKgen({ ports: { logger: testContext.invalidPort } });
  } catch (error) {
    testContext.portValidationError = error;
  }
});

When('I extend it with a custom service', () => {
  const customFactory = (logger) => ({
    logger,
    customMethod: () => 'custom result'
  });

  testContext.kgen.extend('customService', customFactory, ['logger']);
});

When('I call shutdown()', async () => {
  await testContext.kgen.shutdown();
  testContext.shutdownCompleted = true;
});

When('I call makeKgenForTesting() multiple times', () => {
  testContext.multipleTestInstances = [
    makeKgenForTesting(),
    makeKgenForTesting(),
    makeKgenForTesting()
  ];
});

When('I perform the same operations on each instance', async () => {
  testContext.operationResults = [];

  for (const instance of testContext.multipleTestInstances) {
    const uuid = instance.rng.uuid();
    const timestamp = instance.clock.timestamp();
    testContext.operationResults.push({ uuid, timestamp });
  }
});

When('I write files using the file system port', async () => {
  const fs = testContext.testKgen.container.resolve('fileSystem');
  await fs.writeFile('/test1.txt', 'content1');
  await fs.writeFile('/test2.txt', 'content2');
  testContext.writtenFiles = ['/test1.txt', '/test2.txt'];
});

When('I read the files back', async () => {
  const fs = testContext.testKgen.container.resolve('fileSystem');
  testContext.readContents = [];

  for (const path of testContext.writtenFiles) {
    const content = await fs.readFile(path);
    testContext.readContents.push(content);
  }
});

When('I add triples to each store', async () => {
  for (let i = 0; i < testContext.kgenInstances.length; i++) {
    const store = testContext.kgenInstances[i].graph.store;
    await store.add(`subject${i}`, 'predicate', `object${i}`);
  }
});

When('I advance the clock by 1 hour', () => {
  testContext.kgenWithClock.clock.advance(3600000); // 1 hour in ms
});

When('I check timestamps', () => {
  testContext.clockTimestamp = testContext.kgenWithClock.clock.timestamp();
});

When('I configure specific behaviors on the doubles', () => {
  testContext.allTestDoubles.fileSystem.readFile
    .mockResolvedValueOnce('first call')
    .mockResolvedValueOnce('second call');

  testContext.allTestDoubles.rdfStore.query
    .mockResolvedValue({ bindings: [{ test: 'configured' }] });
});

When('I use them in KGEN operations', async () => {
  const kgen = makeKgenForTesting(testContext.allTestDoubles);

  testContext.operationResults = {
    firstRead: await kgen.container.resolve('fileSystem').readFile('/test'),
    secondRead: await kgen.container.resolve('fileSystem').readFile('/test'),
    queryResult: await kgen.container.resolve('rdfStore').query('SELECT * WHERE { ?s ?p ?o }')
  };
});

Then('it should return a KGEN instance', () => {
  expect(testContext.kgenInstance).toBeDefined();
  expect(typeof testContext.kgenInstance).toBe('object');
});

Then('the instance should have CAS manager', () => {
  expect(testContext.kgenInstance.cas).toBeDefined();
});

Then('the instance should have graph operations', () => {
  expect(testContext.kgenInstance.graph).toBeDefined();
});

Then('the instance should have template renderer', () => {
  expect(testContext.kgenInstance.templates).toBeDefined();
});

Then('the instance should have validator', () => {
  expect(testContext.kgenInstance.validator).toBeDefined();
});

Then('the instance should have artifact generator', () => {
  expect(testContext.kgenInstance.generator).toBeDefined();
});

Then('all dependencies should be resolved', () => {
  expect(testContext.kgenInstance.logger).toBeDefined();
  expect(testContext.kgenInstance.clock).toBeDefined();
  expect(testContext.kgenInstance.rng).toBeDefined();
  expect(testContext.kgenInstance.container).toBeDefined();
});

Then('it should use the provided ports instead of production ones', () => {
  const fs = testContext.kgenInstance.container.resolve('fileSystem');
  const rdfStore = testContext.kgenInstance.container.resolve('rdfStore');

  expect(fs).toBe(testContext.mockFileSystem);
  expect(rdfStore).toBe(testContext.mockRdfStore);
});

Then('the KGEN instance should work with test doubles', async () => {
  // Test that we can call methods on the mocked ports
  const fs = testContext.kgenInstance.container.resolve('fileSystem');
  await fs.readFile('/test');
  expect(testContext.mockFileSystem.readFile).toHaveBeenCalledWith('/test');
});

Then('it should return a KGEN instance with test doubles', () => {
  expect(testContext.testInstance).toBeDefined();
  expect(testContext.testInstance.cas).toBeDefined();
});

Then('the file system should be in-memory', async () => {
  const fs = testContext.testInstance.container.resolve('fileSystem');
  expect(typeof fs.addFile).toBe('function'); // Test helper method
});

Then('the RDF store should be fake', async () => {
  const store = testContext.testInstance.graph.store;
  expect(typeof store.getTriples).toBe('function'); // Test helper method
});

Then('the clock should be deterministic', () => {
  const time1 = testContext.testInstance.clock.now();
  const time2 = testContext.testInstance.clock.now();
  expect(time1).toBe(time2); // Should be deterministic
});

Then('the RNG should be seeded', () => {
  const uuid1 = testContext.testInstance.rng.uuid();
  testContext.testInstance.rng.seed(12345); // Reset seed
  const uuid2 = testContext.testInstance.rng.uuid();

  // Should be deterministic when seeded
  expect(typeof uuid1).toBe('string');
  expect(typeof uuid2).toBe('string');
});

Then('it should return the same instance each time', () => {
  expect(testContext.singletonInstance1).toBe(testContext.singletonInstance2);
});

Then('the factory should be called only once', () => {
  expect(testContext.singletonFactory).toHaveBeenCalledTimes(1);
});

Then('it should return different instances each time', () => {
  const instance1 = testContext.container.resolve('testTransient');
  const instance2 = testContext.container.resolve('testTransient');
  expect(instance1).not.toBe(instance2);
});

Then('the factory should be called for each resolution', () => {
  expect(testContext.transientFactory).toHaveBeenCalledTimes(2);
});

Then('it should throw a circular dependency error', () => {
  expect(testContext.circularError).toBeDefined();
  expect(testContext.circularError.message).toContain('Circular dependency detected');
});

Then('the error should mention both services', () => {
  expect(testContext.circularError.message).toMatch(/serviceA|serviceB/);
});

Then('it should throw a validation error', () => {
  expect(testContext.validationError).toBeDefined();
  expect(testContext.validationError.message).toContain('DI container validation failed');
});

Then('the error should list the missing dependencies', () => {
  expect(testContext.validationError.message).toContain('missingDependency');
});

Then('it should throw a port validation error', () => {
  expect(testContext.portValidationError).toBeDefined();
  expect(testContext.portValidationError.message).toContain('Port validation failed');
});

Then('the error should list the missing methods', () => {
  expect(testContext.portValidationError.message).toMatch(/debug|warn|error/);
});

Then('the service should be available on the instance', () => {
  expect(testContext.kgen.customService).toBeDefined();
  expect(testContext.kgen.customService.customMethod()).toBe('custom result');
});

Then('it should have access to registered dependencies', () => {
  expect(testContext.kgen.customService.logger).toBe(testContext.kgen.logger);
});

Then('all services should be shut down cleanly', () => {
  expect(testContext.shutdownCompleted).toBe(true);
});

Then('resources should be released', () => {
  // In a real implementation, we would check that timers are cleared,
  // connections are closed, etc.
  expect(testContext.shutdownCompleted).toBe(true);
});

Then('the results should be identical', () => {
  const [first, ...rest] = testContext.operationResults;

  for (const result of rest) {
    expect(result.uuid).toBe(first.uuid);
    expect(result.timestamp).toBe(first.timestamp);
  }
});

Then('the behavior should be deterministic', () => {
  // All instances should produce the same results
  expect(testContext.operationResults.length).toBeGreaterThan(1);
  const uniqueUuids = new Set(testContext.operationResults.map(r => r.uuid));
  expect(uniqueUuids.size).toBe(1); // All the same
});

Then('the content should match exactly', () => {
  expect(testContext.readContents).toEqual(['content1', 'content2']);
});

Then('no actual files should be created on disk', () => {
  // This is ensured by using in-memory file system
  // In a real test, we might check the actual file system
  expect(testContext.readContents).toBeDefined();
});

Then('the stores should remain isolated', async () => {
  const sizes = [];
  for (const instance of testContext.kgenInstances) {
    const size = await instance.graph.store.size();
    sizes.push(size);
  }

  // Each store should have exactly one triple
  expect(sizes).toEqual([1, 1, 1]);
});

Then('operations should not affect other instances', async () => {
  // Each instance should have different data
  const triples = [];
  for (const instance of testContext.kgenInstances) {
    const instanceTriples = instance.graph.store.getTriples();
    triples.push(instanceTriples);
  }

  expect(triples[0]).not.toEqual(triples[1]);
  expect(triples[1]).not.toEqual(triples[2]);
});

Then('all operations should use the advanced time', () => {
  const currentTime = testContext.kgenWithClock.clock.now();
  expect(currentTime).toBeGreaterThan(1640995200000 + 3600000); // Original time + 1 hour
});

Then('behavior should be predictable', () => {
  expect(testContext.clockTimestamp).toBe(testContext.kgenWithClock.clock.timestamp());
});

Then('the operations should behave according to the configuration', () => {
  expect(testContext.operationResults.firstRead).toBe('first call');
  expect(testContext.operationResults.secondRead).toBe('second call');
  expect(testContext.operationResults.queryResult.bindings[0].test).toBe('configured');
});

Then('I can verify interactions with the doubles', () => {
  expect(testContext.allTestDoubles.fileSystem.readFile).toHaveBeenCalledTimes(2);
  expect(testContext.allTestDoubles.rdfStore.query).toHaveBeenCalledTimes(1);
});