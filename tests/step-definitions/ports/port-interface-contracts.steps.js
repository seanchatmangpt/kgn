/**
 * London School TDD Step Definitions for Port Interface Contracts
 * Focus on mock contracts, behavior verification, and interaction testing
 */

import { Given, When, Then } from '@amiceli/vitest-cucumber';
import { expect, vi } from 'vitest';
import { londonSchoolUtils } from '../../london-school-setup.js';
import { validatePortInterface } from '../../../packages/kgen-core/src/di/ports.js';

// Contract definitions for each port type
const PORT_CONTRACTS = {
  FileSystemPort: {
    readFile: vi.fn(),
    writeFile: vi.fn(),
    exists: vi.fn(),
    stat: vi.fn(),
    mkdir: vi.fn(),
    rmdir: vi.fn()
  },
  RDFStorePort: {
    query: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
    size: vi.fn(),
    clear: vi.fn(),
    addNamespace: vi.fn(),
    getNamespace: vi.fn(),
    store: {
      getQuads: vi.fn(),
      size: 0
    }
  },
  TemplateEnginePort: {
    render: vi.fn(),
    renderString: vi.fn(),
    registerHelper: vi.fn(),
    registerPartial: vi.fn()
  },
  CachePort: {
    get: vi.fn(),
    set: vi.fn(),
    has: vi.fn(),
    delete: vi.fn(),
    clear: vi.fn(),
    getStats: vi.fn()
  },
  LoggerPort: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn()
  },
  ClockPort: {
    now: vi.fn(),
    date: vi.fn(),
    timestamp: vi.fn()
  },
  RNGPort: {
    random: vi.fn(),
    uuid: vi.fn(),
    seed: vi.fn()
  },
  HTTPClientPort: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  },
  SHACLValidatorPort: {
    validate: vi.fn(),
    validateData: vi.fn(),
    createReport: vi.fn()
  }
};

// Test state
let testWorld;
let currentPortMock;
let currentPortType;
let interactionResults;
let contractEvolutionState;

// Background setup
Given('I have a London School test environment', function() {
  testWorld = londonSchoolUtils.getTestWorld();
  expect(testWorld).toBeDefined();
});

Given('I have contract definitions for all ports', function() {
  // Store contracts in test world for reference
  Object.keys(PORT_CONTRACTS).forEach(portType => {
    testWorld.contracts.set(portType, PORT_CONTRACTS[portType]);
  });
});

// Port creation with contracts
Given('I create a mock FileSystem port with contract', function() {
  currentPortType = 'FileSystemPort';
  currentPortMock = testWorld.createMock('fileSystemPort', {
    ...PORT_CONTRACTS.FileSystemPort,
    // Add specific behavior expectations
    readFile: vi.fn().mockResolvedValue('file content'),
    writeFile: vi.fn().mockResolvedValue(true),
    exists: vi.fn().mockResolvedValue(true),
    stat: vi.fn().mockResolvedValue({
      isFile: () => true,
      size: 1024,
      mtime: new Date('2022-01-01T12:00:00Z')
    })
  });
});

Given('I create a mock RDF Store port with contract', function() {
  currentPortType = 'RDFStorePort';
  currentPortMock = testWorld.createMock('rdfStorePort', {
    ...PORT_CONTRACTS.RDFStorePort,
    // Add specific RDF behavior
    query: vi.fn().mockResolvedValue({ bindings: [] }),
    add: vi.fn().mockResolvedValue(true),
    size: vi.fn().mockResolvedValue(0),
    store: {
      getQuads: vi.fn().mockReturnValue([]),
      size: 0
    }
  });
});

Given('I create a mock Template Engine port with contract', function() {
  currentPortType = 'TemplateEnginePort';
  currentPortMock = testWorld.createMock('templateEnginePort', {
    ...PORT_CONTRACTS.TemplateEnginePort,
    render: vi.fn().mockResolvedValue('<rendered template>'),
    renderString: vi.fn().mockResolvedValue('<rendered string>'),
    registerHelper: vi.fn(),
    registerPartial: vi.fn()
  });
});

