# KGEN Thin Roadmap Implementation Blueprints
**Detailed Technical Implementation Guide**
**Date:** September 13, 2025
**Agent:** Migration-Planner

## Overview

This document provides detailed implementation blueprints for each component in the KGEN thin roadmap. Each blueprint includes code examples, integration patterns, and specific acceptance criteria.

---

## 1. SIGNPORT IMPLEMENTATION BLUEPRINT

### Architecture Pattern: Noble Crypto Integration

```javascript
/**
 * packages/kgen-core/src/ports/sign-port.js
 * Isomorphic cryptographic signing with Noble libraries
 */

import { ed25519 } from '@noble/ed25519';
import { secp256k1 } from '@noble/secp256k1';
import { sha256 } from '@noble/hashes/sha256';
import { randomBytes } from '@noble/hashes/utils';

export class SignPort {
  constructor(options = {}) {
    this.options = {
      algorithm: options.algorithm || 'ed25519', // ed25519 | secp256k1
      keyDerivation: options.keyDerivation || 'pbkdf2',
      hashAlgorithm: 'sha256',
      ...options
    };

    this.keyCache = new Map();
    this.signatureCache = new Map(); // For deterministic signing
  }

  /**
   * Generate cryptographic key pair
   * @param {string} seed - Optional seed for deterministic generation
   * @returns {Promise<{privateKey: Uint8Array, publicKey: Uint8Array}>}
   */
  async generateKeyPair(seed = null) {
    const entropy = seed ? sha256(seed) : randomBytes(32);

    switch (this.options.algorithm) {
      case 'ed25519':
        const privateKey = entropy.slice(0, 32);
        const publicKey = await ed25519.getPublicKey(privateKey);
        return { privateKey, publicKey };

      case 'secp256k1':
        const privKey = entropy.slice(0, 32);
        const pubKey = secp256k1.getPublicKey(privKey, true); // compressed
        return { privateKey: privKey, publicKey: pubKey };

      default:
        throw new Error(`Unsupported algorithm: ${this.options.algorithm}`);
    }
  }

  /**
   * Sign data deterministically
   * @param {Uint8Array|string} data - Data to sign
   * @param {Uint8Array} privateKey - Private key for signing
   * @returns {Promise<Uint8Array>} Signature bytes
   */
  async sign(data, privateKey) {
    const dataBytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    const hash = sha256(dataBytes);

    // Check cache for deterministic signatures
    const cacheKey = `${this.options.algorithm}:${Buffer.from(hash).toString('hex')}:${Buffer.from(privateKey).toString('hex')}`;
    if (this.signatureCache.has(cacheKey)) {
      return this.signatureCache.get(cacheKey);
    }

    let signature;
    switch (this.options.algorithm) {
      case 'ed25519':
        signature = await ed25519.sign(hash, privateKey);
        break;

      case 'secp256k1':
        signature = secp256k1.sign(hash, privateKey).toDERRawBytes();
        break;

      default:
        throw new Error(`Unsupported algorithm: ${this.options.algorithm}`);
    }

    // Cache for determinism
    this.signatureCache.set(cacheKey, signature);
    return signature;
  }

  /**
   * Verify signature
   * @param {Uint8Array} signature - Signature to verify
   * @param {Uint8Array|string} data - Original data
   * @param {Uint8Array} publicKey - Public key for verification
   * @returns {Promise<boolean>} Verification result
   */
  async verify(signature, data, publicKey) {
    const dataBytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
    const hash = sha256(dataBytes);

    switch (this.options.algorithm) {
      case 'ed25519':
        return await ed25519.verify(signature, hash, publicKey);

      case 'secp256k1':
        try {
          return secp256k1.verify(signature, hash, publicKey);
        } catch {
          return false;
        }

      default:
        throw new Error(`Unsupported algorithm: ${this.options.algorithm}`);
    }
  }

  /**
   * Export public key in standard format
   * @param {Uint8Array} publicKey - Raw public key bytes
   * @returns {string} Base64-encoded public key
   */
  exportPublicKey(publicKey) {
    return Buffer.from(publicKey).toString('base64');
  }

  /**
   * Import public key from standard format
   * @param {string} publicKeyString - Base64-encoded public key
   * @returns {Uint8Array} Raw public key bytes
   */
  importPublicKey(publicKeyString) {
    return new Uint8Array(Buffer.from(publicKeyString, 'base64'));
  }
}

// Factory function for different algorithms
export function createSignPort(algorithm = 'ed25519', options = {}) {
  return new SignPort({ algorithm, ...options });
}
```

### Integration with Existing CAS System

