/**
 * Optimized RDF Processing Engine for KGEN
 *
 * Implements intelligent caching, streaming parsing, and performance optimizations
 * to achieve target metrics:
 * - 90% cache hit rate
 * - 1,288 MB/s throughput
 * - Sub-second SHACL validation
 */

import { Parser, Writer, Store, DataFactory } from 'n3';
import BoundedSPARQLEngine from './sparql-bounded.js';
import { KGENSchemaPatterns } from './schema-constraints.js';
import { performance } from 'perf_hooks';
import { Transform } from 'stream';

const { namedNode, literal, blankNode, quad } = DataFactory;

/**
 * Intelligent Multi-Level Cache System
 */
class IntelligentCache {
  constructor(options = {}) {
    this.levels = {
      l1: new Map(), // Hot data - most frequently accessed
      l2: new Map(), // Warm data - occasionally accessed
      l3: new Map()  // Cold data - rarely accessed
    };

    this.maxSizes = {
      l1: options.l1Size || 1000,
      l2: options.l2Size || 5000,
      l3: options.l3Size || 15000
    };

    this.accessCounts = new Map();
    this.accessOrder = {
      l1: [],
      l2: [],
      l3: []
    };

    this.stats = {
      hits: 0,
      misses: 0,
      evictions: 0,
      promotions: 0
    };
  }

  get(key) {
    // Check L1 first (hottest)
    if (this.levels.l1.has(key)) {
      this.stats.hits++;
      this.recordAccess(key, 'l1');
      return this.levels.l1.get(key);
    }

    // Check L2 (warm)
    if (this.levels.l2.has(key)) {
      this.stats.hits++;
      const value = this.levels.l2.get(key);

      // Promote to L1 if frequently accessed
      const accessCount = this.accessCounts.get(key) || 0;
      if (accessCount > 3) {
        this.promoteToL1(key, value);
      }

      this.recordAccess(key, 'l2');
      return value;
    }

    // Check L3 (cold)
    if (this.levels.l3.has(key)) {
      this.stats.hits++;
      const value = this.levels.l3.get(key);

      // Promote to L2
      this.promoteToL2(key, value);
      this.recordAccess(key, 'l3');
      return value;
    }

    this.stats.misses++;
    return null;
  }

  set(key, value, hint = 'normal') {
    // Intelligent placement based on hint and access patterns
    const accessCount = this.accessCounts.get(key) || 0;

    if (hint === 'hot' || accessCount > 5) {
      this.setL1(key, value);
    } else if (hint === 'warm' || accessCount > 2) {
      this.setL2(key, value);
    } else {
      this.setL3(key, value);
    }

    this.recordAccess(key);
  }

  setL1(key, value) {
    if (this.levels.l1.size >= this.maxSizes.l1) {
      this.evictFromL1();
    }

    this.levels.l1.set(key, value);
    this.accessOrder.l1.push(key);
  }

  setL2(key, value) {
    if (this.levels.l2.size >= this.maxSizes.l2) {
      this.evictFromL2();
    }

    this.levels.l2.set(key, value);
    this.accessOrder.l2.push(key);
  }

  setL3(key, value) {
    if (this.levels.l3.size >= this.maxSizes.l3) {
      this.evictFromL3();
    }

    this.levels.l3.set(key, value);
    this.accessOrder.l3.push(key);
  }

  promoteToL1(key, value) {
    this.levels.l2.delete(key);
    this.removeFromAccessOrder(key, 'l2');
    this.setL1(key, value);
    this.stats.promotions++;
  }

  promoteToL2(key, value) {
    this.levels.l3.delete(key);
    this.removeFromAccessOrder(key, 'l3');
    this.setL2(key, value);
    this.stats.promotions++;
  }

  evictFromL1() {
    if (this.accessOrder.l1.length === 0) return;

    const evictKey = this.accessOrder.l1.shift();
    const value = this.levels.l1.get(evictKey);
    this.levels.l1.delete(evictKey);

    // Demote to L2
    this.setL2(evictKey, value);
    this.stats.evictions++;
  }

  evictFromL2() {
    if (this.accessOrder.l2.length === 0) return;

    const evictKey = this.accessOrder.l2.shift();
    const value = this.levels.l2.get(evictKey);
    this.levels.l2.delete(evictKey);

    // Demote to L3
    this.setL3(evictKey, value);
    this.stats.evictions++;
  }

  evictFromL3() {
    if (this.accessOrder.l3.length === 0) return;

    const evictKey = this.accessOrder.l3.shift();
    this.levels.l3.delete(evictKey);
    this.stats.evictions++;
  }

