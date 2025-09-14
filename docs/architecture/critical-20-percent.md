# KGEN Critical 20% Components (80% Value Delivery)

## Executive Summary

This document identifies the critical 20% of components that will deliver 80% of KGEN's value in the hexagonal architecture transformation. Based on Pareto principle analysis and user value assessment.

## Value Delivery Matrix

| Component | Implementation Effort | User Value | Business Impact | Priority |
|-----------|---------------------|------------|-----------------|----------|
| **Deterministic Pipeline** | Medium | Very High | Very High | **P0** |
| **RdfPort + Adapter** | Low | Very High | High | **P0** |
| **Template Transforms** | Medium | Very High | Very High | **P0** |
| **Domain Models** | Low | High | High | **P0** |
| **CLI Hexagonal Refactor** | Medium | High | Medium | **P1** |
| **CasPort + Adapter** | Low | Medium | High | **P1** |
| **London BDD Test Suite** | High | Medium | High | **P1** |
| **ShaclPort + Adapter** | Medium | Medium | Medium | **P2** |

## Phase 1: Foundation (Week 1) - 40% of Total Value

### P0-1: Deterministic Pipeline Engine
**Effort:** 2 days | **Value:** 20% of total project value

```javascript
// CRITICAL PATH: The heart of KGEN's value proposition
packages/kgen-core/src/pipeline/
├── DeterministicPipeline.js     // ⭐ CRITICAL - Proof chain, reproducibility
├── PipelineError.js             // Error handling
└── index.js                     // Factory and exports

// DELIVERABLE: Byte-identical outputs with proof chain
const pipeline = createPipeline(ports)
const result = await pipeline.execute(input)
// result.proof.integrity === "abc123..." (deterministic)
```

**Success Criteria:**
- Same input produces identical output hash
- Complete proof chain from input to output
- All 8 steps execute with {data, meta, proof} structure
- Performance: <2 seconds for typical workloads

### P0-2: RdfPort + N3Adapter
**Effort:** 1 day | **Value:** 15% of total project value

```javascript
// CRITICAL PATH: Core RDF operations
packages/kgen-adapters/src/
├── RdfAdapter.js               // ⭐ CRITICAL - N3.js wrapper
└── __tests__/RdfAdapter.test.js // BDD tests

packages/kgen-core/src/ports/
└── RdfPort.js                  // ⭐ CRITICAL - Interface definition

// DELIVERABLE: Load, normalize, serialize RDF
const rdf = new RdfAdapter()
const result = await rdf.loadGraph(turtle_data)
// result.data instanceof KnowledgeGraph
```

**Success Criteria:**
- Loads Turtle, N3, JSON-LD formats
- Canonical graph normalization
- Zero coupling to N3.js from core
- London BDD mockable

### P0-3: Template Transforms (Pure Functions)
**Effort:** 2 days | **Value:** 15% of total project value

```javascript
// CRITICAL PATH: Core template processing
packages/kgen-core/src/transforms/
├── TemplateTransforms.js       // ⭐ CRITICAL - Pure functions
└── __tests__/TemplateTransforms.test.js

// DELIVERABLE: Deterministic template rendering
const result = TemplateTransforms.render(template, data)
// Same template + data = identical output hash
```

**Success Criteria:**
- Pure functions (no side effects)
- Deterministic output (no Date.now() unless in proof)
- Variable extraction and validation
- Inheritance resolution

### P0-4: Immutable Domain Models
**Effort:** 1 day | **Value:** 10% of total project value

```javascript
// CRITICAL PATH: Data integrity
packages/kgen-core/src/domain/
├── KnowledgeGraph.js           // ⭐ CRITICAL - Immutable graph
├── Template.js                 // ⭐ CRITICAL - Immutable template
├── Artifact.js                 // ⭐ CRITICAL - Immutable artifact
└── index.js                    // Exports

// DELIVERABLE: Immutable data structures
const graph = new KnowledgeGraph(triples, meta, provenance)
const newGraph = graph.withTriples(additionalTriples)
// Original graph unchanged, new graph created
```

**Success Criteria:**
- Complete immutability (Object.freeze)
- Fluent API for transformations
- Built-in hash computation
- Statistics and introspection

## Phase 2: Integration (Week 2) - 30% of Total Value

### P1-1: CLI Hexagonal Refactor
**Effort:** 3 days | **Value:** 12% of total project value

```javascript
// CRITICAL PATH: User interface
packages/kgen-cli/src/
├── container.js                // ⭐ Dependency injection
├── commands/
│   ├── generate.js            // ⭐ Refactored to use pipeline
│   └── validate.js            // ⭐ Refactored to use pipeline
└── index.js                   // CLI entry point

// DELIVERABLE: Clean command structure
kgen generate --graph data.ttl --template doc.njk
// Uses pipeline internally, no business logic in CLI
```

**Success Criteria:**
- Commands orchestrate only (no business logic)
- Dependency injection for adapters
- Error handling and user feedback
- Backward compatibility with existing CLI

### P1-2: CasPort + FsAdapter
**Effort:** 1 day | **Value:** 10% of total project value

```javascript
// CRITICAL PATH: Performance caching
packages/kgen-adapters/src/
├── CasAdapter.js              // ⭐ File system CAS
└── __tests__/CasAdapter.test.js

// DELIVERABLE: High-performance caching
const cas = new CasAdapter()
const address = await cas.store(content)
const retrieved = await cas.retrieve(address)
// 90%+ hit rate, 1,000+ MB/s throughput
```

