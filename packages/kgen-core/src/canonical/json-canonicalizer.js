/**
 * Stable JSON Stringify - Deterministic JSON Canonicalization
 *
 * Provides byte-identical JSON output through:
 * - Deterministic key ordering
 * - Stable number formatting
 * - Consistent string escaping
 * - Reproducible array ordering where applicable
 */

export class StableJSONStringify {
  constructor(options = {}) {
    this.options = {
      // Sort object keys deterministically
      sortKeys: true,
      // Preserve specific ordering for arrays marked as ordered
      preserveArrayOrder: true,
      // Space for formatting (0 for compact, 2 for readable)
      space: options.space || 0,
      // Custom sorting function
      keySorter: options.keySorter || this.defaultKeySorter.bind(this),
      // Number precision handling
      numberPrecision: options.numberPrecision || 'preserve',
      // Date formatting
      dateFormat: options.dateFormat || 'iso',
      ...options
    };
  }

  /**
   * Create canonical JSON string
   * @param {*} value - Value to stringify
   * @param {Function} replacer - Optional replacer function
   * @param {number|string} space - Optional spacing
   * @returns {string} Canonical JSON string
   */
  stringify(value, replacer, space) {
    const actualSpace = space !== undefined ? space : this.options.space;
    return this.canonicalStringify(value, replacer, actualSpace, new Set());
  }

  /**
   * Internal canonical stringify with circular reference detection
   */
  canonicalStringify(value, replacer, space, seen) {
    // Handle circular references
    if (value !== null && typeof value === 'object') {
      if (seen.has(value)) {
        throw new TypeError('Converting circular structure to JSON');
      }
      seen.add(value);
    }

    try {
      return this.internalStringify(value, replacer, space, seen, 0);
    } finally {
      if (value !== null && typeof value === 'object') {
        seen.delete(value);
      }
    }
  }

  /**
   * Internal stringify implementation
   */
  internalStringify(value, replacer, space, seen, depth) {
    // Apply replacer if provided
    if (typeof replacer === 'function') {
      value = replacer.call(this, '', value);
    }

    // Handle primitive types
    if (value === null) return 'null';
    if (value === undefined) return undefined;
    if (typeof value === 'boolean') return value.toString();
    if (typeof value === 'string') return this.escapeString(value);
    if (typeof value === 'number') return this.formatNumber(value);
    if (typeof value === 'bigint') return value.toString();

    // Handle Date objects
    if (value instanceof Date) {
      return this.formatDate(value);
    }

    // Handle arrays
    if (Array.isArray(value)) {
      return this.stringifyArray(value, replacer, space, seen, depth);
    }

    // Handle objects
    if (typeof value === 'object') {
      return this.stringifyObject(value, replacer, space, seen, depth);
    }

    // Handle functions and symbols (should be ignored in JSON)
    return undefined;
  }

  /**
   * Stringify array with optional sorting
   */
  stringifyArray(array, replacer, space, seen, depth) {
    const items = [];

    for (let i = 0; i < array.length; i++) {
      const item = this.internalStringify(array[i], replacer, space, seen, depth + 1);
      items.push(item === undefined ? 'null' : item);
    }

    // Sort array items if not marked as preserving order
    if (!this.shouldPreserveArrayOrder(array)) {
      items.sort();
    }

    return this.formatArrayString(items, space, depth);
  }

  /**
   * Stringify object with deterministic key ordering
   */
  stringifyObject(obj, replacer, space, seen, depth) {
    if (obj === null) return 'null';

    // Get object keys
    let keys = Object.keys(obj);

    // Apply replacer array if provided
    if (Array.isArray(replacer)) {
      keys = keys.filter(key => replacer.includes(key));
    }

    // Sort keys deterministically
    if (this.options.sortKeys) {
      keys.sort(this.options.keySorter);
    }

    const pairs = [];

    for (const key of keys) {
      const value = this.internalStringify(obj[key], replacer, space, seen, depth + 1);
      if (value !== undefined) {
        pairs.push(`${this.escapeString(key)}:${space ? ' ' : ''}${value}`);
      }
    }

    return this.formatObjectString(pairs, space, depth);
  }