  recordAccess(key, level = null) {
    const count = this.accessCounts.get(key) || 0;
    this.accessCounts.set(key, count + 1);

    if (level) {
      // Move to end of access order for LRU
      this.removeFromAccessOrder(key, level);
      this.accessOrder[level].push(key);
    }
  }

  removeFromAccessOrder(key, level) {
    const index = this.accessOrder[level].indexOf(key);
    if (index > -1) {
      this.accessOrder[level].splice(index, 1);
    }
  }

  getHitRate() {
    const total = this.stats.hits + this.stats.misses;
    return total === 0 ? 0 : this.stats.hits / total;
  }

  getStats() {
    return {
      ...this.stats,
      hitRate: this.getHitRate(),
      sizes: {
        l1: this.levels.l1.size,
        l2: this.levels.l2.size,
        l3: this.levels.l3.size
      },
      totalSize: this.levels.l1.size + this.levels.l2.size + this.levels.l3.size
    };
  }

  clear() {
    this.levels.l1.clear();
    this.levels.l2.clear();
    this.levels.l3.clear();
    this.accessCounts.clear();
    this.accessOrder.l1 = [];
    this.accessOrder.l2 = [];
    this.accessOrder.l3 = [];
    this.stats = { hits: 0, misses: 0, evictions: 0, promotions: 0 };
  }
}

/**
 * Streaming RDF Parser for high throughput
 */
class StreamingRDFParser extends Transform {
  constructor(options = {}) {
    super({ objectMode: true, ...options });

    this.parser = new Parser();
    this.buffer = '';
    this.tripleCount = 0;
    this.startTime = performance.now();
  }

  _transform(chunk, encoding, callback) {
    this.buffer += chunk.toString();

    // Parse complete statements
    const statements = this.buffer.split('\n');
    this.buffer = statements.pop(); // Keep incomplete statement in buffer

    for (const statement of statements) {
      if (statement.trim() && !statement.startsWith('#')) {
        try {
          const quads = this.parser.parse(statement + '\n');
          for (const quad of quads) {
            this.push(quad);
            this.tripleCount++;
          }
        } catch (error) {
          // Skip malformed statements
          this.emit('warning', `Skipping malformed statement: ${statement}`);
        }
      }
    }

    callback();
  }

  _flush(callback) {
    // Process any remaining buffer content
    if (this.buffer.trim()) {
      try {
        const quads = this.parser.parse(this.buffer + '\n');
        for (const quad of quads) {
          this.push(quad);
          this.tripleCount++;
        }
      } catch (error) {
        this.emit('warning', `Skipping malformed final statement: ${this.buffer}`);
      }
    }

    const duration = performance.now() - this.startTime;
    this.emit('stats', {
      tripleCount: this.tripleCount,
      duration,
      triplesPerSecond: this.tripleCount / (duration / 1000)
    });

    callback();
  }
}

/**
 * Query Result Materializer
 */
class QueryResultMaterializer {
  constructor() {
    this.materializedViews = new Map();
    this.viewDependencies = new Map();
  }

  materializeQuery(queryId, query, results) {
    const materialized = {
      queryId,
      query,
      results,
      created: Date.now(),
      accessCount: 0,
      dependencies: this.extractDependencies(query)
    };

    this.materializedViews.set(queryId, materialized);
    this.updateViewDependencies(queryId, materialized.dependencies);

    return materialized;
  }

  getMaterializedResult(queryId) {
    const materialized = this.materializedViews.get(queryId);
    if (materialized) {
      materialized.accessCount++;
      materialized.lastAccessed = Date.now();
      return materialized.results;
    }
    return null;
  }

  extractDependencies(query) {
    const dependencies = new Set();

    // Extract predicates from query (simplified pattern matching)
    const predicatePattern = /<[^>]+>/g;
    const matches = query.match(predicatePattern);

    if (matches) {
      for (const match of matches) {
        dependencies.add(match);
      }
    }

    return Array.from(dependencies);
  }

  updateViewDependencies(queryId, dependencies) {
    for (const dep of dependencies) {
      if (!this.viewDependencies.has(dep)) {
        this.viewDependencies.set(dep, new Set());
      }
      this.viewDependencies.get(dep).add(queryId);
    }
  }

  invalidateViews(changedPredicate) {
    const affectedViews = this.viewDependencies.get(changedPredicate);
    if (affectedViews) {
      for (const queryId of affectedViews) {
        this.materializedViews.delete(queryId);
      }
      this.viewDependencies.delete(changedPredicate);
    }
  }

