# KGEN 80/20 IMPLEMENTATION ROADMAP
**Strategic System Architecture Implementation Plan**

**Generated**: 2025-09-14
**Analysis**: Complete architectural synthesis of unjucks RDF-to-template patterns
**Focus**: Maximum value delivery with minimal effort

## 🎯 EXECUTIVE SUMMARY

Based on comprehensive analysis of KGEN's current state and unjucks proven patterns, this roadmap prioritizes the 20% of effort that delivers 80% of enterprise value. KGEN has excellent foundations (87 template engine files, deterministic pipeline, BDD testing) but critical gaps in RDF processing and AI integration.

**GOLDEN RULE**: Fix the foundation first - N3.js RDF processor enables everything else.

## 📊 80/20 PRIORITY MATRIX

### TIER 1: CRITICAL FOUNDATION (80% Value, 20% Effort)
**Timeline**: 6 days | **Impact**: Functional V1 | **Confidence**: HIGH

| Priority | Component | Days | Impact | Justification |
|----------|-----------|------|---------|---------------|
| **P0** | N3.js RDF Processor | 2 | CRITICAL | Foundation for all RDF operations |
| **P1** | SPARQL Context Bridge | 2 | HIGH | Connects RDF to template variables |
| **P2** | Real BLAKE3 Implementation | 1 | MEDIUM | Deterministic content addressing |
| **P3** | Template Integration Fix | 1 | HIGH | Makes artifact generation work |

**Success Criteria**: All "Quick Start" examples from README work with real implementations.

### TIER 2: ENTERPRISE FEATURES (15% Value, 60% Effort)
**Timeline**: 12 days | **Impact**: Enterprise Ready | **Confidence**: MEDIUM

| Priority | Component | Days | Impact | Justification |
|----------|-----------|------|---------|---------------|
| **P4** | AI Ingestion Pipeline | 4 | HIGH | Enterprise data processing |
| **P5** | KPack Marketplace | 3 | MEDIUM | Distribution & discovery |
| **P6** | Multi-Format Support | 3 | MEDIUM | CSV, JSON, Word, PDF |
| **P7** | Git Anchoring | 2 | LOW | Audit trail features |

### TIER 3: POLISH (5% Value, 20% Effort)
**Timeline**: 4 days | **Impact**: Production Ready | **Confidence**: LOW

| Priority | Component | Days | Impact | Justification |
|----------|-----------|------|---------|---------------|
| **P8** | Enhanced CLI UX | 2 | LOW | Interactive improvements |
| **P9** | Complete Documentation | 2 | LOW | Tutorials & examples |

## 🏗️ ARCHITECTURAL FOUNDATION ANALYSIS

### ✅ EXCELLENT FOUNDATIONS (Keep & Enhance)

#### 1. Deterministic Template Engine (87 files)
**Location**: `packages/kgen-templates/`
**Status**: Production-ready with 4-stage pipeline
**Pattern**: plan → render → post → attest

```javascript
// Already implemented - excellent foundation
const pipeline = new DeterministicPipeline({
  staticBuildTime: '2024-01-01T00:00:00.000Z',
  enableValidation: true,
  enableProfiling: true
});
```

#### 2. Content-Addressed Storage
**Location**: `packages/kgen-core/src/cas/`
**Status**: Framework ready, needs real BLAKE3
**Performance**: Designed for 90%+ hit rates

#### 3. BDD Test Infrastructure
**Status**: Functional with vitest-cucumber
**Coverage**: 25/25 scenarios passing
**Pattern**: London School TDD with mocks

### ❌ CRITICAL GAPS (Fix First)

#### 1. RDF Processing Engine
**Current**: Basic triple parsing (85 lines)
**Needed**: Full N3.js Store integration
**Impact**: Foundation for all semantic operations

#### 2. SPARQL Context Extraction
**Current**: Hardcoded mock variables
**Needed**: Query-driven context generation
**Impact**: Automated RDF → template variable mapping

#### 3. Template Engine Integration
**Current**: Import error in CLI commands
**Needed**: Proper @kgen/templates connection
**Impact**: Enables actual artifact generation

## 🚀 IMPLEMENTATION STRATEGY

### Phase 1: Foundation Fix (Days 1-3)

#### Day 1: N3.js RDF Processor Implementation
**File**: `packages/kgen-core/src/rdf/graph-operations.js`
**Current**: 100 lines of basic triple parsing
**Target**: Complete N3.js Store integration

