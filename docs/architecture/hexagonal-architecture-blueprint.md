# KGEN Hexagonal Architecture Blueprint
**System Architect:** Cybernetic Hyper-Intelligence Swarm
**Date:** 2025-09-13
**Version:** 2.0.0

## Executive Summary

This document defines KGEN's transformation to hexagonal architecture with functional core/imperative shell pattern. The design achieves:
- **Zero Hidden Coupling** through explicit ports
- **Byte-Identical Outputs** via pure functions
- **Deterministic Pipeline** with proof chain
- **London BDD Compliance** through mockable adapters

## Current State Analysis

### Existing Architecture Issues
- Monolithic command structure in kgen-cli
- Direct library dependencies throughout core
- Mixed I/O and business logic
- Non-deterministic template rendering
- Difficult to mock for London BDD

### Current Package Dependencies
```
@kgen/cli → @kgen/core, @kgen/templates, citty, c12
@kgen/core → n3, fs-extra, consola
@kgen/templates → Nunjucks-style rendering (non-deterministic)
@kgen/rules → N3.js direct coupling
```

## Target Architecture: Hexagonal + Functional Core

```
┌─────────────────────────────────────────────────────────────┐
│                    IMPERATIVE SHELL                        │
│  ┌───────────────┐  ┌─────────────┐  ┌─────────────────┐   │
│  │   CLI Layer   │  │ HTTP Layer  │  │  Event Layer    │   │
│  └───────────────┘  └─────────────┘  └─────────────────┘   │
│           │                │                │               │
│    ┌──────▼────────────────▼────────────────▼──────┐       │
│    │              ADAPTERS LAYER                   │       │
│    │  RdfAdapter  ShaclAdapter  GitAdapter  etc.   │       │
│    └──────────────────┬───────────────────────────┘       │
│                       │                                   │
│    ┌──────────────────▼───────────────────────────┐       │
│    │                 PORTS                        │       │
│    │  RdfPort  ShaclPort  SparqlPort  CasPort     │       │
│    │  GitPort  PackPort   SigningPort             │       │
│    └──────────────────┬───────────────────────────┘       │
└─────────────────────────┼─────────────────────────────────┘
                          │
┌─────────────────────────▼─────────────────────────────────┐
│                 FUNCTIONAL CORE                           │
│  ┌─────────────────────────────────────────────────────┐  │
│  │           DETERMINISTIC PIPELINE                    │  │
│  │  load → normalize → validate → canonicalize →      │  │
│  │  compile → render → attest → package               │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                           │
│  ┌─────────────────────────────────────────────────────┐  │
│  │              PURE TRANSFORMS                        │  │
│  │  • RDF Graph Operations    • Template Compilation  │  │
│  │  • SHACL Validation       • Artifact Generation   │  │
│  │  • Semantic Canonicalization                       │  │
│  └─────────────────────────────────────────────────────┘  │
│                                                           │
│  ┌─────────────────────────────────────────────────────┐  │
│  │              DOMAIN MODELS                          │  │
│  │  • KnowledgeGraph  • Template  • Artifact          │  │
│  │  • Provenance      • Attestation                   │  │
│  └─────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────┘
```

## Port Definitions (TypeScript-style Interfaces)

### 1. RdfPort - RDF Graph Operations
```typescript
interface RdfPort {
  // Graph Loading
  loadGraph(source: string | Buffer | Stream): Promise<{
    data: KnowledgeGraph
    meta: GraphMetadata
    proof: LoadProof
  }>

  // Graph Operations
  normalizeGraph(graph: KnowledgeGraph): {
    data: CanonicalGraph
    meta: NormalizationMeta
    proof: CanonicalProof
  }

  // Query Operations
  executeQuery(graph: KnowledgeGraph, sparql: string): {
    data: QueryResult[]
    meta: QueryMeta
    proof: QueryProof
  }

  // Serialization
  serialize(graph: KnowledgeGraph, format: RdfFormat): {
    data: string
    meta: SerializationMeta
    proof: FormatProof
  }
}
```

