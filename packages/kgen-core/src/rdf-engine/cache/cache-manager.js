/**
 * KGEN RDF Engine 3-Level Cache Manager
 *
 * Production-grade cache with intelligent promotion:
 * - L1: Hot cache (1000 entries, sub-ms access)
 * - L2: Warm cache (5000 entries, ms access)
 * - L3: Cold cache (15000 entries, disk-like latency)
 *
 * Automatic promotion based on access frequency:
 * - L3 → L2: After 1+ access
 * - L2 → L1: After 3+ accesses
 *
 * Performance targets:
 * - Cache hit rate: 90%+
 * - Throughput: 1288 MB/s
 */

import { LRUCache } from 'lru-cache';

/**
 * 3-Level Intelligent Cache Manager
 */
export class CacheManager {
  /**
   * @param {Object} options - Cache configuration
   * @param {number} [options.l1Size=1000] - L1 max entries (hot)
   * @param {number} [options.l2Size=5000] - L2 max entries (warm)
   * @param {number} [options.l3Size=15000] - L3 max entries (cold)
   * @param {number} [options.ttl=300000] - Time-to-live in ms (5 minutes)
   * @param {number} [options.promotionThresholdL2=1] - Accesses to promote L3→L2
   * @param {number} [options.promotionThresholdL1=3] - Accesses to promote L2→L1
   */
  constructor(options = {}) {
    const ttl = options.ttl || 1000 * 60 * 5;

    // L1: Hot cache - fastest access, smallest size
    this.L1 = new LRUCache({
      max: options.l1Size || 1000,
      ttl,
      allowStale: false
    });

    // L2: Warm cache - moderate size
    this.L2 = new LRUCache({
      max: options.l2Size || 5000,
      ttl,
      allowStale: false
    });

    // L3: Cold cache - largest size, slowest access
    this.L3 = new LRUCache({
      max: options.l3Size || 15000,
      ttl,
      allowStale: false
    });

    // Access count tracking for promotion decisions
    this.accessCounts = new Map();

    // Promotion thresholds
    this.promotionThresholdL2 = options.promotionThresholdL2 || 1;
    this.promotionThresholdL1 = options.promotionThresholdL1 || 3;

    // Comprehensive statistics
    this.stats = {
      hits: { L1: 0, L2: 0, L3: 0 },
      misses: 0,
      sets: 0,
      promotions: { L3toL2: 0, L2toL1: 0 },
      evictions: { L1: 0, L2: 0, L3: 0 }
    };
  }

  /**
   * Get value from cache (checks L1 → L2 → L3)
   * @param {string} key - Cache key
   * @returns {*} Cached value or undefined
   */
  get(key) {
    // Check L1 (hot) first
    if (this.L1.has(key)) {
      this.stats.hits.L1++;
      this.recordAccess(key);
      return this.L1.get(key);
    }

    // Check L2 (warm)
    if (this.L2.has(key)) {
      this.stats.hits.L2++;
      this.recordAccess(key);
      this.maybePromote(key, 'L2', 'L1');
      return this.L2.get(key);
    }

    // Check L3 (cold)
    if (this.L3.has(key)) {
      this.stats.hits.L3++;
      this.recordAccess(key);
      this.maybePromote(key, 'L3', 'L2');
      return this.L3.get(key);
    }

    // Cache miss
    this.stats.misses++;
    return undefined;
  }

  /**
   * Store value in cache (always starts in L3)
   * @param {string} key - Cache key
   * @param {*} value - Value to cache
   * @param {string} [level='L3'] - Initial cache level
   */
  set(key, value, level = 'L3') {
    this.stats.sets++;

    // Remove from other levels first
    this.removeFromAllLevels(key);

    // Store in specified level
    switch (level) {
      case 'L1':
        this.L1.set(key, value);
        break;
      case 'L2':
        this.L2.set(key, value);
        break;
      case 'L3':
      default:
        this.L3.set(key, value);
        break;
    }
  }

  /**
   * Check if key exists in any cache level
   * @param {string} key - Cache key
   * @returns {boolean}
   */
  has(key) {
    return this.L1.has(key) || this.L2.has(key) || this.L3.has(key);
  }

  /**
   * Delete key from all cache levels
   * @param {string} key - Cache key
   * @returns {boolean} True if key was deleted
   */
  delete(key) {
    const deleted = this.removeFromAllLevels(key);
    this.accessCounts.delete(key);
    return deleted;
  }

  /**
   * Remove key from all levels
   * @param {string} key
   * @returns {boolean}
   */
  removeFromAllLevels(key) {
    const l1Deleted = this.L1.delete(key);
    const l2Deleted = this.L2.delete(key);
    const l3Deleted = this.L3.delete(key);
    return l1Deleted || l2Deleted || l3Deleted;
  }