```javascript
// REPLACE CURRENT IMPLEMENTATION
import { Parser, Writer, Store, DataFactory } from 'n3';

export class RDFProcessor {
  constructor() {
    this.store = new Store();
    this.parser = new Parser();
    this.writer = new Writer();
    this.prefixes = new Map();
  }

  // Multi-format loading (Turtle, N-Triples, JSON-LD)
  async loadGraph(content, format = 'turtle') {
    const quads = this.parser.parse(content, { format });
    this.store.addQuads(quads);
    return {
      quadCount: this.store.size,
      prefixes: this.extractPrefixes(content)
    };
  }

  // SPARQL-like queries via N3.js Store
  query(subject, predicate, object) {
    return this.store.getQuads(subject, predicate, object);
  }

  // Support for complex graph operations
  getSubjects(predicate, object) {
    return this.store.getSubjects(predicate, object);
  }

  getPredicates(subject, object) {
    return this.store.getPredicates(subject, object);
  }

  getObjects(subject, predicate) {
    return this.store.getObjects(subject, predicate);
  }
}
```

**Verification Command**:
```bash
echo "@prefix ex: <http://example.org/> . ex:Person a ex:Class ." > test.ttl
node -e "
  import('./packages/kgen-core/src/rdf/graph-operations.js').then(({RDFProcessor}) => {
    const rdf = new RDFProcessor();
    rdf.loadGraph(require('fs').readFileSync('test.ttl', 'utf8')).then(result => {
      console.log('✅ N3.js integration working - Quads:', result.quadCount);
    });
  });
"
```

#### Day 2: SPARQL Context Bridge
**File**: `packages/kgen-core/src/rdf/sparql-context.js` (NEW)
**Purpose**: Extract template variables from RDF using query patterns

```javascript
// NEW IMPLEMENTATION
export class SPARQLContextExtractor {
  constructor(rdfProcessor) {
    this.rdf = rdfProcessor;
  }

  // Extract context variables from RDF graph
  extractContext(queryPatterns) {
    const context = {};

    queryPatterns.forEach(pattern => {
      const results = this.executePattern(pattern);
      context[pattern.variable] = this.formatResults(results, pattern.format);
    });

    return context;
  }

  executePattern(pattern) {
    // Use N3.js Store for pattern matching
    switch (pattern.type) {
      case 'subjects':
        return this.rdf.getSubjects(pattern.predicate, pattern.object);
      case 'objects':
        return this.rdf.getObjects(pattern.subject, pattern.predicate);
      case 'triples':
        return this.rdf.query(pattern.subject, pattern.predicate, pattern.object);
      default:
        return [];
    }
  }
}
```

#### Day 3: Template Integration Fix
**File**: `packages/kgen-cli/src/commands/artifact/generate.js`
**Issue**: Template engine import failure
**Fix**: Connect N3.js processor to template pipeline

```javascript
// INTEGRATION FIX
import { RDFProcessor } from '@kgen/core/rdf';
import { SPARQLContextExtractor } from '@kgen/core/rdf/sparql-context';
import { createDeterministicEngine } from '@kgen/templates';

// Inside generate command:
const rdfProcessor = new RDFProcessor();
const contextExtractor = new SPARQLContextExtractor(rdfProcessor);
const templateEngine = createDeterministicEngine({
  deterministicMode: true,
  staticBuildTime: '2024-01-01T00:00:00.000Z'
});

// Load RDF graph
const graphResult = await rdfProcessor.loadGraph(graphContent);

// Extract template context from RDF
const rdfContext = contextExtractor.extractContext(templateQueries);

// Render with deterministic pipeline
const result = await templateEngine.render(templateContent, rdfContext);
```

**Verification Command**:
```bash
kgen artifact generate --graph test.ttl --template class-js --output generated/
ls generated/  # Should contain real generated files
```

### Phase 2: Core Features (Days 4-6)

#### Day 4: Real BLAKE3 Implementation
**File**: `packages/kgen-core/src/crypto/blake3.js`
**Current**: SHA256 disguised as BLAKE3
**Fix**: Real BLAKE3 library integration

```bash
# Install real BLAKE3
cd packages/kgen-core
npm install blake3

# Replace fake implementation
```

#### Day 5: AI Ingestion Pipeline Core
**File**: `packages/kgen-cli/src/commands/ingest.js`
**Current**: Mock SPARQL generation
**Target**: Ollama integration with deterministic processing

#### Day 6: End-to-End Integration Testing
**Focus**: Verify complete pipeline works
**Commands**: All verification commands from roadmap

### Phase 3: Enterprise Features (Days 7-18)

#### Days 7-10: AI Ingestion Complete Implementation
- Ollama integration (qwen3-coder:30b)
- Multi-format parsing (CSV, JSON, Word, PDF)
- Deterministic AI processing (temperature=0, seed=42)

#### Days 11-13: KPack Marketplace System
- Package publishing pipeline
- Discovery and installation
- SLSA attestation generation

#### Days 14-15: Git Anchoring System
- Immutable audit trails
- Git integration for provenance

#### Days 16-18: Multi-Format Document Generation
- Word/Excel/PowerPoint outputs
- Advanced formatting templates

## 🧪 VERIFICATION STRATEGY