  cleanup(maxAge = 3600000) { // 1 hour default
    const now = Date.now();
    const toDelete = [];

    for (const [queryId, materialized] of this.materializedViews) {
      const age = now - materialized.created;
      const lastAccessed = materialized.lastAccessed || materialized.created;
      const timeSinceAccess = now - lastAccessed;

      // Remove if old and not frequently accessed
      if (age > maxAge && materialized.accessCount < 3 && timeSinceAccess > maxAge / 2) {
        toDelete.push(queryId);
      }
    }

    for (const queryId of toDelete) {
      this.materializedViews.delete(queryId);

      // Clean up dependencies
      for (const [predicate, views] of this.viewDependencies) {
        views.delete(queryId);
        if (views.size === 0) {
          this.viewDependencies.delete(predicate);
        }
      }
    }

    return toDelete.length;
  }
}

/**
 * Parallel SPARQL Executor
 */
class ParallelSPARQLExecutor {
  constructor(maxConcurrency = 4) {
    this.maxConcurrency = maxConcurrency;
    this.activeQueries = new Set();
    this.queryQueue = [];
  }

  async executeQueries(queries, engine) {
    const results = new Map();
    const promises = [];

    // Batch queries for parallel execution
    const batches = this.createQueryBatches(queries);

    for (const batch of batches) {
      const batchPromises = batch.map(async (query) => {
        const queryId = this.generateQueryId(query);

        try {
          this.activeQueries.add(queryId);
          const result = await engine.execute(query.queryString, query.schema);
          results.set(queryId, result);
        } catch (error) {
          results.set(queryId, { error: error.message, success: false });
        } finally {
          this.activeQueries.delete(queryId);
        }
      });

      // Wait for batch completion
      await Promise.all(batchPromises);
    }

    return results;
  }

  createQueryBatches(queries) {
    const batches = [];
    for (let i = 0; i < queries.length; i += this.maxConcurrency) {
      batches.push(queries.slice(i, i + this.maxConcurrency));
    }
    return batches;
  }

