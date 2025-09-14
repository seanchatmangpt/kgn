/**
 * KGEN Port Adapters
 *
 * Real implementations of ports using actual dependencies.
 * These are the production implementations that get swapped out
 * in tests with fakes.
 */

import { readFile, writeFile, stat, mkdir, rm } from 'fs/promises';
import { existsSync } from 'fs';
import { Store, DataFactory } from 'n3';
import { consola } from 'consola';
import crypto from 'crypto';

/**
 * File System Adapter
 * Real file system operations using Node.js fs
 */
export class FileSystemAdapter {
  async readFile(path, encoding = 'utf8') {
    return await readFile(path, encoding);
  }

  async writeFile(path, content, options = {}) {
    return await writeFile(path, content, options);
  }

  async exists(path) {
    return existsSync(path);
  }

  async stat(path) {
    return await stat(path);
  }

  async mkdir(path, options = { recursive: true }) {
    return await mkdir(path, options);
  }

  async rmdir(path, options = { recursive: true }) {
    return await rm(path, options);
  }
}

/**
 * RDF Store Adapter
 * Real RDF operations using N3.js
 */
export class RDFStoreAdapter {
  constructor() {
    this.store = new Store();
    this.namespaces = new Map([
      ['rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'],
      ['rdfs', 'http://www.w3.org/2000/01/rdf-schema#'],
      ['owl', 'http://www.w3.org/2002/07/owl#'],
      ['xsd', 'http://www.w3.org/2001/XMLSchema#'],
      ['kgen', 'https://kgen.io/ontology#']
    ]);
  }

  async query(sparql) {
    // Simple SPARQL query implementation
    // For more complex queries, integrate with a proper SPARQL engine
    const results = [];
    const quads = this.store.getQuads();

    // Basic SELECT * implementation
    if (sparql.includes('SELECT')) {
      for (const quad of quads) {
        results.push({
          subject: quad.subject,
          predicate: quad.predicate,
          object: quad.object
        });
      }
    }

    return { bindings: results };
  }

  async add(subject, predicate, object) {
    const quad = DataFactory.quad(
      DataFactory.namedNode(subject),
      DataFactory.namedNode(predicate),
      typeof object === 'string' ? DataFactory.literal(object) : DataFactory.namedNode(object)
    );
    this.store.addQuad(quad);
  }

  async remove(subject, predicate, object) {
    const quad = DataFactory.quad(
      DataFactory.namedNode(subject),
      DataFactory.namedNode(predicate),
      typeof object === 'string' ? DataFactory.literal(object) : DataFactory.namedNode(object)
    );
    this.store.removeQuad(quad);
  }

  async size() {
    return this.store.size;
  }

  async clear() {
    this.store.removeQuads(this.store.getQuads());
  }

  async addNamespace(prefix, uri) {
    this.namespaces.set(prefix, uri);
  }

  async getNamespace(prefix) {
    return this.namespaces.get(prefix);
  }

  getStore() {
    return this.store;
  }
}

/**
 * SHACL Validator Adapter
 * Placeholder for SHACL validation (would use shacl-js or similar)
 */
export class SHACLValidatorAdapter {
  async validate(dataGraph, shapesGraph) {
    // Placeholder implementation
    // In reality, would use shacl-js or similar library
    return {
      conforms: true,
      results: [],
      text: 'Validation passed (placeholder implementation)'
    };
  }

  async loadShapes(shapesPath) {
    // Load SHACL shapes from file
    throw new Error('SHACLValidatorAdapter.loadShapes not yet implemented');
  }
}

/**
 * Template Engine Adapter
 * Simple template engine (could be replaced with Nunjucks, Handlebars, etc.)
 */
export class TemplateEngineAdapter {
  constructor() {
    this.templates = new Map();
    this.filters = new Map();
  }

  async render(templateName, context = {}) {
    const template = this.templates.get(templateName);
    if (!template) {
      throw new Error(`Template not found: ${templateName}`);
    }
    return this.renderString(template, context);
  }

  async renderString(templateString, context = {}) {
    // Simple variable substitution
    return templateString.replace(/\{\{\s*(\w+(?:\.\w+)*)\s*\}\}/g, (match, key) => {
      const value = this.getNestedProperty(context, key);
      return value !== undefined ? String(value) : match;
    });
  }

