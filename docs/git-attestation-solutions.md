# Git Attestation Solutions Guide

*Based on analysis of working attestation systems in unjucks*

## Executive Summary

This guide documents working attestation solutions discovered in the unjucks codebase, providing comprehensive coverage of attestation file formats, cryptographic signing workflows, provenance chain management, drift detection integration, CAS system integration, and automated attestation generation.

## 1. Attestation File Formats and Structure

### 1.1 Individual Artifact Attestation Format

**File Pattern**: `{artifact}.attest.json`

```json
{
  "artifact": {
    "path": "/absolute/path/to/artifact",
    "contentHash": "sha256-hash-of-content",
    "size": 519
  },
  "generation": {
    "template": "/path/to/template.njk",
    "templateHash": "sha256-hash-of-template",
    "context": {
      "exports": ["ComponentName"],
      "imports": ["React", "ReactNode"],
      "name": "ComponentName",
      "props": {
        "propName": "type"
      },
      "type": "React.FC"
    },
    "contextHash": "sha256-hash-of-context"
  },
  "environment": {
    "nodeVersion": "v22.12.0",
    "platform": "darwin",
    "arch": "arm64",
    "generatedAt": "2025-09-11T19:36:48.258Z"
  },
  "verification": {
    "reproducible": true,
    "deterministic": true,
    "method": "content-addressed-generation"
  }
}
```

### 1.2 Project-Wide Attestation Format

**File Pattern**: `kgen-attestation-{timestamp}.json`

```json
{
  "project": {
    "name": "project-name",
    "version": "1.0.0",
    "directory": "/absolute/path"
  },
  "attestation": {
    "createdAt": "2025-09-12T18:25:31.304Z",
    "kgenVersion": "1.0.0",
    "nodeVersion": "v22.12.0",
    "platform": "darwin",
    "arch": "arm64"
  },
  "artifacts": [
    {
      "path": "relative/path/to/artifact",
      "verified": true,
      "contentHash": "sha256-hash",
      "attestationPath": "relative/path/to/artifact.attest.json"
    }
  ],
  "integrity": {
    "totalArtifacts": 6,
    "verifiedArtifacts": 6,
    "failedVerifications": []
  },
  "commit": "git-commit-hash",
  "seed": "deterministic-seed",
  "deterministicTimestamp": "2025-09-12T05:22:46.000Z"
}
```

### 1.3 Enhanced JOSE/JWS Attestation Format

**Format Version**: 2.0.0 with cryptographic signatures

```json
{
  "version": "2.0.0",
  "format": "comprehensive",
  "artifact": {
    "path": "/absolute/path",
    "name": "filename.ext",
    "contentHash": "sha256-hash",
    "size": 1024,
    "type": "javascript",
    "lastModified": "2025-09-13T10:00:00Z"
  },
  "generation": {
    "operationId": "uuid-operation-id",
    "templatePath": "/path/to/template",
    "contextHash": "sha256-context-hash",
    "templateHash": "sha256-template-hash",
    "generatedAt": "2025-09-13T10:00:00Z",
    "generator": {
      "name": "kgen-jose-attestation-system",
      "version": "2.0.0"
    }
  },
  "signatures": {
    "eddsa": "eyJhbGciOiJFZERTQSIsImtpZCI6InRlc3Qta2V5IiwidHlwIjoiSldUIn0...",
    "rs256": "eyJhbGciOiJSUzI1NiIsImtpZCI6InJzYS1rZXkiLCJ0eXAiOiJKV1QifQ..."
  },
  "keys": {
    "eddsa": {
      "kty": "OKP",
      "crv": "Ed25519",
      "x": "base64url-encoded-public-key",
      "kid": "test-key",
      "use": "sig",
      "alg": "EdDSA"
    },
    "rs256": {
      "kty": "RSA",
      "n": "base64url-encoded-modulus",
      "e": "AQAB",
      "kid": "rsa-key",
      "use": "sig",
      "alg": "RS256"
    }
  },
  "verification": {
    "primary": "Use JWS signatures with any standard JWT library",
    "external": "Public keys available in JWKS format",
    "examples": {
      "nodejs": "jwt.verify(signatures.eddsa, keys.eddsa)",
      "cli": "jwt verify --key public.jwk token.jwt",
      "python": "jwt.decode(token, key, algorithms=[\"EdDSA\"])"
    }
  },
  "compliance": {
    "standards": ["RFC 7515", "RFC 7518", "RFC 7519"],
    "backwardCompatible": true,
    "externallyVerifiable": true,
    "cryptographicallySecure": true
  }
}
```

