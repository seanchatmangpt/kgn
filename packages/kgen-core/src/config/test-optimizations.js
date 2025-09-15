/**
 * Test Environment Optimizations for KGEN Engine
 *
 * This module provides optimized configurations specifically for test environments
 * to ensure deterministic, fast, and memory-efficient test execution.
 */

export const TEST_OPTIMIZATIONS = {
  // Memory management for test environments
  memory: {
    // Smaller cache sizes to prevent memory pressure
    maxCacheSize: 100,
    maxTemplateCache: 50,
    maxRDFStoreSize: 1000,

    // Aggressive cleanup intervals
    cacheCleanupInterval: 60000, // 1 minute
    memoryPressureThreshold: 0.8,

    // Memory monitoring
    enableMemoryMonitoring: true,
    memoryWarningThreshold: 100 * 1024 * 1024 // 100MB
  },

  // RDF processing optimizations
  rdf: {
    // Use simplified RDF processing for tests
    useSimplifiedProcessing: true,
    enableFullRDFProcessing: false,

    // Parsing timeouts
    parseTimeout: 10000, // 10 seconds
    queryTimeout: 5000,  // 5 seconds

    // Deterministic settings
    sortResults: true,
    enableCaching: false // Disable caching for deterministic results
  },

  // Template engine optimizations
  templates: {
    // Disable template caching for deterministic results
    enableCaching: false,

    // Simplify template processing
    useBasicVariableSubstitution: true,
    enableAdvancedFeatures: false,

    // Timeouts
    renderTimeout: 5000
  },

  // Deterministic settings
  determinism: {
    // Use fixed seed for all deterministic operations
    defaultSeed: 'kgen-test-seed-12345',
    defaultTimezone: 'UTC',
    defaultToolchain: 'test-environment-v1.0.0',

    // Force deterministic entity generation
    useDeterministicEntities: true,
    deterministicSliceCount: 3,

    // Stable sorting and hashing
    enableStableSorting: true,
    useConsistentHashing: true
  },

  // Performance settings for CI/CD
  performance: {
    // Reduce parallelism in test environments
    maxConcurrentOperations: 2,

    // Shorter timeouts for faster feedback
    operationTimeout: 15000, // 15 seconds

    // Disable expensive operations
    disableStatistics: true,
    disableMetrics: true,

    // Fast cleanup
    enableFastCleanup: true
  },

  // Test-specific features
  testing: {
    // Enhanced error reporting
    enableVerboseErrors: true,
    includeStackTraces: true,

    // Test isolation
    enableTestIsolation: true,
    cleanupBetweenTests: true,

    // Mock configurations
    useFakeTimestamps: true,
    useDeterministicUUIDs: true,

    // Validation
    enableStrictValidation: true,
    failOnWarnings: false
  }
};

/**
 * Create optimized engine configuration for testing
 */
export function createTestEngineConfig(customOverrides = {}) {
  const config = {
    // Enable test optimizations
    enableTestOptimizations: true,

    // Use deterministic settings
    enableFullRDF: TEST_OPTIMIZATIONS.rdf.enableFullRDFProcessing,
    seed: TEST_OPTIMIZATIONS.determinism.defaultSeed,
    tz: TEST_OPTIMIZATIONS.determinism.defaultTimezone,
    toolchain: TEST_OPTIMIZATIONS.determinism.defaultToolchain,

    // Memory configuration
    cache: {
      maxSize: TEST_OPTIMIZATIONS.memory.maxCacheSize,
      enableCaching: TEST_OPTIMIZATIONS.templates.enableCaching,
      cleanupInterval: TEST_OPTIMIZATIONS.memory.cacheCleanupInterval
    },

    // Logging configuration for tests
    logging: {
      level: 'warn', // Reduce log noise in tests
      enableConsole: false,
      enableFile: false
    },

    // Performance settings
    timeouts: {
      parse: TEST_OPTIMIZATIONS.rdf.parseTimeout,
      query: TEST_OPTIMIZATIONS.rdf.queryTimeout,
      render: TEST_OPTIMIZATIONS.templates.renderTimeout,
      operation: TEST_OPTIMIZATIONS.performance.operationTimeout
    },

    // Apply custom overrides
    ...customOverrides
  };

  return config;
}

/**
 * Apply test optimizations to an existing engine instance
 */