**Success Criteria:**
- Content-addressed storage on filesystem
- LRU garbage collection
- Performance metrics (hit rate, throughput)
- Mockable for testing

### P1-3: London BDD Test Framework
**Effort:** 2 days | **Value:** 8% of total project value

```javascript
// CRITICAL PATH: Test automation
tests/features/
├── generation.feature          // ⭐ Gherkin scenarios
├── validation.feature          // ⭐ Gherkin scenarios
└── steps/
    ├── generation.steps.js     // ⭐ Mock all ports
    └── validation.steps.js     // ⭐ Mock all ports

// DELIVERABLE: Complete BDD coverage
npm run test:cucumber
// All scenarios pass with mocked dependencies
```

**Success Criteria:**
- All user workflows have BDD scenarios
- All ports are mocked (no external deps in tests)
- Fast test execution (<10 seconds)
- Clear failure reporting

## Phase 3: Validation & Polish (Week 3) - 10% of Total Value

### P2-1: ShaclPort + ShaclAdapter
**Effort:** 2 days | **Value:** 5% of total project value

```javascript
// MODERATE PRIORITY: Validation capabilities
packages/kgen-adapters/src/
├── ShaclAdapter.js            // SHACL validation
└── __tests__/ShaclAdapter.test.js

// DELIVERABLE: Graph validation
const shacl = new ShaclAdapter()
const result = await shacl.validateShapes(graph, shapes)
// result.data.conforms === true/false
```

**Success Criteria:**
- SHACL shapes validation
- Violation reporting
- Integration with pipeline
- Mockable interface

### P2-2: Performance Benchmarking
**Effort:** 1 day | **Value:** 3% of total project value

```javascript
// MODERATE PRIORITY: Performance monitoring
packages/kgen-core/src/benchmarks/
├── pipeline-benchmark.js      // Pipeline performance
├── cas-benchmark.js          // Cache performance
└── memory-benchmark.js       // Memory usage

// DELIVERABLE: Performance metrics
npm run benchmark
// Pipeline: 1,234 MB/s, Memory: 128MB, CAS: 95% hit rate
```

### P2-3: Documentation & Examples
**Effort:** 1 day | **Value:** 2% of total project value

```markdown
<!-- DELIVERABLE: Usage documentation -->
docs/
├── hexagonal-architecture.md  // Architecture overview
├── getting-started.md         // Quick start guide
└── examples/
    ├── basic-generation.js    // Simple example
    └── advanced-pipeline.js   // Complex example
```

## Implementation Priority Queue

### Week 1 Focus (Must Have - 40% Value)
1. **Day 1-2:** Deterministic Pipeline Engine
2. **Day 3:** RdfPort + N3Adapter
3. **Day 4-5:** Template Transforms
4. **Day 6:** Domain Models
5. **Day 7:** Integration testing

### Week 2 Focus (Should Have - 30% Value)
1. **Day 8-10:** CLI Hexagonal Refactor
2. **Day 11:** CasPort + FsAdapter
3. **Day 12-13:** London BDD Test Framework
4. **Day 14:** End-to-end testing

### Week 3 Focus (Nice to Have - 10% Value)
1. **Day 15-16:** ShaclPort + ShaclAdapter
2. **Day 17:** Performance Benchmarking
3. **Day 18:** Documentation & Examples
4. **Day 19-21:** Polish and optimization

## Success Metrics

### Week 1 Completion Criteria
- [ ] Pipeline executes all 8 steps with proof chain
- [ ] RDF loading works with real N3.js library
- [ ] Template rendering is deterministic
- [ ] Domain models are immutable and tested

### Week 2 Completion Criteria
- [ ] CLI commands use hexagonal architecture
- [ ] CAS achieves >90% hit rate in benchmarks
- [ ] BDD tests pass with mocked dependencies
- [ ] Integration tests pass with real adapters

### Week 3 Completion Criteria
- [ ] SHACL validation works end-to-end
- [ ] Performance meets requirements
- [ ] Documentation is complete
- [ ] All tests pass consistently

## Risk Mitigation

### High-Risk Components
1. **Deterministic Pipeline** - Complex orchestration
   - *Mitigation:* Start with simple version, iterate
2. **London BDD Integration** - New testing approach
   - *Mitigation:* Create mock framework first
3. **Performance Requirements** - CAS 90% hit rate
   - *Mitigation:* Benchmark early, optimize incrementally

### Low-Risk Components
1. **Domain Models** - Simple immutable classes
2. **RdfAdapter** - Thin wrapper over existing N3.js
3. **Documentation** - Can be done in parallel

## Value Validation

### How We Measure 80% Value Delivery
- **Pipeline Determinism:** Same input = same output hash
- **RDF Processing:** Can load, normalize, serialize graphs
- **Template Rendering:** Can generate artifacts from templates
- **CLI Usability:** Existing workflows continue to work
- **Test Coverage:** BDD scenarios pass with mocks
- **Performance:** Meets existing CAS benchmarks

### Success Definition
"After implementing the critical 20%, a user can load an RDF graph, render it with a template, get a deterministic artifact with proof chain, all testable via mocked London BDD scenarios, with performance matching existing KGEN."

This represents the minimal viable hexagonal architecture that delivers the core value proposition while enabling perfect testability and future extensibility.