/**
 * KGEN RDF Engine Cache Manager
 *
 * Simple LRU cache wrapper using lru-cache library.
 * Provides caching for parsed RDF stores, query results, and hashes.
 */

import { LRUCache } from 'lru-cache';

/**
 * Cache manager with simple LRU eviction
 */
export class CacheManager {
  /**
   * @param {Object} options - Cache configuration
   * @param {number} [options.maxSize=500] - Maximum number of entries
   * @param {number} [options.ttl=300000] - Time-to-live in ms (default: 5 minutes)
   */
  constructor(options = {}) {
    this.cache = new LRUCache({
      max: options.maxSize || 500,
      ttl: options.ttl || 1000 * 60 * 5, // 5 minutes default
      allowStale: false
    });

    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0
    };
  }

  /**
   * Get value from cache
   * @param {string} key - Cache key
   * @returns {*} Cached value or undefined
   */
  get(key) {
    const value = this.cache.get(key);
    if (value !== undefined) {
      this.stats.hits++;
      return value;
    }
    this.stats.misses++;
    return undefined;
  }

  /**
   * Store value in cache
   * @param {string} key - Cache key
   * @param {*} value - Value to cache
   */
  set(key, value) {
    this.cache.set(key, value);
    this.stats.sets++;
  }

  /**
   * Check if key exists in cache
   * @param {string} key - Cache key
   * @returns {boolean}
   */
  has(key) {
    return this.cache.has(key);
  }

  /**
   * Delete key from cache
   * @param {string} key - Cache key
   * @returns {boolean} True if key was deleted
   */
  delete(key) {
    return this.cache.delete(key);
  }

  /**
   * Clear all cache entries
   */
  clear() {
    this.cache.clear();
    this.stats = { hits: 0, misses: 0, sets: 0 };
  }

  /**
   * Get cache hit rate
   * @returns {number} Hit rate between 0 and 1
   */
  getHitRate() {
    const total = this.stats.hits + this.stats.misses;
    return total > 0 ? this.stats.hits / total : 0;
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache stats
   */
  getStats() {
    const total = this.stats.hits + this.stats.misses;
    return {
      size: this.cache.size,
      maxSize: this.cache.max,
      totalHits: this.stats.hits,
      misses: this.stats.misses,
      sets: this.stats.sets,
      totalRequests: total,
      hitRate: this.getHitRate()
    };
  }
}