## 2. Cryptographic Signing Workflows

### 2.1 Key Generation and Management

The system supports multiple cryptographic algorithms:

- **Ed25519** (default): High performance, 256-bit equivalent security
- **RSA-2048/4096**: Enterprise compatibility
- **ECDSA**: Alternative elliptic curve option

**Key Storage Structure**:
```
.attest-store/
├── keys/
│   ├── test-key.json           # Active key
│   ├── key-{timestamp}-{id}.json
│   └── ...
├── backups/
│   ├── key-backup-{timestamp}.json
│   └── ...
└── attestations/
    ├── {content-hash}.json
    └── ...
```

**Key Metadata Format**:
```json
{
  "keyId": "test-key",
  "algorithm": "Ed25519",
  "privateKey": "hex-encoded-private-key",
  "publicKey": "hex-encoded-public-key",
  "fingerprint": "key-fingerprint",
  "metadata": {},
  "purpose": "signing",
  "createdAt": "2025-09-12T09:00:43.674Z",
  "status": "active|rotated|revoked",
  "usage": {
    "signatureCount": 0,
    "lastUsed": "2025-09-12T09:00:43.675Z"
  },
  "rotatedAt": "timestamp",
  "rotatedTo": "new-key-id"
}
```

### 2.2 Signing Process

1. **Content Preparation**:
   - Artifact content is hashed with SHA-256
   - Generation context is canonicalized
   - Metadata is standardized

2. **JWT Payload Creation**:
   ```json
   {
     "iss": "urn:kgen:attestation-system",
     "aud": ["urn:kgen:verifiers"],
     "iat": 1694520000,
     "exp": 1726142400,
     "jti": "unique-jwt-id",
     "artifact": { /* artifact data */ },
     "generation": { /* generation context */ },
     "environment": { /* environment info */ },
     "verification": { /* verification metadata */ }
   }
   ```

3. **Multi-Algorithm Signing**:
   - Generate signatures for all supported algorithms
   - Create JWS tokens with proper headers
   - Store signatures in attestation format

### 2.3 Key Rotation Workflow

```javascript
// Automatic key rotation every 24 hours
async rotateAllKeys() {
  for (const algorithm of supportedAlgorithms) {
    // 1. Generate new key pair
    const newKey = await generateKeyPair(algorithm);

    // 2. Mark old key as rotated
    const oldKey = getActiveKey(algorithm);
    oldKey.status = 'rotated';
    oldKey.rotatedAt = new Date().toISOString();
    oldKey.rotatedTo = newKey.keyId;

    // 3. Update active key mapping
    setActiveKey(algorithm, newKey.keyId);

    // 4. Backup old key
    await backupKey(oldKey);
  }

  // 5. Clear signature caches
  clearCaches();
}
```

## 3. Provenance Chain Management

### 3.1 Provenance Data Structure

```json
{
  "provenance": {
    "generator": "kgen-attestation-resolver",
    "version": "1.0.0",
    "method": "direct|indirect|derived",
    "environment": {
      "platform": "darwin",
      "arch": "arm64",
      "node": "v22.12.0"
    },
    "chain": [
      {
        "source": "template://path/to/template.njk",
        "target": "artifact://path/to/output.js",
        "method": "template-generation",
        "timestamp": "2025-09-13T10:00:00Z",
        "previousHash": "sha256-hash-of-previous-link",
        "metadata": {
          "templateVersion": "1.0",
          "contextId": "context-id"
        }
      }
    ]
  }
}
```

### 3.2 Chain Verification Algorithm

```javascript
async verifyProvenanceChain(chain) {
  if (!Array.isArray(chain) || chain.length === 0) return true;

  for (let i = 0; i < chain.length; i++) {
    const link = chain[i];

    // Verify required fields
    if (!link.source || !link.target || !link.method) {
      return false;
    }

    // Verify hash chain integrity
    if (i > 0 && link.previousHash) {
      const previousLink = chain[i - 1];
      const expectedHash = createHash('sha256')
        .update(JSON.stringify(previousLink))
        .digest('hex');

      if (link.previousHash !== expectedHash) {
        return false;
      }
    }

    // Verify timestamps are chronological
    if (i > 0) {
      const prevTime = new Date(chain[i-1].timestamp);
      const currTime = new Date(link.timestamp);
      if (currTime < prevTime) {
        return false;
      }
    }
  }

  return true;
}
```

## 4. Drift Detection Integration

### 4.1 CAS-Powered Drift Detection