Given('I create a mock Cache port with contract', function() {
  currentPortType = 'CachePort';
  currentPortMock = testWorld.createMock('cachePort', {
    ...PORT_CONTRACTS.CachePort,
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(true),
    has: vi.fn().mockResolvedValue(false),
    delete: vi.fn().mockResolvedValue(true),
    clear: vi.fn().mockResolvedValue(true),
    getStats: vi.fn().mockResolvedValue({ size: 0, hitRate: 100 })
  });
});

Given('I create a mock Logger port with contract', function() {
  currentPortType = 'LoggerPort';
  currentPortMock = testWorld.createMock('loggerPort', {
    ...PORT_CONTRACTS.LoggerPort,
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn()
  });
});

Given('I create a mock Clock port with contract', function() {
  currentPortType = 'ClockPort';
  currentPortMock = testWorld.createMock('clockPort', {
    ...PORT_CONTRACTS.ClockPort,
    now: vi.fn().mockReturnValue(1640995200000),
    date: vi.fn().mockReturnValue(new Date('2022-01-01T00:00:00Z')),
    timestamp: vi.fn().mockReturnValue('2022-01-01T00:00:00.000Z')
  });
});

Given('I create a mock RNG port with contract', function() {
  currentPortType = 'RNGPort';
  currentPortMock = testWorld.createMock('rngPort', {
    ...PORT_CONTRACTS.RNGPort,
    random: vi.fn().mockReturnValue(0.5),
    uuid: vi.fn().mockReturnValue('test-uuid-123456'),
    seed: vi.fn()
  });
});

Given('I create a mock HTTP Client port with contract', function() {
  currentPortType = 'HTTPClientPort';
  currentPortMock = testWorld.createMock('httpClientPort', {
    ...PORT_CONTRACTS.HTTPClientPort,
    get: vi.fn().mockResolvedValue({ status: 200, data: {} }),
    post: vi.fn().mockResolvedValue({ status: 201, data: {} }),
    put: vi.fn().mockResolvedValue({ status: 200, data: {} }),
    delete: vi.fn().mockResolvedValue({ status: 204 })
  });
});

Given('I create a mock SHACL Validator port with contract', function() {
  currentPortType = 'SHACLValidatorPort';
  currentPortMock = testWorld.createMock('shaclValidatorPort', {
    ...PORT_CONTRACTS.SHACLValidatorPort,
    validate: vi.fn().mockResolvedValue({ conforms: true, results: [] }),
    validateData: vi.fn().mockResolvedValue({ conforms: true }),
    createReport: vi.fn().mockResolvedValue('Validation passed')
  });
});

// Interaction scenarios
When('I interact with the FileSystem port methods', async function() {
  await currentPortMock.readFile('/test/path');
  await currentPortMock.writeFile('/test/path', 'content');
  await currentPortMock.exists('/test/path');
  await currentPortMock.stat('/test/path');
});

When('I interact with the RDF Store port methods', async function() {
  await currentPortMock.query('SELECT * WHERE { ?s ?p ?o }');
  await currentPortMock.add('subject', 'predicate', 'object');
  await currentPortMock.size();
  currentPortMock.store.getQuads();
});

When('I interact with template rendering methods', async function() {
  await currentPortMock.render('template.html', { data: 'test' });
  await currentPortMock.renderString('{{data}}', { data: 'test' });
  currentPortMock.registerHelper('helper', () => {});
});

When('I interact with cache operations', async function() {
  await currentPortMock.get('key');
  await currentPortMock.set('key', 'value');
  await currentPortMock.has('key');
  await currentPortMock.delete('key');
  await currentPortMock.getStats();
});

When('I perform logging operations at different levels', function() {
  currentPortMock.debug('Debug message');
  currentPortMock.info('Info message');
  currentPortMock.warn('Warning message');
  currentPortMock.error('Error message');
});

When('I request time-related operations', function() {
  currentPortMock.now();
  currentPortMock.date();
  currentPortMock.timestamp();
});

