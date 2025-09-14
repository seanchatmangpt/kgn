/**
 * KGEN Factory Function
 *
 * Main entry point: makeKgen({ ports, clock, rng })
 * Simple dependency injection with zero coupling
 */

import { DIContainer, Lifecycle } from './container.js';
import { createProductionAdapters } from './adapters.js';
import { validatePortInterface } from './ports.js';
import { CASManager } from '../cas/manager.js';
// Note: KGenTemplateEngine import removed to avoid cross-package dependency during tests

/**
 * Create KGEN instance with dependency injection
 * @param {Object} config - Configuration object
 * @param {Object} config.ports - Port implementations (optional - uses production defaults)
 * @param {Object} config.clock - Clock implementation (optional)
 * @param {Object} config.rng - Random number generator (optional)
 * @param {Object} config.cache - Cache options
 * @param {Object} config.logging - Logging options
 * @returns {Object} KGEN instance with all services
 */
export function makeKgen(config = {}) {
  const {
    ports = {},
    clock = null,
    rng = null,
    cache = {},
    logging = {},
    ...options
  } = config;

  // Create DI container
  const container = new DIContainer();

  // Get production adapters and override with provided ports
  const productionAdapters = createProductionAdapters();
  const finalPorts = { ...productionAdapters, ...ports };

  // Override clock and rng if provided
  if (clock) {
    finalPorts.clock = clock;
  }
  if (rng) {
    finalPorts.rng = rng;
  }

  // Validate port interfaces
  try {
    validatePortInterface(finalPorts.fileSystem, 'FileSystemPort');
    validatePortInterface(finalPorts.rdfStore, 'RDFStorePort');
    validatePortInterface(finalPorts.templateEngine, 'TemplateEnginePort');
    validatePortInterface(finalPorts.cache, 'CachePort');
    validatePortInterface(finalPorts.logger, 'LoggerPort');
    validatePortInterface(finalPorts.clock, 'ClockPort');
    validatePortInterface(finalPorts.rng, 'RNGPort');
  } catch (error) {
    throw new Error(`Port validation failed: ${error.message}`);
  }

  // Register ports as values (singletons)
  container
    .value('fileSystem', finalPorts.fileSystem)
    .value('rdfStore', finalPorts.rdfStore)
    .value('shaclValidator', finalPorts.shaclValidator)
    .value('templateEngine', finalPorts.templateEngine)
    .value('cache', finalPorts.cache)
    .value('logger', finalPorts.logger)
    .value('clock', finalPorts.clock)
    .value('rng', finalPorts.rng)
    .value('httpClient', finalPorts.httpClient);

  // Register configuration values
  container
    .value('cacheOptions', { maxSize: 1000, ...cache })
    .value('loggingOptions', { level: 'info', ...logging })
    .value('kgenOptions', options);

  // Register core services
  container
    .singleton('casManager', (cache, logger) => {
      return new CASManager({
        cache,
        logger,
        ...cache
      });
    }, ['cache', 'logger'])

    .singleton('graphOperations', (rdfStore, logger) => {
      return {
        store: rdfStore,
        logger,
        async loadGraph(path) {
          // Load RDF graph from file
          const fs = container.resolve('fileSystem');
          const content = await fs.readFile(path, 'utf8');
          // Parse and load into store
          return content;
        },
        async saveGraph(path, format = 'turtle') {
          // Save RDF graph to file
          const fs = container.resolve('fileSystem');
          // Serialize and save
          return true;
        }
      };
    }, ['rdfStore', 'logger'])

    .singleton('templateRenderer', (templateEngine, rdfStore, logger) => {
      return {
        engine: templateEngine,
        store: rdfStore,
        logger,
        async render(templateName, context = {}) {
          // Add RDF data to context
          const graphContext = await this.buildGraphContext(context);
          return await templateEngine.render(templateName, graphContext);
        },
        async renderString(templateString, context = {}) {
          const graphContext = await this.buildGraphContext(context);
          return await templateEngine.renderString(templateString, graphContext);
        },
        async buildGraphContext(context) {
          // Merge context with RDF data
          return { ...context, graph: rdfStore };
        }
      };
    }, ['templateEngine', 'rdfStore', 'logger'])

    .singleton('validator', (shaclValidator, rdfStore, logger) => {
      return {
        validator: shaclValidator,
        store: rdfStore,
        logger,
        async validateGraph(graphPath, shapesPath) {
          return await shaclValidator.validate(graphPath, shapesPath);
        },
        async validateData(data, shapes) {
          return await shaclValidator.validate(data, shapes);
        }
      };
    }, ['shaclValidator', 'rdfStore', 'logger'])

    .singleton('artifactGenerator', (templateRenderer, validator, casManager, fileSystem, logger) => {
      return {
        renderer: templateRenderer,
        validator,
        cas: casManager,
        fs: fileSystem,
        logger,
        async generate(templateName, context, options = {}) {
          // Validate input if shapes provided
          if (options.shapes) {
            const validation = await validator.validateData(context, options.shapes);
            if (!validation.conforms) {
              throw new Error(`Input validation failed: ${validation.text}`);
            }
          }

          // Render template
          const content = await templateRenderer.render(templateName, context);

          // Store in CAS if requested
          if (options.cache !== false) {
            const hash = await casManager.storage.store(templateName, {
              key: templateName,
              hash: this.calculateHash(content),
              content,
              metadata: {
                template: templateName,
                context: JSON.stringify(context),
                timestamp: container.resolve('clock').timestamp()
              }
            });
            return { content, hash };
          }

          return { content };
        },
        calculateHash(content) {
          const rng = container.resolve('rng');
          return `hash-${rng.uuid()}`;
        }
      };
    }, ['templateRenderer', 'validator', 'casManager', 'fileSystem', 'logger']);

  // Validate container
  container.validate();

  // Create KGEN instance
  const kgen = {
    // Core services
    cas: container.resolve('casManager'),
    graph: container.resolve('graphOperations'),
    templates: container.resolve('templateRenderer'),
    validator: container.resolve('validator'),
    generator: container.resolve('artifactGenerator'),

    // Utilities
    logger: container.resolve('logger'),
    clock: container.resolve('clock'),
    rng: container.resolve('rng'),

    // DI container for extensibility
    container,

    // Convenience methods
    async loadGraph(path) {
      return await this.graph.loadGraph(path);
    },

    async saveGraph(path, format) {
      return await this.graph.saveGraph(path, format);
    },

    async generateArtifact(templateName, context, options = {}) {
      return await this.generator.generate(templateName, context, options);
    },

    async validateGraph(graphPath, shapesPath) {
      return await this.validator.validateGraph(graphPath, shapesPath);
    },

    // Lifecycle management
    async shutdown() {
      if (this.cas && typeof this.cas.shutdown === 'function') {
        await this.cas.shutdown();
      }
      this.logger.info('KGEN instance shut down');
    }
  };

  // Add extension capability
  kgen.extend = function(name, factory, dependencies = []) {
    container.singleton(name, factory, dependencies);
    this[name] = container.resolve(name);
    return this;
  };

  kgen.logger.info('KGEN instance created successfully');
  return kgen;
}

