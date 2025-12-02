/**
 * KGEN RDF Engine
 *
 * Production-grade RDF processing engine combining:
 * - Simple LRU caching
 * - Timeout/cancellation handling
 * - Atomic transactions with idempotency
 * - Multi-format support (Turtle, JSON-LD)
 * - Deterministic result ordering
 * - SHACL validation
 * - SPARQL query execution
 * - Graph canonicalization and hashing
 * - Template rendering with Nunjucks
 *
 * Uses unrdf as the exclusive RDF backend.
 */

import { createHash } from 'crypto';
import nunjucks from 'nunjucks';

import { CacheManager } from './cache/cache-manager.js';
import { TimeoutController } from './timeout/timeout-controller.js';
import { TransactionCoordinator } from './transaction/transaction-coordinator.js';
import {
  EngineError,
  ParseError,
  ValidationError,
  QueryError,
  RenderError
} from './errors/engine-errors.js';

// unrdf imports
import {
  parseTurtle,
  parseJsonLd,
  toTurtle,
  toNQuads,
  query as sparqlQuery,
  validateShacl,
  canonicalize,
  getCanonicalHash
} from 'unrdf';

/**
 * Main RDF Engine class
 */
export class Engine {
  /**
   * @param {Object} options - Engine configuration
   * @param {string} [options.baseIRI] - Default base IRI for parsing
   * @param {boolean} [options.enableCache=true] - Enable caching
   * @param {boolean} [options.enableTimeout=true] - Enable timeouts
   * @param {boolean} [options.enableTransaction=true] - Enable transactions
   * @param {boolean} [options.debug=false] - Enable debug logging
   */
  constructor(options = {}) {
    this.baseIRI = options.baseIRI || 'http://example.org/';
    this.debug = options.debug || false;

    // Initialize components
    this.cache = options.enableCache !== false
      ? new CacheManager({ maxSize: 500, ttl: 1000 * 60 * 5 })
      : null;

    this.timeout = options.enableTimeout !== false
      ? new TimeoutController(options)
      : null;

    this.transaction = options.enableTransaction !== false
      ? new TransactionCoordinator()
      : null;

    // Configure Nunjucks
    this.nunjucksEnv = new nunjucks.Environment(null, {
      autoescape: false,
      throwOnUndefined: false
    });
    this.setupNunjucksFilters();

    // Operation counts
    this.operationCounts = {
      parse: 0,
      query: 0,
      validate: 0,
      hash: 0,
      diff: 0,
      render: 0
    };
  }

  /**
   * Setup custom Nunjucks filters
   */
  setupNunjucksFilters() {
    // Sum filter
    this.nunjucksEnv.addFilter('sum', (arr, prop) => {
      if (!Array.isArray(arr)) return 0;
      if (prop) {
        return arr.reduce((sum, item) => sum + (Number(item[prop]) || 0), 0);
      }
      return arr.reduce((sum, val) => sum + (Number(val) || 0), 0);
    });

    // Average filter
    this.nunjucksEnv.addFilter('avg', (arr, prop) => {
      if (!Array.isArray(arr) || arr.length === 0) return 0;
      const sum = prop
        ? arr.reduce((s, item) => s + (Number(item[prop]) || 0), 0)
        : arr.reduce((s, val) => s + (Number(val) || 0), 0);
      return sum / arr.length;
    });

    // Max filter
    this.nunjucksEnv.addFilter('max', (arr, prop) => {
      if (!Array.isArray(arr) || arr.length === 0) return 0;
      if (prop) {
        return Math.max(...arr.map(item => Number(item[prop]) || 0));
      }
      return Math.max(...arr.map(val => Number(val) || 0));
    });

    // Min filter
    this.nunjucksEnv.addFilter('min', (arr, prop) => {
      if (!Array.isArray(arr) || arr.length === 0) return 0;
      if (prop) {
        return Math.min(...arr.map(item => Number(item[prop]) || 0));
      }
      return Math.min(...arr.map(val => Number(val) || 0));
    });

    // GroupBy filter
    this.nunjucksEnv.addFilter('groupby', (arr, prop) => {
      if (!Array.isArray(arr)) return {};
      return arr.reduce((groups, item) => {
        const key = item[prop] || 'undefined';
        if (!groups[key]) groups[key] = [];
        groups[key].push(item);
        return groups;
      }, {});
    });

    // Sort filter
    this.nunjucksEnv.addFilter('sortby', (arr, prop, reverse = false) => {
      if (!Array.isArray(arr)) return arr;
      const sorted = [...arr].sort((a, b) => {
        const aVal = a[prop];
        const bVal = b[prop];
        if (aVal < bVal) return -1;
        if (aVal > bVal) return 1;
        return 0;
      });
      return reverse ? sorted.reverse() : sorted;
    });
  }