  /**
   * Default key sorting function
   */
  defaultKeySorter(a, b) {
    // Sort numbers numerically, strings lexicographically
    const aNum = parseFloat(a);
    const bNum = parseFloat(b);

    if (!isNaN(aNum) && !isNaN(bNum)) {
      return aNum - bNum;
    }

    return a.localeCompare(b, 'en', {
      numeric: true,
      caseFirst: 'lower'
    });
  }

  /**
   * Escape string for JSON
   */
  escapeString(str) {
    // Use JSON.stringify to handle proper escaping
    return JSON.stringify(str);
  }

  /**
   * Format number consistently
   */
  formatNumber(num) {
    if (!isFinite(num)) {
      return 'null';
    }

    if (this.options.numberPrecision === 'preserve') {
      // Use default JSON number formatting
      return num.toString();
    } else if (typeof this.options.numberPrecision === 'number') {
      // Fixed decimal places
      return num.toFixed(this.options.numberPrecision);
    }

    return num.toString();
  }

  /**
   * Format Date consistently
   */
  formatDate(date) {
    if (this.options.dateFormat === 'iso') {
      return `"${date.toISOString()}"`;
    } else if (this.options.dateFormat === 'timestamp') {
      return date.getTime().toString();
    }

    return `"${date.toISOString()}"`;
  }

  /**
   * Check if array order should be preserved
   */
  shouldPreserveArrayOrder(array) {
    // By default, preserve array order unless explicitly disabled
    if (this.options.preserveArrayOrder === false) {
      return false;
    }

    // Check for explicit sorting marker
    if (array.__sortItems === true) {
      return false;
    }

    // Default to preserving order
    return true;
  }

  /**
   * Format array string with proper spacing
   */
  formatArrayString(items, space, depth) {
    if (items.length === 0) {
      return '[]';
    }

    if (!space) {
      return `[${items.join(',')}]`;
    }

    const indent = ' '.repeat(space * (depth + 1));
    const outdent = ' '.repeat(space * depth);
    const itemsFormatted = items.map(item => `${indent}${item}`).join(',\n');

    return `[\n${itemsFormatted}\n${outdent}]`;
  }

  /**
   * Format object string with proper spacing
   */
  formatObjectString(pairs, space, depth) {
    if (pairs.length === 0) {
      return '{}';
    }

    if (!space) {
      return `{${pairs.join(',')}}`;
    }

    const indent = ' '.repeat(space * (depth + 1));
    const outdent = ' '.repeat(space * depth);
    const pairsFormatted = pairs.map(pair => `${indent}${pair}`).join(',\n');

    return `{\n${pairsFormatted}\n${outdent}}`;
  }

  /**
   * Parse and re-stringify to ensure canonicalization
   */
  canonicalize(jsonString) {
    try {
      const parsed = JSON.parse(jsonString);
      return this.stringify(parsed);
    } catch (error) {
      throw new Error(`JSON canonicalization failed: ${error.message}`);
    }
  }

  /**
   * Compare two JSON values for canonical equality
   */
  equals(value1, value2) {
    try {
      const canonical1 = this.stringify(value1);
      const canonical2 = this.stringify(value2);
      return canonical1 === canonical2;
    } catch (error) {
      return false;
    }
  }

  /**
   * Calculate deterministic hash of JSON value
   */
  hash(value, algorithm = 'sha256') {
    const crypto = require('crypto');
    const canonical = this.stringify(value);
    return crypto.createHash(algorithm).update(canonical).digest('hex');
  }

  /**
   * Create a deep clone with canonical ordering
   */
  clone(value) {
    const canonical = this.stringify(value);
    return JSON.parse(canonical);
  }
}