```javascript
/**
 * packages/kgen-core/src/cas/signed-storage.js
 * Enhanced CAS with cryptographic signatures
 */

import { SignPort } from '../ports/sign-port.js';
import { CASManager } from './manager.js';

export class SignedCASStorage {
  constructor(options = {}) {
    this.cas = new CASManager(options.cas);
    this.signPort = new SignPort(options.signing);
    this.keyPair = null;
  }

  async initialize(seed = null) {
    this.keyPair = await this.signPort.generateKeyPair(seed);
  }

  /**
   * Store content with cryptographic signature
   * @param {string|Buffer} content - Content to store
   * @param {Object} metadata - Optional metadata
   * @returns {Promise<{hash: string, signature: string, publicKey: string}>}
   */
  async storeWithSignature(content, metadata = {}) {
    if (!this.keyPair) throw new Error('SignPort not initialized');

    // Store content in CAS
    const { hash } = await this.cas.store(content, metadata);

    // Create signature manifest
    const manifest = {
      hash,
      timestamp: Date.now(),
      algorithm: this.signPort.options.algorithm,
      metadata
    };

    const manifestBytes = JSON.stringify(manifest, null, 0);
    const signature = await this.signPort.sign(manifestBytes, this.keyPair.privateKey);

    return {
      hash,
      signature: Buffer.from(signature).toString('base64'),
      publicKey: this.signPort.exportPublicKey(this.keyPair.publicKey),
      manifest
    };
  }

  /**
   * Retrieve and verify signed content
   * @param {string} hash - Content hash
   * @param {string} signature - Base64-encoded signature
   * @param {string} publicKey - Base64-encoded public key
   * @returns {Promise<{content: Buffer, verified: boolean}>}
   */
  async retrieveWithVerification(hash, signature, publicKey) {
    // Retrieve content from CAS
    const content = await this.cas.retrieve(hash);
    if (!content) return { content: null, verified: false };

    // Reconstruct manifest for verification
    const manifest = {
      hash,
      timestamp: 0, // Will be updated during verification
      algorithm: this.signPort.options.algorithm
    };

    const pubKeyBytes = this.signPort.importPublicKey(publicKey);
    const sigBytes = new Uint8Array(Buffer.from(signature, 'base64'));
    const manifestBytes = JSON.stringify(manifest, null, 0);

    const verified = await this.signPort.verify(sigBytes, manifestBytes, pubKeyBytes);

    return { content, verified };
  }
}
```

---

## 2. GITPORT IMPLEMENTATION BLUEPRINT

### Architecture Pattern: Isomorphic Git with Receipt Integration

```javascript
/**
 * packages/kgen-core/src/ports/git-port.js
 * Isomorphic Git operations with enhanced receipt system
 */

import git from 'isomorphic-git';
import fs from 'fs';
import http from 'isomorphic-git/http/node';

export class GitPort {
  constructor(options = {}) {
    this.options = {
      dir: options.dir || process.cwd(),
      fs: options.fs || fs,
      http: options.http || http,
      corsProxy: options.corsProxy,
      notesRef: options.notesRef || 'refs/notes/kgen-receipts',
      enableSigning: options.enableSigning || false,
      ...options
    };

    this.receiptCache = new Map();
    this.stats = {
      receiptsCreated: 0,
      receiptsVerified: 0,
      operationsLogged: 0
    };
  }

  /**
   * Initialize Git repository if needed
   * @returns {Promise<void>}
   */
  async initialize() {
    try {
      await git.status({ fs: this.options.fs, dir: this.options.dir });
    } catch (error) {
      // Repository doesn't exist, create it
      await git.init({
        fs: this.options.fs,
        dir: this.options.dir,
        defaultBranch: 'main'
      });
    }

    // Ensure notes ref exists
    try {
      await git.listNotes({
        fs: this.options.fs,
        dir: this.options.dir,
        ref: this.options.notesRef
      });
    } catch (error) {
      // Notes ref doesn't exist, it will be created on first use
    }
  }

  /**
   * Create immutable receipt in Git notes
   * @param {Object} operation - Operation details
   * @param {string} signature - Optional cryptographic signature
   * @returns {Promise<string>} Receipt hash
   */
  async createReceipt(operation, signature = null) {
    const receipt = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      operation: operation.type || 'unknown',
      details: operation.details || {},
      signature,
      sequence: this.stats.receiptsCreated++
    };

    const receiptContent = JSON.stringify(receipt, null, 2);
    const receiptHash = await this._calculateHash(receiptContent);

    // Get current commit to attach receipt
    let currentCommit;
    try {
      currentCommit = await git.resolveRef({
        fs: this.options.fs,
        dir: this.options.dir,
        ref: 'HEAD'
      });
    } catch (error) {
      // No commits yet, create initial commit
      await git.commit({
        fs: this.options.fs,
        dir: this.options.dir,
        author: { name: 'KGEN', email: 'kgen@localhost' },
        message: 'Initial commit for KGEN operations'
      });
      currentCommit = await git.resolveRef({
        fs: this.options.fs,
        dir: this.options.dir,
        ref: 'HEAD'
      });
    }

    // Add receipt as Git note
    await git.addNote({
      fs: this.options.fs,
      dir: this.options.dir,
      ref: this.options.notesRef,
      oid: currentCommit,
      note: receiptContent,
      force: false // Never overwrite existing notes
    });

    // Cache receipt for quick access
    this.receiptCache.set(receiptHash, receipt);
    this.stats.operationsLogged++;

    return receiptHash;
  }

  /**
   * Retrieve receipt by hash
   * @param {string} receiptHash - Receipt hash to retrieve
   * @returns {Promise<Object|null>} Receipt or null if not found
   */
  async getReceipt(receiptHash) {
    // Check cache first
    if (this.receiptCache.has(receiptHash)) {
      return this.receiptCache.get(receiptHash);
    }

    // Search through Git notes
    try {
      const notes = await git.listNotes({
        fs: this.options.fs,
        dir: this.options.dir,
        ref: this.options.notesRef
      });

      for (const note of notes) {
        const noteContent = await git.readNote({
          fs: this.options.fs,
          dir: this.options.dir,
          ref: this.options.notesRef,
          oid: note.target
        });

        const calculatedHash = await this._calculateHash(noteContent);
        if (calculatedHash === receiptHash) {
          const receipt = JSON.parse(noteContent);
          this.receiptCache.set(receiptHash, receipt);
          return receipt;
        }
      }
    } catch (error) {
      console.warn('Error searching receipts:', error.message);
    }

    return null;
  }

  /**
   * List all receipts for audit trail
   * @param {Object} options - Filtering options
   * @returns {Promise<Array>} Array of receipts
   */
  async listReceipts(options = {}) {
    const receipts = [];

    try {
      const notes = await git.listNotes({
        fs: this.options.fs,
        dir: this.options.dir,
        ref: this.options.notesRef
      });

      for (const note of notes) {
        const noteContent = await git.readNote({
          fs: this.options.fs,
          dir: this.options.dir,
          ref: this.options.notesRef,
          oid: note.target
        });

        const receipt = JSON.parse(noteContent);

        // Apply filters
        if (options.operation && receipt.operation !== options.operation) continue;
        if (options.since && new Date(receipt.timestamp) < new Date(options.since)) continue;
        if (options.until && new Date(receipt.timestamp) > new Date(options.until)) continue;

        receipts.push(receipt);
      }
    } catch (error) {
      console.warn('Error listing receipts:', error.message);
    }

    // Sort by timestamp (newest first)
    return receipts.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  /**
   * Verify receipt integrity and authenticity
   * @param {string} receiptHash - Receipt hash to verify
   * @param {string} expectedSignature - Expected signature for verification
   * @returns {Promise<{valid: boolean, receipt: Object|null}>}
   */
  async verifyReceipt(receiptHash, expectedSignature = null) {
    const receipt = await this.getReceipt(receiptHash);
    if (!receipt) {
      return { valid: false, receipt: null };
    }

    // Verify content hash
    const receiptContent = JSON.stringify(receipt, null, 2);
    const calculatedHash = await this._calculateHash(receiptContent);
    const hashValid = calculatedHash === receiptHash;

    // Verify signature if provided
    let signatureValid = true;
    if (expectedSignature && receipt.signature !== expectedSignature) {
      signatureValid = false;
    }

    this.stats.receiptsVerified++;

    return {
      valid: hashValid && signatureValid,
      receipt,
      details: {
        hashValid,
        signatureValid,
        timestamp: receipt.timestamp,
        sequence: receipt.sequence
      }
    };
  }

  /**
   * Get repository status for audit purposes
   * @returns {Promise<Object>} Repository status
   */
  async getStatus() {
    const status = await git.statusMatrix({
      fs: this.options.fs,
      dir: this.options.dir
    });

    const commits = await git.log({
      fs: this.options.fs,
      dir: this.options.dir,
      depth: 10
    });

    return {
      files: status.length,
      commits: commits.length,
      receipts: this.stats.receiptsCreated,
      verified: this.stats.receiptsVerified,
      operations: this.stats.operationsLogged
    };
  }

  async _calculateHash(content) {
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = new Uint8Array(hashBuffer);
    const hashHex = Array.from(hashArray)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    return hashHex;
  }
}
```