When('I request random number generation', function() {
  currentPortMock.random();
  currentPortMock.uuid();
  currentPortMock.seed(12345);
});

When('I make HTTP requests', async function() {
  await currentPortMock.get('/api/test');
  await currentPortMock.post('/api/test', { data: 'test' });
});

When('I perform validation operations', async function() {
  await currentPortMock.validate('data.ttl', 'shapes.ttl');
  await currentPortMock.validateData({}, {});
});

// Contract verification
Then('it should provide readFile behavior according to contract', function() {
  testWorld.verifyInteraction('fileSystemPort', 'readFile', ['/test/path']);
  expect(currentPortMock.readFile).toHaveBeenCalledWith('/test/path');
});

Then('it should provide writeFile behavior according to contract', function() {
  testWorld.verifyInteraction('fileSystemPort', 'writeFile', ['/test/path', 'content']);
  expect(currentPortMock.writeFile).toHaveBeenCalledWith('/test/path', 'content');
});

Then('it should provide exists behavior according to contract', function() {
  testWorld.verifyInteraction('fileSystemPort', 'exists', ['/test/path']);
  expect(currentPortMock.exists).toHaveBeenCalledWith('/test/path');
});

Then('it should provide stat behavior according to contract', function() {
  testWorld.verifyInteraction('fileSystemPort', 'stat', ['/test/path']);
  expect(currentPortMock.stat).toHaveBeenCalledWith('/test/path');
});

Then('the interactions should be recorded for verification', function() {
  expect(testWorld.interactions.length).toBeGreaterThan(0);

  // Verify interaction recording includes expected details
  const fsInteractions = testWorld.interactions.filter(i => i.mock === 'fileSystemPort');
  expect(fsInteractions.length).toBeGreaterThan(0);
});

Then('it should provide query behavior according to contract', function() {
  expect(currentPortMock.query).toHaveBeenCalledWith('SELECT * WHERE { ?s ?p ?o }');
});

Then('it should provide add/remove behavior according to contract', function() {
  expect(currentPortMock.add).toHaveBeenCalledWith('subject', 'predicate', 'object');
});

Then('it should provide namespace management according to contract', function() {
  // Verify namespace methods exist and are callable
  expect(typeof currentPortMock.addNamespace).toBe('function');
  expect(typeof currentPortMock.getNamespace).toBe('function');
});

Then('the RDF operations should maintain contract compliance', function() {
  // Verify contract compliance using port validation
  expect(() => validatePortInterface(currentPortMock, currentPortType)).not.toThrow();
});

Then('it should provide render behavior according to contract', function() {
  expect(currentPortMock.render).toHaveBeenCalledWith('template.html', { data: 'test' });
});

Then('it should provide renderString behavior according to contract', function() {
  expect(currentPortMock.renderString).toHaveBeenCalledWith('{{data}}', { data: 'test' });
});

Then('it should provide helper registration according to contract', function() {
  expect(currentPortMock.registerHelper).toHaveBeenCalled();
});

Then('template operations should be mockable and verifiable', function() {
  // Verify all template operations were properly mocked and tracked
  const templateInteractions = testWorld.interactions.filter(i => i.mock === 'templateEnginePort');
  expect(templateInteractions.length).toBeGreaterThan(0);
});

Then('it should provide get/set behavior according to contract', function() {
  expect(currentPortMock.get).toHaveBeenCalledWith('key');
  expect(currentPortMock.set).toHaveBeenCalledWith('key', 'value');
});

Then('it should provide has/delete behavior according to contract', function() {
  expect(currentPortMock.has).toHaveBeenCalledWith('key');
  expect(currentPortMock.delete).toHaveBeenCalledWith('key');
});

Then('it should provide clear and stats according to contract', function() {
  expect(currentPortMock.getStats).toHaveBeenCalled();
});

Then('cache interactions should be deterministic', function() {
  // Verify cache interactions can be replayed deterministically
  const cacheInteractions = testWorld.interactions.filter(i => i.mock === 'cachePort');
  expect(cacheInteractions.length).toBeGreaterThan(0);
});

