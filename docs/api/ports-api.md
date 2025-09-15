# KGEN Port System API Reference

The KGEN port system provides clean, dependency-injected interfaces to external systems while maintaining deterministic, cross-platform behavior. This documentation covers the complete port architecture including interfaces, adapters, and integration patterns.

## Table of Contents

- [Port Architecture Overview](#port-architecture-overview)
- [Port Interface Contracts](#port-interface-contracts)
- [Production Adapters](#production-adapters)
- [SignPort - Cryptographic Signing](#signport---cryptographic-signing)
- [GitPort - Git Operations](#gitport---git-operations)
- [PackPort - Archive Operations](#packport---archive-operations)
- [CasPort - Content-Addressed Storage](#casport---content-addressed-storage)
- [RdfPort - RDF Processing](#rdfport---rdf-processing)
- [Integrated Workflows](#integrated-workflows)
- [Testing with Port Doubles](#testing-with-port-doubles)
- [Examples](#examples)

## Port Architecture Overview

KGEN uses a **hexagonal architecture** pattern where external dependencies are abstracted behind port interfaces. This enables:

- **Testability**: Easy mocking and stubbing for unit tests
- **Flexibility**: Swap implementations without changing core logic
- **Determinism**: Control external behavior for reproducible builds
- **Platform Independence**: Run in any JavaScript environment

### Port vs Adapter Pattern

```javascript
// Port (Interface) - What the system needs
export const FileSystemPort = {
  async readFile(path, encoding) {
    throw new Error('FileSystemPort.readFile not implemented');
  },
  async writeFile(path, content, options) {
    throw new Error('FileSystemPort.writeFile not implemented');
  }
};

// Adapter (Implementation) - How it's actually done
export class NodeFileSystemAdapter {
  async readFile(path, encoding = 'utf8') {
    return await fs.readFile(path, encoding);
  }
  async writeFile(path, content, options = {}) {
    return await fs.writeFile(path, content, options);
  }
}

// Test Double - Controlled implementation for testing
export class MemoryFileSystemAdapter {
  constructor() {
    this.files = new Map();
  }
  async readFile(path) {
    if (!this.files.has(path)) {
      throw new Error(`ENOENT: no such file '${path}'`);
    }
    return this.files.get(path);
  }
  async writeFile(path, content) {
    this.files.set(path, content);
  }
}
```

### Dependency Injection Integration

```javascript
import { makeKgen, createProductionAdapters } from '@kgen/core';

// Production setup
const kgen = await makeKgen({
  ports: createProductionAdapters()
});

// Test setup
const testKgen = await makeKgen({
  ports: {
    fileSystem: new MemoryFileSystemAdapter(),
    clock: new DeterministicClockAdapter(1640995200000),
    rng: new SeededRNGAdapter(12345)
  }
});
```

## ## Port Architecture Benefits

### 1. **Testability**
- Easy unit testing with controlled behavior
- No external dependencies in tests
- Deterministic test execution
- Fast test suite execution

### 2. **Flexibility**
- Swap implementations based on environment
- Support multiple backends (Node.js, browser, serverless)
- Easy integration with existing systems
- Progressive enhancement capabilities

### 3. **Determinism**
- Reproducible builds across environments
- Controlled randomness and timing
- Consistent output for same inputs
- Cryptographic verification support

### 4. **Platform Independence**
- Works in Node.js, browsers, and edge environments
- Zero native dependencies
- Pure JavaScript implementations
- Streaming support for large operations

### 5. **Security**
- Isolated external interactions
- Controlled system access
- Audit trail support
- Cryptographic attestation

## Port Interface Contracts

All KGEN ports implement standardized interfaces that define contracts for external operations.

### FileSystemPort Interface

```javascript
export const FileSystemPort = {
  /**
   * Read file contents
   * @param {string} path - File path
   * @param {string} encoding - Text encoding (default: 'utf8')
   * @returns {Promise<string>} File contents
   */
  async readFile(path, encoding = 'utf8') {
    throw new Error('FileSystemPort.readFile not implemented');
  },

  /**
   * Write file contents
   * @param {string} path - File path
   * @param {string|Buffer} content - Content to write
   * @param {Object} options - Write options
   * @returns {Promise<void>}
   */
  async writeFile(path, content, options = {}) {
    throw new Error('FileSystemPort.writeFile not implemented');
  },

  /**
   * Check if file exists
   * @param {string} path - File path
   * @returns {Promise<boolean>}
   */
  async exists(path) {
    throw new Error('FileSystemPort.exists not implemented');
  },

  /**
   * Get file statistics
   * @param {string} path - File path
   * @returns {Promise<Object>} File stats
   */
  async stat(path) {
    throw new Error('FileSystemPort.stat not implemented');
  },

  /**
   * Create directory
   * @param {string} path - Directory path
   * @param {Object} options - Creation options
   * @returns {Promise<void>}
   */
  async mkdir(path, options = {}) {
    throw new Error('FileSystemPort.mkdir not implemented');
  },

  /**
   * Remove directory
   * @param {string} path - Directory path
   * @param {Object} options - Removal options
   * @returns {Promise<void>}
   */
  async rmdir(path, options = {}) {
    throw new Error('FileSystemPort.rmdir not implemented');
  }
};
```

### RDFStorePort Interface

```javascript
export const RDFStorePort = {
  /**
   * Execute SPARQL query
   * @param {string} sparql - SPARQL query string
   * @returns {Promise<Object>} Query results
   */
  async query(sparql) {
    throw new Error('RDFStorePort.query not implemented');
  },

  /**
   * Add triple to store
   * @param {string} subject - Subject URI
   * @param {string} predicate - Predicate URI
   * @param {string} object - Object URI or literal
   * @returns {Promise<void>}
   */
  async add(subject, predicate, object) {
    throw new Error('RDFStorePort.add not implemented');
  },

  /**
   * Remove triple from store
   * @param {string} subject - Subject URI
   * @param {string} predicate - Predicate URI
   * @param {string} object - Object URI or literal
   * @returns {Promise<void>}
   */
  async remove(subject, predicate, object) {
    throw new Error('RDFStorePort.remove not implemented');
  },

  /**
   * Get store size
   * @returns {Promise<number>} Number of triples
   */
  async size() {
    throw new Error('RDFStorePort.size not implemented');
  },

  /**
   * Clear all triples
   * @returns {Promise<void>}
   */
  async clear() {
    throw new Error('RDFStorePort.clear not implemented');
  },

  /**
   * Add namespace mapping
   * @param {string} prefix - Namespace prefix
   * @param {string} uri - Namespace URI
   * @returns {Promise<void>}
   */
  async addNamespace(prefix, uri) {
    throw new Error('RDFStorePort.addNamespace not implemented');
  },

  /**
   * Get namespace URI
   * @param {string} prefix - Namespace prefix
   * @returns {Promise<string>} Namespace URI
   */
  async getNamespace(prefix) {
    throw new Error('RDFStorePort.getNamespace not implemented');
  }
};
```

### TemplateEnginePort Interface

```javascript
export const TemplateEnginePort = {
  /**
   * Render template by name
   * @param {string} templateName - Template identifier
   * @param {Object} context - Template context variables
   * @returns {Promise<string>} Rendered content
   */
  async render(templateName, context = {}) {
    throw new Error('TemplateEnginePort.render not implemented');
  },

  /**
   * Render template string
   * @param {string} templateString - Template content
   * @param {Object} context - Template context variables
   * @returns {Promise<string>} Rendered content
   */
  async renderString(templateString, context = {}) {
    throw new Error('TemplateEnginePort.renderString not implemented');
  },

  /**
   * Add custom filter
   * @param {string} name - Filter name
   * @param {Function} filterFn - Filter function
   * @returns {void}
   */
  addFilter(name, filterFn) {
    throw new Error('TemplateEnginePort.addFilter not implemented');
  },

  /**
   * Load template from file
   * @param {string} path - Template file path
   * @returns {Promise<string>} Template content
   */
  async loadTemplate(path) {
    throw new Error('TemplateEnginePort.loadTemplate not implemented');
  }
};
```

### CachePort Interface

```javascript
export const CachePort = {
  /**
   * Get cached value
   * @param {string} key - Cache key
   * @returns {Promise<any>} Cached value or null
   */
  async get(key) {
    throw new Error('CachePort.get not implemented');
  },

  /**
   * Set cached value
   * @param {string} key - Cache key
   * @param {any} value - Value to cache
   * @param {number} ttl - Time-to-live in milliseconds
   * @returns {Promise<void>}
   */
  async set(key, value, ttl = null) {
    throw new Error('CachePort.set not implemented');
  },

  /**
   * Check if key exists in cache
   * @param {string} key - Cache key
   * @returns {Promise<boolean>}
   */
  async has(key) {
    throw new Error('CachePort.has not implemented');
  },

  /**
   * Delete cached value
   * @param {string} key - Cache key
   * @returns {Promise<boolean>} True if deleted
   */
  async delete(key) {
    throw new Error('CachePort.delete not implemented');
  },

  /**
   * Clear all cached values
   * @returns {Promise<void>}
   */
  async clear() {
    throw new Error('CachePort.clear not implemented');
  },

  /**
   * Get cache statistics
   * @returns {Promise<Object>} Cache stats
   */
  async getStats() {
    throw new Error('CachePort.getStats not implemented');
  }
};
```

### ClockPort Interface

```javascript
export const ClockPort = {
  /**
   * Get current timestamp
   * @returns {number} Current timestamp in milliseconds
   */
  now() {
    throw new Error('ClockPort.now not implemented');
  },

  /**
   * Get current date
   * @returns {Date} Current date object
   */
  date() {
    throw new Error('ClockPort.date not implemented');
  },

  /**
   * Get current ISO timestamp
   * @returns {string} ISO timestamp string
   */
  timestamp() {
    throw new Error('ClockPort.timestamp not implemented');
  }
};
```

### RNGPort Interface

```javascript
export const RNGPort = {
  /**
   * Generate random number
   * @returns {number} Random number between 0 and 1
   */
  random() {
    throw new Error('RNGPort.random not implemented');
  },

  /**
   * Generate UUID
   * @returns {string} UUID string
   */
  uuid() {
    throw new Error('RNGPort.uuid not implemented');
  },

  /**
   * Seed random number generator
   * @param {number} value - Seed value
   * @returns {void}
   */
  seed(value) {
    throw new Error('RNGPort.seed not implemented');
  }
};
```

## Production Adapters

### FileSystemAdapter

Production implementation using Node.js fs module:

```javascript
import { readFile, writeFile, stat, mkdir, rm } from 'fs/promises';
import { existsSync } from 'fs';

export class FileSystemAdapter {
  async readFile(path, encoding = 'utf8') {
    return await readFile(path, encoding);
  }

  async writeFile(path, content, options = {}) {
    return await writeFile(path, content, options);
  }

  async exists(path) {
    return existsSync(path);
  }

  async stat(path) {
    return await stat(path);
  }

  async mkdir(path, options = { recursive: true }) {
    return await mkdir(path, options);
  }

  async rmdir(path, options = { recursive: true }) {
    return await rm(path, options);
  }
}
```

### RDFStoreAdapter

Production implementation using N3.js:

```javascript
import { Store, DataFactory } from 'n3';

export class RDFStoreAdapter {
  constructor() {
    this.store = new Store();
    this.namespaces = new Map([
      ['rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'],
      ['rdfs', 'http://www.w3.org/2000/01/rdf-schema#'],
      ['owl', 'http://www.w3.org/2002/07/owl#'],
      ['xsd', 'http://www.w3.org/2001/XMLSchema#'],
      ['kgen', 'https://kgen.io/ontology#']
    ]);
  }

  async query(sparql) {
    // Basic SPARQL implementation - would integrate with proper SPARQL engine
    const results = [];
    const quads = this.store.getQuads();

    if (sparql.includes('SELECT')) {
      for (const quad of quads) {
        results.push({
          subject: quad.subject,
          predicate: quad.predicate,
          object: quad.object
        });
      }
    }

    return { bindings: results };
  }

  async add(subject, predicate, object) {
    const quad = DataFactory.quad(
      DataFactory.namedNode(subject),
      DataFactory.namedNode(predicate),
      typeof object === 'string' ? DataFactory.literal(object) : DataFactory.namedNode(object)
    );
    this.store.addQuad(quad);
  }

  async remove(subject, predicate, object) {
    const quad = DataFactory.quad(
      DataFactory.namedNode(subject),
      DataFactory.namedNode(predicate),
      typeof object === 'string' ? DataFactory.literal(object) : DataFactory.namedNode(object)
    );
    this.store.removeQuad(quad);
  }

  async size() {
    return this.store.size;
  }

  async clear() {
    this.store.removeQuads(this.store.getQuads());
  }

  async addNamespace(prefix, uri) {
    this.namespaces.set(prefix, uri);
  }

  async getNamespace(prefix) {
    return this.namespaces.get(prefix);
  }

  getStore() {
    return this.store;
  }
}
```

### Creating Production Adapters

```javascript
import { createProductionAdapters } from '@kgen/core';

// Get complete set of production adapters
const adapters = createProductionAdapters();

// Individual adapter creation
const fileSystem = new FileSystemAdapter();
const rdfStore = new RDFStoreAdapter();
const cache = new MemoryCacheAdapter(1000);
const logger = new ConsoleLoggerAdapter();
const clock = new SystemClockAdapter();
const rng = new CryptoRNGAdapter();
```

## SignPort - Cryptographic Signing

Implements deterministic digital signatures using Noble crypto libraries.

### Features

- **Ed25519** - High-performance signatures (default)
- **secp256k1** - Bitcoin-compatible signatures
- **Deterministic generation** - Reproducible signatures
- **Key management** - Generation, validation, and format conversion

### Constructor

```javascript
import { SignPort, SignatureScheme, KeyFormat } from '@kgen/core';

const signPort = new SignPort({
  defaultScheme: SignatureScheme.ED25519,
  enableKeyValidation: true,
  enableSignatureVerification: true
});
```

#### Configuration Options

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `defaultScheme` | string | `'ed25519'` | Default signature scheme |
| `enableKeyValidation` | boolean | `true` | Validate keys before use |
| `enableSignatureVerification` | boolean | `true` | Verify signatures after creation |

### Constants

```javascript
// Supported signature schemes
export const SignatureScheme = {
  ED25519: 'ed25519',
  SECP256K1: 'secp256k1'
};

// Key output formats
export const KeyFormat = {
  RAW: 'raw',      // Uint8Array
  HEX: 'hex',      // Hexadecimal string
  BASE64: 'base64' // Base64 string
};
```

### Methods

#### `generateKeyPair(scheme?, format?)`

Generate a new cryptographic key pair.

```javascript
// Generate Ed25519 key pair in hex format (default)
const { privateKey, publicKey } = await signPort.generateKeyPair();

// Generate secp256k1 key pair in base64 format
const keyPair = await signPort.generateKeyPair(
  SignatureScheme.SECP256K1,
  KeyFormat.BASE64
);

console.log('Private Key:', keyPair.privateKey);
console.log('Public Key:', keyPair.publicKey);
```

**Returns:**
```typescript
{
  privateKey: string | Uint8Array,
  publicKey: string | Uint8Array,
  scheme: string,
  format: string
}
```

#### `sign(content, privateKey, scheme?, options?)`

Sign content with a private key.

```javascript
const content = Buffer.from('Hello, World!');
const signature = await signPort.sign(content, privateKey);

console.log('Signature:', signature);
console.log('Content Hash:', signature.contentHash);
```

**Parameters:**
- `content`: Buffer or string to sign
- `privateKey`: Private key in any supported format
- `scheme`: Signature scheme (optional)
- `options`: Additional options (optional)

**Returns:**
```typescript
{
  signature: string,
  contentHash: string,
  scheme: string,
  timestamp: number,
  metadata: object
}
```

#### `verify(content, signature, publicKey, scheme?)`

Verify a signature against content and public key.

```javascript
const isValid = await signPort.verify(
  content,
  signature.signature,
  publicKey,
  SignatureScheme.ED25519
);

console.log('Signature valid:', isValid);
```

#### `createDeterministicSignature(content, privateKey, scheme?)`

Create a signature with deterministic attestation metadata.

```javascript
const deterministicSig = await signPort.createDeterministicSignature(
  content,
  privateKey
);

console.log('Attestation:', deterministicSig.attestation);
```

**Returns:**
```typescript
{
  signature: string,
  contentHash: string,
  attestation: {
    signer: string,
    timestamp: number,
    scheme: string,
    contentHash: string,
    metadata: object
  }
}
```

#### `convertKeyFormat(key, fromFormat, toFormat)`

Convert key between different formats.

```javascript
const hexKey = await signPort.convertKeyFormat(
  rawKey,
  KeyFormat.RAW,
  KeyFormat.HEX
);
```

#### `validateKeyPair(privateKey, publicKey, scheme?)`

Validate that a key pair is mathematically correct.

```javascript
const isValid = await signPort.validateKeyPair(privateKey, publicKey);
console.log('Key pair valid:', isValid);
```

### Ed25519 Example

```javascript
import { SignPort, SignatureScheme } from '@kgen/core';

const signPort = new SignPort();

// Generate Ed25519 key pair
const keys = await signPort.generateKeyPair(SignatureScheme.ED25519);

// Sign content
const content = 'Important document content';
const signature = await signPort.sign(content, keys.privateKey);

// Verify signature
const isValid = await signPort.verify(
  content,
  signature.signature,
  keys.publicKey
);

console.log('Signature verification:', isValid);
```

### secp256k1 Example

```javascript
// Generate Bitcoin-compatible key pair
const keys = await signPort.generateKeyPair(SignatureScheme.SECP256K1);

// Create deterministic signature for blockchain
const deterministicSig = await signPort.createDeterministicSignature(
  transactionData,
  keys.privateKey,
  SignatureScheme.SECP256K1
);
```

## GitPort - Git Operations

Provides cross-platform Git operations using isomorphic-git.

### Features

- **Git Notes** - Store receipts and audit trails
- **Pure JavaScript** - No native Git dependency
- **Cross-platform** - Works everywhere JavaScript runs
- **Deterministic** - Reproducible Git operations

### Constructor

```javascript
import { GitPort, ReceiptType } from '@kgen/core';

const gitPort = new GitPort({
  gitDir: './my-repo',
  workDir: './my-repo',
  notesRef: 'refs/notes/kgen-receipts',
  author: {
    name: 'KGEN System',
    email: 'kgen@localhost'
  },
  enableSignedCommits: false,
  defaultBranch: 'main'
});
```

#### Configuration Options

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `gitDir` | string | `process.cwd()` | Git repository directory |
| `workDir` | string | `process.cwd()` | Working directory |
| `notesRef` | string | `'refs/notes/kgen-receipts'` | Git notes reference |
| `author` | object | `{ name: 'KGEN System', email: 'kgen@localhost' }` | Commit author |
| `enableSignedCommits` | boolean | `false` | Enable GPG-signed commits |
| `defaultBranch` | string | `'main'` | Default branch name |

### Constants

```javascript
export const ReceiptType = {
  CONTENT_STORED: 'content_stored',
  CONTENT_RETRIEVED: 'content_retrieved',
  DIFF_GENERATED: 'diff_generated',
  DIFF_APPLIED: 'diff_applied',
  ATTESTATION_CREATED: 'attestation_created'
};
```

### Methods

#### `init()`

Initialize Git repository if it doesn't exist.

```javascript
const result = await gitPort.init();
console.log('Repository status:', result.status); // 'existing' or 'created'
```

#### `storeReceipt(receipt)`

Store a receipt in Git notes for audit trail.

```javascript
const receipt = {
  type: ReceiptType.CONTENT_STORED,
  operation: 'store',
  hash: 'sha256:abc123...',
  details: {
    key: 'my-artifact',
    size: 1024,
    timestamp: Date.now()
  }
};

const storedReceipt = await gitPort.storeReceipt(receipt);
console.log('Receipt ID:', storedReceipt.id);
```

#### `getReceipt(id)`

Retrieve a specific receipt by ID.

```javascript
const receipt = await gitPort.getReceipt('receipt-12345');
console.log('Retrieved receipt:', receipt);
```

#### `getAllReceipts(options?)`

Get all receipts with optional filtering.

```javascript
// Get all receipts
const allReceipts = await gitPort.getAllReceipts();

// Filter by type
const storageReceipts = await gitPort.getAllReceipts({
  type: ReceiptType.CONTENT_STORED
});

// Filter by time range
const recentReceipts = await gitPort.getAllReceipts({
  since: Date.now() - 86400000, // Last 24 hours
  until: Date.now()
});
```

#### `createAttestationCommit(attestation, options?)`

Create a Git commit with attestation data.

```javascript
const attestation = {
  signer: 'user@example.com',
  timestamp: Date.now(),
  contentHash: 'sha256:def456...',
  metadata: { purpose: 'code-signing' }
};

const commit = await gitPort.createAttestationCommit(attestation, {
  commitMessage: 'Add code signing attestation',
  filename: 'attestation-def456.json'
});

console.log('Attestation commit:', commit.oid);
```

#### `exportAuditTrail(format?)`

Export complete audit trail of all receipts.

```javascript
// Export as JSON
const jsonTrail = await gitPort.exportAuditTrail('json');

// Export as CSV
const csvTrail = await gitPort.exportAuditTrail('csv');

// Export as Git log
const gitLogTrail = await gitPort.exportAuditTrail('git-log');
```

#### `verifyIntegrity()`

Verify integrity of Git notes and audit trail.

```javascript
const integrity = await gitPort.verifyIntegrity();

if (integrity.valid) {
  console.log('Audit trail integrity verified');
} else {
  console.error('Integrity violations:', integrity.violations);
}
```

### Git Notes Example

```javascript
import { GitPort, ReceiptType } from '@kgen/core';

const gitPort = new GitPort({ gitDir: './my-project' });
await gitPort.init();

// Store operation receipt
const receipt = await gitPort.storeReceipt({
  type: ReceiptType.CONTENT_STORED,
  operation: 'artifact_generated',
  hash: 'sha256:abc123...',
  details: {
    template: 'api-service',
    output: './generated/UserAPI.js',
    size: 2048
  }
});

// Export audit trail
const auditTrail = await gitPort.exportAuditTrail('json');
console.log('Audit trail entries:', auditTrail.length);
```

## PackPort - Archive Operations

Provides deterministic TAR archive creation with streaming support.

### Features

- **Deterministic TAR** - Same input produces identical output
- **Streaming operations** - Handle large archives efficiently
- **Compression support** - Built-in gzip compression
- **Canonical metadata** - Normalized timestamps and permissions

### Constructor

```javascript
import { PackPort, CompressionType, ArchiveFormat } from '@kgen/core';

const packPort = new PackPort({
  compression: CompressionType.GZIP,
  enableDeterministic: true,
  maxFileSize: 100 * 1024 * 1024, // 100MB
  stripTimestamps: true,
  sortEntries: true,
  defaultMode: 0o644,
  defaultDirMode: 0o755
});
```

#### Configuration Options

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `compression` | string | `'none'` | Compression type |
| `enableDeterministic` | boolean | `true` | Enable deterministic mode |
| `maxFileSize` | number | `104857600` | Maximum file size (100MB) |
| `stripTimestamps` | boolean | `true` | Remove timestamps for determinism |
| `sortEntries` | boolean | `true` | Sort entries alphabetically |
| `defaultMode` | number | `0o644` | Default file permissions |
| `defaultDirMode` | number | `0o755` | Default directory permissions |

### Constants

```javascript
export const CompressionType = {
  NONE: 'none',
  GZIP: 'gzip'
};

export const ArchiveFormat = {
  TAR: 'tar',
  TAR_GZ: 'tar.gz'
};
```

### Methods

#### `createArchive(sourcePath, outputPath?, options?)`

Create deterministic TAR archive from directory.

```javascript
// Create uncompressed archive
const result = await packPort.createArchive('./source-dir', './output.tar');

// Create compressed archive
const gzipResult = await packPort.createArchive(
  './source-dir',
  './output.tar.gz',
  { compression: CompressionType.GZIP }
);

console.log('Archive hash:', result.hash);
console.log('Compression ratio:', result.compressionRatio);
```

**Returns:**
```typescript
{
  buffer: Buffer,           // Archive data
  hash: string,            // SHA-256 hash
  size: number,            // Archive size in bytes
  originalSize: number,    // Original content size
  compressionRatio: number,// Compression ratio
  entries: number,         // Number of entries
  format: string          // Archive format
}
```

#### `extractArchive(archiveData, outputPath, options?)`

Extract TAR archive to directory.

```javascript
const archiveBuffer = await fs.readFile('./archive.tar.gz');

const result = await packPort.extractArchive(
  archiveBuffer,
  './extracted/',
  { createDirectories: true }
);

console.log('Extracted files:', result.extractedFiles);
```

#### `listArchiveContents(archiveData)`

List contents of archive without extracting.

```javascript
const contents = await packPort.listArchiveContents(archiveBuffer);

contents.forEach(entry => {
  console.log(`${entry.type}: ${entry.name} (${entry.size} bytes)`);
});
```

#### `validateArchive(archiveData)`

Validate archive integrity and structure.

```javascript
const validation = await packPort.validateArchive(archiveBuffer);

if (validation.valid) {
  console.log('Archive is valid');
} else {
  console.error('Validation errors:', validation.errors);
}
```

#### `streamArchiveCreation(sourcePath, options?)`

Create archive using streaming for large directories.

```javascript
import { pipeline } from 'stream/promises';

const { packStream, hashStream } = packPort.streamArchiveCreation('./large-dir', {
  compression: CompressionType.GZIP
});

await pipeline(
  packStream,
  hashStream,
  fs.createWriteStream('./large-archive.tar.gz')
);

console.log('Stream processing complete');
```

### Deterministic Archive Example

```javascript
import { PackPort, CompressionType } from '@kgen/core';

const packPort = new PackPort({
  enableDeterministic: true,
  compression: CompressionType.GZIP
});

// Create two identical archives from same source
const result1 = await packPort.createArchive('./my-source');
const result2 = await packPort.createArchive('./my-source');

// Hashes will be identical due to deterministic processing
console.log('Hash 1:', result1.hash);
console.log('Hash 2:', result2.hash);
console.log('Identical:', result1.hash === result2.hash); // true
```

## Integrated Workflows

The `createIntegratedPorts` function provides high-level workflows that combine multiple ports.

### ByteStar Compliance Workflow

Complete workflow for ByteStar-compliant signed archives with audit trail.

```javascript
import { createIntegratedPorts } from '@kgen/core';

const ports = await createIntegratedPorts({
  enableSigning: true,
  enableGit: true,
  enablePacking: true
});

// Create ByteStar-compliant bundle
const bundle = await ports.createByteStarCompliantBundle(
  './source-directory',
  privateKey,
  {
    signatureScheme: 'ed25519',
    compression: 'gzip'
  }
);

console.log('Compliance:', bundle.compliance);
console.log('Archive hash:', bundle.archive.hash);
console.log('Signature:', bundle.signature.signature);
console.log('Attestation commit:', bundle.attestation.commit);
```

### Signed Attestation Workflow

Create cryptographically signed attestations with Git audit trail.

```javascript
const attestation = await ports.createSignedAttestation(
  documentContent,
  privateKey,
  {
    commitMessage: 'Document attestation',
    filename: 'doc-attestation.json'
  }
);

console.log('Signature created:', attestation.signature.signature);
console.log('Git commit:', attestation.attestation.commit);
```

### Signed Archive Workflow

Create and sign archives with integrated receipt storage.

```javascript
const signedArchive = await ports.createSignedArchive(
  './release-v1.0',
  privateKey,
  {
    compression: 'gzip',
    signatureScheme: 'ed25519'
  }
);

console.log('Archive signed and stored');
console.log('Receipt:', signedArchive.receipt);
```

## Examples

### Complete Signing Workflow

```javascript
import { createIntegratedPorts, SignatureScheme } from '@kgen/core';

async function signReleasePackage() {
  // Initialize integrated ports
  const ports = await createIntegratedPorts({
    enableSigning: true,
    enableGit: true,
    enablePacking: true,
    gitOptions: {
      gitDir: './my-project'
    }
  });

  // Generate signing key
  const keyPair = await ports.sign.generateKeyPair(
    SignatureScheme.ED25519
  );

  // Create signed release package
  const release = await ports.createByteStarCompliantBundle(
    './dist',
    keyPair.privateKey,
    {
      signatureScheme: SignatureScheme.ED25519,
      compression: 'gzip'
    }
  );

  console.log('✅ Release package created:');
  console.log('  Archive Hash:', release.archive.hash);
  console.log('  Signature:', release.signature.signature);
  console.log('  Attestation:', release.attestation.commit);
  console.log('  ByteStar Compliant:', release.compliance.bytestar);

  return release;
}
```

### Audit Trail Analysis

```javascript
import { GitPort, ReceiptType } from '@kgen/core';

async function analyzeAuditTrail() {
  const gitPort = new GitPort({ gitDir: './my-project' });

  // Get all receipts
  const receipts = await gitPort.getAllReceipts();

  // Analyze by type
  const analysis = receipts.reduce((acc, receipt) => {
    acc[receipt.type] = (acc[receipt.type] || 0) + 1;
    return acc;
  }, {});

  console.log('Audit Trail Analysis:');
  console.log('  Total receipts:', receipts.length);
  console.log('  By type:', analysis);

  // Find recent activity
  const recent = receipts.filter(r =>
    r.timestamp > Date.now() - 86400000 // Last 24 hours
  );

  console.log('  Recent activity:', recent.length);

  // Export for compliance
  const auditTrail = await gitPort.exportAuditTrail('json');
  await fs.writeFile('./audit-trail.json', JSON.stringify(auditTrail, null, 2));

  return analysis;
}
```

### Archive Validation Pipeline

```javascript
import { PackPort, CompressionType } from '@kgen/core';

async function validateReleaseArchives() {
  const packPort = new PackPort({
    enableDeterministic: true,
    compression: CompressionType.GZIP
  });

  const archives = [
    './release-v1.0.tar.gz',
    './release-v1.1.tar.gz',
    './release-v2.0.tar.gz'
  ];

  for (const archivePath of archives) {
    console.log(`\nValidating ${archivePath}:`);

    // Read archive
    const archiveData = await fs.readFile(archivePath);

    // Validate structure
    const validation = await packPort.validateArchive(archiveData);
    console.log('  Structure valid:', validation.valid);

    // List contents
    const contents = await packPort.listArchiveContents(archiveData);
    console.log('  Files:', contents.length);

    // Show largest files
    const largest = contents
      .sort((a, b) => b.size - a.size)
      .slice(0, 5);

    console.log('  Largest files:');
    largest.forEach(file => {
      console.log(`    ${file.name}: ${file.size} bytes`);
    });
  }
}
```

### Error Handling

All port methods provide structured error handling:

```javascript
try {
  const result = await signPort.sign(content, privateKey);
} catch (error) {
  if (error instanceof SignatureError) {
    console.error('Signature error:', error.message);
    console.error('Details:', error.details);
  } else if (error instanceof KeyValidationError) {
    console.error('Key validation failed:', error.message);
  } else {
    console.error('Unexpected error:', error);
  }
}
```

### Performance Considerations

For large operations, use streaming interfaces:

```javascript
// For large archives, use streaming
const { packStream } = packPort.streamArchiveCreation('./huge-directory');

// For batch signing, use async iteration
for (const document of documents) {
  const signature = await signPort.sign(document, privateKey);
  await processSignature(signature);
}
```

## Security Best Practices

1. **Key Management**: Never log private keys, use secure key storage
2. **Signature Verification**: Always verify signatures when loading
3. **Audit Trails**: Regularly export and backup Git notes
4. **Archive Integrity**: Validate archives before extraction
5. **Deterministic Mode**: Use deterministic mode for reproducible builds

---

## CasPort - Content-Addressed Storage

The CasPort provides interface to KGEN's content-addressed storage system.

### Interface

```javascript
export const CasPort = {
  /**
   * Store content with hash
   * @param {string} key - Content key
   * @param {any} content - Content to store
   * @param {Object} metadata - Optional metadata
   * @returns {Promise<Object>} Store result with hash
   */
  async store(key, content, metadata = {}) {
    throw new Error('CasPort.store not implemented');
  },

  /**
   * Retrieve content by hash
   * @param {string} keyOrHash - Content key or hash
   * @returns {Promise<Object>} Retrieved content
   */
  async retrieve(keyOrHash) {
    throw new Error('CasPort.retrieve not implemented');
  },

  /**
   * Check if content exists
   * @param {string} keyOrHash - Content key or hash
   * @returns {Promise<boolean>}
   */
  async has(keyOrHash) {
    throw new Error('CasPort.has not implemented');
  },

  /**
   * Generate diff between content versions
   * @param {string} fromHash - Source content hash
   * @param {string} toHash - Target content hash
   * @returns {Promise<Object>} Diff result
   */
  async generateDiff(fromHash, toHash) {
    throw new Error('CasPort.generateDiff not implemented');
  },

  /**
   * Apply diff to create new content
   * @param {string} baseHash - Base content hash
   * @param {string} diffHash - Diff content hash
   * @returns {Promise<Object>} Applied result
   */
  async applyDiff(baseHash, diffHash) {
    throw new Error('CasPort.applyDiff not implemented');
  }
};
```

### CAS Adapter Implementation

```javascript
export class CASAdapter {
  constructor(options = {}) {
    this.storageDir = options.storageDir || './cas-storage';
    this.enableLogging = options.enableLogging !== false;
  }

  async store(key, content, metadata = {}) {
    const hash = this.generateHash(content);
    const result = {
      hash,
      size: Buffer.byteLength(content, 'utf8'),
      existed: await this.has(hash),
      operationId: this.generateOperationId(),
      metadata: {
        ...metadata,
        timestamp: Date.now(),
        key
      }
    };

    if (!result.existed) {
      await this.writeContent(hash, content);
      await this.writeMetadata(hash, result.metadata);
    }

    return result;
  }

  async retrieve(keyOrHash) {
    const hash = await this.resolveHash(keyOrHash);
    if (!hash || !await this.has(hash)) {
      return null;
    }

    const content = await this.readContent(hash);
    const metadata = await this.readMetadata(hash);

    return {
      hash,
      content,
      metadata,
      size: Buffer.byteLength(content, 'utf8')
    };
  }

  async has(keyOrHash) {
    const hash = await this.resolveHash(keyOrHash);
    return hash && await this.contentExists(hash);
  }

  generateHash(content) {
    return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
  }

  generateOperationId() {
    return `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
```

## RdfPort - RDF Processing

The RdfPort provides interface for RDF graph operations and SPARQL queries.

### Interface

```javascript
export const RdfPort = {
  /**
   * Load RDF graph from content
   * @param {string} rdfString - RDF content in Turtle/JSON-LD format
   * @param {string} graphId - Optional graph identifier
   * @returns {Promise<Object>} Loaded graph
   */
  async loadGraph(rdfString, graphId) {
    throw new Error('RdfPort.loadGraph not implemented');
  },

  /**
   * Execute SPARQL query
   * @param {string} queryString - SPARQL query
   * @param {string} graphId - Graph identifier
   * @returns {Promise<Object>} Query results
   */
  async query(queryString, graphId) {
    throw new Error('RdfPort.query not implemented');
  },

  /**
   * Validate graph against SHACL shapes
   * @param {Object} graph - RDF graph
   * @param {string} shapesContent - SHACL shapes
   * @returns {Promise<Object>} Validation result
   */
  async validateGraph(graph, shapesContent) {
    throw new Error('RdfPort.validateGraph not implemented');
  },

  /**
   * Get all loaded graphs
   * @returns {Object[]} Array of graphs
   */
  getAllGraphs() {
    throw new Error('RdfPort.getAllGraphs not implemented');
  },

  /**
   * Remove graph
   * @param {string} graphId - Graph identifier
   * @returns {boolean} True if removed
   */
  removeGraph(graphId) {
    throw new Error('RdfPort.removeGraph not implemented');
  }
};
```

## Testing with Port Doubles

KGEN provides test doubles (fakes) for all ports to enable deterministic testing.

### Memory File System Double

```javascript
export class MemoryFileSystemAdapter {
  constructor() {
    this.files = new Map();
    this.directories = new Set(['/']);
  }

  async readFile(path, encoding = 'utf8') {
    if (!this.files.has(path)) {
      throw new Error(`ENOENT: no such file or directory, open '${path}'`);
    }
    return this.files.get(path);
  }

  async writeFile(path, content, options = {}) {
    // Ensure parent directory exists
    const parentDir = path.substring(0, path.lastIndexOf('/'));
    if (parentDir && !this.directories.has(parentDir)) {
      await this.mkdir(parentDir, { recursive: true });
    }
    this.files.set(path, content);
  }

  async exists(path) {
    return this.files.has(path) || this.directories.has(path);
  }

  async stat(path) {
    if (this.files.has(path)) {
      const content = this.files.get(path);
      return {
        isFile: () => true,
        isDirectory: () => false,
        size: Buffer.byteLength(content, 'utf8'),
        mtime: new Date(),
        ctime: new Date()
      };
    }
    if (this.directories.has(path)) {
      return {
        isFile: () => false,
        isDirectory: () => true,
        size: 0,
        mtime: new Date(),
        ctime: new Date()
      };
    }
    throw new Error(`ENOENT: no such file or directory, stat '${path}'`);
  }

  async mkdir(path, options = {}) {
    if (options.recursive) {
      const parts = path.split('/').filter(Boolean);
      let currentPath = '';
      for (const part of parts) {
        currentPath += '/' + part;
        this.directories.add(currentPath);
      }
    } else {
      this.directories.add(path);
    }
  }

  async rmdir(path, options = {}) {
    if (options.recursive) {
      // Remove all files and subdirectories
      for (const filePath of this.files.keys()) {
        if (filePath.startsWith(path + '/')) {
          this.files.delete(filePath);
        }
      }
      for (const dirPath of this.directories) {
        if (dirPath.startsWith(path + '/') || dirPath === path) {
          this.directories.delete(dirPath);
        }
      }
    } else {
      this.directories.delete(path);
    }
  }

  // Test helper methods
  addFile(path, content) {
    this.files.set(path, content);
  }

  getFile(path) {
    return this.files.get(path);
  }

  listFiles() {
    return Array.from(this.files.keys());
  }

  clear() {
    this.files.clear();
    this.directories.clear();
    this.directories.add('/');
  }
}
```

### Deterministic Clock Double

```javascript
export class DeterministicClockAdapter {
  constructor(fixedTimestamp = 1640995200000) { // 2022-01-01T00:00:00.000Z
    this.fixedTimestamp = fixedTimestamp;
    this.increment = 0;
  }

  now() {
    return this.fixedTimestamp + this.increment++;
  }

  date() {
    return new Date(this.now());
  }

  timestamp() {
    return new Date(this.now()).toISOString();
  }

  // Test helper methods
  setTime(timestamp) {
    this.fixedTimestamp = timestamp;
    this.increment = 0;
  }

  advance(milliseconds) {
    this.fixedTimestamp += milliseconds;
  }
}
```

### Seeded RNG Double

```javascript
export class SeededRNGAdapter {
  constructor(seed = 12345) {
    this.seed = seed;
    this.state = seed;
  }

  random() {
    // Simple linear congruential generator for deterministic randomness
    this.state = (this.state * 1664525 + 1013904223) % Math.pow(2, 32);
    return this.state / Math.pow(2, 32);
  }

  uuid() {
    // Generate deterministic UUID using seeded random
    const hex = () => Math.floor(this.random() * 16).toString(16);
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = this.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  seed(value) {
    this.seed = value;
    this.state = value;
  }

  // Test helper methods
  reset() {
    this.state = this.seed;
  }
}
```

### Creating Test Doubles

```javascript
import { makeKgenForTesting } from '@kgen/core';

// Use default test doubles
const kgen = makeKgenForTesting();

// Use custom test doubles
const customKgen = makeKgenForTesting({
  fileSystem: new MemoryFileSystemAdapter(),
  clock: new DeterministicClockAdapter(1640995200000),
  rng: new SeededRNGAdapter(12345),
  cache: new MemoryCacheAdapter(100)
});

// Add test data
customKgen.container.resolve('fileSystem').addFile(
  './test-model.ttl',
  '@prefix ex: <http://example.org/> . ex:test ex:property "value" .'
);
```

### Port Validation

KGEN provides utilities to validate that adapters correctly implement port interfaces:

```javascript
import { validatePortInterface } from '@kgen/core';

// Validate adapter implements interface
const fileSystemAdapter = new FileSystemAdapter();
validatePortInterface(fileSystemAdapter, 'FileSystemPort');

// Validate all required methods are present
const requiredMethods = ['readFile', 'writeFile', 'exists', 'stat', 'mkdir', 'rmdir'];
for (const method of requiredMethods) {
  if (typeof fileSystemAdapter[method] !== 'function') {
    throw new Error(`Missing method: ${method}`);
  }
}
```

For more information:
- [Core API Documentation](./core-api.md)
- [Template Engine Documentation](./templates-api.md)
- [CLI Reference](./cli-api.md)
- [Performance Guide](./performance-guide.md)
- [Migration Guide](./migration-guide.md)