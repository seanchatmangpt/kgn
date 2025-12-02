/**
 * CanonAdapter - Canonical Formatting Adapter
 * 
 * Implements CanonPort interface for canonical formatting of JSON and Turtle.
 * Provides deterministic, stable formatting for content reproducibility.
 */

export class CanonAdapter {
  constructor(options = {}) {
    this.options = {
      jsonSortKeys: options.jsonSortKeys !== false,
      jsonIndent: options.jsonIndent || 2,
      jsonStableArrays: options.jsonStableArrays !== false,
      turtlePrefixes: options.turtlePrefixes || {
        rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
        rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
        owl: 'http://www.w3.org/2002/07/owl#',
        xsd: 'http://www.w3.org/2001/XMLSchema#'
      },
      ...options
    }
  }

  /**
   * Canonicalize JSON object according to RFC8785-like stable formatting
   * @param {any} obj - Object to canonicalize
   * @returns {string} Canonical JSON string
   */
  json(obj) {
    if (obj === null) {
      return 'null'
    }
    
    if (obj === undefined) {
      return 'null' // JSON doesn't support undefined
    }
    
    if (typeof obj === 'boolean' || typeof obj === 'number') {
      return JSON.stringify(obj)
    }
    
    if (typeof obj === 'string') {
      return JSON.stringify(obj)
    }
    
    if (Array.isArray(obj)) {
      return this._canonicalizeArray(obj)
    }
    
    if (typeof obj === 'object') {
      return this._canonicalizeObject(obj)
    }
    
    // Fallback for other types
    return JSON.stringify(obj)
  }

  /**
   * Canonicalize Turtle content using URDNA2015 algorithm
   * @param {string} ttl - Turtle content to canonicalize
   * @returns {Promise<string>} Canonical N-Quads string (URDNA2015)
   */
  async turtle(ttl) {
    if (!ttl || typeof ttl !== 'string') {
      throw new Error('Invalid Turtle content provided')
    }

    try {
      // CRITICAL FIX: Use proper URDNA2015 canonicalization via unrdf
      const { parseTurtle, canonicalize } = await import('@kgen/core/rdf/unrdf-wrapper');

      // Parse Turtle to RDF store
      const store = await parseTurtle(ttl, 'http://example.org/');

      // Get canonical N-Quads using URDNA2015 algorithm
      const canonicalNQuads = await canonicalize(store, {
        algorithm: 'URDNA2015',
        produceGeneralizedRdf: false
      });

      return canonicalNQuads;
    } catch (error) {
      throw new Error(`Failed to canonicalize Turtle: ${error.message}`)
    }
  }

  /**
   * Canonicalize array with stable ordering
   * @private
   */
  _canonicalizeArray(arr) {
    const canonicalItems = arr.map(item => this.json(item))
    
    if (this.options.jsonStableArrays) {
      // Sort arrays for deterministic output
      canonicalItems.sort()
    }
    
    return '[' + canonicalItems.join(',') + ']'
  }

  /**
   * Canonicalize object with sorted keys
   * @private
   */
  _canonicalizeObject(obj) {
    const keys = Object.keys(obj)
    
    if (this.options.jsonSortKeys) {
      keys.sort()
    }
    
    const pairs = keys
      .filter(key => obj[key] !== undefined) // Skip undefined values
      .map(key => {
        const canonicalKey = JSON.stringify(key)
        const canonicalValue = this.json(obj[key])
        return `${canonicalKey}:${canonicalValue}`
      })
    
    return '{' + pairs.join(',') + '}'
  }

  /**
   * Normalize Turtle content for consistency
   * @private
   */
  _normalizeTurtle(ttl) {
    // Basic Turtle normalization
    const lines = ttl.split('\n')
    const normalizedLines = []
    
    // Add standard prefixes first
    const prefixLines = []
    const contentLines = []
    
    for (const line of lines) {
      const trimmed = line.trim()
      
      if (trimmed.startsWith('@prefix')) {
        prefixLines.push(trimmed)
      } else if (trimmed.length > 0 && !trimmed.startsWith('#')) {
        contentLines.push(trimmed)
      }
    }
    
    // Sort prefixes for deterministic output
    prefixLines.sort()
    
    // Add standard prefixes if not present
    const existingPrefixes = new Set()
    prefixLines.forEach(line => {
      const match = line.match(/@prefix\s+(\w+):/)
      if (match) {
        existingPrefixes.add(match[1])
      }
    })
    
    // Add missing standard prefixes
    for (const [prefix, uri] of Object.entries(this.options.turtlePrefixes)) {
      if (!existingPrefixes.has(prefix)) {
        prefixLines.unshift(`@prefix ${prefix}: <${uri}> .`)
      }
    }
    
    // Combine normalized content
    normalizedLines.push(...prefixLines)
    
    if (prefixLines.length > 0 && contentLines.length > 0) {
      normalizedLines.push('') // Empty line separator
    }
    
    normalizedLines.push(...contentLines)
    
    return normalizedLines.join('\n')
  }

  /**
   * Deep clone object for safe manipulation
   * @private
   */
  _deepClone(obj) {
    if (obj === null || typeof obj !== 'object') {
      return obj
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this._deepClone(item))
    }
    
    const cloned = {}
    for (const [key, value] of Object.entries(obj)) {
      cloned[key] = this._deepClone(value)
    }
    
    return cloned
  }

  /**
   * Normalize string for comparison
   * @param {string} str - String to normalize
   * @returns {string} Normalized string
   */
  normalizeString(str) {
    if (typeof str !== 'string') {
      return String(str)
    }
    
    return str
      .trim()
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/\r\n/g, '\n') // Normalize line endings
  }

  /**
   * Create canonical hash of object
   * @param {any} obj - Object to hash
   * @returns {string} Canonical JSON for hashing
   */
  canonicalHash(obj) {
    return this.json(obj)
  }

  /**
   * Compare two objects for canonical equality
   * @param {any} obj1 - First object
   * @param {any} obj2 - Second object
   * @returns {boolean} True if canonically equal
   */
  isEqual(obj1, obj2) {
    try {
      const canon1 = this.json(obj1)
      const canon2 = this.json(obj2)
      return canon1 === canon2
    } catch {
      return false
    }
  }

  /**
   * Get canonicalization options
   * @returns {object} Current options
   */
  getOptions() {
    return { ...this.options }
  }

  /**
   * Update canonicalization options
   * @param {object} newOptions - New options to merge
   */
  setOptions(newOptions) {
    this.options = { ...this.options, ...newOptions }
  }
}

export default CanonAdapter