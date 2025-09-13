# KGEN Technical Architecture: Kernel Design

## Overview

KGEN implements a deterministic compiler kernel where RDF knowledge graphs become executable specifications. This document details the technical architecture for the six core kernel components and their interactions.

## Kernel Components

### 1. Graph Store: RDF/Turtle with Named Graphs

**Purpose**: Single source of truth for all knowledge and metadata

**Technical Implementation**:
```javascript
// Graph Store Interface
class GraphStore {
  async load(source: string, format: 'turtle' | 'jsonld' | 'nquads'): Promise<void>
  async query(sparql: string): Promise<QueryResult[]>
  async validate(shapes: SHACLGraph): Promise<ValidationReport>
  async serialize(format: 'turtle' | 'jsonld'): Promise<string>
  getHash(): string // SHA-256 of canonical serialization
}
```

**Named Graph Strategy**:
- `<urn:kgen:data>`: Primary business data
- `<urn:kgen:meta>`: Metadata and provenance
- `<urn:kgen:rules>`: SHACL shapes and constraints
- `<urn:kgen:context>`: Template rendering context

**Storage**: In-memory RDF/JS quads with optional persistence to disk/database

### 2. Validator: SHACL Engine with Exit Codes

**Purpose**: Type system and governance gates for graph state

**Technical Implementation**:
```javascript
class SHACLValidator {
  async validate(dataGraph: Graph, shapesGraph: Graph): Promise<ValidationReport>
  async validateWithExitCode(dataGraph: Graph, shapesGraph: Graph): Promise<number>
}

// Exit Codes
// 0: Valid (no violations)
// 1: Info violations only
// 2: Warning violations 
// 3: Error violations (semantic drift)
// 4: Fatal violations (breaking changes)
```

**Constraint Types Supported**:
- Node constraints: `sh:targetClass`, `sh:targetNode`
- Property constraints: `sh:minCount`, `sh:maxCount`, `sh:datatype`
- Value constraints: `sh:pattern`, `sh:minLength`, `sh:in`
- Logical constraints: `sh:and`, `sh:or`, `sh:not`
- Custom constraints: SPARQL-based validation

**Performance Requirements**:
- Small graphs (<100 triples): <20ms validation
- Medium graphs (100-1000 triples): <100ms validation  
- Large graphs (1000+ triples): <1000ms validation

### 3. Planner: SPARQL → Canonical JSON Context

**Purpose**: Deterministic selection and transformation of graph facts into template context

**Technical Implementation**:
```javascript
class QueryPlanner {
  async plan(query: string, graph: Graph): Promise<QueryPlan>
  async execute(plan: QueryPlan): Promise<TemplateContext>
  async getCanonicalContext(sparql: string, graph: Graph): Promise<object>
}

interface TemplateContext {
  data: Record<string, any>
  metadata: {
    generationTime: string // ISO timestamp
    graphHash: string
    queryHash: string
  }
}
```

**Deterministic Context Generation**:
- Canonical JSON serialization (sorted keys, deterministic float precision)
- Stable SPARQL result ordering via `ORDER BY`
- Fixed timestamp generation (`SOURCE_DATE_EPOCH`)
- Deterministic UUID generation from input hashes

**Context Schema**:
```json
{
  "entities": [...],      // Primary data objects
  "relationships": [...], // Links and references
  "metadata": {...},      // Generation metadata
  "config": {...}         // Template configuration
}
```

### 4. Renderer: Template Engine with Deterministic Packers

**Purpose**: Pure function transformation from context to artifact bytes

**Technical Implementation**:
```javascript
class TemplateRenderer {
  async render(template: Template, context: TemplateContext): Promise<RenderResult>
  async pack(rendered: string, format: ArtifactFormat): Promise<Uint8Array>
  async renderAndPack(template: Template, context: TemplateContext): Promise<Artifact>
}

interface Artifact {
  bytes: Uint8Array
  hash: string // SHA-256
  format: ArtifactFormat
  metadata: ArtifactMetadata
}
```

**Template Engine**: Nunjucks with deterministic extensions
- Fixed timestamp functions
- Deterministic sorting and iteration
- Reproducible random number generation
- Canonical whitespace handling