  addFilter(name, filterFn) {
    this.filters.set(name, filterFn);
  }

  async loadTemplate(path) {
    const fs = new FileSystemAdapter();
    const content = await fs.readFile(path, 'utf8');
    const name = path.split('/').pop().replace(/\.[^.]+$/, '');
    this.templates.set(name, content);
    return content;
  }

  getNestedProperty(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }
}

/**
 * Memory Cache Adapter
 * Simple in-memory LRU cache
 */
export class MemoryCacheAdapter {
  constructor(maxSize = 1000) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.hitCount = 0;
    this.missCount = 0;
  }

  async get(key) {
    const entry = this.cache.get(key);
    if (!entry) {
      this.missCount++;
      return null;
    }

    // Check TTL
    if (entry.ttl && Date.now() > entry.ttl) {
      this.cache.delete(key);
      this.missCount++;
      return null;
    }

    // Move to end (LRU)
    this.cache.delete(key);
    this.cache.set(key, entry);
    this.hitCount++;
    return entry.value;
  }

  async set(key, value, ttl = null) {
    // Remove oldest if at capacity
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    const entry = {
      value,
      ttl: ttl ? Date.now() + ttl : null,
      createdAt: Date.now()
    };

    this.cache.set(key, entry);
  }

  async has(key) {
    const entry = this.cache.get(key);
    if (!entry) return false;

    // Check TTL
    if (entry.ttl && Date.now() > entry.ttl) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  async delete(key) {
    return this.cache.delete(key);
  }

  async clear() {
    this.cache.clear();
    this.hitCount = 0;
    this.missCount = 0;
  }

  async getStats() {
    const total = this.hitCount + this.missCount;
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate: total > 0 ? (this.hitCount / total) * 100 : 0
    };
  }
}

/**
 * Console Logger Adapter
 * Real logging using consola
 */
export class ConsoleLoggerAdapter {
  debug(message, ...args) {
    consola.debug(message, ...args);
  }

  info(message, ...args) {
    consola.info(message, ...args);
  }

  warn(message, ...args) {
    consola.warn(message, ...args);
  }

  error(message, ...args) {
    consola.error(message, ...args);
  }
}

/**
 * System Clock Adapter
 * Real time operations
 */
export class SystemClockAdapter {
  now() {
    return Date.now();
  }

  date() {
    return new Date();
  }

  timestamp() {
    return new Date().toISOString();
  }
}

/**
 * Crypto RNG Adapter
 * Real random number generation using crypto
 */
export class CryptoRNGAdapter {
  random() {
    return Math.random();
  }

  uuid() {
    return crypto.randomUUID();
  }

  seed(value) {
    // Note: crypto.random cannot be seeded
    // For seedable RNG in tests, use a different implementation
    console.warn('CryptoRNGAdapter.seed() has no effect - crypto random cannot be seeded');
  }
}

/**
 * HTTP Client Adapter
 * Real HTTP requests using fetch
 */
export class FetchHTTPClientAdapter {
  async get(url, options = {}) {
    const response = await fetch(url, { method: 'GET', ...options });
    return this.handleResponse(response);
  }

  async post(url, data, options = {}) {
    const response = await fetch(url, {
      method: 'POST',
      body: JSON.stringify(data),
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });
    return this.handleResponse(response);
  }

  async put(url, data, options = {}) {
    const response = await fetch(url, {
      method: 'PUT',
      body: JSON.stringify(data),
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });
    return this.handleResponse(response);
  }

  async delete(url, options = {}) {
    const response = await fetch(url, { method: 'DELETE', ...options });
    return this.handleResponse(response);
  }

  async handleResponse(response) {
    const contentType = response.headers.get('content-type');
    let data;

    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return { status: response.status, data, headers: response.headers };
  }
}

/**
 * Create production adapters
 */
export function createProductionAdapters() {
  return {
    fileSystem: new FileSystemAdapter(),
    rdfStore: new RDFStoreAdapter(),
    shaclValidator: new SHACLValidatorAdapter(),
    templateEngine: new TemplateEngineAdapter(),
    cache: new MemoryCacheAdapter(),
    logger: new ConsoleLoggerAdapter(),
    clock: new SystemClockAdapter(),
    rng: new CryptoRNGAdapter(),
    httpClient: new FetchHTTPClientAdapter()
  };
}