# KGEN Hexagonal Architecture Documentation

## Overview

This directory contains the complete architectural blueprint for transforming KGEN to hexagonal architecture with functional core and imperative shell pattern.

## Architecture Documents

### 1. [Hexagonal Architecture Blueprint](./hexagonal-architecture-blueprint.md)
**Purpose:** Complete system architecture overview
**Contains:**
- Current state analysis
- Target architecture diagram
- Port definitions and interfaces
- Functional core structure
- Adapter implementations
- Migration strategy

### 2. [Port Interfaces](./port-interfaces.js)
**Purpose:** Contract definitions for all system ports
**Contains:**
- 7 port interface definitions (RDF, SHACL, SPARQL, CAS, Git, Pack, Signing)
- Standard result structures `{data, meta, proof}`
- Port validation utilities
- Mock creation helpers for testing

### 3. [Functional Core Design](./functional-core-design.js)
**Purpose:** Pure business logic implementation
**Contains:**
- Immutable domain models (KnowledgeGraph, Template, Artifact)
- Pure transform functions (GraphTransforms, TemplateTransforms, ArtifactTransforms)
- Zero external dependencies
- Deterministic operations with proof generation

### 4. [Deterministic Pipeline](./deterministic-pipeline.js)
**Purpose:** 8-step execution engine with proof chain
**Contains:**
- Pipeline orchestration (load → normalize → validate → canonicalize → compile → render → attest → package)
- Proof chain generation
- Error handling and validation
- Pipeline factory and configuration

### 5. [Dependency Graph](./dependency-graph.md)
**Purpose:** Zero coupling architecture specification
**Contains:**
- Dependency layer definitions
- Forbidden and allowed dependencies
- Package.json specifications
- London BDD testing strategy

### 6. [Critical 20% Components](./critical-20-percent.md)
**Purpose:** Pareto principle implementation plan
**Contains:**
- Value delivery matrix
- 3-phase implementation plan
- Success metrics and risk mitigation
- Priority queue for development

### 7. [Architecture Validation](./hexagonal-architecture-validation.feature)
**Purpose:** BDD scenarios for architecture compliance
**Contains:**
- Gherkin scenarios for architecture validation
- Compliance testing requirements
- Performance benchmarking scenarios
- Migration path validation

## Quick Start

### Understanding the Architecture

```javascript
// 1. Functional Core (No external dependencies)
import { KnowledgeGraph, GraphTransforms } from '@kgen/core'

const graph = new KnowledgeGraph(triples, metadata, provenance)
const normalized = GraphTransforms.normalize(graph)
// Returns: {data: KnowledgeGraph, meta: object, proof: object}

// 2. Port Interfaces (Contract definitions only)
import { RdfPort } from '@kgen/core/ports'
// Interface only - no implementation

// 3. Adapters (Thin wrappers)
import { RdfAdapter } from '@kgen/adapters'
const rdf = new RdfAdapter() // Implements RdfPort
const result = await rdf.loadGraph(turtleData)

// 4. Pipeline (Orchestration)
import { createPipeline } from '@kgen/core'
const pipeline = createPipeline({ rdf, shacl, cas, git, pack, signing })
const artifact = await pipeline.execute(input)
```

### London BDD Testing

```javascript
// Mock all ports for pure business logic testing
import { createPortMock } from '@kgen/core/ports'

const mockPorts = {
  rdf: createPortMock(RdfPort),
  shacl: createPortMock(ShaclPort),
  // ... all other ports
}

const pipeline = createPipeline(mockPorts)
// Test business logic without external dependencies
```

## Implementation Phases

### Phase 1: Foundation (Week 1) - 40% Value
- **P0-1:** Deterministic Pipeline Engine
- **P0-2:** RdfPort + N3Adapter
- **P0-3:** Template Transforms (Pure Functions)
- **P0-4:** Immutable Domain Models

### Phase 2: Integration (Week 2) - 30% Value
- **P1-1:** CLI Hexagonal Refactor
- **P1-2:** CasPort + FsAdapter
- **P1-3:** London BDD Test Framework

### Phase 3: Validation (Week 3) - 10% Value
- **P2-1:** ShaclPort + ShaclAdapter
- **P2-2:** Performance Benchmarking
- **P2-3:** Documentation & Examples

## Architecture Principles

### 1. Zero Coupling
- Functional core has no external dependencies
- Adapters are thin wrappers (one library each)
- Ports define contracts only (no implementations)

### 2. Deterministic Processing
- Same input always produces identical output
- Complete proof chain for verification
- Immutable data structures throughout

### 3. London BDD Testability
- All ports can be mocked
- Business logic testable without I/O
- Clear separation of concerns

### 4. Performance Preservation
- CAS hit rate ≥90%
- Pipeline throughput ≥1,000 MB/s
- Memory usage ≤256MB typical workloads

## Validation Checklist

### Architecture Compliance
- [ ] Functional core has zero external dependencies
- [ ] All ports are interfaces only
- [ ] Each adapter depends on exactly one library
- [ ] All business logic is in functional core
- [ ] All I/O operations are in adapters

### London BDD Compliance
- [ ] All ports can be mocked using `createPortMock()`
- [ ] Business logic works with mocked dependencies
- [ ] BDD scenarios pass without external libraries
- [ ] Integration tests use real adapters

### Performance Requirements
- [ ] CAS achieves ≥90% hit rate
- [ ] Pipeline executes in <2 seconds (cold start)
- [ ] Memory usage <256MB for typical workloads
- [ ] All performance benchmarks pass

## File Structure After Migration

```
packages/
├── kgen-core/              # Functional core (zero external deps)
│   ├── src/
│   │   ├── domain/        # KnowledgeGraph, Template, Artifact
│   │   ├── transforms/    # Pure transform functions
│   │   ├── pipeline/      # Deterministic pipeline engine
│   │   └── ports/         # Port interfaces only
│   └── package.json       # No external dependencies
│
├── kgen-adapters/         # Adapter implementations
│   ├── src/
│   │   ├── RdfAdapter.js    # N3.js wrapper
│   │   ├── ShaclAdapter.js  # SHACL-js wrapper
│   │   └── ...
│   └── package.json       # External library dependencies
│
└── kgen-cli/              # Imperative shell
    ├── src/
    │   ├── commands/      # CLI commands (orchestration only)
    │   ├── container.js   # Dependency injection
    │   └── index.js       # CLI entry point
    └── package.json       # CLI framework dependencies
```

## Benefits Achieved

### For Developers
- **Testability:** Perfect London BDD with mocked dependencies
- **Maintainability:** Clean separation of concerns
- **Extensibility:** Easy to add new ports and adapters
- **Debugging:** Clear data flow and proof chains

### For Users
- **Reliability:** Deterministic outputs with verification
- **Performance:** Maintained CAS performance characteristics
- **Compatibility:** Existing CLI commands continue working
- **Trust:** Cryptographic proof chains for all operations

### For Architecture
- **Flexibility:** Swap adapters without changing business logic
- **Scalability:** Add new capabilities via new ports
- **Evolution:** Upgrade external libraries without core changes
- **Integration:** Easy to integrate with external systems

This hexagonal architecture transformation achieves KGEN's goals of zero coupling, deterministic processing, and perfect testability while maintaining all existing functionality and performance characteristics.