The system uses Content-Addressed Storage (CAS) for precise drift detection:

```javascript
class DriftDetector {
  async detectDrift(filePath, options = {}) {
    // 1. Get baseline from CAS
    const baseline = this.baselines.get(filePath);

    // 2. Generate CID for current content
    const currentContent = await readFile(filePath, 'utf8');
    const currentCID = await cas.generateCID(currentContent);

    // 3. Quick comparison via CID
    const cidDrift = !currentCID.equals(baseline.contentCID);

    // 4. Semantic comparison for RDF files
    let semanticDrift = null;
    if (this._isRDFFile(filePath)) {
      const comparison = await canonicalProcessor.compareGraphs(
        baselineContent,
        currentContent
      );
      semanticDrift = !comparison.identical;
    }

    return {
      hasDrift: cidDrift,
      driftTypes: {
        content: cidDrift,
        semantic: semanticDrift
      },
      current: { cid: currentCID.toString() },
      baseline: { cid: baseline.contentCID }
    };
  }
}
```

### 4.2 Drift Types Classification

- **Content Drift**: CID-based content changes
- **Size Drift**: File size modifications
- **Timestamp Drift**: Modification time changes
- **Semantic Drift**: RDF graph structure changes (for RDF files)

### 4.3 Baseline Management

```javascript
async createBaseline(filePath) {
  const content = await readFile(filePath, 'utf8');
  const cid = await cas.generateCID(content);

  // For RDF files, create canonical representation
  let canonicalData = null;
  if (this._isRDFFile(filePath)) {
    canonicalData = await canonicalProcessor.parseAndAddress(content);
  }

  const baseline = {
    filePath,
    contentCID: cid.toString(),
    canonicalCID: canonicalData?.canonicalCID,
    createdAt: new Date().toISOString(),
    metadata: {
      quadCount: canonicalData?.quadCount || 0,
      format: this._detectRDFFormat(filePath)
    }
  };

  this.baselines.set(filePath, baseline);
  return baseline;
}
```

## 5. CAS System Integration

### 5.1 Content-Addressed Storage Architecture

```javascript
class CASCore {
  async generateCID(content, options = {}) {
    const algorithm = options.algorithm || 'sha256';
    const format = options.format || 'raw';

    // Create hash
    const hash = createHash(algorithm).update(content).digest();

    // Create CID with multihash
    const multihash = new Multihash(algorithm, hash);
    const cid = new CID(1, format, multihash);

    return cid;
  }

  async store(content, options = {}) {
    const cid = await this.generateCID(content, options);

    // Store content with CID as key
    const storagePath = this._getStoragePath(cid);
    await writeFile(storagePath, content);

    // Update index
    this.index.set(cid.toString(), {
      cid: cid.toString(),
      size: content.length,
      storedAt: new Date().toISOString()
    });

    return cid;
  }

  async retrieve(cid) {
    const cidObj = typeof cid === 'string' ? CID.parse(cid) : cid;
    const storagePath = this._getStoragePath(cidObj);

    try {
      return await readFile(storagePath);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return null; // Content not found
      }
      throw error;
    }
  }
}
```

### 5.2 CAS Integration Points

1. **Attestation Storage**: Store attestations by content hash
2. **Baseline Management**: Track file baselines via CID
3. **Drift Detection**: Compare CIDs for change detection
4. **Content Deduplication**: Avoid storing duplicate content
5. **Verification Caching**: Cache verification results by hash

## 6. Automated Attestation Generation

### 6.1 Generation Triggers

**File System Events**:
```javascript
// Watch for file changes
const watcher = chokidar.watch('src/**/*.{js,ts,json}');
watcher.on('change', async (filePath) => {
  await generateAttestation(filePath, {
    trigger: 'file-change',
    timestamp: new Date().toISOString()
  });
});
```

**Git Hooks Integration**:
```bash
#!/bin/sh
# .git/hooks/pre-commit
set -e

echo "Generating attestations for staged files..."
staged_files=$(git diff --cached --name-only --diff-filter=AM)

for file in $staged_files; do
  if [[ "$file" =~ \.(js|ts|json|md)$ ]]; then
    node bin/kgen attest "$file" --auto-stage
  fi
done
```

**CI/CD Pipeline Integration**:
```yaml
# .github/workflows/attestation.yml
name: Generate Attestations
on:
  push:
    branches: [main, develop]
  pull_request:

jobs:
  attest:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Generate Attestations
        run: |
          npm install
          npm run attest:generate
          npm run attest:verify
      - name: Commit Attestations
        run: |
          git config user.name "Attestation Bot"
          git config user.email "bot@example.com"
          git add "**/*.attest.json"
          git commit -m "chore: update attestations [skip ci]" || exit 0
          git push
```