**Deterministic Packers**:

**Office Documents (OPC)**:
```javascript
class OPCPacker {
  // Canonical ZIP with sorted entries, fixed timestamps
  async pack(content: OfficeContent): Promise<Uint8Array> {
    // 1. Generate all XML parts with canonical formatting
    // 2. Sort entries by path name
    // 3. Set fixed timestamps (SOURCE_DATE_EPOCH)
    // 4. Create ZIP with no compression metadata variance
  }
}
```

**PDF Documents**:
```javascript
class PDFPacker {
  async pack(content: PDFContent): Promise<Uint8Array> {
    // 1. Generate PDF with fixed creation/modification dates
    // 2. Canonical object ordering
    // 3. Deterministic font embedding
    // 4. Fixed metadata entries
  }
}
```

**Performance Targets**:
- Small templates (<10KB): <100ms render+pack
- Medium templates (10-100KB): <500ms render+pack
- Large templates (>100KB): <2000ms render+pack

### 5. CAS: Content-Addressed Blobs + Transparency Log

**Purpose**: Immutable storage and retrieval of inputs, outputs, and attestations

**Technical Implementation**:
```javascript
class ContentAddressedStorage {
  async store(content: Uint8Array): Promise<CASRef>
  async retrieve(ref: CASRef): Promise<Uint8Array>
  async exists(ref: CASRef): Promise<boolean>
  async list(prefix?: string): Promise<CASRef[]>
  async gc(reachableRefs: Set<CASRef>): Promise<void>
}

interface CASRef {
  algorithm: 'sha256' | 'sha512' | 'blake2b'
  hash: string
  size: number
}
```

**Storage Layout**:
```
.kgen/cas/
  objects/
    sha256/
      ab/cd/abcd1234... (content file)
      ef/12/ef123456... (content file)
  refs/
    graphs/latest -> sha256:abcd1234...
    templates/office-report -> sha256:ef123456...
  gc/
    reachable.txt (reference list for GC)
```

**Transparency Log**:
- Append-only operation log in `.kgen/cas/log/operations.jsonl`
- Each operation: `{timestamp, operation, ref, metadata}`
- Integrity verification via log chain hashes
- Replay capability for audit and debugging

**Performance Requirements**:
- Storage throughput: >10MB/s for large artifacts
- Retrieval latency: <10ms for cached objects
- GC efficiency: >90% unreachable object removal
- Storage efficiency: <5% overhead vs raw content

### 6. Attest: Signed .attest.json Schema

**Purpose**: Cryptographic provenance linking inputs to outputs

**Technical Implementation**:
```javascript
class AttestationService {
  async generate(artifact: Artifact, inputs: GenerationInputs): Promise<Attestation>
  async sign(attestation: Attestation, key: PrivateKey): Promise<SignedAttestation>
  async verify(signed: SignedAttestation, publicKey: PublicKey): Promise<boolean>
  async publish(signed: SignedAttestation, registry: RegistryConfig): Promise<void>
}
```

**Attestation Schema v1**:
```json
{
  "type": "kgen.attest.v1",
  "generation": {
    "timestamp": "2025-01-01T00:00:00.000Z",
    "toolchain": {
      "kgen": "1.0.0",
      "node": "18.19.0",
      "renderer": "nunjucks-3.2.4",
      "packer": "opc-deterministic-1.0.0"
    },
    "environment": {
      "SOURCE_DATE_EPOCH": "0",
      "TZ": "UTC",
      "LANG": "C.UTF-8"
    },
    "graphHash": "sha256:abc123...",
    "templateRef": "cas:sha256:def456...",
    "rulesRef": "cas:sha256:789abc...",
    "contextHash": "sha256:context123..."
  },
  "artifact": {
    "hash": "sha256:artifact456...",
    "size": 12345,
    "format": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "path": "reports/quarterly-report.docx"
  },
  "provenance": {
    "triples": 1234,
    "templates": ["office/report.docx.njk", "office/styles.xml.njk"],
    "rules": ["compliance/sox.ttl", "validation/financial.ttl"],
    "lineage": {
      "report.docx#paragraph[1]": "data:Revenue?quarter=Q1",
      "report.docx#table[1]": "data:FinancialStatement?period=2025Q1"
    }
  },
  "registry": {
    "url": "git+https://github.com/org/kgen-registry.git",
    "commit": "abc123def456...",
    "path": "attest/2025/01/sha256:artifact456.../attest.json"
  }
}
```

