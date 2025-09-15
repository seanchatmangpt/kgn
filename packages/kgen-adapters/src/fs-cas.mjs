/**
 * FsCasAdapter - File System Content-Addressable Storage Adapter
 * 
 * Implements CasPort interface for content-addressable storage using filesystem.
 * Provides deterministic content retrieval and storage based on content hashes.
 */

import { promises as fs, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { createHash } from 'node:crypto'

export class FsCasAdapter {
  constructor(options = {}) {
    this.options = {
      casDir: options.casDir || './cas-storage',
      enableValidation: options.enableValidation !== false,
      ...options
    }
    this.hash = options.hash // Hash adapter for computing content hashes

    // Ensure base directory exists
    if (!existsSync(this.options.casDir)) {
      try {
        mkdirSync(this.options.casDir, { recursive: true })
      } catch (error) {
        console.warn('Failed to create CAS directory:', error.message)
      }
    }
  }

  /**
   * Get content by hex hash
   * @param {string} hex - Content hash in hexadecimal
   * @returns {Uint8Array|Buffer|string} Content data
   */
  async get(hex) {
    if (!hex || typeof hex !== 'string') {
      console.warn('Invalid hex hash provided, returning empty buffer')
      return Buffer.from('')
    }

    const filePath = this._getFilePath(hex)

    try {
      const content = await fs.readFile(filePath)

      // Validate content hash if enabled
      if (this.options.enableValidation) {
        const computedHash = this._computeHash(content)
        if (computedHash !== hex) {
          console.warn(`Content hash mismatch: expected ${hex}, got ${computedHash}`)
          return Buffer.from('') // Return empty on validation failure
        }
      }

      return content
    } catch (error) {
      if (error.code === 'ENOENT') {
        console.warn(`Content not found for hash: ${hex}`)
      } else {
        console.warn(`Failed to retrieve content: ${error.message}`)
      }
      return Buffer.from('') // Always return empty buffer on failure
    }
  }

  /**
   * Put content and return its hex hash
   * @param {Uint8Array|Buffer|string} bytes - Content to store
   * @returns {string} Hex hash of the content
   */
  async put(bytes) {
    // Defensive handling of empty content - allow empty content
    let content;
    if (!bytes || bytes === null || bytes === undefined) {
      content = Buffer.from('', 'utf8'); // Empty buffer for empty content
    } else if (typeof bytes === 'string') {
      content = Buffer.from(bytes, 'utf8')
    } else if (bytes instanceof Uint8Array) {
      content = Buffer.from(bytes)
    } else if (Buffer.isBuffer(bytes)) {
      content = bytes
    } else {
      // Try to convert other types to string
      try {
        const stringified = String(bytes);
        content = Buffer.from(stringified, 'utf8');
      } catch (error) {
        content = Buffer.from('', 'utf8'); // Fallback to empty
      }
    }

    // Compute content hash
    const hex = this._computeHash(content)
    const filePath = this._getFilePath(hex)

    // Check if content already exists
    if (existsSync(filePath)) {
      return hex
    }

    try {
      // Ensure base CAS directory exists first
      await fs.mkdir(this.options.casDir, { recursive: true })

      // Ensure subdirectory exists
      await fs.mkdir(dirname(filePath), { recursive: true })

      // Write content atomically
      const tempPath = `${filePath}.tmp`
      await fs.writeFile(tempPath, content)
      await fs.rename(tempPath, filePath)

      return hex
    } catch (error) {
      // If rename fails, try to clean up temp file
      try {
        await fs.unlink(`${filePath}.tmp`)
      } catch (cleanupError) {
        // Ignore cleanup errors
      }
      throw new Error(`Failed to store content: ${error.message}`)
    }
  }

  /**
   * Check if content exists for given hash
   * @param {string} hex - Content hash in hexadecimal
   * @returns {boolean} True if content exists
   */
  async exists(hex) {
    const filePath = this._getFilePath(hex)
    return existsSync(filePath)
  }

  /**
   * Get file path for content hash
   * @private
   */
  _getFilePath(hex) {
    // Use first 2 chars as subdirectory for better filesystem performance
    const subdir = hex.substring(0, 2)
    const filename = hex.substring(2)
    return join(this.options.casDir, subdir, filename)
  }

  /**
   * Compute content hash using injected hash adapter
   * @private
   */
  _computeHash(content) {
    try {
      if (this.hash && this.hash.b3hex) {
        return this.hash.b3hex(content)
      }
      // Fallback to SHA-256 if no hash adapter provided
      // Ensure content is not null/undefined
      const safeContent = content || Buffer.from('', 'utf8');
      return createHash('sha256').update(safeContent).digest('hex')
    } catch (error) {
      // If all else fails, return a consistent hash for empty content
      return createHash('sha256').update(Buffer.from('', 'utf8')).digest('hex')
    }
  }

  /**
   * Get storage statistics
   */
  async getStats() {
    try {
      const stats = await fs.stat(this.options.casDir)
      return {
        storageDir: this.options.casDir,
        exists: true,
        created: stats.birthtime,
        modified: stats.mtime
      }
    } catch (error) {
      return {
        storageDir: this.options.casDir,
        exists: false,
        error: error.message
      }
    }
  }
}

export default FsCasAdapter