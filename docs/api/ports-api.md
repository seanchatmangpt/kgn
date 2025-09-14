# KGEN Port System API Reference

The KGEN port system provides clean interfaces to external systems while maintaining deterministic, cross-platform behavior. All ports are implemented in pure JavaScript with zero native dependencies.

## Table of Contents

- [Overview](#overview)
- [SignPort - Cryptographic Signing](#signport---cryptographic-signing)
- [GitPort - Git Operations](#gitport---git-operations)
- [PackPort - Archive Operations](#packport---archive-operations)
- [Integrated Workflows](#integrated-workflows)
- [Examples](#examples)

## Overview

Ports provide KGEN's interface to external systems and protocols with these design principles:

- **Cross-platform compatibility** - Works in Node.js, browsers, and edge environments
- **Deterministic behavior** - Same input always produces identical output
- **Zero native dependencies** - Pure JavaScript implementations
- **Streaming support** - Handle large operations efficiently

### Port Factory Functions

```javascript
import {
  createSignPort,
  createGitPort,
  createPackPort,
  createIntegratedPorts
} from '@kgen/core';

// Create individual ports
const signPort = createSignPort({ algorithm: 'ed25519' });
const gitPort = createGitPort({ gitDir: './my-repo' });
const packPort = createPackPort({ compression: 'gzip' });

// Create integrated port system
const ports = await createIntegratedPorts({
  enableSigning: true,
  enableGit: true,
  enablePacking: true
});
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

For more information:
- [Core API Documentation](./core-api.md)
- [Template Engine Documentation](./templates-api.md)
- [CLI Reference](./cli-api.md)
- [Performance Guide](./performance-guide.md)