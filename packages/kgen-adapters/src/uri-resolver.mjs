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
    try {
      // Handle different URI types defensively
      if (!uri || typeof uri !== 'string') {
        console.warn('Invalid URI provided, returning empty result')
        return { digest: '', bytes: Buffer.from(''), text: '' }
      }

      // Handle blake3-256 URIs (both with and without //)
      if (uri.startsWith('blake3-256:')) {
        return this._resolveContentAddressed(uri)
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
        default:
          console.warn(`Unsupported URI scheme: ${url.protocol}, returning empty`)
          return { digest: '', bytes: Buffer.from(''), text: '' }
      }
    } catch (error) {
      // Always return something usable
      console.warn('URI resolution failed:', error.message)
      return { digest: '', bytes: Buffer.from(''), text: '' }
    }
  }

  /**
   * Resolve file:// URI
   * @private
   */
  async _resolveFile(url) {
    try {
      if (!this.options.enableFile) {
        console.warn('File URI resolution is disabled')
        return { digest: '', bytes: Buffer.from(''), text: '' }
      }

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
      console.warn(`Failed to resolve file URI: ${error.message}`)
      return { digest: '', bytes: Buffer.from(''), text: '' }
    }
  }

  /**
   * Resolve http:// or https:// URI
   * @private
   */
  async _resolveHttp(url) {
    try {
      if (!this.options.enableHttps) {
        console.warn('HTTP/HTTPS URI resolution is disabled')
        return { digest: '', bytes: Buffer.from(''), text: '' }
      }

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
      console.warn(`Failed to resolve HTTP URI: ${error.message}`)
      return { digest: '', bytes: Buffer.from(''), text: '' }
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
        console.warn('Invalid data URI format')
        return { digest: '', bytes: Buffer.from(''), text: '' }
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
      console.warn(`Failed to resolve data URI: ${error.message}`)
      return { digest: '', bytes: Buffer.from(''), text: '' }
    }
  }

  /**
   * Compute SHA-256 digest of content
   * @private
   */
  _computeDigest(bytes) {
    try {
      return createHash('sha256').update(bytes).digest('hex')
    } catch (error) {
      console.warn('Failed to compute digest:', error.message)
      return ''
    }
  }

  /**
   * Check if URI is supported
   * @param {string} uri - URI to check
   * @returns {boolean}
   */
  isSupported(uri) {
    try {
      if (!uri || typeof uri !== 'string') {
        return false
      }

      if (uri.startsWith('blake3-256://')) {
        return true
      }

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
    try {
      if (!this.cas) {
        console.warn('CAS instance not available, returning empty')
        return { digest: '', bytes: Buffer.from(''), text: '' }
      }

      // Parse blake3-256:hash or blake3-256://hash format
      const match = uri.match(/^blake3-256:(?:\/\/)?([a-f0-9]{64})/)
      if (!match) {
        console.warn(`Invalid content-addressed URI format: ${uri}`)
        return { digest: '', bytes: Buffer.from(''), text: '' }
      }

      const hash = match[1]
      const bytes = await this.cas.get(hash)

      if (!bytes || bytes.length === 0) {
        console.warn(`Content not found in CAS: ${hash}`)
        return { digest: hash, bytes: Buffer.from(''), text: '' }
      }

      const text = Buffer.isBuffer(bytes) ? bytes.toString('utf8') : new TextDecoder().decode(bytes)

      return {
        digest: hash,
        bytes,
        text
      }
    } catch (error) {
      console.warn('Content-addressed URI resolution failed:', error.message)
      return { digest: '', bytes: Buffer.from(''), text: '' }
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