---

## 3. PACKPORT IMPLEMENTATION BLUEPRINT

### Architecture Pattern: Streaming TAR with Deterministic Canonicalization

```javascript
/**
 * packages/kgen-core/src/ports/pack-port.js
 * Isomorphic TAR operations with streaming support
 */

import { pack as tarPack, extract as tarExtract } from 'tar-stream';
import { pipeline } from 'stream/promises';
import { Readable, Writable } from 'stream';
import { Buffer } from 'buffer';

export class PackPort {
  constructor(options = {}) {
    this.options = {
      // Canonical TAR settings
      timestamp: options.timestamp || 0, // Epoch 0 for determinism
      uid: options.uid || 0,
      gid: options.gid || 0,
      uname: options.uname || 'root',
      gname: options.gname || 'root',
      fileMode: options.fileMode || 0o644,
      dirMode: options.dirMode || 0o755,
      sortFiles: options.sortFiles !== false,
      stripTimes: options.stripTimes !== false,
      ...options
    };

    this.stats = {
      filesProcessed: 0,
      bytesProcessed: 0,
      archivesCreated: 0,
      archivesExtracted: 0
    };
  }

  /**
   * Create deterministic TAR archive from file entries
   * @param {Array} entries - Array of {path, content, isDirectory?}
   * @returns {Promise<Buffer>} Canonical TAR archive
   */
  async createArchive(entries) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      const pack = tarPack();

      // Collect output chunks
      pack.on('data', chunk => chunks.push(chunk));
      pack.on('end', () => {
        const archive = Buffer.concat(chunks);
        this.stats.archivesCreated++;
        this.stats.bytesProcessed += archive.length;
        resolve(archive);
      });
      pack.on('error', reject);

      // Normalize and sort entries
      const normalizedEntries = this._normalizeEntries(entries);
      if (this.options.sortFiles) {
        normalizedEntries.sort((a, b) => a.path.localeCompare(b.path));
      }

      // Add entries to archive
      let entryIndex = 0;
      const addNextEntry = () => {
        if (entryIndex >= normalizedEntries.length) {
          pack.finalize();
          return;
        }

        const entry = normalizedEntries[entryIndex++];
        this.stats.filesProcessed++;

        if (entry.isDirectory) {
          pack.entry({
            name: entry.path.endsWith('/') ? entry.path : entry.path + '/',
            type: 'directory',
            mode: this.options.dirMode,
            uid: this.options.uid,
            gid: this.options.gid,
            uname: this.options.uname,
            gname: this.options.gname,
            mtime: new Date(this.options.timestamp)
          }, '');
          setImmediate(addNextEntry);
        } else {
          const content = typeof entry.content === 'string'
            ? Buffer.from(entry.content, 'utf8')
            : entry.content;

          pack.entry({
            name: entry.path,
            size: content.length,
            mode: entry.mode || this.options.fileMode,
            uid: this.options.uid,
            gid: this.options.gid,
            uname: this.options.uname,
            gname: this.options.gname,
            mtime: new Date(this.options.timestamp)
          }, content);
          setImmediate(addNextEntry);
        }
      };

      addNextEntry();
    });
  }

  /**
   * Extract TAR archive to file entries
   * @param {Buffer} archiveBuffer - TAR archive buffer
   * @returns {Promise<Array>} Array of extracted entries
   */
  async extractArchive(archiveBuffer) {
    return new Promise((resolve, reject) => {
      const entries = [];
      const extract = tarExtract();

      extract.on('entry', (header, stream, next) => {
        const chunks = [];

        stream.on('data', chunk => chunks.push(chunk));
        stream.on('end', () => {
          const content = Buffer.concat(chunks);
          entries.push({
            path: header.name,
            content,
            isDirectory: header.type === 'directory',
            mode: header.mode,
            size: header.size,
            mtime: header.mtime,
            uid: header.uid,
            gid: header.gid
          });
          next();
        });
        stream.on('error', reject);
      });

      extract.on('finish', () => {
        this.stats.archivesExtracted++;
        this.stats.filesProcessed += entries.length;
        resolve(entries);
      });
      extract.on('error', reject);

      // Feed archive data to extractor
      const readable = Readable.from([archiveBuffer]);
      readable.pipe(extract);
    });
  }

  /**
   * Create streaming archive from async file generator
   * @param {AsyncGenerator} fileGenerator - Async generator of file entries
   * @returns {Promise<Readable>} Readable stream of TAR data
   */
  async createStreamingArchive(fileGenerator) {
    const pack = tarPack();

    // Process files asynchronously
    (async () => {
      try {
        const entries = [];
        for await (const entry of fileGenerator) {
          entries.push(entry);
        }

        // Normalize and sort entries
        const normalizedEntries = this._normalizeEntries(entries);
        if (this.options.sortFiles) {
          normalizedEntries.sort((a, b) => a.path.localeCompare(b.path));
        }

        // Add entries to archive
        for (const entry of normalizedEntries) {
          if (entry.isDirectory) {
            pack.entry({
              name: entry.path.endsWith('/') ? entry.path : entry.path + '/',
              type: 'directory',
              mode: this.options.dirMode,
              uid: this.options.uid,
              gid: this.options.gid,
              mtime: new Date(this.options.timestamp)
            }, '');
          } else {
            const content = typeof entry.content === 'string'
              ? Buffer.from(entry.content, 'utf8')
              : entry.content;

            pack.entry({
              name: entry.path,
              size: content.length,
              mode: entry.mode || this.options.fileMode,
              uid: this.options.uid,
              gid: this.options.gid,
              mtime: new Date(this.options.timestamp)
            }, content);
          }
        }

        pack.finalize();
      } catch (error) {
        pack.destroy(error);
      }
    })();

    return pack;
  }

  /**
   * Verify archive determinism by comparing hashes
   * @param {Buffer} archive1 - First archive
   * @param {Buffer} archive2 - Second archive
   * @returns {Promise<{deterministic: boolean, hash1: string, hash2: string}>}
   */
  async verifyDeterminism(archive1, archive2) {
    const hash1 = await this._calculateHash(archive1);
    const hash2 = await this._calculateHash(archive2);

    return {
      deterministic: hash1 === hash2,
      hash1,
      hash2,
      size1: archive1.length,
      size2: archive2.length
    };
  }

  /**
   * Get archive statistics and metadata
   * @param {Buffer} archiveBuffer - TAR archive
   * @returns {Promise<Object>} Archive metadata
   */
  async getArchiveInfo(archiveBuffer) {
    const entries = await this.extractArchive(archiveBuffer);
    const hash = await this._calculateHash(archiveBuffer);

    const fileCount = entries.filter(e => !e.isDirectory).length;
    const dirCount = entries.filter(e => e.isDirectory).length;
    const totalSize = entries.reduce((sum, e) => sum + (e.size || 0), 0);

    return {
      hash,
      size: archiveBuffer.length,
      entries: entries.length,
      files: fileCount,
      directories: dirCount,
      contentSize: totalSize,
      compressionRatio: totalSize > 0 ? archiveBuffer.length / totalSize : 0
    };
  }

  _normalizeEntries(entries) {
    return entries.map(entry => ({
      ...entry,
      path: entry.path.replace(/\\/g, '/'), // Normalize path separators
      mode: entry.mode || (entry.isDirectory ? this.options.dirMode : this.options.fileMode)
    }));
  }

  async _calculateHash(buffer) {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      // Browser environment
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = new Uint8Array(hashBuffer);
      return Array.from(hashArray).map(b => b.toString(16).padStart(2, '0')).join('');
    } else {
      // Node.js environment
      const { createHash } = await import('crypto');
      return createHash('sha256').update(buffer).digest('hex');
    }
  }
}
```