### 2. ShaclPort - SHACL Validation
```typescript
interface ShaclPort {
  // Shape Validation
  validateShapes(graph: KnowledgeGraph, shapes: ShaclShapes): {
    data: ValidationResult
    meta: ValidationMeta
    proof: ShaclProof
  }

  // Shape Loading
  loadShapes(source: string): Promise<{
    data: ShaclShapes
    meta: ShapesMeta
    proof: LoadProof
  }>

  // Constraint Checking
  checkConstraints(graph: KnowledgeGraph, rules: ConstraintRules): {
    data: ConstraintResult[]
    meta: ConstraintMeta
    proof: ConstraintProof
  }
}
```

### 3. SparqlPort - SPARQL Query Engine
```typescript
interface SparqlPort {
  // Query Execution
  executeSelect(query: SelectQuery, graph: KnowledgeGraph): {
    data: SelectResult[]
    meta: QueryMeta
    proof: ExecutionProof
  }

  executeConstruct(query: ConstructQuery, graph: KnowledgeGraph): {
    data: KnowledgeGraph
    meta: QueryMeta
    proof: ExecutionProof
  }

  executeAsk(query: AskQuery, graph: KnowledgeGraph): {
    data: boolean
    meta: QueryMeta
    proof: ExecutionProof
  }

  // Query Validation
  validateQuery(query: string): {
    data: QueryValidation
    meta: ValidationMeta
    proof: SyntaxProof
  }
}
```

### 4. CasPort - Content Addressed Storage
```typescript
interface CasPort {
  // Content Storage
  store(content: Buffer | string, metadata?: CasMetadata): Promise<{
    data: ContentAddress
    meta: StorageMeta
    proof: StorageProof
  }>

  // Content Retrieval
  retrieve(address: ContentAddress): Promise<{
    data: Buffer | string
    meta: RetrievalMeta
    proof: RetrievalProof
  }>

  // Garbage Collection
  collectGarbage(policy: GcPolicy): Promise<{
    data: GcResult
    meta: GcMeta
    proof: GcProof
  }>

  // Cache Management
  getCacheStats(): {
    data: CacheStats
    meta: StatsMeta
    proof: StatsProof
  }
}
```

### 5. GitPort - Git Operations
```typescript
interface GitPort {
  // Repository Operations
  clone(url: string, options: CloneOptions): Promise<{
    data: Repository
    meta: CloneMeta
    proof: CloneProof
  }>

  commit(repo: Repository, changes: FileChanges[], message: string): Promise<{
    data: CommitHash
    meta: CommitMeta
    proof: CommitProof
  }>

  // File Operations
  readFile(repo: Repository, path: string, ref?: string): Promise<{
    data: Buffer | string
    meta: FileMeta
    proof: ReadProof
  }>

  writeFile(repo: Repository, path: string, content: Buffer | string): Promise<{
    data: FileHash
    meta: WriteMeta
    proof: WriteProof
  }>
}
```

### 6. PackPort - Package Management
```typescript
interface PackPort {
  // Package Creation
  createPackage(manifest: PackageManifest, files: FileMap): Promise<{
    data: Package
    meta: PackageMeta
    proof: PackageProof
  }>

  // Artifact Bundling
  bundle(artifacts: Artifact[], options: BundleOptions): Promise<{
    data: Bundle
    meta: BundleMeta
    proof: BundleProof
  }>

  // Integrity Verification
  verifyIntegrity(package: Package): {
    data: IntegrityResult
    meta: VerificationMeta
    proof: IntegrityProof
  }
}
```

### 7. SigningPort - Cryptographic Attestation
```typescript
interface SigningPort {
  // Digital Signatures
  signArtifact(artifact: Artifact, privateKey: PrivateKey): Promise<{
    data: Signature
    meta: SignatureMeta
    proof: SigningProof
  }>

  // Signature Verification
  verifySignature(artifact: Artifact, signature: Signature, publicKey: PublicKey): {
    data: VerificationResult
    meta: VerificationMeta
    proof: VerificationProof
  }

  // Attestation Creation
  createAttestation(artifact: Artifact, claims: AttestationClaims): Promise<{
    data: Attestation
    meta: AttestationMeta
    proof: AttestationProof
  }>
}
```

## Functional Core Structure