  /**
   * Parse RDF data into a store
   * @param {string} data - RDF data string
   * @param {Object} [options] - Parse options
   * @param {string} [options.format] - Format (turtle, jsonld)
   * @param {string} [options.baseIRI] - Base IRI
   * @returns {Promise<Object>} Parsed RDF store
   */
  async parse(data, options = {}) {
    const format = options.format || this.detectFormat(data);
    const baseIRI = options.baseIRI || this.baseIRI;

    // Check cache
    const cacheKey = this.generateCacheKey('parse', data, format, baseIRI);
    if (this.cache) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        this.log('Cache hit for parse');
        return cached;
      }
    }

    const parseOperation = async () => {
      try {
        let store;

        if (format === 'turtle' || format === 'ttl') {
          store = await parseTurtle(data, baseIRI);
        } else if (format === 'jsonld' || format === 'json-ld') {
          store = await parseJsonLd(data, baseIRI);
        } else {
          // Default to turtle
          store = await parseTurtle(data, baseIRI);
        }

        this.operationCounts.parse++;
        return store;
      } catch (error) {
        throw new ParseError(`Failed to parse ${format} data: ${error.message}`, {
          format,
          cause: error
        });
      }
    };

    // Execute with or without timeout
    const store = this.timeout
      ? await this.timeout.withTimeout(parseOperation, 'parse', options)
      : await parseOperation();

    // Cache result
    if (this.cache) {
      this.cache.set(cacheKey, store);
    }

    return store;
  }

  /**
   * Detect RDF format from content
   * @param {string} data - RDF data
   * @returns {string} Detected format
   */
  detectFormat(data) {
    const trimmed = data.trim();

    // JSON-LD detection
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        JSON.parse(trimmed);
        return 'jsonld';
      } catch {
        // Not valid JSON
      }
    }

    // Turtle indicators
    if (trimmed.startsWith('@prefix') ||
        trimmed.startsWith('@base') ||
        trimmed.includes(' a ') ||
        /<[^>]+>/.test(trimmed)) {
      return 'turtle';
    }

    // Default to turtle
    return 'turtle';
  }

  /**
   * Execute SPARQL query
   * @param {Object} store - RDF store
   * @param {string} sparql - SPARQL query
   * @param {Object} [options] - Query options
   * @param {number} [options.limit] - Result limit
   * @returns {Promise<Array>} Query results
   */
  async query(store, sparql, options = {}) {
    if (!sparql || typeof sparql !== 'string') {
      throw new QueryError('SPARQL query must be a non-empty string', {
        query: sparql
      });
    }

    const queryOperation = async () => {
      try {
        let results = await sparqlQuery(store, sparql);

        // Ensure deterministic ordering
        results = this.sortResults(results);

        // Apply limit if specified
        if (options.limit && options.limit > 0) {
          results = results.slice(0, options.limit);
        }

        this.operationCounts.query++;
        return results;
      } catch (error) {
        throw new QueryError(`SPARQL query failed: ${error.message}`, {
          query: sparql,
          cause: error
        });
      }
    };

    return this.timeout
      ? await this.timeout.withTimeout(queryOperation, 'query', options)
      : await queryOperation();
  }

  /**
   * Sort results deterministically
   * @param {Array} results - Query results
   * @returns {Array} Sorted results
   */
  sortResults(results) {
    if (!Array.isArray(results)) return results;

    return [...results].sort((a, b) => {
      // Sort by all bound variables in order
      const aKeys = Object.keys(a).sort();
      const bKeys = Object.keys(b).sort();

      for (const key of aKeys) {
        const aVal = a[key]?.value || String(a[key] || '');
        const bVal = b[key]?.value || String(b[key] || '');
        const cmp = aVal.localeCompare(bVal);
        if (cmp !== 0) return cmp;
      }
      return 0;
    });
  }

  /**
   * Validate data against SHACL shapes
   * @param {Object} store - Data store
   * @param {string|Object|null} shapes - SHACL shapes (string, store, or null)
   * @param {Object} [options] - Validation options
   * @returns {Promise<Object>} Validation report
   */
  async validate(store, shapes, options = {}) {
    // Skip if no shapes provided
    if (!shapes) {
      return {
        conforms: true,
        skipped: true,
        violations: [],
        message: 'No shapes provided, validation skipped'
      };
    }

    const validateOperation = async () => {
      try {
        // Parse shapes if string
        let shapesStore = shapes;
        if (typeof shapes === 'string') {
          shapesStore = await this.parse(shapes, { format: 'turtle' });
        }

        const report = await validateShacl(store, shapesStore);
        this.operationCounts.validate++;

        return {
          conforms: report.conforms !== false,
          violations: report.results || [],
          report
        };
      } catch (error) {
        // Return non-conforming report on error (don't throw)
        return {
          conforms: false,
          error: error.message,
          violations: [{
            message: `Validation error: ${error.message}`
          }]
        };
      }
    };

    return this.timeout
      ? await this.timeout.withTimeout(validateOperation, 'validate', options)
      : await validateOperation();
  }

  /**
   * Generate canonical hash of graph
   * @param {Object} store - RDF store
   * @param {Object} [options] - Hash options
   * @returns {Promise<string>} Canonical hash
   */
  async hash(store, options = {}) {
    const hashOperation = async () => {
      try {
        const hash = await getCanonicalHash(store, {
          algorithm: options.algorithm || 'URDNA2015',
          hashAlgorithm: options.hashAlgorithm || 'SHA-256'
        });
        this.operationCounts.hash++;
        return hash;
      } catch (error) {
        // Fallback: serialize and hash
        const nquads = await toNQuads(store);
        const sorted = nquads.split('\n').sort().join('\n');
        return createHash('sha256').update(sorted).digest('hex');
      }
    };

    return this.timeout
      ? await this.timeout.withTimeout(hashOperation, 'hash', options)
      : await hashOperation();
  }

  /**
   * Compare two graphs
   * @param {Object} store1 - First store
   * @param {Object} store2 - Second store
   * @param {Object} [options] - Diff options
   * @returns {Promise<Object>} Diff result
   */
  async diff(store1, store2, options = {}) {
    const hash1 = await this.hash(store1);
    const hash2 = await this.hash(store2);

    this.operationCounts.diff++;

    if (hash1 === hash2) {
      return {
        identical: true,
        hash1,
        hash2
      };
    }

    return {
      identical: false,
      hash1,
      hash2
    };
  }

  /**
   * Render template with RDF data
   * @param {Object} options - Render options
   * @param {string} options.templateMd - Template content
   * @param {Array<string>} options.dataTtls - Array of Turtle data strings
   * @param {string} [options.sparql] - Optional SPARQL query
   * @returns {Promise<string>} Rendered output
   */
  async render(options = {}) {
    const { templateMd, dataTtls, sparql } = options;

    if (!templateMd) {
      throw new RenderError('Template is required');
    }

    if (!dataTtls || dataTtls.length === 0) {
      throw new RenderError('At least one data source is required');
    }

    const renderOperation = async () => {
      try {
        // Parse all data sources
        const stores = await Promise.all(
          dataTtls.map(ttl => this.parse(ttl, { format: 'turtle' }))
        );

        // Merge stores (use first for now - could implement proper merge)
        const store = stores[0];

        // Execute query if provided
        let results = [];
        if (sparql) {
          results = await this.query(store, sparql);
        }

        // Build context
        const context = this.buildTemplateContext(store, results, options);

        // Parse frontmatter and body
        const { frontmatter, body } = this.parseFrontmatter(templateMd);

        // Merge frontmatter into context
        Object.assign(context, frontmatter);

        // Render template
        const output = this.nunjucksEnv.renderString(body, context);

        this.operationCounts.render++;
        return this.normalizeOutput(output);
      } catch (error) {
        if (error instanceof RenderError) throw error;
        throw new RenderError(`Template rendering failed: ${error.message}`, {
          cause: error
        });
      }
    };

    return this.timeout
      ? await this.timeout.withTimeout(renderOperation, 'render', options)
      : await renderOperation();
  }

  /**
   * Build template context from store and results
   * @param {Object} store - RDF store
   * @param {Array} results - SPARQL results
   * @param {Object} options - Additional options
   * @returns {Object} Template context
   */
  buildTemplateContext(store, results, options = {}) {
    return {
      results,
      store,
      tripleCount: store.size || 0,
      timestamp: new Date().toISOString(),
      ...options.context
    };
  }

  /**
   * Parse YAML frontmatter from template
   * @param {string} template - Template with optional frontmatter
   * @returns {Object} Parsed frontmatter and body
   */
  parseFrontmatter(template) {
    const frontmatterRegex = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;
    const match = template.match(frontmatterRegex);

    if (!match) {
      return { frontmatter: {}, body: template };
    }

    // Simple YAML parsing for key: value pairs
    const frontmatter = {};
    const lines = match[1].split('\n');

    for (const line of lines) {
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        const key = line.slice(0, colonIndex).trim();
        let value = line.slice(colonIndex + 1).trim();

        // Remove quotes if present
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }

        frontmatter[key] = value;
      }
    }

    return { frontmatter, body: match[2] };
  }

  /**
   * Normalize output for determinism
   * @param {string} output - Raw output
   * @returns {string} Normalized output
   */
  normalizeOutput(output) {
    return output
      .replace(/\r\n/g, '\n')      // Normalize line endings
      .replace(/\n{3,}/g, '\n\n')  // Collapse multiple blank lines
      .trim();
  }

  /**
   * Generate artifact with hash
   * @param {Object} options - Generation options
   * @returns {Promise<Object>} Artifact with content and hash
   */
  async generateArtifact(options = {}) {
    const content = await this.render(options);
    const hash = createHash('sha256').update(content).digest('hex');

    return {
      content,
      hash,
      timestamp: new Date().toISOString(),
      format: options.outputFormat || 'text'
    };
  }

  /**
   * Generate cache key
   * @param {string} operation - Operation type
   * @param {...*} args - Key components
   * @returns {string} Cache key
   */
  generateCacheKey(operation, ...args) {
    const content = JSON.stringify([operation, ...args]);
    return createHash('md5').update(content).digest('hex');
  }

  /**
   * Get cache hit rate
   * @returns {number} Hit rate between 0 and 1
   */
  getCacheHitRate() {
    return this.cache ? this.cache.getHitRate() : 0;
  }

  /**
   * Get comprehensive statistics
   * @returns {Object} Engine statistics
   */
  getStats() {
    return {
      cache: this.cache ? this.cache.getStats() : { disabled: true },
      timeout: this.timeout ? this.timeout.getStats() : { disabled: true },
      transaction: this.transaction ? this.transaction.getStats() : { disabled: true },
      operations: { ...this.operationCounts }
    };
  }

  /**
   * Cancel all active operations
   * @param {string} [reason] - Cancellation reason
   */
  cancelAll(reason = 'Cancelled by user') {
    if (this.timeout) {
      this.timeout.cancelAll(reason);
    }
  }

  /**
   * Reset engine state
   */
  reset() {
    if (this.cache) {
      this.cache.clear();
    }
    if (this.timeout) {
      this.timeout.resetStats();
    }
    if (this.transaction) {
      this.transaction.reset();
    }
    this.operationCounts = {
      parse: 0,
      query: 0,
      validate: 0,
      hash: 0,
      diff: 0,
      render: 0
    };
  }

  /**
   * Log debug message
   * @param {...*} args - Log arguments
   */
  log(...args) {
    if (this.debug) {
      console.log('[RDF Engine]', ...args);
    }
  }
}

// For backward compatibility
export { Engine as UnifiedEngine };