---

## 4. COMPILED RDF FILTERS IMPLEMENTATION

### Architecture Pattern: Compile-Time SPARQL Optimization

```javascript
/**
 * packages/kgen-core/src/rdf/compiled-filters.js
 * Compile-time RDF filter optimization system
 */

import { Parser, Store } from 'n3';
import { SPARQLParser } from 'sparqljs';

export class CompiledRDFFilters {
  constructor(options = {}) {
    this.options = {
      cacheSize: options.cacheSize || 1000,
      optimizeLevel: options.optimizeLevel || 'aggressive',
      enablePrecompilation: options.enablePrecompilation !== false,
      ...options
    };

    this.compiledQueries = new Map();
    this.lookupTables = new Map();
    this.stats = {
      queriesCompiled: 0,
      lookupsPrecomputed: 0,
      cacheHits: 0,
      cacheMisses: 0
    };
  }

  /**
   * Compile SPARQL query to optimized JavaScript function
   * @param {string} sparqlQuery - SPARQL SELECT query
   * @param {string} queryId - Unique identifier for caching
   * @returns {Promise<Function>} Compiled filter function
   */
  async compileGraphSelect(sparqlQuery, queryId = null) {
    const cacheKey = queryId || this._hashQuery(sparqlQuery);

    // Check cache first
    if (this.compiledQueries.has(cacheKey)) {
      this.stats.cacheHits++;
      return this.compiledQueries.get(cacheKey);
    }

    this.stats.cacheMisses++;

    // Parse SPARQL query
    const parser = new SPARQLParser();
    const parsedQuery = parser.parse(sparqlQuery);

    if (parsedQuery.queryType !== 'SELECT') {
      throw new Error('Only SELECT queries are supported for compilation');
    }

    // Analyze query structure
    const analysis = this._analyzeQuery(parsedQuery);

    // Generate optimized filter function
    const compiledFunction = this._generateFilterFunction(analysis);

    // Cache compiled function
    this.compiledQueries.set(cacheKey, compiledFunction);
    this.stats.queriesCompiled++;

    return compiledFunction;
  }

  /**
   * Pre-compile code list lookups for O(1) access
   * @param {Store} ontologyStore - N3 store containing ontology
   * @param {Array} codeListQueries - Array of code list SPARQL queries
   * @returns {Promise<Map>} Compiled lookup tables
   */
  async compileCodeListLookups(ontologyStore, codeListQueries) {
    const lookupTables = new Map();

    for (const query of codeListQueries) {
      const queryId = this._hashQuery(query.sparql);
      const compiledLookup = await this._compileCodeListQuery(ontologyStore, query);
      lookupTables.set(query.name || queryId, compiledLookup);
      this.stats.lookupsPrecomputed++;
    }

    this.lookupTables = lookupTables;
    return lookupTables;
  }

  /**
   * Apply compiled graph selection to RDF store
   * @param {Store} rdfStore - N3 store to filter
   * @param {string|Function} queryOrFunction - SPARQL query or compiled function
   * @returns {Promise<Store>} Filtered RDF store
   */
  async applyGraphSelect(rdfStore, queryOrFunction) {
    let filterFunction;

    if (typeof queryOrFunction === 'string') {
      filterFunction = await this.compileGraphSelect(queryOrFunction);
    } else {
      filterFunction = queryOrFunction;
    }

    const filteredStore = new Store();
    const allQuads = rdfStore.getQuads();

    // Apply compiled filter
    const filteredQuads = await filterFunction(allQuads, {
      store: rdfStore,
      lookups: this.lookupTables
    });

    // Add filtered quads to new store
    filteredStore.addQuads(filteredQuads);
    return filteredStore;
  }

  /**
   * Generate fast path capabilities lookup
   * @param {Array} pathConstraints - Array of path constraint objects
   * @returns {Promise<Function>} Compiled path capabilities function
   */
  async compilePathCapabilities(pathConstraints) {
    // Convert path constraints to efficient lookup structure
    const pathMap = new Map();
    const regexPatterns = [];

    for (const constraint of pathConstraints) {
      if (constraint.type === 'exact') {
        pathMap.set(constraint.path, constraint.allowed);
      } else if (constraint.type === 'pattern') {
        regexPatterns.push({
          regex: new RegExp(constraint.pattern),
          allowed: constraint.allowed
        });
      }
    }

    // Generate optimized path check function
    return function checkPathCapabilities(path, context = {}) {
      // Fast exact match lookup
      if (pathMap.has(path)) {
        return pathMap.get(path);
      }

      // Pattern matching for complex paths
      for (const pattern of regexPatterns) {
        if (pattern.regex.test(path)) {
          return pattern.allowed;
        }
      }

      // Default: restrictive policy
      return false;
    };
  }

  _analyzeQuery(parsedQuery) {
    const analysis = {
      variables: [],
      triplePatterns: [],
      filters: [],
      optimization: 'basic'
    };

    // Extract SELECT variables
    if (parsedQuery.variables) {
      analysis.variables = parsedQuery.variables.map(v => v.variable || v);
    }

    // Extract WHERE clause patterns
    if (parsedQuery.where) {
      analysis.triplePatterns = this._extractTriplePatterns(parsedQuery.where);
    }

    // Determine optimization strategy
    if (analysis.triplePatterns.length <= 3 && analysis.variables.length <= 5) {
      analysis.optimization = 'direct';
    } else if (analysis.triplePatterns.length <= 10) {
      analysis.optimization = 'indexed';
    } else {
      analysis.optimization = 'streaming';
    }

    return analysis;
  }

  _generateFilterFunction(analysis) {
    const { variables, triplePatterns, optimization } = analysis;

    if (optimization === 'direct') {
      return this._generateDirectFilter(variables, triplePatterns);
    } else if (optimization === 'indexed') {
      return this._generateIndexedFilter(variables, triplePatterns);
    } else {
      return this._generateStreamingFilter(variables, triplePatterns);
    }
  }

  _generateDirectFilter(variables, triplePatterns) {
    return async function directFilter(quads, context) {
      const results = [];
      const bindings = new Map();

      // Direct pattern matching for small queries
      for (const quad of quads) {
        let matches = true;
        bindings.clear();

        for (const pattern of triplePatterns) {
          if (!this._matchPattern(quad, pattern, bindings)) {
            matches = false;
            break;
          }
        }

        if (matches) {
          results.push(quad);
        }
      }

      return results;
    }.bind(this);
  }

  _generateIndexedFilter(variables, triplePatterns) {
    return async function indexedFilter(quads, context) {
      // Build indexes for efficient lookup
      const subjectIndex = new Map();
      const predicateIndex = new Map();
      const objectIndex = new Map();

      // Build indexes
      for (const quad of quads) {
        if (!subjectIndex.has(quad.subject.value)) {
          subjectIndex.set(quad.subject.value, []);
        }
        subjectIndex.get(quad.subject.value).push(quad);

        if (!predicateIndex.has(quad.predicate.value)) {
          predicateIndex.set(quad.predicate.value, []);
        }
        predicateIndex.get(quad.predicate.value).push(quad);

        if (!objectIndex.has(quad.object.value)) {
          objectIndex.set(quad.object.value, []);
        }
        objectIndex.get(quad.object.value).push(quad);
      }

      // Use indexes for pattern matching
      const results = [];
      const candidates = this._getCandidates(triplePatterns[0], {
        subjectIndex, predicateIndex, objectIndex
      });

      for (const quad of candidates) {
        const bindings = new Map();
        let matches = true;

        for (const pattern of triplePatterns) {
          if (!this._matchPattern(quad, pattern, bindings)) {
            matches = false;
            break;
          }
        }

        if (matches) {
          results.push(quad);
        }
      }

      return results;
    }.bind(this);
  }

  _generateStreamingFilter(variables, triplePatterns) {
    return async function streamingFilter(quads, context) {
      // Streaming filter for large datasets
      const results = [];
      const batchSize = 1000;

      for (let i = 0; i < quads.length; i += batchSize) {
        const batch = quads.slice(i, i + batchSize);
        const batchResults = await this._processBatch(batch, triplePatterns);
        results.push(...batchResults);

        // Yield control for non-blocking operation
        if (i % (batchSize * 10) === 0) {
          await new Promise(resolve => setImmediate(resolve));
        }
      }

      return results;
    }.bind(this);
  }

  async _compileCodeListQuery(ontologyStore, query) {
    // Execute query once at compile time
    const results = ontologyStore.querySync(query.sparql);

    // Build fast lookup table
    const lookupTable = new Map();
    for (const result of results) {
      if (query.keyVariable && query.valueVariable) {
        const key = result[query.keyVariable].value;
        const value = result[query.valueVariable].value;
        lookupTable.set(key, value);
      }
    }

    // Return optimized lookup function
    return function fastLookup(key) {
      return lookupTable.get(key) || null;
    };
  }

  _extractTriplePatterns(whereClause) {
    const patterns = [];

    function extractPatterns(clause) {
      if (clause.type === 'bgp') {
        patterns.push(...clause.triples);
      } else if (clause.patterns) {
        clause.patterns.forEach(extractPatterns);
      }
    }

    extractPatterns(whereClause);
    return patterns;
  }

  _matchPattern(quad, pattern, bindings) {
    // Implementation of pattern matching logic
    // This would include variable binding and literal matching
    return true; // Simplified for blueprint
  }

  _getCandidates(pattern, indexes) {
    // Get candidate quads using indexes
    // Implementation would select best index based on pattern
    return []; // Simplified for blueprint
  }

  async _processBatch(batch, patterns) {
    // Process batch of quads against patterns
    return batch.filter(quad => {
      // Simplified batch processing logic
      return true;
    });
  }

  _hashQuery(query) {
    return Buffer.from(query).toString('base64').slice(0, 16);
  }
}

export { CompiledRDFFilters };
```