### 6.2 Batch Processing

```javascript
async function generateProjectAttestation(projectDir, options = {}) {
  const startTime = performance.now();

  // 1. Discover all artifacts
  const artifacts = await discoverArtifacts(projectDir, {
    extensions: ['.js', '.ts', '.json', '.md'],
    ignore: ['node_modules/**', '.git/**']
  });

  // 2. Generate individual attestations in parallel
  const attestationPromises = artifacts.map(async (artifactPath) => {
    return await generateAttestation(artifactPath, {
      format: 'comprehensive',
      createSidecar: true
    });
  });

  const individualAttestations = await Promise.all(attestationPromises);

  // 3. Create project-wide attestation
  const projectAttestation = {
    project: {
      name: package.name,
      version: package.version,
      directory: projectDir
    },
    attestation: {
      createdAt: new Date().toISOString(),
      kgenVersion: process.env.KGEN_VERSION,
      generationTime: performance.now() - startTime
    },
    artifacts: individualAttestations.map(att => ({
      path: path.relative(projectDir, att.artifact.path),
      verified: true,
      contentHash: att.artifact.contentHash,
      attestationPath: `${att.artifact.path}.attest.json`
    })),
    integrity: {
      totalArtifacts: artifacts.length,
      verifiedArtifacts: individualAttestations.length,
      failedVerifications: []
    },
    commit: await getGitCommit(),
    seed: generateDeterministicSeed(),
    deterministicTimestamp: getDeterministicDate().toISOString()
  };

  // 4. Save project attestation
  const attestationPath = path.join(projectDir,
    `kgen-attestation-${new Date().toISOString()}.json`);
  await writeFile(attestationPath, JSON.stringify(projectAttestation, null, 2));

  return {
    projectAttestation,
    individualAttestations,
    attestationPath
  };
}
```

### 6.3 Deterministic Generation

```javascript
function getDeterministicDate() {
  // Use deterministic timestamp based on:
  // - Git commit timestamp
  // - Build environment variables
  // - Content hashes

  const gitTimestamp = execSync('git log -1 --format=%ct', {
    encoding: 'utf8'
  }).trim();

  const seed = process.env.KGEN_SEED ||
    createHash('sha256')
      .update(gitTimestamp)
      .update(process.env.NODE_VERSION || '')
      .digest('hex')
      .substring(0, 16);

  // Generate deterministic timestamp
  const baseTime = parseInt(gitTimestamp) * 1000;
  const seedOffset = parseInt(seed, 16) % (24 * 60 * 60 * 1000); // Max 24h offset

  return new Date(baseTime + seedOffset);
}
```

## 7. Verification and Validation

### 7.1 Multi-Level Verification

```javascript
async function verifyAttestation(attestationData) {
  const results = {
    valid: true,
    checks: {
      artifact: false,
      signatures: false,
      provenance: false,
      drift: false
    },
    details: {}
  };

  // 1. Verify artifact exists and matches hash
  if (attestationData.artifact?.path) {
    const currentContent = await readFile(attestationData.artifact.path, 'utf8');
    const currentHash = createHash('sha256').update(currentContent).digest('hex');
    results.checks.artifact = currentHash === attestationData.artifact.contentHash;
  }

  // 2. Verify JWS signatures
  if (attestationData.signatures) {
    results.details.signatureResults = {};
    let allSignaturesValid = true;

    for (const [algorithm, jwsToken] of Object.entries(attestationData.signatures)) {
      try {
        const publicKey = attestationData.keys[algorithm];
        const verifyResult = await jwtVerify(jwsToken, await importJWK(publicKey));
        results.details.signatureResults[algorithm] = { valid: true };
      } catch (error) {
        results.details.signatureResults[algorithm] = {
          valid: false,
          error: error.message
        };
        allSignaturesValid = false;
      }
    }
    results.checks.signatures = allSignaturesValid;
  }

  // 3. Verify provenance chain
  if (attestationData.provenance?.chain) {
    results.checks.provenance = await verifyProvenanceChain(
      attestationData.provenance.chain
    );
  }

  // 4. Check for drift
  if (attestationData.artifact?.path) {
    const driftResult = await detectDrift(attestationData.artifact.path, {
      baseline: attestationData.artifact
    });
    results.checks.drift = !driftResult.hasDrift;
    results.details.driftInfo = driftResult;
  }

  results.valid = Object.values(results.checks).every(check => check);
  return results;
}
```

