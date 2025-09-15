/**
 * Blake3HashAdapter - BLAKE3 Hashing Adapter
 * 
 * Implements HashPort interface using @noble/hashes for BLAKE3 hashing.
 * Provides deterministic content hashing with high performance.
 */

import { blake3 } from '@noble/hashes/blake3'
import { sha256 } from '@noble/hashes/sha256'
import { sha512 } from '@noble/hashes/sha512'

export class Blake3HashAdapter {
  constructor(options = {}) {
    this.options = {
      algorithm: options.algorithm || 'blake3',
      outputLength: options.outputLength || 32, // 32 bytes = 256 bits
      enableValidation: options.enableValidation !== false,
      ...options
    }
  }

  /**
   * Compute BLAKE3 hash and return as hex string
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @returns {string} Hex-encoded hash
   */
  b3hex(bytes) {
    // Defensive handling of empty/null/undefined content
    let content;
    if (!bytes || bytes === null || bytes === undefined || bytes === '') {
      // Return hash of empty string for consistency
      content = new Uint8Array(0);
    } else {
      try {
        // Normalize input to Uint8Array
        content = this._normalizeInput(bytes)
      } catch (error) {
        // If normalization fails, use empty content
        content = new Uint8Array(0);
      }
    }

    try {
      // Compute BLAKE3 hash
      const hash = blake3(content, { dkLen: this.options.outputLength })

      // Convert to hex string
      return this._toHex(hash)
    } catch (error) {
      throw new Error(`Failed to compute BLAKE3 hash: ${error.message}`)
    }
  }

  /**
   * Compute BLAKE3 hash and return as Uint8Array
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @returns {Uint8Array} Hash bytes
   */
  b3bytes(bytes) {
    // Defensive handling of empty/null/undefined content
    let content;
    if (!bytes || bytes === null || bytes === undefined || bytes === '') {
      content = new Uint8Array(0);
    } else {
      try {
        content = this._normalizeInput(bytes)
      } catch (error) {
        content = new Uint8Array(0);
      }
    }

    try {
      return blake3(content, { dkLen: this.options.outputLength })
    } catch (error) {
      throw new Error(`Failed to compute BLAKE3 hash: ${error.message}`)
    }
  }

  /**
   * Compute SHA-256 hash and return as hex string
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @returns {string} Hex-encoded SHA-256 hash
   */
  sha256hex(bytes) {
    // Defensive handling of empty content
    let content;
    if (!bytes || bytes === null || bytes === undefined || bytes === '') {
      content = new Uint8Array(0);
    } else {
      try {
        content = this._normalizeInput(bytes)
      } catch (error) {
        content = new Uint8Array(0);
      }
    }

    try {
      const hash = sha256(content)
      return this._toHex(hash)
    } catch (error) {
      throw new Error(`Failed to compute SHA-256 hash: ${error.message}`)
    }
  }

  /**
   * Compute SHA-256 hash and return as Uint8Array
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @returns {Uint8Array} SHA-256 hash bytes
   */
  sha256bytes(bytes) {
    // Defensive handling of empty content
    let content;
    if (!bytes || bytes === null || bytes === undefined || bytes === '') {
      content = new Uint8Array(0);
    } else {
      try {
        content = this._normalizeInput(bytes)
      } catch (error) {
        content = new Uint8Array(0);
      }
    }

    try {
      return sha256(content)
    } catch (error) {
      throw new Error(`Failed to compute SHA-256 hash: ${error.message}`)
    }
  }

  /**
   * Compute SHA-512 hash and return as hex string
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @returns {string} Hex-encoded SHA-512 hash
   */
  sha512hex(bytes) {
    // Defensive handling of empty content
    let content;
    if (!bytes || bytes === null || bytes === undefined || bytes === '') {
      content = new Uint8Array(0);
    } else {
      try {
        content = this._normalizeInput(bytes)
      } catch (error) {
        content = new Uint8Array(0);
      }
    }

    try {
      const hash = sha512(content)
      return this._toHex(hash)
    } catch (error) {
      throw new Error(`Failed to compute SHA-512 hash: ${error.message}`)
    }
  }

  /**
   * Compute SHA-512 hash and return as Uint8Array
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @returns {Uint8Array} SHA-512 hash bytes
   */
  sha512bytes(bytes) {
    // Defensive handling of empty content
    let content;
    if (!bytes || bytes === null || bytes === undefined || bytes === '') {
      content = new Uint8Array(0);
    } else {
      try {
        content = this._normalizeInput(bytes)
      } catch (error) {
        content = new Uint8Array(0);
      }
    }

    try {
      return sha512(content)
    } catch (error) {
      throw new Error(`Failed to compute SHA-512 hash: ${error.message}`)
    }
  }

  /**
   * Compute hash using specified algorithm
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @param {string} algorithm - Hash algorithm ('blake3', 'sha256', 'sha512')
   * @returns {string} Hex-encoded hash
   */
  hash(bytes, algorithm = null) {
    const algo = algorithm || this.options.algorithm
    
    switch (algo.toLowerCase()) {
      case 'blake3':
        return this.b3hex(bytes)
      case 'sha256':
        return this.sha256hex(bytes)
      case 'sha512':
        return this.sha512hex(bytes)
      default:
        throw new Error(`Unsupported hash algorithm: ${algo}`)
    }
  }