---

## 5. ATTESTATION ENGINE INTEGRATION

### Architecture Pattern: End-to-End Cryptographic Attestation

```javascript
/**
 * packages/kgen-core/src/attestation/attestation-engine.js
 * Complete attestation pipeline with ByteStar compliance
 */

import { SignPort } from '../ports/sign-port.js';
import { GitPort } from '../ports/git-port.js';
import { PackPort } from '../ports/pack-port.js';

export class AttestationEngine {
  constructor(options = {}) {
    this.options = {
      signatureAlgorithm: options.signatureAlgorithm || 'ed25519',
      manifestVersion: options.manifestVersion || '1.0',
      enableAuditTrail: options.enableAuditTrail !== false,
      enablePackaging: options.enablePackaging !== false,
      ...options
    };

    // Initialize ports
    this.signPort = new SignPort({ algorithm: this.options.signatureAlgorithm });
    this.gitPort = new GitPort(options.git || {});
    this.packPort = new PackPort(options.pack || {});

    // Key management
    this.keyPair = null;
    this.attestationSequence = 0;

    // Statistics
    this.stats = {
      manifestsCreated: 0,
      signaturesGenerated: 0,
      receiptsLogged: 0,
      verificationsPassed: 0,
      verificationsFailed: 0
    };
  }

  /**
   * Initialize attestation system with key generation
   * @param {string} seed - Optional seed for deterministic keys
   * @returns {Promise<void>}
   */
  async initialize(seed = null) {
    await this.gitPort.initialize();
    this.keyPair = await this.signPort.generateKeyPair(seed);
  }

  /**
   * Create comprehensive attestation for generated artifact
   * @param {Object} artifact - Generated artifact with metadata
   * @param {Object} context - Generation context (graph, template, etc.)
   * @returns {Promise<Object>} Complete attestation package
   */
  async createAttestation(artifact, context = {}) {
    if (!this.keyPair) throw new Error('AttestationEngine not initialized');

    const attestationId = crypto.randomUUID();
    const timestamp = new Date().toISOString();

    // 1. Create canonical manifest
    const manifest = await this._createCanonicalManifest({
      id: attestationId,
      timestamp,
      sequence: this.attestationSequence++,
      artifact,
      context,
      generator: {
        name: 'KGEN',
        version: '2.0.0',
        algorithm: this.options.signatureAlgorithm
      }
    });

    // 2. Generate cryptographic signature
    const manifestBytes = JSON.stringify(manifest, null, 0);
    const signature = await this.signPort.sign(manifestBytes, this.keyPair.privateKey);
    const signatureB64 = Buffer.from(signature).toString('base64');

    // 3. Create signed attestation
    const signedAttestation = {
      manifest,
      signature: signatureB64,
      publicKey: this.signPort.exportPublicKey(this.keyPair.publicKey),
      algorithm: this.options.signatureAlgorithm,
      version: this.options.manifestVersion
    };

    // 4. Create audit receipt in Git notes
    if (this.options.enableAuditTrail) {
      const receiptHash = await this.gitPort.createReceipt({
        type: 'attestation_created',
        details: {
          attestationId,
          artifactHash: manifest.artifact.hash,
          signature: signatureB64,
          timestamp
        }
      }, signatureB64);

      signedAttestation.receiptHash = receiptHash;
      this.stats.receiptsLogged++;
    }

    // 5. Package attestation if requested
    if (this.options.enablePackaging) {
      const packagedAttestation = await this._packageAttestation(signedAttestation, artifact);
      signedAttestation.package = packagedAttestation;
    }

    // Update statistics
    this.stats.manifestsCreated++;
    this.stats.signaturesGenerated++;

    return signedAttestation;
  }

  /**
   * Verify attestation integrity and authenticity
   * @param {Object} signedAttestation - Attestation to verify
   * @param {Object} artifact - Original artifact for comparison
   * @returns {Promise<Object>} Verification result
   */
  async verifyAttestation(signedAttestation, artifact = null) {
    const verificationResult = {
      valid: false,
      details: {
        signatureValid: false,
        manifestValid: false,
        artifactValid: false,
        receiptValid: false,
        timestampValid: false
      },
      errors: []
    };

    try {
      // 1. Verify signature
      const manifestBytes = JSON.stringify(signedAttestation.manifest, null, 0);
      const signatureBytes = new Uint8Array(Buffer.from(signedAttestation.signature, 'base64'));
      const publicKeyBytes = this.signPort.importPublicKey(signedAttestation.publicKey);

      const signatureValid = await this.signPort.verify(
        signatureBytes,
        manifestBytes,
        publicKeyBytes
      );
      verificationResult.details.signatureValid = signatureValid;

      if (!signatureValid) {
        verificationResult.errors.push('Cryptographic signature verification failed');
      }

      // 2. Verify manifest structure
      const manifestValid = this._validateManifestStructure(signedAttestation.manifest);
      verificationResult.details.manifestValid = manifestValid;

      if (!manifestValid) {
        verificationResult.errors.push('Manifest structure validation failed');
      }

      // 3. Verify artifact hash if provided
      if (artifact) {
        const expectedHash = signedAttestation.manifest.artifact.hash;
        const actualHash = await this._calculateArtifactHash(artifact);
        const artifactValid = expectedHash === actualHash;
        verificationResult.details.artifactValid = artifactValid;

        if (!artifactValid) {
          verificationResult.errors.push('Artifact hash mismatch');
        }
      } else {
        verificationResult.details.artifactValid = true; // Skip if no artifact provided
      }

      // 4. Verify Git receipt if exists
      if (signedAttestation.receiptHash) {
        const receiptVerification = await this.gitPort.verifyReceipt(
          signedAttestation.receiptHash,
          signedAttestation.signature
        );
        verificationResult.details.receiptValid = receiptVerification.valid;

        if (!receiptVerification.valid) {
          verificationResult.errors.push('Git receipt verification failed');
        }
      } else {
        verificationResult.details.receiptValid = true; // Skip if no receipt
      }

      // 5. Verify timestamp is reasonable
      const manifestTime = new Date(signedAttestation.manifest.timestamp);
      const now = new Date();
      const maxAge = 365 * 24 * 60 * 60 * 1000; // 1 year
      const timestampValid = manifestTime <= now && (now - manifestTime) <= maxAge;
      verificationResult.details.timestampValid = timestampValid;

      if (!timestampValid) {
        verificationResult.errors.push('Timestamp validation failed');
      }

      // Overall validity
      verificationResult.valid = Object.values(verificationResult.details).every(v => v === true);

      if (verificationResult.valid) {
        this.stats.verificationsPassed++;
      } else {
        this.stats.verificationsFailed++;
      }

    } catch (error) {
      verificationResult.errors.push(`Verification error: ${error.message}`);
    }

    return verificationResult;
  }

  /**
   * Get attestation statistics and health metrics
   * @returns {Object} Attestation system statistics
   */
  getStats() {
    return {
      ...this.stats,
      keyPairInitialized: !!this.keyPair,
      publicKey: this.keyPair ? this.signPort.exportPublicKey(this.keyPair.publicKey) : null,
      algorithm: this.options.signatureAlgorithm,
      version: this.options.manifestVersion,
      sequenceNumber: this.attestationSequence
    };
  }

  /**
   * Export attestation in ByteStar-compliant format
   * @param {Object} signedAttestation - Attestation to export
   * @returns {Object} ByteStar-compliant attestation format
   */
  exportByteStarFormat(signedAttestation) {
    return {
      '@context': 'https://bytestar.org/attestation/v1',
      '@type': 'CodeGenerationAttestation',
      id: signedAttestation.manifest.id,
      timestamp: signedAttestation.manifest.timestamp,
      generator: signedAttestation.manifest.generator,
      artifact: {
        hash: signedAttestation.manifest.artifact.hash,
        size: signedAttestation.manifest.artifact.size,
        type: signedAttestation.manifest.artifact.type
      },
      signature: {
        value: signedAttestation.signature,
        algorithm: signedAttestation.algorithm,
        publicKey: signedAttestation.publicKey
      },
      provenance: {
        inputHash: signedAttestation.manifest.context?.inputHash,
        templateHash: signedAttestation.manifest.context?.templateHash,
        receipt: signedAttestation.receiptHash
      }
    };
  }

  async _createCanonicalManifest(manifestData) {
    // Create deterministic manifest structure
    const canonical = {
      id: manifestData.id,
      version: this.options.manifestVersion,
      timestamp: manifestData.timestamp,
      sequence: manifestData.sequence,
      generator: manifestData.generator,
      artifact: {
        hash: await this._calculateArtifactHash(manifestData.artifact),
        size: this._calculateArtifactSize(manifestData.artifact),
        type: manifestData.artifact.type || 'unknown',
        metadata: manifestData.artifact.metadata || {}
      },
      context: {
        inputHash: manifestData.context.inputHash || null,
        templateHash: manifestData.context.templateHash || null,
        parameters: manifestData.context.parameters || {},
        environment: {
          platform: typeof process !== 'undefined' ? process.platform : 'browser',
          nodeVersion: typeof process !== 'undefined' ? process.version : null,
          timestamp: manifestData.timestamp
        }
      }
    };

    // Sort keys for deterministic serialization
    return this._sortObjectKeys(canonical);
  }

  async _packageAttestation(signedAttestation, artifact) {
    // Create TAR package containing attestation and artifact
    const entries = [
      {
        path: 'attestation.json',
        content: JSON.stringify(signedAttestation, null, 2)
      },
      {
        path: 'artifact.dat',
        content: typeof artifact.content === 'string'
          ? Buffer.from(artifact.content, 'utf8')
          : artifact.content
      }
    ];

    const packageBuffer = await this.packPort.createArchive(entries);
    const packageHash = await this._calculateHash(packageBuffer);

    return {
      hash: packageHash,
      size: packageBuffer.length,
      format: 'tar',
      entries: entries.length
    };
  }

  _validateManifestStructure(manifest) {
    const requiredFields = ['id', 'version', 'timestamp', 'generator', 'artifact'];
    return requiredFields.every(field => manifest.hasOwnProperty(field));
  }

  async _calculateArtifactHash(artifact) {
    const content = typeof artifact.content === 'string'
      ? artifact.content
      : JSON.stringify(artifact);
    return this._calculateHash(Buffer.from(content, 'utf8'));
  }

  _calculateArtifactSize(artifact) {
    if (artifact.size) return artifact.size;
    const content = typeof artifact.content === 'string'
      ? artifact.content
      : JSON.stringify(artifact);
    return Buffer.from(content, 'utf8').length;
  }

  async _calculateHash(buffer) {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      // Browser environment
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = new Uint8Array(hashBuffer);
      return Array.from(hashArray).map(b => b.toString(16).padStart(2, '0')).join('');
    } else {
      // Node.js environment
      const { createHash } = await import('crypto');
      return createHash('sha256').update(buffer).digest('hex');
    }
  }

  _sortObjectKeys(obj) {
    if (typeof obj !== 'object' || obj === null) return obj;
    if (Array.isArray(obj)) return obj.map(this._sortObjectKeys.bind(this));

    const sorted = {};
    Object.keys(obj).sort().forEach(key => {
      sorted[key] = this._sortObjectKeys(obj[key]);
    });
    return sorted;
  }
}
```

---

## SUMMARY

These implementation blueprints provide the detailed technical foundation for completing the KGEN thin roadmap migration. Each component is designed to:

1. **Maintain Determinism** - All operations produce identical outputs for identical inputs
2. **Support Isomorphic Operation** - Components work in both Node.js and browser environments
3. **Enable Cryptographic Attestation** - Full end-to-end verification and audit trails
4. **Optimize for Performance** - Compile-time optimizations and efficient algorithms
5. **Ensure ByteStar Compliance** - Production-ready attestation and packaging

The blueprints can be implemented incrementally, with each component tested independently before integration. The total implementation effort is estimated at 4 weeks with the existing 80% foundation providing a solid base for the critical 20% completion effort.