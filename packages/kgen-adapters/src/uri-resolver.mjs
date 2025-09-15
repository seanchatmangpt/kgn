/**
 * UriResolverAdapter - URI Resolution Adapter
 *
 * DETERMINISTIC - No defensive programming, no fallbacks
 * Either it works or it crashes
 */

import { promises as fs } from 'node:fs'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve as resolvePath } from 'node:path'

export class UriResolverAdapter {
  constructor(options = {}) {
    this.cas = options.cas; // REQUIRED - will crash if not provided
    this.git = options.git;
    this.registry = options.registry;
  }

  /**
   * Resolve URI to content - NO ERROR HANDLING
   */
  async resolve(uri) {
    // Handle blake3-256 URIs
    if (uri.startsWith('blake3-256:')) {
      return this._resolveContentAddressed(uri);
    }

    const url = new URL(uri);

    switch (url.protocol) {
      case 'file:':
        return this._resolveFile(url);
      case 'http:':
      case 'https:':
        return this._resolveHttp(url);
      case 'data:':
        return this._resolveData(url);
      default:
        throw new Error(`Unsupported URI scheme: ${url.protocol}`);
    }
  }

  /**
   * Resolve file:// URI - NO ERROR HANDLING
   */
  async _resolveFile(url) {
    const filePath = fileURLToPath(url);
    const resolvedPath = resolvePath(filePath);
    const bytes = await fs.readFile(resolvedPath);
    const text = bytes.toString('utf8');
    const digest = createHash('sha256').update(bytes).digest('hex');

    return {
      digest,
      bytes: new Uint8Array(bytes),
      text
    };
  }

  /**
   * Resolve http:// or https:// URI - NO ERROR HANDLING
   */
  async _resolveHttp(url) {
    const response = await fetch(url.toString());

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const text = new TextDecoder().decode(bytes);
    const digest = createHash('sha256').update(bytes).digest('hex');

    return { digest, bytes, text };
  }

  /**
   * Resolve data:// URI - NO ERROR HANDLING
   */
  async _resolveData(url) {
    const dataUrl = url.toString();
    const [header, data] = dataUrl.split(',');
    const isBase64 = header.includes('base64');

    let bytes;
    if (isBase64) {
      bytes = new Uint8Array(Buffer.from(data, 'base64'));
    } else {
      const decoded = decodeURIComponent(data);
      bytes = new Uint8Array(Buffer.from(decoded, 'utf8'));
    }

    const text = new TextDecoder().decode(bytes);
    const digest = createHash('sha256').update(bytes).digest('hex');

    return { digest, bytes, text };
  }

  /**
   * Resolve content-addressed URI via CAS - NO ERROR HANDLING
   */
  async _resolveContentAddressed(uri) {
    // Parse blake3-256:hash or blake3-256://hash format
    const match = uri.match(/^blake3-256:(?:\/\/)?([a-f0-9]{64})/);
    if (!match) {
      throw new Error(`Invalid content-addressed URI: ${uri}`);
    }

    const hash = match[1];
    const bytes = await this.cas.get(hash);
    const text = Buffer.isBuffer(bytes) ? bytes.toString('utf8') : new TextDecoder().decode(bytes);

    return {
      digest: hash,
      bytes,
      text
    };
  }
}

export default UriResolverAdapter;