### Domain Models
```javascript
// Core domain entities (immutable)
export class KnowledgeGraph {
  constructor(triples, metadata, provenance) {
    this.triples = Object.freeze(triples)
    this.metadata = Object.freeze(metadata)
    this.provenance = Object.freeze(provenance)
  }
}

export class Template {
  constructor(source, variables, inheritance, attestation) {
    this.source = Object.freeze(source)
    this.variables = Object.freeze(variables)
    this.inheritance = Object.freeze(inheritance)
    this.attestation = Object.freeze(attestation)
  }
}

export class Artifact {
  constructor(content, format, metadata, provenance) {
    this.content = Object.freeze(content)
    this.format = format
    this.metadata = Object.freeze(metadata)
    this.provenance = Object.freeze(provenance)
  }
}
```

### Pure Transform Functions
```javascript
// All transforms are pure functions
export const GraphTransforms = {
  // Graph Normalization (pure)
  normalize: (graph, options) => ({
    data: canonicalizeTriples(graph.triples),
    meta: { normalized: true, algorithm: 'RDFS' },
    proof: computeCanonicalHash(graph.triples)
  }),

  // SHACL Validation (pure)
  validate: (graph, shapes) => ({
    data: validateAgainstShapes(graph, shapes),
    meta: { validated: true, shapesCount: shapes.length },
    proof: computeValidationProof(graph, shapes)
  }),

  // Query Execution (pure)
  query: (graph, sparql) => ({
    data: executeSparqlPure(graph, sparql),
    meta: { queryType: detectQueryType(sparql) },
    proof: computeQueryProof(graph, sparql)
  })
}

export const TemplateTransforms = {
  // Template Compilation (pure)
  compile: (template, context) => ({
    data: compileTemplatePure(template, context),
    meta: { compiled: true, variables: extractVariables(template) },
    proof: computeCompilationProof(template, context)
  }),

  // Artifact Generation (pure)
  generate: (template, data) => ({
    data: renderTemplatePure(template, data),
    meta: { generated: true, timestamp: Date.now() },
    proof: computeGenerationProof(template, data)
  })
}
```

## Deterministic Pipeline Flow

### Pipeline Definition
```javascript
export const DeterministicPipeline = {
  async execute(input, ports, options = {}) {
    // Each step returns { data, meta, proof }
    const steps = [
      { name: 'load', fn: this.loadStep },
      { name: 'normalize', fn: this.normalizeStep },
      { name: 'validate', fn: this.validateStep },
      { name: 'canonicalize', fn: this.canonicalizeStep },
      { name: 'compile', fn: this.compileStep },
      { name: 'render', fn: this.renderStep },
      { name: 'attest', fn: this.attestStep },
      { name: 'package', fn: this.packageStep }
    ]

    let currentData = input
    const proofChain = []
    const metadata = { startTime: Date.now() }

    for (const step of steps) {
      const result = await step.fn(currentData, ports, options)

      // Validate step output
      if (!result.data || !result.meta || !result.proof) {
        throw new Error(`Step ${step.name} must return {data, meta, proof}`)
      }

      // Update pipeline state
      currentData = result.data
      proofChain.push({
        step: step.name,
        proof: result.proof,
        metadata: result.meta
      })
    }

    return {
      data: currentData,
      meta: { ...metadata, endTime: Date.now() },
      proof: {
        commitHash: computeCommitHash(input),
        steps: proofChain,
        integrity: computeIntegrityProof(proofChain)
      }
    }
  },

  // Pure step implementations
  loadStep: async (input, ports) => ports.rdf.loadGraph(input),
  normalizeStep: (graph, ports) => ports.rdf.normalizeGraph(graph),
  validateStep: (graph, ports) => ports.shacl.validateShapes(graph),
  canonicalizeStep: (graph, ports) => GraphTransforms.normalize(graph),
  compileStep: (data, ports) => TemplateTransforms.compile(data.template, data.context),
  renderStep: (compiled, ports) => TemplateTransforms.generate(compiled.template, compiled.data),
  attestStep: async (artifact, ports) => ports.signing.createAttestation(artifact),
  packageStep: async (attested, ports) => ports.pack.createPackage(attested)
}
```

## Adapter Implementations (Thin Wrappers)

