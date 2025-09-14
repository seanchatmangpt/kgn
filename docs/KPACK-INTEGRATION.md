# KPack Integration with KGEN

## Overview

KPack v1.0 is the deterministic packaging format for KGEN knowledge graphs, templates, and generated artifacts. It provides cryptographic attestation, content-addressed storage, and marketplace distribution.

## What is a KPack?

A KPack is an immutable, versioned bundle containing:
- **IR/** - RDF/OWL knowledge graphs (source of truth)
- **SHAPES/** - SHACL validation shapes
- **TEMPLATES/** - Code/document generation templates
- **ARTIFACTS/** - Pre-generated outputs (PDFs, Word docs, code)
- **ATTESTATIONS/** - Cryptographic proofs of build provenance
- **SBOM/** - Software Bill of Materials

Each pack is:
- **Deterministic** - Same inputs produce identical packages
- **Content-addressed** - Identified by BLAKE3-256 digest
- **Signed** - Ed25519 signatures from publisher
- **Attestable** - SLSA build provenance included
- **Settleable** - Multi-currency value vectors for marketplace

## Quick Start

### Create a New KPack

```bash
# Initialize pack structure
kgen marketplace init --name my-finance-pack \
  --publisher did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK \
  --output-dir ./packs

cd ./packs/my-finance-pack

# Add your knowledge graphs
cp ~/models/finance.ttl IR/
cp ~/shapes/sox-compliance.ttl SHAPES/

# Add templates
cp ~/templates/report.njk TEMPLATES/

# Generate artifacts
kgen artifact generate --graph IR/finance.ttl \
  --template TEMPLATES/report.njk \
  --output ARTIFACTS/report.pdf
```

### Publish to Marketplace

```bash
# Validate and publish
kgen marketplace publish ./packs/my-finance-pack

# Output:
# packId: kp:my-finance-pack@0.1.0#1bda35c7a3bbc1d3...
```

### Install from Marketplace

```bash
# Search for packs
kgen marketplace search --query finance

# Install specific pack
kgen marketplace install @kgen/finance-sox@1.2.0

# Install with trust policy
kgen marketplace install @kgen/finance-sox@1.2.0 \
  --trust-policy ./trust-policy.json
```

### Verify Installed Pack

```bash
# Verify signatures and attestations
kgen marketplace verify .kgen/packs/finance-sox

# Output shows verification status:
# ✓ Manifest valid
# ✓ Digest verified
# ✓ Signatures valid
# ✓ Attestations valid
```

## KPack Structure

```
my-pack/
├── kpack.json           # Manifest (canonical JSON)
├── LICENSES/            # SPDX license files
│   └── MIT.txt
├── IR/                  # Knowledge graphs
│   ├── domain.ttl      # Domain model
│   └── rules.ttl       # Business rules
├── SHAPES/              # Validation shapes
│   └── compliance.ttl  # SHACL shapes
├── TEMPLATES/           # Generation templates
│   ├── api.njk         # API generator
│   └── report.njk      # Report template
├── ARTIFACTS/           # Generated outputs
│   ├── api.js          # Generated API
│   └── report.pdf      # Generated report
├── ATTESTATIONS/        # Build proofs
│   └── build.dsse.json # SLSA attestation
└── SBOM/               # Bill of materials
    └── kpack.spdx.json # SPDX SBOM
```

## Manifest Schema (kpack.json)

```json
{
  "apiVersion": "kpack/v1",
  "name": "finance-sox",
  "version": "1.2.0",
  "publisher": {
    "did": "did:key:...",
    "displayName": "ACME Corp"
  },
  "identity": {
    "digest": "blake3-256:abc123...",
    "algo": "blake3-256",
    "size": 45678
  },
  "facets": {
    "domain": "Finance",
    "compliance": "SOX",
    "artifact": "DOCX"
  },
  "policies": {
    "trust": {
      "slsaLevel": 3,
      "requireAttestations": true
    },
    "value": {
      "vector": {
        "fiatUSD": 199,
        "reputation": 500
      },
      "satisfies": "fiatUSD>=199 || reputation>=500"
    }
  }
}
```

## Trust Policies

Define what packs you trust:

```json
{
  "issuers": [
    "did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK"
  ],
  "slsaLevel": 2,
  "licensesAllowed": ["MIT", "Apache-2.0"],
  "registriesAllowed": ["https://registry.kgen.dev"],
  "requireAttestations": true
}
```

## Value Vectors & Settlement

KPacks can require payment or contributions:

```json
{
  "vector": {
    "fiatUSD": 199,           // $199 USD
    "crypto": {
      "ETH": 0.1              // or 0.1 ETH
    },
    "computeCredits": 1000,   // or 1000 compute credits
    "reputation": 500,        // or reputation score
    "contributionRefs": 1     // or 1 merged PR
  },
  "satisfies": "fiatUSD>=199 || (reputation>=500 && contributionRefs>=1)"
}
```

Settlement creates a receipt anchored in git:

```json
{
  "apiVersion": "kpack/receipt-v1",
  "pack": {
    "name": "@kgen/finance-sox",
    "version": "1.2.0",
    "digest": "blake3-256:..."
  },
  "buyer": {"did": "did:key:..."},
  "seller": {"did": "did:key:..."},
  "vectorApplied": {"fiatUSD": 199},
  "tx": {
    "id": "stripe_tx_123",
    "timestamp": "2025-09-14T12:00:00Z"
  }
}
```

## Faceted Discovery

Find packs by multi-dimensional tags:

```bash
# Find finance packs for SOX compliance
kgen marketplace search --facets '{"domain":"Finance","compliance":"SOX"}'

# Find healthcare HIPAA packs
kgen marketplace search --facets '{"domain":"Healthcare","compliance":"HIPAA"}'

# Find all Word document generators
kgen marketplace search --facets '{"artifact":"DOCX"}'
```

## Build Attestations

Every pack includes SLSA provenance:

```json
{
  "_type": "https://in-toto.io/Statement/v0.1",
  "subject": [{
    "name": "kp:finance-sox@1.2.0",
    "digest": {"blake3-256": "..."}
  }],
  "predicateType": "https://kgen.dev/attestation/build/v1",
  "predicate": {
    "builder": {"id": "kgen", "version": "1.0.0"},
    "buildType": "kpack/v1",
    "metadata": {
      "reproducible": true,
      "deterministic": true
    }
  }
}
```

## Registry Integration

KPacks work with multiple registries:

- **OCI** - As container artifacts
- **npm** - As packages
- **Git** - As release assets
- **IPFS** - Content-addressed p2p

## CLI Commands

### Marketplace Commands

```bash
# Initialize new pack
kgen marketplace init --name <name> --publisher <did>

# Publish pack
kgen marketplace publish <directory>

# Search marketplace
kgen marketplace search --query <query> --facets <json>

# Install pack
kgen marketplace install <pack-ref>

# Verify pack
kgen marketplace verify <pack-directory>
```

### Working with Installed Packs

```bash
# Use pack templates
kgen artifact generate --graph data.ttl \
  --template .kgen/packs/finance-sox/TEMPLATES/report.njk

# Validate with pack shapes
kgen validate graph data.ttl \
  --shacl .kgen/packs/finance-sox/SHAPES/compliance.ttl
```

## Security Features

- **Ed25519 signatures** - Publisher authentication
- **BLAKE3 hashing** - Content integrity
- **SLSA attestations** - Build provenance
- **Dilithium2 PQC** - Quantum-resistant signatures (optional)
- **Trust policies** - Configurable verification rules
- **Revocation** - Publishers can revoke compromised packs

## Best Practices

1. **Version Everything** - Use semver for logical versions
2. **Sign Releases** - Always sign production packs
3. **Include SBOM** - Document all dependencies
4. **Test Determinism** - Verify reproducible builds
5. **Document Facets** - Use standard taxonomy for discovery
6. **Set Fair Prices** - Use value vectors appropriately
7. **Attest Builds** - Include SLSA provenance

## Ecosystem Benefits

KPack enables:
- **Marketplace Economy** - Buy/sell knowledge artifacts
- **Supply Chain Security** - Cryptographic provenance
- **Reproducible Science** - Deterministic research artifacts
- **Compliance Automation** - Auditable regulatory packs
- **Knowledge Reuse** - Share validated models and templates

## Future Roadmap

- **v1.1** - IPFS distribution, improved WASM verification
- **v1.2** - Zero-knowledge proofs for private packs
- **v1.3** - Federated marketplace with cross-registry search
- **v2.0** - Smart contract settlement on multiple chains

---

KPack brings package management principles to knowledge graphs, making KGEN artifacts as easy to share as npm packages, but with cryptographic guarantees and marketplace economics built in.