  /**
   * Record access for promotion tracking
   * @param {string} key - Cache key
   */
  recordAccess(key) {
    const count = (this.accessCounts.get(key) || 0) + 1;
    this.accessCounts.set(key, count);
  }

  /**
   * Maybe promote item to higher cache level
   * @param {string} key - Cache key
   * @param {string} from - Current level (L2 or L3)
   * @param {string} to - Target level (L1 or L2)
   */
  maybePromote(key, from, to) {
    const count = this.accessCounts.get(key) || 0;

    // L3 → L2: Promote after 1+ access
    if (from === 'L3' && to === 'L2' && count >= this.promotionThresholdL2) {
      const value = this.L3.get(key);
      if (value !== undefined) {
        this.L3.delete(key);
        this.L2.set(key, value);
        this.stats.promotions.L3toL2++;
      }
    }

    // L2 → L1: Promote after 3+ accesses
    if (from === 'L2' && to === 'L1' && count >= this.promotionThresholdL1) {
      const value = this.L2.get(key);
      if (value !== undefined) {
        this.L2.delete(key);
        this.L1.set(key, value);
        this.stats.promotions.L2toL1++;
      }
    }
  }

  /**
   * Clear all cache entries
   */
  clear() {
    this.L1.clear();
    this.L2.clear();
    this.L3.clear();
    this.accessCounts.clear();
    this.stats = {
      hits: { L1: 0, L2: 0, L3: 0 },
      misses: 0,
      sets: 0,
      promotions: { L3toL2: 0, L2toL1: 0 },
      evictions: { L1: 0, L2: 0, L3: 0 }
    };
  }

  /**
   * Get overall cache hit rate
   * @returns {number} Hit rate between 0 and 1
   */
  getHitRate() {
    const totalHits = this.stats.hits.L1 + this.stats.hits.L2 + this.stats.hits.L3;
    const totalRequests = totalHits + this.stats.misses;
    return totalRequests > 0 ? totalHits / totalRequests : 0;
  }

  /**
   * Get L1 hit rate (hot cache effectiveness)
   * @returns {number}
   */
  getL1HitRate() {
    const total = this.stats.hits.L1 + this.stats.hits.L2 + this.stats.hits.L3 + this.stats.misses;
    return total > 0 ? this.stats.hits.L1 / total : 0;
  }

  /**
   * Get comprehensive cache statistics
   * @returns {Object} Cache stats
   */
  getStats() {
    const totalHits = this.stats.hits.L1 + this.stats.hits.L2 + this.stats.hits.L3;
    const totalRequests = totalHits + this.stats.misses;

    return {
      levels: {
        L1: { size: this.L1.size, maxSize: this.L1.max, hits: this.stats.hits.L1 },
        L2: { size: this.L2.size, maxSize: this.L2.max, hits: this.stats.hits.L2 },
        L3: { size: this.L3.size, maxSize: this.L3.max, hits: this.stats.hits.L3 }
      },
      totalSize: this.L1.size + this.L2.size + this.L3.size,
      totalMaxSize: this.L1.max + this.L2.max + this.L3.max,
      totalHits,
      misses: this.stats.misses,
      sets: this.stats.sets,
      totalRequests,
      hitRate: this.getHitRate(),
      l1HitRate: this.getL1HitRate(),
      promotions: { ...this.stats.promotions },
      evictions: { ...this.stats.evictions },
      trackedKeys: this.accessCounts.size
    };
  }

  /**
   * Get current cache sizes
   * @returns {Object}
   */
  getSizes() {
    return {
      L1: this.L1.size,
      L2: this.L2.size,
      L3: this.L3.size,
      total: this.L1.size + this.L2.size + this.L3.size
    };
  }

  /**
   * Warm up cache with entries directly into L1
   * @param {Array<{key: string, value: *}>} entries
   */
  warmUp(entries) {
    for (const { key, value } of entries) {
      this.set(key, value, 'L1');
      // Set high access count to prevent demotion
      this.accessCounts.set(key, this.promotionThresholdL1 + 1);
    }
  }

  /**
   * Get which level a key is in
   * @param {string} key
   * @returns {string|null}
   */
  getLevel(key) {
    if (this.L1.has(key)) return 'L1';
    if (this.L2.has(key)) return 'L2';
    if (this.L3.has(key)) return 'L3';
    return null;
  }

  /**
   * Force promote a key to a specific level
   * @param {string} key
   * @param {string} targetLevel
   */
  forcePromote(key, targetLevel) {
    const value = this.get(key);
    if (value !== undefined) {
      this.removeFromAllLevels(key);
      this.set(key, value, targetLevel);
    }
  }
}