### 7.2 External Tool Compatibility

**JWT CLI Verification**:
```bash
# Extract public key
jq -r '.keys.eddsa' attestation.json > public.jwk

# Extract signature
jq -r '.signatures.eddsa' attestation.json > signature.jwt

# Verify signature
jwt verify --key public.jwk signature.jwt
```

**Python Verification**:
```python
import json
import jwt
from jwcrypto import jwk

# Load attestation
with open('attestation.json') as f:
    attestation = json.load(f)

# Get public key and signature
public_key_data = attestation['keys']['eddsa']
signature = attestation['signatures']['eddsa']

# Convert JWK to key object
public_key = jwk.JWK(**public_key_data)

# Verify signature
try:
    payload = jwt.decode(signature, public_key.export_to_pem(), algorithms=['EdDSA'])
    print("Signature valid!")
    print(f"Artifact: {payload['artifact']['path']}")
except jwt.InvalidSignatureError:
    print("Signature verification failed!")
```

**Node.js Verification**:
```javascript
import { jwtVerify, importJWK } from 'jose';
import { readFile } from 'fs/promises';

async function verifyAttestation(attestationPath) {
  const attestation = JSON.parse(await readFile(attestationPath, 'utf8'));

  for (const [algorithm, jwsToken] of Object.entries(attestation.signatures)) {
    try {
      const publicKey = await importJWK(attestation.keys[algorithm]);
      const { payload } = await jwtVerify(jwsToken, publicKey);

      console.log(`✓ ${algorithm} signature valid`);
      console.log(`  Artifact: ${payload.artifact.path}`);
      console.log(`  Generated: ${payload.generation.generatedAt}`);
    } catch (error) {
      console.error(`✗ ${algorithm} signature invalid:`, error.message);
    }
  }
}
```

## 8. Best Practices and Recommendations

### 8.1 Security Best Practices

1. **Key Management**:
   - Use Ed25519 for new implementations (performance + security)
   - Implement automatic key rotation (24-48 hours)
   - Store private keys securely (encrypted at rest)
   - Never commit private keys to version control

2. **Signature Verification**:
   - Always verify signatures before trusting attestations
   - Use multiple signature algorithms for critical artifacts
   - Implement signature expiration and renewal
   - Cache verification results for performance

3. **Provenance Tracking**:
   - Maintain complete provenance chains
   - Verify chain integrity with hash linking
   - Include environment context in provenance
   - Track template versions and dependencies

### 8.2 Performance Optimizations

1. **Batch Operations**:
   - Generate attestations in parallel where possible
   - Use content-addressed storage for deduplication
   - Cache verification results
   - Implement lazy loading for large projects

2. **Storage Efficiency**:
   - Use CAS to avoid duplicate storage
   - Compress large attestations
   - Implement garbage collection for old keys
   - Archive historical attestations

### 8.3 Integration Patterns

1. **CI/CD Integration**:
   - Generate attestations during build process
   - Verify attestations before deployment
   - Store attestations as build artifacts
   - Implement attestation-based deployment gates

2. **Development Workflow**:
   - Generate attestations on file save (IDE integration)
   - Verify attestations in pre-commit hooks
   - Include attestations in code reviews
   - Track attestation coverage metrics

## 9. Troubleshooting Common Issues

### 9.1 Signature Verification Failures

**Problem**: JWS signature verification fails
**Solutions**:
- Check key algorithm matches signature algorithm
- Verify public key is correctly formatted JWK
- Ensure JWT library supports the algorithm
- Check for clock skew in timestamp validation

### 9.2 Drift Detection Issues

**Problem**: False positive drift detection
**Solutions**:
- Use semantic comparison for RDF files
- Ignore metadata-only changes
- Implement drift tolerance thresholds
- Check file encoding consistency

### 9.3 Performance Issues

**Problem**: Slow attestation generation
**Solutions**:
- Enable caching for verification results
- Use parallel processing for batch operations
- Implement incremental attestation updates
- Optimize CAS storage structure

## 10. Future Enhancements

1. **Blockchain Integration**: Store attestation hashes on blockchain
2. **Zero-Knowledge Proofs**: Verify properties without revealing content
3. **Multi-Party Signatures**: Require multiple parties to sign attestations
4. **Policy-Based Validation**: Define custom validation rules
5. **Distributed Verification**: Verify attestations across multiple nodes

---

*This guide represents the current state of attestation solutions based on analysis of working implementations. Regular updates will be made as the systems evolve.*