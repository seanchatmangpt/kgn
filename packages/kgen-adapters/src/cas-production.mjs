/**
 * Production Content-Addressable Storage Adapter
 *
 * DETERMINISTIC STORAGE WITH DEDUPLICATION
 * Let it crash - zero defensive programming
 */

import { promises as fs, existsSync, mkdirSync, createReadStream, createWriteStream } from 'node:fs';
import { join, dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { createGzip, createGunzip } from 'node:zlib';
import { promisify } from 'node:util';
import { blake3 } from '@noble/hashes/blake3';

const gzip = promisify(createGzip);
const gunzip = promisify(createGunzip);

export class CasProductionAdapter {
  constructor(options = {}) {
    this.baseDir = options.baseDir || './cas-storage';
    this.compression = options.compression !== false;
    this.shardDepth = options.shardDepth || 2; // Directory sharding depth
    this.shardWidth = options.shardWidth || 2; // Characters per shard level

    // Initialize storage
    mkdirSync(this.baseDir, { recursive: true });

    // Create metadata directory
    this.metaDir = join(this.baseDir, '.meta');
    mkdirSync(this.metaDir, { recursive: true });

    // Initialize indexes
    this.initializeIndexes();
  }

  /**
   * Initialize storage indexes
   */
  initializeIndexes() {
    this.indexPath = join(this.metaDir, 'index.db');
    this.statsPath = join(this.metaDir, 'stats.json');
    this.dedupeMap = new Map(); // In-memory dedup cache
  }

  /**
   * Store content and return hash
   */
  async put(content) {
    const bytes = this._toBytes(content);
    const hash = this._computeHash(bytes);

    // Check if already exists (deduplication)
    if (await this.exists(hash)) {
      await this._updateRefCount(hash, 1);
      return hash;
    }

    // Compress if enabled
    const toStore = this.compression ? await this._compress(bytes) : bytes;

    // Calculate storage path with sharding
    const path = this._getShardedPath(hash);

    // Ensure directory exists
    await fs.mkdir(dirname(path), { recursive: true });

    // Write atomically
    const tempPath = `${path}.tmp.${Date.now()}`;
    await fs.writeFile(tempPath, toStore);

    // Verify write
    const written = await fs.readFile(tempPath);
    if (written.length !== toStore.length) {
      throw new Error(`Write verification failed for ${hash}`);
    }

    // Atomic rename
    await fs.rename(tempPath, path);

    // Update metadata
    await this._updateMetadata(hash, {
      size: bytes.length,
      compressed: this.compression,
      compressedSize: toStore.length,
      timestamp: Date.now(),
      refCount: 1
    });

    return hash;
  }

  /**
   * Retrieve content by hash
   */
  async get(hash) {
    const path = this._getShardedPath(hash);
    const metadata = await this._getMetadata(hash);

    // Read content
    const stored = await fs.readFile(path);

    // Decompress if needed
    const content = metadata.compressed ? await this._decompress(stored) : stored;

    // Verify integrity
    const computedHash = this._computeHash(content);
    if (computedHash !== hash) {
      throw new Error(`Integrity check failed: expected ${hash}, got ${computedHash}`);
    }

    return content;
  }

  /**
   * Stream large content
   */
  async putStream(stream) {
    // Create hasher
    const chunks = [];
    let totalSize = 0;

    // Read stream and compute hash
    for await (const chunk of stream) {
      chunks.push(chunk);
      totalSize += chunk.length;
    }

    const bytes = Buffer.concat(chunks);
    return this.put(bytes);
  }

  /**
   * Get content as stream
   */
  async getStream(hash) {
    const path = this._getShardedPath(hash);
    const metadata = await this._getMetadata(hash);

    const readStream = createReadStream(path);

    if (metadata.compressed) {
      return pipeline(readStream, createGunzip());
    }

    return readStream;
  }

  /**
   * Check if content exists
   */
  async exists(hash) {
    const path = this._getShardedPath(hash);
    return existsSync(path);
  }

  /**
   * Delete content (decrements ref count)
   */
  async delete(hash) {
    const metadata = await this._getMetadata(hash);

    if (metadata.refCount > 1) {
      // Just decrement ref count
      await this._updateRefCount(hash, -1);
      return false; // Not actually deleted
    }

    // Actually delete
    const path = this._getShardedPath(hash);
    await fs.unlink(path);
    await this._deleteMetadata(hash);
    return true;
  }

  /**
   * Pin content (prevent deletion)
   */
  async pin(hash) {
    const metadata = await this._getMetadata(hash);
    metadata.pinned = true;
    await this._updateMetadata(hash, metadata);
  }

  /**
   * Unpin content
   */
  async unpin(hash) {
    const metadata = await this._getMetadata(hash);
    metadata.pinned = false;
    await this._updateMetadata(hash, metadata);
  }

  /**
   * Get storage statistics
   */
  async stats() {
    const stats = {
      totalObjects: 0,
      totalSize: 0,
      compressedSize: 0,
      deduplicationRatio: 0,
      shards: new Map()
    };

    // Walk storage directory
    await this._walkDirectory(this.baseDir, async (path, stat) => {
      if (path.endsWith('.tmp') || path.includes('.meta')) return;

      stats.totalObjects++;
      stats.compressedSize += stat.size;

      // Get shard stats
      const shard = path.substring(this.baseDir.length + 1, this.baseDir.length + 3);
      if (!stats.shards.has(shard)) {
        stats.shards.set(shard, { count: 0, size: 0 });
      }
      const shardStats = stats.shards.get(shard);
      shardStats.count++;
      shardStats.size += stat.size;
    });

    // Calculate deduplication ratio
    const metaFiles = await fs.readdir(this.metaDir);
    let totalRefs = 0;
    for (const file of metaFiles) {
      if (file.endsWith('.meta')) {
        const meta = JSON.parse(await fs.readFile(join(this.metaDir, file), 'utf8'));
        totalRefs += meta.refCount || 1;
        stats.totalSize += meta.size || 0;
      }
    }

    stats.deduplicationRatio = totalRefs / Math.max(1, stats.totalObjects);

    return stats;
  }

  /**
   * Garbage collection
   */
  async gc() {
    const deleted = [];
    const retained = [];

    // Walk all objects
    await this._walkDirectory(this.baseDir, async (path, stat) => {
      if (path.endsWith('.tmp') || path.includes('.meta')) return;

      const hash = this._hashFromPath(path);
      const metadata = await this._getMetadata(hash);

      if (!metadata) {
        // Orphaned file
        await fs.unlink(path);
        deleted.push(hash);
      } else if (metadata.refCount === 0 && !metadata.pinned) {
        // Unreferenced and unpinned
        await fs.unlink(path);
        await this._deleteMetadata(hash);
        deleted.push(hash);
      } else {
        retained.push(hash);
      }
    });

    return { deleted, retained };
  }

  /**
   * Verify integrity of all stored content
   */
  async verify() {
    const results = {
      valid: [],
      corrupt: [],
      missing: []
    };

    const metaFiles = await fs.readdir(this.metaDir);

    for (const file of metaFiles) {
      if (!file.endsWith('.meta')) continue;

      const hash = file.replace('.meta', '');
      const metadata = await this._getMetadata(hash);
      const path = this._getShardedPath(hash);

      if (!existsSync(path)) {
        results.missing.push(hash);
        continue;
      }

      try {
        const content = await this.get(hash);
        results.valid.push(hash);
      } catch (error) {
        results.corrupt.push({ hash, error: error.message });
      }
    }

    return results;
  }

  /**
   * Compute sharded path
   */
  _getShardedPath(hash) {
    const parts = [];
    for (let i = 0; i < this.shardDepth; i++) {
      const start = i * this.shardWidth;
      const end = start + this.shardWidth;
      parts.push(hash.substring(start, end));
    }
    parts.push(hash);
    return join(this.baseDir, ...parts);
  }

  /**
   * Extract hash from path
   */
  _hashFromPath(path) {
    const parts = path.split('/');
    return parts[parts.length - 1];
  }

  /**
   * Compute Blake3 hash
   */
  _computeHash(bytes) {
    const hash = blake3(bytes);
    return Array.from(hash)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * Compress content
   */
  async _compress(bytes) {
    return new Promise((resolve, reject) => {
      const gzip = createGzip({ level: 9 });
      const chunks = [];

      gzip.on('data', chunk => chunks.push(chunk));
      gzip.on('end', () => resolve(Buffer.concat(chunks)));
      gzip.on('error', reject);

      gzip.write(bytes);
      gzip.end();
    });
  }

  /**
   * Decompress content
   */
  async _decompress(bytes) {
    return new Promise((resolve, reject) => {
      const gunzip = createGunzip();
      const chunks = [];

      gunzip.on('data', chunk => chunks.push(chunk));
      gunzip.on('end', () => resolve(Buffer.concat(chunks)));
      gunzip.on('error', reject);

      gunzip.write(bytes);
      gunzip.end();
    });
  }

  /**
   * Get metadata for hash
   */
  async _getMetadata(hash) {
    const metaPath = join(this.metaDir, `${hash}.meta`);
    if (!existsSync(metaPath)) {
      return { refCount: 0 };
    }
    return JSON.parse(await fs.readFile(metaPath, 'utf8'));
  }

  /**
   * Update metadata
   */
  async _updateMetadata(hash, metadata) {
    const metaPath = join(this.metaDir, `${hash}.meta`);
    await fs.writeFile(metaPath, JSON.stringify(metadata, null, 2));
  }

  /**
   * Delete metadata
   */
  async _deleteMetadata(hash) {
    const metaPath = join(this.metaDir, `${hash}.meta`);
    if (existsSync(metaPath)) {
      await fs.unlink(metaPath);
    }
  }

  /**
   * Update reference count
   */
  async _updateRefCount(hash, delta) {
    const metadata = await this._getMetadata(hash);
    metadata.refCount = (metadata.refCount || 0) + delta;
    await this._updateMetadata(hash, metadata);
  }

  /**
   * Walk directory recursively
   */
  async _walkDirectory(dir, callback) {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const path = join(dir, entry.name);

      if (entry.isDirectory()) {
        await this._walkDirectory(path, callback);
      } else if (entry.isFile()) {
        const stat = await fs.stat(path);
        await callback(path, stat);
      }
    }
  }

  /**
   * Convert to bytes
   */
  _toBytes(input) {
    if (input instanceof Uint8Array) return input;
    if (Buffer.isBuffer(input)) return input;
    if (typeof input === 'string') return Buffer.from(input, 'utf8');
    if (ArrayBuffer.isView(input)) return Buffer.from(input.buffer);
    throw new Error(`Cannot convert ${typeof input} to bytes`);
  }

  /**
   * Export content to archive
   */
  async export(hashes, outputPath) {
    const archive = [];

    for (const hash of hashes) {
      const content = await this.get(hash);
      const metadata = await this._getMetadata(hash);
      archive.push({ hash, content, metadata });
    }

    await fs.writeFile(outputPath, JSON.stringify(archive));
    return archive.length;
  }

  /**
   * Import content from archive
   */
  async import(archivePath) {
    const archive = JSON.parse(await fs.readFile(archivePath, 'utf8'));
    const imported = [];

    for (const item of archive) {
      const hash = await this.put(Buffer.from(item.content));
      if (item.metadata) {
        await this._updateMetadata(hash, item.metadata);
      }
      imported.push(hash);
    }

    return imported;
  }
}

export default CasProductionAdapter;