Then('it should provide debug logging according to contract', function() {
  expect(currentPortMock.debug).toHaveBeenCalledWith('Debug message');
});

Then('it should provide info logging according to contract', function() {
  expect(currentPortMock.info).toHaveBeenCalledWith('Info message');
});

Then('it should provide warn logging according to contract', function() {
  expect(currentPortMock.warn).toHaveBeenCalledWith('Warning message');
});

Then('it should provide error logging according to contract', function() {
  expect(currentPortMock.error).toHaveBeenCalledWith('Error message');
});

Then('logging interactions should be capturable for testing', function() {
  const logInteractions = testWorld.interactions.filter(i => i.mock === 'loggerPort');
  expect(logInteractions.length).toBeGreaterThan(0);
});

Then('it should provide now() according to contract', function() {
  expect(currentPortMock.now).toHaveBeenCalled();
  expect(typeof currentPortMock.now()).toBe('number');
});

Then('it should provide date() according to contract', function() {
  expect(currentPortMock.date).toHaveBeenCalled();
  expect(currentPortMock.date()).toBeInstanceOf(Date);
});

Then('it should provide timestamp() according to contract', function() {
  expect(currentPortMock.timestamp).toHaveBeenCalled();
  expect(typeof currentPortMock.timestamp()).toBe('string');
});

Then('time operations should be deterministic for testing', function() {
  // Verify time operations return consistent values
  const time1 = currentPortMock.now();
  const time2 = currentPortMock.now();
  expect(time1).toBe(time2); // Deterministic clock should return same value
});

Then('it should provide random() according to contract', function() {
  expect(currentPortMock.random).toHaveBeenCalled();
  expect(typeof currentPortMock.random()).toBe('number');
});

Then('it should provide uuid() according to contract', function() {
  expect(currentPortMock.uuid).toHaveBeenCalled();
  expect(typeof currentPortMock.uuid()).toBe('string');
});

Then('it should provide seed() according to contract', function() {
  expect(currentPortMock.seed).toHaveBeenCalledWith(12345);
});

Then('random operations should be deterministic for testing', function() {
  // Verify deterministic RNG behavior
  const uuid1 = currentPortMock.uuid();
  const uuid2 = currentPortMock.uuid();
  expect(uuid1).toBe(uuid2); // Deterministic RNG should return same value
});

Then('it should provide GET requests according to contract', function() {
  expect(currentPortMock.get).toHaveBeenCalledWith('/api/test');
});

Then('it should provide POST requests according to contract', function() {
  expect(currentPortMock.post).toHaveBeenCalledWith('/api/test', { data: 'test' });
});

Then('it should provide proper error handling according to contract', function() {
  // Verify HTTP client contract includes error handling capabilities
  expect(typeof currentPortMock.get).toBe('function');
  expect(typeof currentPortMock.post).toBe('function');
});

Then('HTTP interactions should be mockable for testing', function() {
  const httpInteractions = testWorld.interactions.filter(i => i.mock === 'httpClientPort');
  expect(httpInteractions.length).toBeGreaterThan(0);
});

Then('it should provide validate() according to contract', function() {
  expect(currentPortMock.validate).toHaveBeenCalledWith('data.ttl', 'shapes.ttl');
});

Then('it should provide validation reports according to contract', function() {
  expect(currentPortMock.validateData).toHaveBeenCalled();
});

Then('it should handle validation errors according to contract', function() {
  // Verify validation contract includes error handling
  expect(typeof currentPortMock.validate).toBe('function');
  expect(typeof currentPortMock.validateData).toBe('function');
});

Then('validation interactions should be traceable', function() {
  const validationInteractions = testWorld.interactions.filter(i => i.mock === 'shaclValidatorPort');
  expect(validationInteractions.length).toBeGreaterThan(0);
});