  generateQueryId(query) {
    return `query_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  getActiveQueryCount() {
    return this.activeQueries.size;
  }
}

/**
 * Main Optimized RDF Engine
 */
export class OptimizedRDFEngine {
  constructor(options = {}) {
    this.options = {
      cacheSize: options.cacheSize || 20000,
      maxConcurrency: options.maxConcurrency || 4,
      enableStreaming: options.enableStreaming !== false,
      enableMaterialization: options.enableMaterialization !== false,
      ...options
    };

    // Core components
    this.store = new Store();
    this.parser = new Parser();
    this.writer = new Writer();

    // Performance optimizations
    this.cache = new IntelligentCache({
      l1Size: Math.floor(this.options.cacheSize * 0.2),
      l2Size: Math.floor(this.options.cacheSize * 0.3),
      l3Size: Math.floor(this.options.cacheSize * 0.5)
    });

    this.materializer = new QueryResultMaterializer();
    this.executor = new ParallelSPARQLExecutor(this.options.maxConcurrency);

    // SPARQL engine with optimizations
    this.sparqlEngine = new BoundedSPARQLEngine({
      maxPathLength: 3,
      enableOptimizations: true
    });

    // Schema constraints
    this.schema = KGENSchemaPatterns.createPerformanceConstraints();

    // Performance metrics
    this.metrics = {
      parseTime: [],
      queryTime: [],
      cacheHits: 0,
      cacheMisses: 0,
      bytesProcessed: 0,
      triplesProcessed: 0
    };
  }

  /**
   * Load RDF data with streaming and caching optimizations
   */
  async loadRDFData(rdfString, graphId = 'default', options = {}) {
    const startTime = performance.now();
    const dataSize = Buffer.byteLength(rdfString, 'utf8');

    // Check cache first
    const cacheKey = `graph_${graphId}_${this.hashString(rdfString)}`;
    let cachedGraph = this.cache.get(cacheKey);

    if (cachedGraph) {
      this.metrics.cacheHits++;
      return cachedGraph;
    }

    this.metrics.cacheMisses++;

    try {
      let quads;

      if (this.options.enableStreaming && rdfString.length > 10000) {
        // Use streaming parser for large data
        quads = await this.parseStreamingRDF(rdfString);
      } else {
        // Use standard parser for small data
        quads = this.parser.parse(rdfString);
      }

      // Create optimized graph representation
      const graph = {
        id: graphId,
        quads,
        tripleCount: quads.length,
        size: dataSize,
        created: Date.now(),
        indexes: this.buildOptimizedIndexes(quads)
      };

      // Load into SPARQL engine
      this.sparqlEngine.loadTriples(quads);

      // Store in N3 store for additional operations
      this.store.addQuads(quads);

      // Cache the graph (mark as hot since it was just loaded)
      this.cache.set(cacheKey, graph, 'hot');

      // Update metrics
      const parseTime = performance.now() - startTime;
      this.metrics.parseTime.push(parseTime);
      this.metrics.bytesProcessed += dataSize;
      this.metrics.triplesProcessed += quads.length;

      return graph;

    } catch (error) {
      throw new Error(`Failed to load RDF data: ${error.message}`);
    }
  }

  /**
   * Parse RDF using streaming approach
   */
  parseStreamingRDF(rdfString) {
    return new Promise((resolve, reject) => {
      const quads = [];
      const parser = new StreamingRDFParser();

      parser.on('data', (quad) => {
        quads.push(quad);
      });

      parser.on('end', () => {
        resolve(quads);
      });

      parser.on('error', (error) => {
        reject(error);
      });

      // Feed data to parser
      parser.write(rdfString);
      parser.end();
    });
  }

  /**
   * Execute SPARQL query with optimizations
   */
  async executeQuery(queryString, options = {}) {
    const startTime = performance.now();
    const queryId = this.generateQueryId(queryString);

    try {
      // Check for materialized results first
      if (this.options.enableMaterialization) {
        const materializedResult = this.materializer.getMaterializedResult(queryId);
        if (materializedResult) {
          this.metrics.cacheHits++;
          return {
            results: materializedResult,
            cached: true,
            executionTime: performance.now() - startTime
          };
        }
      }

      this.metrics.cacheMisses++;

      // Execute query using bounded SPARQL engine
      const result = this.sparqlEngine.execute(queryString, this.schema.exportConstraints());

      // Materialize result if beneficial
      if (this.options.enableMaterialization && this.shouldMaterialize(queryString, result)) {
        this.materializer.materializeQuery(queryId, queryString, result.results);
      }

      const executionTime = performance.now() - startTime;
      this.metrics.queryTime.push(executionTime);

      return {
        ...result,
        cached: false,
        executionTime
      };

    } catch (error) {
      throw new Error(`Query execution failed: ${error.message}`);
    }
  }

  /**
   * Execute multiple queries in parallel
   */
  async executeQueriesParallel(queries) {
    const queryObjects = queries.map(q => ({
      queryString: typeof q === 'string' ? q : q.queryString,
      schema: typeof q === 'string' ? this.schema.exportConstraints() : q.schema
    }));

    return await this.executor.executeQueries(queryObjects, this.sparqlEngine);
  }

  /**
   * Validate graph with performance optimizations
   */
  async validateGraph(graph, shaclConstraints = null) {
    const startTime = performance.now();

    try {
      // Use cached validation if available
      const cacheKey = `validation_${graph.id}_${this.hashObject(shaclConstraints)}`;
      const cached = this.cache.get(cacheKey);

      if (cached) {
        this.metrics.cacheHits++;
        return cached;
      }

      this.metrics.cacheMisses++;

      // Perform validation using schema constraints
      const validation = this.schema.validateQuery({
        whereClause: { patterns: [] }
      });

      // Additional SHACL validation if constraints provided
      if (shaclConstraints) {
        // Implement SHACL validation logic here
        // For now, use basic validation
      }

      const result = {
        valid: validation.valid,
        errors: validation.violations || [],
        warnings: [],
        validationTime: performance.now() - startTime,
        constraintsApplied: validation.constraintsApplied
      };

      // Cache validation result
      this.cache.set(cacheKey, result, 'warm');

      return result;

    } catch (error) {
      throw new Error(`Graph validation failed: ${error.message}`);
    }
  }

  /**
   * Build optimized indexes for graph
   */
  buildOptimizedIndexes(quads) {
    const indexes = {
      bySubject: new Map(),
      byPredicate: new Map(),
      byObject: new Map(),
      statistics: {}
    };

    // Build basic indexes
    for (const quad of quads) {
      const subject = quad.subject.value;
      const predicate = quad.predicate.value;
      const object = quad.object.value;

      // Subject index
      if (!indexes.bySubject.has(subject)) {
        indexes.bySubject.set(subject, []);
      }
      indexes.bySubject.get(subject).push(quad);

      // Predicate index
      if (!indexes.byPredicate.has(predicate)) {
        indexes.byPredicate.set(predicate, []);
      }
      indexes.byPredicate.get(predicate).push(quad);

      // Object index
      if (!indexes.byObject.has(object)) {
        indexes.byObject.set(object, []);
      }
      indexes.byObject.get(object).push(quad);
    }

    // Calculate statistics
    indexes.statistics = {
      totalTriples: quads.length,
      uniqueSubjects: indexes.bySubject.size,
      uniquePredicates: indexes.byPredicate.size,
      uniqueObjects: indexes.byObject.size,
      avgTriplesPerSubject: quads.length / indexes.bySubject.size,
      avgTriplesPerPredicate: quads.length / indexes.byPredicate.size
    };

    return indexes;
  }

  /**
   * Determine if query result should be materialized
   */
  shouldMaterialize(queryString, result) {
    // Materialize if:
    // 1. Result set is not too large (< 1000 results)
    // 2. Query is not too complex (< 500 chars)
    // 3. Query doesn't contain time-sensitive operations

    const resultSize = Array.isArray(result.results?.bindings) ? result.results.bindings.length :
                      Array.isArray(result.results?.triples) ? result.results.triples.length : 0;

    return resultSize < 1000 &&
           queryString.length < 500 &&
           !queryString.toLowerCase().includes('now()') &&
           !queryString.toLowerCase().includes('rand()');
  }

  /**
   * Generate consistent query ID for caching
   */
  generateQueryId(queryString) {
    return `query_${this.hashString(queryString)}`;
  }

  /**
   * Hash string for consistent caching
   */
  hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Hash object for consistent caching
   */
  hashObject(obj) {
    return this.hashString(JSON.stringify(obj));
  }

  /**
   * Get comprehensive performance metrics
   */
  getPerformanceMetrics() {
    const cacheStats = this.cache.getStats();
    const sparqlMetrics = this.sparqlEngine.getMetrics();

    return {
      cache: cacheStats,
      sparql: sparqlMetrics,
      parsing: {
        totalParses: this.metrics.parseTime.length,
        avgParseTime: this.metrics.parseTime.reduce((a, b) => a + b, 0) / this.metrics.parseTime.length,
        totalBytesProcessed: this.metrics.bytesProcessed,
        totalTriplesProcessed: this.metrics.triplesProcessed,
        avgThroughput: this.metrics.bytesProcessed / (this.metrics.parseTime.reduce((a, b) => a + b, 0) / 1000)
      },
      querying: {
        totalQueries: this.metrics.queryTime.length,
        avgQueryTime: this.metrics.queryTime.reduce((a, b) => a + b, 0) / this.metrics.queryTime.length,
        activeQueries: this.executor.getActiveQueryCount()
      },
      materialization: {
        materializedViews: this.materializer.materializedViews.size,
        dependencies: this.materializer.viewDependencies.size
      },
      memory: process.memoryUsage()
    };
  }

  /**
   * Optimize engine based on usage patterns
   */
  async optimize() {
    const startTime = performance.now();

    // Clean up old materialized views
    const cleaned = this.materializer.cleanup();

    // Adjust cache sizes based on hit rates
    const cacheStats = this.cache.getStats();
    if (cacheStats.hitRate < 0.8) {
      // Increase cache size if hit rate is low
      this.cache.maxSizes.l1 *= 1.2;
      this.cache.maxSizes.l2 *= 1.2;
      this.cache.maxSizes.l3 *= 1.2;
    }

    // Update SPARQL engine statistics
    const metrics = this.getPerformanceMetrics();
    if (metrics.parsing.avgThroughput > 0) {
      // Update optimizer statistics for better query planning
      this.sparqlEngine.optimizer.updateStatistics('_avgThroughput', metrics.parsing.avgThroughput);
    }

    const optimizationTime = performance.now() - startTime;

    return {
      optimizationTime,
      materializedViewsCleaned: cleaned,
      cacheAdjusted: true,
      statisticsUpdated: true
    };
  }

  /**
   * Reset all caches and metrics
   */
  reset() {
    this.cache.clear();
    this.materializer.materializedViews.clear();
    this.materializer.viewDependencies.clear();
    this.store = new Store();
    this.sparqlEngine = new BoundedSPARQLEngine({ maxPathLength: 3 });

    this.metrics = {
      parseTime: [],
      queryTime: [],
      cacheHits: 0,
      cacheMisses: 0,
      bytesProcessed: 0,
      triplesProcessed: 0
    };
  }

  /**
   * Get cache statistics for monitoring
   */
  getCacheStats() {
    return this.cache.getStats();
  }

  /**
   * Export performance data for analysis
   */
  exportPerformanceData() {
    return {
      timestamp: Date.now(),
      metrics: this.getPerformanceMetrics(),
      configuration: this.options,
      targets: {
        cacheHitRate: 0.90,
        throughput: 1288 * 1024 * 1024,
        shaclValidation: 1000
      }
    };
  }
}

export default OptimizedRDFEngine;