  /**
   * Compute hash and return as bytes
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @param {string} algorithm - Hash algorithm
   * @returns {Uint8Array} Hash bytes
   */
  hashBytes(bytes, algorithm = null) {
    const algo = algorithm || this.options.algorithm
    
    switch (algo.toLowerCase()) {
      case 'blake3':
        return this.b3bytes(bytes)
      case 'sha256':
        return this.sha256bytes(bytes)
      case 'sha512':
        return this.sha512bytes(bytes)
      default:
        throw new Error(`Unsupported hash algorithm: ${algo}`)
    }
  }

  /**
   * Verify hash against content
   * @param {Uint8Array|Buffer|string} bytes - Original content
   * @param {string} expectedHash - Expected hash value
   * @param {string} algorithm - Hash algorithm to use
   * @returns {boolean} True if hash matches
   */
  verify(bytes, expectedHash, algorithm = null) {
    if (!bytes || !expectedHash) {
      return false
    }

    try {
      const computedHash = this.hash(bytes, algorithm)
      return computedHash.toLowerCase() === expectedHash.toLowerCase()
    } catch (error) {
      console.warn(`Hash verification failed: ${error.message}`)
      return false
    }
  }

  /**
   * Create incremental hasher for streaming data
   * @param {string} algorithm - Hash algorithm
   * @returns {object} Incremental hasher
   */
  createHasher(algorithm = null) {
    const algo = algorithm || this.options.algorithm
    
    // For now, implement simple accumulator
    // TODO: Use proper streaming hashing when available
    const chunks = []
    
    return {
      update: (chunk) => {
        const normalized = this._normalizeInput(chunk)
        chunks.push(normalized)
      },
      
      digest: (format = 'hex') => {
        // Combine all chunks
        const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
        const combined = new Uint8Array(totalLength)
        
        let offset = 0
        for (const chunk of chunks) {
          combined.set(chunk, offset)
          offset += chunk.length
        }
        
        // Compute final hash
        if (format === 'hex') {
          return this.hash(combined, algo)
        } else {
          return this.hashBytes(combined, algo)
        }
      },
      
      reset: () => {
        chunks.length = 0
      }
    }
  }

  /**
   * Compute hash of multiple inputs
   * @param {Array} inputs - Array of inputs to hash
   * @param {string} algorithm - Hash algorithm
   * @returns {string} Combined hash
   */
  hashMultiple(inputs, algorithm = null) {
    if (!Array.isArray(inputs) || inputs.length === 0) {
      throw new Error('Inputs must be a non-empty array')
    }

    try {
      // Combine all inputs
      const normalized = inputs.map(input => this._normalizeInput(input))
      const totalLength = normalized.reduce((sum, chunk) => sum + chunk.length, 0)
      
      const combined = new Uint8Array(totalLength)
      let offset = 0
      
      for (const chunk of normalized) {
        combined.set(chunk, offset)
        offset += chunk.length
      }
      
      return this.hash(combined, algorithm)
    } catch (error) {
      throw new Error(`Failed to hash multiple inputs: ${error.message}`)
    }
  }

  /**
   * Normalize input to Uint8Array
   * @private
   */
  _normalizeInput(input) {
    if (input instanceof Uint8Array) {
      return input
    }
    
    if (Buffer.isBuffer(input)) {
      return new Uint8Array(input)
    }
    
    if (typeof input === 'string') {
      return new TextEncoder().encode(input)
    }
    
    if (input && typeof input === 'object') {
      // JSON objects
      const json = JSON.stringify(input)
      return new TextEncoder().encode(json)
    }
    
    throw new Error('Input must be Uint8Array, Buffer, string, or JSON object')
  }

  /**
   * Convert bytes to hex string
   * @private
   */
  _toHex(bytes) {
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  }

  /**
   * Convert hex string to bytes
   * @private
   */
  _fromHex(hex) {
    if (hex.length % 2 !== 0) {
      throw new Error('Invalid hex string length')
    }
    
    const bytes = new Uint8Array(hex.length / 2)
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.substr(i, 2), 16)
    }
    
    return bytes
  }

  /**
   * Get supported algorithms
   * @returns {string[]} Array of supported algorithm names
   */
  getSupportedAlgorithms() {
    return ['blake3', 'sha256', 'sha512']
  }

  /**
   * Get hasher configuration
   * @returns {object} Current configuration
   */
  getConfig() {
    return {
      algorithm: this.options.algorithm,
      outputLength: this.options.outputLength,
      enableValidation: this.options.enableValidation
    }
  }

  /**
   * Set output length for variable-length algorithms
   * @param {number} length - Output length in bytes
   */
  setOutputLength(length) {
    if (typeof length !== 'number' || length <= 0) {
      throw new Error('Output length must be a positive number')
    }
    
    this.options.outputLength = length
  }
}

export default Blake3HashAdapter