/**
 * UriResolverAdapter - URI Resolution Adapter
 * 
 * Implements UriResolverPort interface for resolving various URI schemes.
 * Supports file://, http://, https://, and custom schemes.
 */

import { promises as fs } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve as resolvePath } from 'node:path'

export class UriResolverAdapter {
  constructor(options = {}) {
    this.options = {
      enableHttps: options.enableHttps !== false,
      enableFile: options.enableFile !== false,
      timeout: options.timeout || 10000,
      userAgent: options.userAgent || 'KGEN-UriResolver/1.0',
      maxSize: options.maxSize || 10 * 1024 * 1024, // 10MB default
      ...options
    }
    this.cas = options.cas // CAS instance for content-addressed URIs
  }

  /**
   * Resolve URI to content with digest and metadata
   * @param {string} uri - URI to resolve
   * @returns {Promise<{digest: string, bytes: Uint8Array, text: string}>}
   */
  async resolve(uri) {
    if (!uri || typeof uri !== 'string') {
      throw new Error('Invalid URI provided')
    }

    const url = new URL(uri)
    
    switch (url.protocol) {
      case 'file:':
        return this._resolveFile(url)
      case 'http:':
      case 'https:':
        return this._resolveHttp(url)
      case 'data:':
        return this._resolveData(url)
      case 'blake3-256:':
        return this._resolveContentAddressed(uri)
      default:
        throw new Error(`Unsupported URI scheme: ${url.protocol}`)
    }
  }

  /**
   * Resolve file:// URI
   * @private
   */
  async _resolveFile(url) {
    if (!this.options.enableFile) {
      throw new Error('File URI resolution is disabled')
    }

    try {
      const filePath = fileURLToPath(url)
      const resolvedPath = resolvePath(filePath)
      
      const bytes = await fs.readFile(resolvedPath)
      const text = bytes.toString('utf8')
      const digest = this._computeDigest(bytes)

      return {
        digest,
        bytes: new Uint8Array(bytes),
        text
      }
    } catch (error) {
      throw new Error(`Failed to resolve file URI: ${error.message}`)
    }
  }

  /**
   * Resolve http:// or https:// URI
   * @private
   */
  async _resolveHttp(url) {
    if (!this.options.enableHttps) {
      throw new Error('HTTP/HTTPS URI resolution is disabled')
    }

    try {
      // Use fetch if available (Node.js 18+) or fall back to http/https modules
      let response
      
      if (typeof fetch !== 'undefined') {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), this.options.timeout)
        
        try {
          response = await fetch(url.toString(), {
            signal: controller.signal,
            headers: {
              'User-Agent': this.options.userAgent
            }
          })
          clearTimeout(timeoutId)
        } catch (error) {
          clearTimeout(timeoutId)
          throw error
        }
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`)
        }
        
        const arrayBuffer = await response.arrayBuffer()
        const bytes = new Uint8Array(arrayBuffer)
        
        if (bytes.length > this.options.maxSize) {
          throw new Error(`Content too large: ${bytes.length} bytes (max: ${this.options.maxSize})`)
        }
        
        const text = new TextDecoder().decode(bytes)
        const digest = this._computeDigest(bytes)
        
        return { digest, bytes, text }
      } else {
        // Fallback for older Node.js versions
        throw new Error('HTTP resolution requires Node.js 18+ or fetch polyfill')
      }
    } catch (error) {
      throw new Error(`Failed to resolve HTTP URI: ${error.message}`)
    }
  }

  /**
   * Resolve data:// URI
   * @private
   */
  async _resolveData(url) {
    try {
      const dataUrl = url.toString()
      const [header, data] = dataUrl.split(',')
      
      if (!data) {
        throw new Error('Invalid data URI format')
      }
      
      // Check if base64 encoded
      const isBase64 = header.includes('base64')
      
      let bytes
      if (isBase64) {
        bytes = new Uint8Array(Buffer.from(data, 'base64'))
      } else {
        // URL decoded text
        const decoded = decodeURIComponent(data)
        bytes = new Uint8Array(Buffer.from(decoded, 'utf8'))
      }
      
      const text = new TextDecoder().decode(bytes)
      const digest = this._computeDigest(bytes)
      
      return { digest, bytes, text }
    } catch (error) {
      throw new Error(`Failed to resolve data URI: ${error.message}`)
    }
  }

  /**
   * Compute SHA-256 digest of content
   * @private
   */
  _computeDigest(bytes) {
    return createHash('sha256').update(bytes).digest('hex')
  }

  /**
   * Check if URI is supported
   * @param {string} uri - URI to check
   * @returns {boolean}
   */
  isSupported(uri) {
    try {
      const url = new URL(uri)
      const supportedSchemes = ['data:']
      
      if (this.options.enableFile) {
        supportedSchemes.push('file:')
      }
      
      if (this.options.enableHttps) {
        supportedSchemes.push('http:', 'https:')
      }
      
      return supportedSchemes.includes(url.protocol)
    } catch {
      return false
    }
  }

  /**
   * Resolve content-addressed URI via CAS
   * @private
   */
  async _resolveContentAddressed(uri) {
    if (!this.cas) {
      throw new Error('CAS instance required for content-addressed URIs')
    }

    // Parse blake3-256://hash format
    const match = uri.match(/^blake3-256:\/\/([a-f0-9]{64})/)
    if (!match) {
      throw new Error(`Invalid content-addressed URI format: ${uri}`)
    }

    const hash = match[1]
    const bytes = await this.cas.get(hash)

    if (!bytes) {
      throw new Error(`Content not found in CAS: ${hash}`)
    }

    const text = new TextDecoder().decode(bytes)

    return {
      digest: hash,
      bytes,
      text
    }
  }

  /**
   * Get resolver configuration
   */
  getConfig() {
    return {
      enableHttps: this.options.enableHttps,
      enableFile: this.options.enableFile,
      timeout: this.options.timeout,
      maxSize: this.options.maxSize,
      userAgent: this.options.userAgent
    }
  }
}

export default UriResolverAdapter