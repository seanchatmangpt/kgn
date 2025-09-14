# KGEN Canonical Layer

The KGEN Canonical Layer provides deterministic canonicalization of various data formats to ensure byte-identical outputs across different environments and execution runs.

## Overview

This layer implements:

- **URDNA2015 Canonicalization** - For RDF graphs with deterministic blank node identifiers
- **Stable JSON Stringify** - Deterministic JSON serialization with key ordering
- **Deterministic TAR Packer** - Reproducible archive creation with normalized metadata
- **Metadata Normalizer** - Consistent file metadata normalization
- **Canonical Validator** - Byte-identical output verification

## Key Features

### 🎯 Deterministic Output
All canonicalization processes produce identical byte output when given semantically equivalent input, regardless of:
- Input order
- System timestamps
- File ownership
- Environmental factors

### 🔒 Cryptographic Integrity
- SHA-256 checksums for all canonical outputs
- HMAC support for authenticated validation
- Reproducible hashing across platforms

### 🏗️ Modular Architecture
Each canonicalizer can be used independently or as part of the unified `CanonicalLayer` interface.

## Usage

### Basic Usage

```javascript
import { CanonicalLayer } from '@kgen/core/canonical';

const canonical = new CanonicalLayer();

// Create canonical bundle with multiple formats
const bundle = await canonical.createCanonicalBundle({
  rdf: '@prefix ex: <http://example.org/> . ex:Alice ex:knows ex:Bob .',
  json: { users: ["Alice", "Bob"], version: "1.0.0" },
  files: [
    { path: 'README.md', content: '# Project' },
    { path: 'package.json', content: '{"name":"test"}' }
  ]
});

// Verify byte-identical output
const bundle2 = await canonical.createCanonicalBundle(sameData);
console.log(canonical.validateByteIdentical(bundle.canonical, bundle2.canonical)); // true
```

### Individual Canonicalizers

```javascript
import {
  URDNA2015Canonicalizer,
  StableJSONStringify,
  DeterministicTarPacker,
  MetadataNormalizer,
  CanonicalValidator
} from '@kgen/core/canonical';

// RDF canonicalization
const rdfCanonicalizer = new URDNA2015Canonicalizer();
const canonicalRDF = await rdfCanonicalizer.canonicalize(rdfData, 'turtle');

// JSON canonicalization
const jsonCanonicalizer = new StableJSONStringify();
const canonicalJSON = jsonCanonicalizer.stringify(jsonData);

// TAR creation
const tarPacker = new DeterministicTarPacker();
const deterministicTar = await tarPacker.pack(files);

// Metadata normalization
const metadataNormalizer = new MetadataNormalizer();
const normalizedMeta = metadataNormalizer.normalize(fileMetadata);

// Validation
const validator = new CanonicalValidator();
const isIdentical = validator.compareByteIdentical(output1, output2);
```

## Configuration

### CanonicalLayer Options

```javascript
const canonical = new CanonicalLayer({
  rdf: {
    algorithm: 'URDNA2015',
    hashAlgorithm: 'sha256',
    maxDepth: 50
  },
  json: {
    sortKeys: true,
    space: 0, // Compact output
    preserveArrayOrder: true
  },
  tar: {
    timestamp: 0, // Epoch 0
    uid: 0,
    gid: 0,
    fileMode: 0o644,
    dirMode: 0o755
  },
  metadata: {
    canonicalTimestamp: 0,
    removeSystemMetadata: true
  }
});
```

## Implementation Details

### RDF Canonicalization (URDNA2015)

The RDF canonicalizer implements the Universal RDF Dataset Normalization Algorithm 2015:

1. **Ground Quads** - Direct serialization for quads without blank nodes
2. **Blank Node Processing** - Hash-based canonical identifier assignment
3. **Sorting** - Lexicographic ordering of canonical N-Quads
4. **Validation** - Ensures proper c14n blank node naming

### JSON Canonicalization

Stable JSON serialization with deterministic behavior:

1. **Key Sorting** - Lexicographic ordering of object keys
2. **Array Preservation** - Maintains array order by default
3. **String Escaping** - Consistent Unicode and control character handling
4. **Number Formatting** - Configurable precision handling

### TAR Canonicalization

Deterministic archive creation:

1. **Metadata Normalization** - Zero timestamps, root ownership
2. **File Sorting** - Lexicographic path ordering
3. **Padding** - Consistent block alignment
4. **Header Generation** - Standard USTAR format with normalized fields

### Metadata Normalization

File metadata canonicalization:

1. **Timestamp Zeroing** - mtime/atime/ctime set to epoch 0
2. **Ownership Normalization** - UID/GID set to 0 (root)
3. **Mode Cleaning** - Standard permission bits only
4. **System Field Removal** - Device IDs, inode numbers, etc.

## Validation

The canonical layer includes comprehensive validation:

- **Byte-identical comparison** - Exact binary matching
- **Format-specific validation** - RDF N-Quads, JSON syntax, TAR structure
- **Reproducibility testing** - Multi-run consistency verification
- **Checksum validation** - Cryptographic integrity checking

## Performance

Optimized for:
- **Memory Efficiency** - Streaming processing where possible
- **CPU Performance** - Efficient sorting and hashing algorithms
- **Scalability** - Bounded memory usage for large datasets
- **Determinism** - Consistent performance across platforms

## Testing

The canonical layer includes:
- **Unit Tests** - 41 comprehensive test cases
- **BDD Scenarios** - Behavior-driven development specifications
- **Integration Tests** - Cross-component compatibility
- **Performance Tests** - Scalability and efficiency validation

## Error Handling

Robust error handling with:
- Clear error messages for malformed input
- Graceful degradation for unsupported features
- Validation of canonical properties
- Recovery mechanisms for partial failures

## Security Considerations

- No hardcoded secrets or sensitive information
- Deterministic behavior prevents timing attacks
- Cryptographic integrity through checksums
- Input validation prevents malicious data processing

## Future Enhancements

Planned improvements:
- Complete URDNA2015 implementation for full RDF compatibility
- Additional archive formats (ZIP, tar.gz)
- Streaming processing for very large datasets
- Plugin architecture for custom canonicalizers