**Signature Formats**:
- **JWS (JSON Web Signature)**: For web compatibility
- **Sigstore**: For software supply chain integration  
- **GPG**: For traditional package signing
- **Custom**: KGEN-specific compact format

## System Integration

### Generation Pipeline
```
1. Load Graph: RDF/Turtle → GraphStore
2. Validate: GraphStore + SHACL → ValidationReport (exit if failed)
3. Plan: SPARQL → TemplateContext (deterministic)
4. Render: Template + Context → RenderedContent
5. Pack: RenderedContent → Artifact bytes (deterministic)
6. Store: Artifact → CAS
7. Attest: Inputs + Artifact → SignedAttestation
8. Publish: SignedAttestation → Registry
```

### Verification Pipeline
```
1. Load Attestation: Registry → SignedAttestation
2. Verify Signature: PublicKey + SignedAttestation → Valid/Invalid
3. Reproduce: Attestation.inputs → Artifact'
4. Compare: Artifact.hash == Artifact'.hash
5. Report: Verification result + discrepancies
```

### Drift Detection Pipeline
```
1. Load Baseline: Previous attestation from registry
2. Load Current: Current graph and templates
3. Generate: Current inputs → New artifact
4. Compare: Baseline.artifact.hash vs New.artifact.hash
5. Analyze: Graph delta → Impact assessment
6. Report: Drift severity + exit code
```

## Performance Architecture

### Scalability Targets
- **Graphs**: Up to 100k triples with <5s processing
- **Templates**: Up to 1MB template files with <10s rendering
- **Artifacts**: Up to 100MB output documents
- **Concurrent**: 10+ parallel generations without degradation

### Optimization Strategies
- **Lazy Loading**: Load graph portions on-demand
- **Query Optimization**: SPARQL query plan caching
- **Template Compilation**: Pre-compile Nunjucks templates
- **CAS Caching**: In-memory cache for frequently accessed objects
- **Parallel Processing**: Independent template rendering in workers

### Memory Management
- **Streaming**: Stream large artifacts through pipeline
- **Garbage Collection**: Prompt cleanup of intermediate objects
- **Memory Limits**: Configurable memory usage bounds
- **Spill to Disk**: Temporary files for oversized operations

## Security Architecture

### Threat Model
- **Supply Chain**: Malicious templates or rules
- **Data Integrity**: Corrupted or tampered graphs
- **Attestation Forgery**: Invalid signatures or claims
- **Denial of Service**: Resource exhaustion attacks

### Security Controls
- **Input Validation**: Schema validation for all inputs
- **Sandboxing**: Template execution in isolated environment
- **Signature Verification**: Mandatory signing for production
- **Resource Limits**: CPU, memory, and storage quotas
- **Audit Logging**: Comprehensive operation logging

### Cryptographic Standards
- **Hashing**: SHA-256 (primary), SHA-512, BLAKE2b
- **Signing**: Ed25519 (primary), RSA-4096, ECDSA P-256
- **Key Management**: Hardware security modules for production
- **Randomness**: Cryptographically secure random generation

## Deployment Architecture

### Development Mode
- **Local CAS**: `.kgen/cas` directory
- **In-memory**: Graph store and template cache
- **File-based**: Registry as local Git repository
- **Hot Reload**: Template and rule changes trigger regeneration

### Production Mode
- **Distributed CAS**: S3-compatible object storage
- **Persistent**: Database-backed graph store
- **Remote Registry**: GitHub/GitLab hosted registry
- **High Availability**: Redundant services and storage

### CI/CD Integration
- **GitHub Actions**: Native workflow integration
- **Exit Codes**: Pipeline gating on validation failures
- **Artifacts**: Attestation upload to releases
- **Notifications**: Slack/email on drift detection

This technical architecture provides the foundation for implementing KGEN as a production-ready deterministic compiler for RDF knowledge graphs.