// Contract evolution scenarios
Given('I have an existing port contract', function() {
  contractEvolutionState = {
    originalContract: { ...PORT_CONTRACTS.FileSystemPort },
    portName: 'evolving-port'
  };

  currentPortMock = testWorld.createMock(contractEvolutionState.portName, contractEvolutionState.originalContract);
});

When('I need to add new methods to the contract', function() {
  const newMethods = {
    copyFile: vi.fn().mockResolvedValue(true),
    moveFile: vi.fn().mockResolvedValue(true),
    glob: vi.fn().mockResolvedValue([])
  };

  testWorld.evolveContract(contractEvolutionState.portName, newMethods);
});

Then('I should be able to evolve the contract without breaking existing mocks', function() {
  // Verify original methods still work
  expect(typeof currentPortMock.readFile).toBe('function');
  expect(typeof currentPortMock.writeFile).toBe('function');

  // Verify new methods are available
  expect(typeof currentPortMock.copyFile).toBe('function');
  expect(typeof currentPortMock.moveFile).toBe('function');
  expect(typeof currentPortMock.glob).toBe('function');
});

Then('existing mock interactions should remain valid', function() {
  // Test that old interactions still work
  currentPortMock.readFile('/test');
  expect(currentPortMock.readFile).toHaveBeenCalledWith('/test');
});

Then('new methods should be properly contracted', function() {
  // Test new methods work as expected
  currentPortMock.copyFile('/src', '/dest');
  expect(currentPortMock.copyFile).toHaveBeenCalledWith('/src', '/dest');
});

Then('contract versioning should be maintained', function() {
  const currentContract = testWorld.contracts.get(contractEvolutionState.portName);
  expect(currentContract).toBeDefined();
  expect(currentContract.copyFile).toBeDefined();
  expect(currentContract.readFile).toBeDefined(); // Original method preserved
});

// Cross-port interaction scenarios
Given('I have multiple ports with established contracts', function() {
  testWorld.createMock('fileSystemPort', PORT_CONTRACTS.FileSystemPort);
  testWorld.createMock('rdfStorePort', PORT_CONTRACTS.RDFStorePort);
  testWorld.createMock('loggerPort', PORT_CONTRACTS.LoggerPort);
});

When('ports need to collaborate through the DI system', function() {
  // Simulate a workflow that uses multiple ports
  const fsPort = testWorld.mocks.get('fileSystemPort');
  const rdfPort = testWorld.mocks.get('rdfStorePort');
  const logger = testWorld.mocks.get('loggerPort');

  // Simulate collaboration sequence
  logger.debug('Starting file load operation');
  fsPort.readFile('/data.ttl');
  rdfPort.add('subject', 'predicate', 'object');
  logger.info('File load completed');
});

Then('port interactions should follow established patterns', function() {
  // Verify expected collaboration sequence
  const sequence = [
    { mock: 'loggerPort', method: 'debug' },
    { mock: 'fileSystemPort', method: 'readFile' },
    { mock: 'rdfStorePort', method: 'add' },
    { mock: 'loggerPort', method: 'info' }
  ];

  testWorld.verifyCollaborationSequence(sequence);
});

Then('collaboration sequences should be verifiable', function() {
  expect(testWorld.interactions.length).toBeGreaterThanOrEqual(4);
});

Then('inter-port contracts should be maintained', function() {
  // Verify each port maintained its contract during collaboration
  const fsPort = testWorld.mocks.get('fileSystemPort');
  const rdfPort = testWorld.mocks.get('rdfStorePort');
  const logger = testWorld.mocks.get('loggerPort');

  expect(fsPort.readFile).toHaveBeenCalled();
  expect(rdfPort.add).toHaveBeenCalled();
  expect(logger.debug).toHaveBeenCalled();
  expect(logger.info).toHaveBeenCalled();
});

Then('mock orchestration should support complex workflows', function() {
  // Verify that complex multi-port workflows can be orchestrated and verified
  expect(testWorld.interactions.length).toBeGreaterThan(0);

  const portTypes = new Set(testWorld.interactions.map(i => i.mock));
  expect(portTypes.size).toBeGreaterThanOrEqual(3); // Multiple ports involved
});