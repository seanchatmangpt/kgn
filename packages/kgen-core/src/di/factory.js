/**
 * KGEN Factory Function
 *
 * Main entry point: makeKgen({ ports, clock, rng })
 * Simple dependency injection with zero coupling
 */

import { DIContainer, Lifecycle } from './container.js';
import { createProductionAdapters } from './adapters.js';
import { validatePortInterface } from './ports.js';
import CASManager from '../cas/manager.js';
import crypto from 'crypto';
// Note: Using CAS manager correctly now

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
    validatePortInterface(finalPorts.uri, 'UriResolverPort');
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
    .value('httpClient', finalPorts.httpClient)
    .value('uri', finalPorts.uri);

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
          logger.info(`Loading RDF graph from: ${path}`);

          const fs = container.resolve('fileSystem');
          const content = await fs.readFile(path, 'utf8');

          // Parse and load into RDF store
          const result = await rdfStore.loadFromTurtle(content);

          logger.info(`Loaded ${result.quadCount} triples from ${path}`);

          return {
            path,
            content,
            quadCount: result.quadCount,
            prefixes: result.prefixes,
            success: true
          };
        },

        async saveGraph(path, format = 'turtle') {
          // Save RDF graph to file
          logger.info(`Saving RDF graph to: ${path} (format: ${format})`);

          const fs = container.resolve('fileSystem');

          if (format === 'turtle' || format === 'ttl') {
            const turtleContent = await rdfStore.exportAsTurtle();
            await fs.writeFile(path, turtleContent, 'utf8');

            logger.info(`Saved RDF graph as Turtle to: ${path}`);
            return {
              path,
              format,
              size: turtleContent.length,
              success: true
            };
          } else {
            throw new Error(`Unsupported format: ${format}`);
          }
        },

        async queryGraph(sparql) {
          // Execute SPARQL query
          logger.debug(`Executing SPARQL query: ${sparql.substring(0, 100)}...`);

          const result = await rdfStore.query(sparql);

          logger.debug(`Query returned ${result.bindings.length} results`);

          return result;
        },

        async getEntitiesByType(typeUri) {
          // Get entities of specific type
          logger.debug(`Getting entities of type: ${typeUri}`);

          const entities = await rdfStore.getEntitiesByType(typeUri);

          logger.debug(`Found ${entities.length} entities of type ${typeUri}`);

          return entities;
        },

        async getEntityProperties(entityUri) {
          // Get all properties for an entity
          logger.debug(`Getting properties for entity: ${entityUri}`);

          const properties = await rdfStore.getEntityProperties(entityUri);

          logger.debug(`Found ${Object.keys(properties).length} properties for ${entityUri}`);

          return properties;
        },

        async constructGraph(constructQuery) {
          // Execute SPARQL CONSTRUCT query
          logger.debug(`Executing CONSTRUCT query: ${constructQuery.substring(0, 100)}...`);

          const result = await rdfStore.construct(constructQuery);

          logger.debug(`CONSTRUCT returned ${result.length} triples`);

          return result;
        },

        async getGraphStats() {
          // Get graph statistics
          const size = await rdfStore.size();
          const namespaces = Array.from(rdfStore.namespaces.entries());

          return {
            tripleCount: size,
            namespaces: Object.fromEntries(namespaces),
            storeType: 'N3Store'
          };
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
          // Enhanced buildContext function for knowledge graph integration
          logger.debug('Building graph context for template rendering');

          try {
            // Start with provided context
            const enrichedContext = { ...context };

            // Add RDF store reference
            enrichedContext.graph = rdfStore;

            // Extract entities from RDF store if available
            if (rdfStore && rdfStore.store && rdfStore.store.size > 0) {
              // Get all subjects (entities)
              const subjects = new Set();
              const predicates = new Map();
              const types = new Set();

              const quads = rdfStore.store.getQuads();

              for (const quad of quads) {
                const subjectValue = quad.subject.value;
                const predicateValue = quad.predicate.value;
                const objectValue = quad.object.value;

                subjects.add(subjectValue);

                if (!predicates.has(subjectValue)) {
                  predicates.set(subjectValue, new Map());
                }

                if (!predicates.get(subjectValue).has(predicateValue)) {
                  predicates.get(subjectValue).set(predicateValue, []);
                }

                predicates.get(subjectValue).get(predicateValue).push(objectValue);

                // Track types specifically
                if (predicateValue.includes('rdf-syntax-ns#type')) {
                  types.add(objectValue);
                }
              }

              // Convert to template-friendly format
              enrichedContext.entities = Array.from(subjects).map(subject => ({
                uri: subject,
                properties: predicates.get(subject) ?
                  Object.fromEntries(predicates.get(subject)) : {}
              }));

              enrichedContext.types = Array.from(types);
              enrichedContext.totalTriples = quads.length;

              logger.debug(`Enriched context with ${enrichedContext.entities.length} entities, ${enrichedContext.types.length} types`);
            } else {
              enrichedContext.entities = [];
              enrichedContext.types = [];
              enrichedContext.totalTriples = 0;

              logger.debug('No RDF data available, using empty context');
            }

            // Add utility functions for templates
            enrichedContext.utils = {
              // Find entities by type
              entitiesByType: (typeUri) => {
                return enrichedContext.entities.filter(entity =>
                  entity.properties['http://www.w3.org/1999/02/22-rdf-syntax-ns#type']?.includes(typeUri)
                );
              },

              // Get property value for entity
              getProperty: (entityUri, propertyUri) => {
                const entity = enrichedContext.entities.find(e => e.uri === entityUri);
                return entity?.properties[propertyUri]?.[0] || null;
              },

              // Get all properties for entity
              getAllProperties: (entityUri) => {
                const entity = enrichedContext.entities.find(e => e.uri === entityUri);
                return entity?.properties || {};
              },

              // Filter entities by property existence
              entitiesWithProperty: (propertyUri) => {
                return enrichedContext.entities.filter(entity =>
                  entity.properties[propertyUri]
                );
              }
            };

            // Add timestamp and metadata
            enrichedContext.generationMetadata = {
              timestamp: container.resolve('clock').timestamp(),
              generator: 'kgen-core',
              version: '1.0.0',
              contextKeys: Object.keys(enrichedContext)
            };

            return enrichedContext;

          } catch (error) {
            logger.error('Failed to build graph context:', error);
            // Return minimal context on error
            return {
              ...context,
              graph: rdfStore,
              entities: [],
              types: [],
              totalTriples: 0,
              error: error.message
            };
          }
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
          logger.info(`Generating artifact with template: ${templateName}`);

          try {
            // Load RDF graph if provided
            if (options.graphPath) {
              logger.info(`Loading RDF graph from: ${options.graphPath}`);
              const graphOps = container.resolve('graphOperations');
              const graphResult = await graphOps.loadGraph(options.graphPath);

              // Merge graph context with provided context
              context = { ...context, graphData: graphResult };
              logger.info(`Graph loaded successfully: ${graphResult.quadCount} triples`);
            }

            // Validate input if shapes provided
            if (options.shapes) {
              const validation = await validator.validateData(context, options.shapes);
              if (!validation.conforms) {
                throw new Error(`Input validation failed: ${validation.text}`);
              }
            }

            // Build enriched context for template
            const enrichedContext = await templateRenderer.buildGraphContext(context);

            // Render template with enriched context
            const renderResult = await templateRenderer.render(templateName, enrichedContext);

            let content;
            if (typeof renderResult === 'string') {
              content = renderResult;
            } else if (renderResult.content) {
              content = renderResult.content;
            } else {
              throw new Error('Template rendering returned unexpected format');
            }

            // Calculate content hash
            const contentHash = this.calculateHash(content);

            // Store in CAS if requested
            if (options.cache !== false) {
              const casKey = `${templateName}-${contentHash}`;

              try {
                const storeResult = await casManager.storage?.store(casKey, {
                  key: casKey,
                  hash: contentHash,
                  content,
                  metadata: {
                    template: templateName,
                    contextKeys: Object.keys(context),
                    graphPath: options.graphPath || null,
                    timestamp: container.resolve('clock').timestamp(),
                    generator: 'kgen-artifact-generator'
                  }
                });

                logger.info(`Artifact cached with hash: ${contentHash}`);
                return {
                  content,
                  hash: contentHash,
                  cached: true,
                  casResult: storeResult
                };
              } catch (casError) {
                logger.warn(`CAS storage failed: ${casError.message}, proceeding without cache`);
                return { content, hash: contentHash, cached: false };
              }
            }

            logger.info(`Artifact generated successfully (${content.length} bytes)`);
            return { content, hash: contentHash };

          } catch (error) {
            logger.error(`Artifact generation failed: ${error.message}`);
            throw error;
          }
        },

        async generateFromGraph(templateName, graphPath, outputOptions = {}) {
          // Convenience method for generating artifacts directly from RDF graphs
          logger.info(`Generating artifact from graph: ${graphPath} -> ${templateName}`);

          const graphOps = container.resolve('graphOperations');

          // Load the graph
          const graphResult = await graphOps.loadGraph(graphPath);

          // Get graph statistics for context
          const graphStats = await graphOps.getGraphStats();

          // Build context from graph
          const context = {
            graphPath,
            graphStats,
            sourceGraph: graphResult
          };

          return await this.generate(templateName, context, {
            ...outputOptions,
            graphPath
          });
        },

        calculateHash(content) {
          // Use crypto for deterministic hashing
          return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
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