/**
 * FsCasAdapter - File System Content-Addressable Storage Adapter
 *
 * DETERMINISTIC - No defensive programming
 * Either it works or it crashes
 */

import { promises as fs, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { createHash } from 'node:crypto'

export class FsCasAdapter {
  constructor(options = {}) {
    this.casDir = options.casDir || './cas-storage';
    this.hash = options.hash; // REQUIRED hash adapter

    // Create CAS directory - will throw if fails
    mkdirSync(this.casDir, { recursive: true });
  }

  /**
   * Get content by hex hash - NO ERROR HANDLING
   */
  async get(hex) {
    const filePath = this._getFilePath(hex);
    const content = await fs.readFile(filePath);

    // Validate content hash
    const computedHash = this._computeHash(content);
    if (computedHash !== hex) {
      throw new Error(`Hash mismatch: expected ${hex}, got ${computedHash}`);
    }

    return content;
  }

  /**
   * Put content and return its hex hash - NO ERROR HANDLING
   */
  async put(bytes) {
    // Convert to Buffer
    let content;
    if (typeof bytes === 'string') {
      content = Buffer.from(bytes, 'utf8');
    } else if (bytes instanceof Uint8Array) {
      content = Buffer.from(bytes);
    } else if (Buffer.isBuffer(bytes)) {
      content = bytes;
    } else {
      throw new Error(`Invalid content type: ${typeof bytes}`);
    }

    // Compute content hash
    const hex = this._computeHash(content);
    const filePath = this._getFilePath(hex);

    // Check if already exists
    if (existsSync(filePath)) {
      return hex;
    }

    // Ensure subdirectory exists
    await fs.mkdir(dirname(filePath), { recursive: true });

    // Write content atomically
    const tempPath = `${filePath}.tmp`;
    await fs.writeFile(tempPath, content);
    await fs.rename(tempPath, filePath);

    return hex;
  }

  /**
   * Check if content exists - NO ERROR HANDLING
   */
  async exists(hex) {
    const filePath = this._getFilePath(hex);
    return existsSync(filePath);
  }

  /**
   * Get file path for content hash
   */
  _getFilePath(hex) {
    // Use first 2 chars as subdirectory for filesystem performance
    const subdir = hex.substring(0, 2);
    const filename = hex.substring(2);
    return join(this.casDir, subdir, filename);
  }

  /**
   * Compute content hash - NO FALLBACKS
   */
  _computeHash(content) {
    if (this.hash && this.hash.b3hex) {
      return this.hash.b3hex(content);
    }
    throw new Error('Hash adapter with b3hex method is required');
  }
}

export default FsCasAdapter;