### RdfAdapter (N3.js wrapper)
```javascript
import { Parser, Writer, Store } from 'n3'

export class RdfAdapter {
  constructor() {
    this.parser = new Parser()
    this.writer = new Writer()
    this.store = new Store()
  }

  async loadGraph(source) {
    // Thin wrapper over N3.js
    const triples = await this.parser.parse(source)

    return {
      data: new KnowledgeGraph(triples, {}, {}),
      meta: { format: detectFormat(source), tripleCount: triples.length },
      proof: computeContentHash(source)
    }
  }

  normalizeGraph(graph) {
    // Pure function call
    return GraphTransforms.normalize(graph)
  }
}
```

### ShaclAdapter (SHACL-js wrapper)
```javascript
export class ShaclAdapter {
  async validateShapes(graph, shapes) {
    // Thin wrapper over SHACL validation
    const results = await shaclValidate(graph.triples, shapes)

    return {
      data: results,
      meta: { shapesApplied: shapes.length, violationsFound: results.violations.length },
      proof: computeValidationHash(graph, shapes, results)
    }
  }
}
```

## Dependency Graph (Zero Coupling)

```
Core Dependencies (allowed):
├── Domain Models (no external deps)
├── Pure Transforms (no external deps)
├── Pipeline Engine (no external deps)
└── Port Interfaces (no implementations)

Adapter Dependencies (isolated):
├── RdfAdapter → n3 only
├── ShaclAdapter → shacl-js only
├── SparqlAdapter → sparqljs only
├── CasAdapter → fs-extra only
├── GitAdapter → simple-git only
├── PackAdapter → tar/zip only
└── SigningAdapter → crypto only

Shell Dependencies (orchestration):
├── CLI → citty, c12
├── HTTP → fastify
└── Events → eventemitter3
```

## Critical 20% Components (80% Value)

### Phase 1: Core Pipeline (Week 1)
1. **Pipeline Engine** - Deterministic execution with proof chain
2. **RdfPort + Adapter** - Basic RDF loading and normalization
3. **Domain Models** - KnowledgeGraph, Template, Artifact
4. **Pure Transforms** - Graph normalization, template compilation

### Phase 2: Validation & Generation (Week 2)
5. **ShaclPort + Adapter** - SHACL validation
6. **TemplateTransforms** - Pure template rendering
7. **CasPort + Adapter** - Content-addressed storage
8. **CLI Refactor** - Hexagonal command structure

### Phase 3: Attestation & Packaging (Week 3)
9. **SigningPort + Adapter** - Cryptographic attestation
10. **PackPort + Adapter** - Package creation
11. **GitPort + Adapter** - Git integration
12. **BDD Test Suite** - London BDD scenarios

## Migration Strategy

### Current → Target Mapping
```
Current kgen-core/src/rdf/graph-operations.js
  → RdfAdapter + GraphTransforms (pure)

Current kgen-templates/src/renderer/
  → TemplateTransforms (pure) + RenderAdapter

Current kgen-cli/src/commands/
  → Imperative Shell with Port Injection
```

### Implementation Order
1. **Create Ports** - Define all 7 port interfaces
2. **Implement Adapters** - Thin wrappers over existing libraries
3. **Extract Pure Functions** - Move business logic to functional core
4. **Refactor Pipeline** - Deterministic execution engine
5. **Update CLI** - Hexagonal command structure
6. **BDD Test Coverage** - Mock all adapters for London BDD

## Verification Criteria

### Architecture Compliance
- [ ] All ports are interfaces only (no implementations)
- [ ] All adapters are thin wrappers (≤50 lines each)
- [ ] All transforms are pure functions (no side effects)
- [ ] Pipeline is deterministic (same input = same output)
- [ ] Zero coupling between core and adapters

### London BDD Compliance
- [ ] All adapters can be mocked for testing
- [ ] All use cases have BDD scenarios
- [ ] No direct library dependencies in core
- [ ] All I/O is abstracted through ports

### Performance Requirements
- [ ] CAS hit rate ≥90% (existing requirement)
- [ ] Pipeline throughput ≥1,000 MB/s
- [ ] Memory usage ≤256MB for typical workloads
- [ ] Cold start time ≤2 seconds

This architecture achieves the goals of zero coupling, deterministic output, and London BDD testability while maintaining KGEN's performance characteristics.