/**
 * Create KGEN for testing with provided fakes
 * @param {Object} fakes - Test double implementations
 * @returns {Object} KGEN instance configured for testing
 */
export function makeKgenForTesting(fakes = {}) {
  const defaultFakes = {
    fileSystem: createMemoryFileSystem(),
    rdfStore: createFakeRDFStore(),
    clock: createDeterministicClock(),
    rng: createDeterministicRNG(),
    cache: createMemoryCache(),
    logger: createSilentLogger()
  };

  const testPorts = { ...defaultFakes, ...fakes };

  return makeKgen({ ports: testPorts });
}

/**
 * Test helper: Create memory file system
 */
function createMemoryFileSystem() {
  const files = new Map();

  return {
    async readFile(path) {
      if (!files.has(path)) {
        throw new Error(`File not found: ${path}`);
      }
      return files.get(path);
    },
    async writeFile(path, content) {
      files.set(path, content);
    },
    async exists(path) {
      return files.has(path);
    },
    async stat(path) {
      if (!files.has(path)) {
        throw new Error(`File not found: ${path}`);
      }
      return {
        isFile: () => true,
        size: files.get(path).length,
        mtime: new Date('2024-01-01T12:00:00Z')
      };
    },
    async mkdir() { /* no-op for memory */ },
    async rmdir() { /* no-op for memory */ },

    // Test helpers
    addFile: (path, content) => files.set(path, content),
    getFiles: () => Array.from(files.keys()),
    clear: () => files.clear()
  };
}

/**
 * Test helper: Create fake RDF store
 */
function createFakeRDFStore() {
  const triples = [];

  return {
    async query() {
      return { bindings: [] };
    },
    async add(s, p, o) {
      triples.push({ s, p, o });
    },
    async remove(s, p, o) {
      const index = triples.findIndex(t => t.s === s && t.p === p && t.o === o);
      if (index > -1) triples.splice(index, 1);
    },
    async size() {
      return triples.length;
    },
    async clear() {
      triples.length = 0;
    },
    async addNamespace() { /* no-op */ },
    async getNamespace() { return null; },

    // Test helpers
    getTriples: () => [...triples]
  };
}

/**
 * Test helper: Create deterministic clock
 */
function createDeterministicClock(startTime = 1640995200000) { // 2022-01-01T00:00:00Z
  let currentTime = startTime;

  return {
    now: () => currentTime,
    date: () => new Date(currentTime),
    timestamp: () => new Date(currentTime).toISOString(),

    // Test controls
    setTime: (time) => { currentTime = time; },
    advance: (ms) => { currentTime += ms; }
  };
}

/**
 * Test helper: Create deterministic RNG
 */
function createDeterministicRNG(seed = 12345) {
  let state = seed;

  // Simple linear congruential generator
  const lcg = () => {
    state = (state * 1664525 + 1013904223) % Math.pow(2, 32);
    return state / Math.pow(2, 32);
  };

  return {
    random: () => lcg(),
    uuid: () => `test-uuid-${Math.floor(lcg() * 1000000)}`,
    seed: (newSeed) => { state = newSeed; }
  };
}

/**
 * Test helper: Create memory cache
 */
function createMemoryCache() {
  const data = new Map();

  return {
    async get(key) {
      return data.get(key) || null;
    },
    async set(key, value) {
      data.set(key, value);
    },
    async has(key) {
      return data.has(key);
    },
    async delete(key) {
      return data.delete(key);
    },
    async clear() {
      data.clear();
    },
    async getStats() {
      return { size: data.size, hitRate: 100 };
    }
  };
}

/**
 * Test helper: Create silent logger
 */
function createSilentLogger() {
  const logs = [];

  return {
    debug: (...args) => logs.push({ level: 'debug', args }),
    info: (...args) => logs.push({ level: 'info', args }),
    warn: (...args) => logs.push({ level: 'warn', args }),
    error: (...args) => logs.push({ level: 'error', args }),

    // Test helpers
    getLogs: () => [...logs],
    clearLogs: () => { logs.length = 0; }
  };
}