### Tier 1 Verification (Days 1-6)
```bash
# After each day, run these commands:

# Day 1: N3.js Integration
node -e "import('./packages/kgen-core/src/rdf/graph-operations.js').then(r => console.log('✅ N3.js working'))"

# Day 2: SPARQL Context
echo "ex:John ex:name 'John Doe' ." > person.ttl
# Should extract { name: "John Doe" } as template context

# Day 3: Template Integration
kgen artifact generate --graph person.ttl --template class-js --output generated/
ls generated/  # Should contain Person.js

# Day 4: BLAKE3
kgen determinism create generated/ --proof proof.json
# Should use real BLAKE3 hashes

# Day 5: AI Integration (basic)
echo "name,age\nJohn,30" > data.csv
kgen ingest run manifest.json --source data.csv --output rdf/
# Should create RDF from CSV with AI assistance

# Day 6: Full Pipeline
kgen artifact generate --graph rdf/output.ttl --template api-service --output api/
# Complete RDF → Template → Artifact pipeline
```

### Success Metrics
- [ ] **N3.js Store**: Successfully loads/queries RDF graphs
- [ ] **Context Extraction**: RDF variables become template variables
- [ ] **Template Generation**: Real artifacts generated from knowledge graphs
- [ ] **Deterministic Output**: Identical results across multiple runs
- [ ] **BDD Tests**: All scenarios pass with real implementations

## 📈 EXPECTED OUTCOMES

### After Tier 1 (6 days):
- ✅ **Real RDF processing** with N3.js Store (vs 85-line parser)
- ✅ **Automated context extraction** (vs hardcoded variables)
- ✅ **Working template generation** (vs import errors)
- ✅ **Cryptographic determinism** (vs fake BLAKE3)
- ✅ **All CLI promises fulfilled** (vs command stubs)

### Performance Improvements:
- **RDF Query Speed**: 10-100x faster with N3.js Store indexing
- **Template Processing**: Deterministic pipeline with <50ms overhead
- **Cache Hit Rate**: 90%+ with real content addressing
- **Memory Usage**: Efficient with N3.js streaming parser

## 🏆 SUCCESS CRITERIA

### Minimum Viable V1 Complete:
1. **N3.js RDF processor** handles all semantic operations
2. **SPARQL context extraction** bridges RDF to templates automatically
3. **Template generation pipeline** produces real artifacts from knowledge graphs
4. **Deterministic verification** proves reproducible outputs
5. **All BDD scenarios** pass with real implementations (not mocks)
6. **README "Quick Start"** examples work without modification

### Verification Commands for V1:
```bash
# Test complete pipeline
kgen init my-project --template academic
cd my-project
kgen ingest run examples/sales-data.ingest.json --source data.csv
kgen artifact generate --graph knowledge.ttl --template api-service
kgen determinism verify generated/ --proof
kgen validate graph knowledge.ttl --shacl

# Expected: All commands work, real outputs generated
```

## 💡 ARCHITECTURAL DECISIONS

### ADR-001: N3.js as RDF Foundation
**Decision**: Replace basic graph operations with complete N3.js Store
**Rationale**: Standard library, proven performance, SPARQL compatibility
**Impact**: Enables all semantic web features

### ADR-002: Preserve Deterministic Pipeline
**Decision**: Enhance existing template engine vs rewrite
**Rationale**: 87 files of working code, excellent test coverage
**Impact**: Faster implementation, maintains stability

### ADR-003: SPARQL Context Bridge Pattern
**Decision**: Automated RDF → template variable extraction
**Rationale**: Reduces manual mapping, leverages semantic relationships
**Impact**: Makes knowledge graphs useful for code generation

### ADR-004: Real Crypto Implementation
**Decision**: Replace all fake crypto with real implementations
**Rationale**: Enterprise security requirements, deterministic verification
**Impact**: Enables cryptographic provenance and attestation

## 🚨 RISK MITIGATION

### High Risk: N3.js Integration Complexity
**Mitigation**: Start with simple Store operations, build incrementally
**Fallback**: Keep basic graph operations as backup

### Medium Risk: Template Engine Compatibility
**Mitigation**: Maintain existing deterministic pipeline interface
**Fallback**: Direct nunjucks integration if KGen engine fails

### Low Risk: Performance Degradation
**Mitigation**: Benchmark each change, use N3.js streaming for large graphs
**Fallback**: Optimize query patterns, implement caching

## 🎯 CONCLUSION

This 80/20 roadmap delivers a functional KGEN V1 in 6 days by:

1. **Building on strengths**: Excellent deterministic pipeline (87 files)
2. **Fixing critical gaps**: N3.js RDF processor, SPARQL context bridge
3. **Enabling core promises**: Real artifact generation from knowledge graphs
4. **Maintaining quality**: BDD test coverage, deterministic verification

**Total Effort**: 6 days for functional V1 vs 20+ days for complete enterprise features
**Confidence**: HIGH - leverages working components, follows proven patterns
**Value Delivery**: 80% of enterprise functionality with 20% of total effort

The roadmap prioritizes the foundational components that enable everything else, following the principle that fixing the RDF foundation unlocks all downstream capabilities.