export function applyTestOptimizations(engine, config = TEST_OPTIMIZATIONS) {
  // Configure memory limits
  if (engine.cas && engine.cas.cache) {
    engine.cas.cache.maxSize = config.memory.maxCacheSize;
  }

  // Configure RDF store
  if (engine.graph && engine.graph.store) {
    // Limit RDF store size
    const originalAdd = engine.graph.store.add;
    let quadCount = 0;

    engine.graph.store.add = function(...args) {
      if (quadCount >= config.memory.maxRDFStoreSize) {
        console.warn('RDF store size limit reached, clearing old data');
        this.clear();
        quadCount = 0;
      }
      quadCount++;
      return originalAdd.apply(this, args);
    };
  }

  // Configure template engine
  if (engine.templates && engine.templates.engine) {
    engine.templates.engine.enableCaching = config.templates.enableCaching;
    engine.templates.engine.maxCacheSize = config.memory.maxTemplateCache;
  }

  // Add cleanup method
  engine.cleanup = async function() {
    if (this.cas && typeof this.cas.clear === 'function') {
      await this.cas.clear();
    }

    if (this.graph && typeof this.graph.store?.clear === 'function') {
      await this.graph.store.clear();
    }

    if (this.templates && typeof this.templates.engine?.clearRenderCache === 'function') {
      this.templates.engine.clearRenderCache();
    }

    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }
  };

  return engine;
}

/**
 * Memory monitoring utilities for tests
 */
export class TestMemoryMonitor {
  constructor(config = TEST_OPTIMIZATIONS.memory) {
    this.config = config;
    this.startMemory = process.memoryUsage();
    this.checkInterval = null;
  }

  start() {
    if (!this.config.enableMemoryMonitoring) return;

    this.checkInterval = setInterval(() => {
      const memory = process.memoryUsage();
      const heapUsed = memory.heapUsed;

      if (heapUsed > this.config.memoryWarningThreshold) {
        console.warn(`Memory warning: ${Math.round(heapUsed / 1024 / 1024)}MB heap used`);
      }

      // Force cleanup if memory pressure is high
      const heapTotal = memory.heapTotal;
      if (heapUsed / heapTotal > this.config.memoryPressureThreshold) {
        console.warn('High memory pressure detected, forcing cleanup');
        if (global.gc) {
          global.gc();
        }
      }
    }, 5000); // Check every 5 seconds
  }

  stop() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  getMemoryDelta() {
    const current = process.memoryUsage();
    return {
      heapUsed: current.heapUsed - this.startMemory.heapUsed,
      heapTotal: current.heapTotal - this.startMemory.heapTotal,
      external: current.external - this.startMemory.external,
      rss: current.rss - this.startMemory.rss
    };
  }
}

/**
 * Deterministic test data generator
 */
export class DeterministicTestDataGenerator {
  constructor(seed = TEST_OPTIMIZATIONS.determinism.defaultSeed) {
    this.seed = seed;
    this.counter = 0;
  }

  generateEntities(count = 3) {
    const entities = [];
    const types = ['Person', 'Organization', 'Project', 'Task'];

    for (let i = 0; i < count; i++) {
      const type = types[i % types.length];
      entities.push({
        name: `${type}${i + 1}`,
        type: 'Class',
        uri: `http://test.example.org/${type}${i + 1}`,
        properties: [`property${i + 1}`, `attribute${i + 1}`],
        methods: [`get${type}`, `set${type}`],
        testId: this.generateTestId(),
        deterministicIndex: i
      });
    }

    return entities.sort((a, b) => a.name.localeCompare(b.name));
  }

  generateSlices(queryNames = ['query1', 'query2']) {
    const slices = {};

    queryNames.forEach((name, index) => {
      const rows = this.generateRows(name, index + 1);
      slices[name] = {
        key: this.generateHash(`${name}-${index}`),
        type: 'select',
        head: ['subject', 'predicate', 'object'],
        rows: rows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
      };
    });

    return slices;
  }

  generateRows(queryName, count) {
    const rows = [];
    const baseURI = 'http://test.example.org';

    for (let i = 0; i < count; i++) {
      rows.push({
        subject: `${baseURI}/entity${i + 1}`,
        predicate: `${baseURI}/property${i + 1}`,
        object: `${baseURI}/value${i + 1}`
      });
    }

    return rows;
  }

  generateTestId() {
    return `test-${this.seed.substring(0, 8)}-${++this.counter}`;
  }

  generateHash(input) {
    // Simple deterministic hash based on seed and input
    let hash = 0;
    const str = `${this.seed}-${input}`;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }
}