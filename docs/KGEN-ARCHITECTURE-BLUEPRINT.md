# KGEN ARCHITECTURAL IMPLEMENTATION BLUEPRINT
**Ultra-Intelligence System Architecture Analysis**

**Generated**: 2025-09-14
**Architect**: System Architecture Designer (Ultra-Intelligence Tier)
**Mission**: Strategic refactoring plan for KGEN Ports & Adapters implementation
**Status**: ANALYSIS PHASE - COMPREHENSIVE BLUEPRINT

---

## 🎯 EXECUTIVE SUMMARY

**THE SITUATION**: KGEN has advanced CAS and RDF capabilities but needs clean Ports & Adapters architecture for enterprise readiness.

**THE STRATEGY**: Leverage existing 90%+ working components, refactor into clean architecture, eliminate technical debt.

**THE OUTCOME**: Production-ready KGEN with deterministic guarantees, real crypto, and scalable adapter system.

---

## 📊 CURRENT STATE vs TARGET STATE ANALYSIS

### Current Architecture Assessment

#### ✅ STRENGTHS (Keep and Enhance)
1. **Advanced Content-Addressed Storage**: 90%+ hit rates, 1,288 MB/s throughput
2. **N3.js RDF Integration**: Already implemented in kgen-core
3. **Cryptographic Foundation**: @noble libraries for real crypto
4. **Monorepo Structure**: 5 packages with proper workspace setup
5. **Testing Infrastructure**: BDD + unit tests with vitest-cucumber
6. **Deterministic Pipeline**: Proven 4-stage pipeline architecture

#### 🔧 GAPS (Must Address)
1. **Ports Pattern Incomplete**: Interfaces exist but not fully abstracted
2. **Mixed Concerns**: Adapters embedded in core instead of separate package
3. **Schema Package Missing**: No centralized schema definitions
4. **Engine Interface Gap**: Core engine doesn't match REFACTOR.md specification
5. **Template Integration**: Import errors preventing end-to-end pipeline

### Target Architecture (From REFACTOR.md)

```plantuml
@startuml KGEN_Target_Architecture
!define RECTANGLE class

package "packages/kgen-schemas" as schemas {
  RECTANGLE frontmatter-v1.mjs
  RECTANGLE kpack-v2.mjs
  RECTANGLE shapes.mjs
}

package "packages/kgen-core" as core {
  RECTANGLE engine.mjs
  RECTANGLE ports.mjs
  RECTANGLE uri.mjs
}

package "packages/kgen-adapters" as adapters {
  RECTANGLE fs-cas.mjs
  RECTANGLE uri-resolver.mjs
  RECTANGLE n3-rdf.mjs
  RECTANGLE tpl-nunjucks.mjs
  RECTANGLE git.mjs
  RECTANGLE signing.mjs
  RECTANGLE hash.mjs
  RECTANGLE canon.mjs
}

package "packages/kgen-cli" as cli {
  RECTANGLE kgen.mjs
}

package "packages/kgen-templates" as tmpl {
  RECTANGLE filters.mjs
}

core --> schemas : uses
cli --> core : orchestrates
core --> adapters : depends-on ports
tmpl --> adapters : TemplatePort
@enduml
```

---

## 🧠 80/20 STRATEGIC ANALYSIS

### TIER 1: CRITICAL PATH (20% effort, 80% value)

#### 1. **ENGINE INTERFACE UNIFICATION** (Priority: CRITICAL)
**Current**: Scattered functionality across kgen-core modules
**Target**: Single `createEngine(ports, ctx)` interface from REFACTOR.md
**Impact**: Enables all downstream work
**Effort**: 2 days

#### 2. **SCHEMAS PACKAGE EXTRACTION** (Priority: HIGH)
**Current**: Schema logic embedded in various modules
**Target**: Centralized @kgen/schemas package
**Impact**: Clear contract definitions, reusable validation
**Effort**: 1 day

#### 3. **ADAPTERS PACKAGE CREATION** (Priority: HIGH)
**Current**: Adapter implementations mixed with core logic
**Target**: Clean @kgen/adapters package with all implementations
**Impact**: Pluggable architecture, testable adapters
**Effort**: 3 days

#### 4. **PORT INTERFACE COMPLETION** (Priority: HIGH)
**Current**: Partial port definitions in kgen-core
**Target**: Complete port contracts from REFACTOR.md
**Impact**: Clean abstraction layer, adapter swappability
**Effort**: 1 day

**TIER 1 TOTAL**: 7 days for core architecture foundation

### TIER 2: INTEGRATION (60% of remaining value)

#### 5. **CLI-ENGINE BRIDGE** (Priority: MEDIUM)
**Current**: Template import errors breaking pipeline
**Target**: Working end-to-end artifact generation
**Impact**: Functional KGEN for users
**Effort**: 2 days

#### 6. **TEMPLATE SYSTEM INTEGRATION** (Priority: MEDIUM)
**Current**: Isolated template package
**Target**: Integrated with new adapter system
**Impact**: Real artifact generation
**Effort**: 2 days

#### 7. **DETERMINISTIC CONTEXT BUILDER** (Priority: MEDIUM)
**Current**: Basic context building
**Target**: Full `buildContext(resolved)` from REFACTOR.md
**Impact**: Canonical, reproducible outputs
**Effort**: 2 days

**TIER 2 TOTAL**: 6 days for integration completion

### TIER 3: OPTIMIZATION (Remaining 20% value)

#### 8. **PERFORMANCE OPTIMIZATION** (Priority: LOW)
- Cache optimization
- Memory management
- Concurrent processing

#### 9. **ENTERPRISE FEATURES** (Priority: LOW)
- KPack marketplace
- Advanced attestation
- Multi-format support

---

## 🏗️ IMPLEMENTATION PHASES

### PHASE 1: FOUNDATION (Days 1-3)
**Goal**: Establish clean architecture foundation

```plantuml
@startuml Phase1_Foundation
actor "System Architect" as SA
participant "kgen-schemas" as SCHEMAS
participant "kgen-core/engine" as ENGINE
participant "kgen-adapters" as ADAPTERS

SA -> SCHEMAS: Extract schema definitions
SA -> ENGINE: Implement createEngine(ports, ctx)
SA -> ADAPTERS: Create adapter package structure
SA -> ENGINE: Define complete port interfaces

note right of SA
Foundation enables all
downstream development
end note
@enduml
```

**Deliverables**:
- [ ] @kgen/schemas package with frontmatter-v1, kpack-v2, shapes
- [ ] Complete port interface definitions
- [ ] createEngine() method matching REFACTOR.md spec
- [ ] @kgen/adapters package structure

**Verification**:
```bash
npm run test:cucumber -- --testNamePattern="Feature: Architecture Foundation"
node -e "import('@kgen/core').then(({createEngine}) => console.log('✅ Engine interface ready'))"
```

### PHASE 2: ADAPTER IMPLEMENTATION (Days 4-6)
**Goal**: Move all external dependencies behind adapter interfaces

```plantuml
@startuml Phase2_Adapters
participant "Core Engine" as ENGINE
participant "CasPort" as CAS
participant "RdfPort" as RDF
participant "TemplatePort" as TPL
participant "GitPort" as GIT

ENGINE -> CAS: get(hex), put(bytes)
ENGINE -> RDF: parseTurtle(ttl), validateShacl()
ENGINE -> TPL: render(templateText, ctx)
ENGINE -> GIT: head(), anchor(noteBase64)

note over ENGINE
Pure functional core.
No fs, no network, no git.
All side effects via ports.
end note
@enduml
```

**Deliverables**:
- [ ] FsCasAdapter implementing CasPort
- [ ] N3RdfAdapter implementing RdfPort
- [ ] NunjucksTemplateAdapter implementing TemplatePort
- [ ] IsomorphicGitAdapter implementing GitPort
- [ ] Blake3HashAdapter implementing HashPort
- [ ] CanonAdapter implementing CanonPort

**Verification**:
```bash
npm run test:cucumber -- --testNamePattern="Feature: Adapter Implementation"
kgen artifact generate --graph test.ttl --template basic --output /tmp/test
```

### PHASE 3: INTEGRATION (Days 7-9)
**Goal**: End-to-end pipeline working with new architecture

```plantuml
@startuml Phase3_Integration
actor "CLI User" as USER
participant "kgen-cli" as CLI
participant "Engine" as ENG
participant "Adapters" as ADP

USER -> CLI: kgen artifact generate --graph api.ttl
CLI -> ENG: loadContract(frontmatter)
ENG -> ADP: resolve URIs, parse RDF, validate SHACL
ADP --> ENG: canonical context
ENG -> ADP: render template with context
ADP --> ENG: generated artifact bytes
ENG --> CLI: artifact + digest + proof
CLI --> USER: success + file paths

note over ENG,ADP
Deterministic, verifiable
content generation
end note
@enduml
```

**Deliverables**:
- [ ] Working CLI commands with new architecture
- [ ] Template system integrated with adapters
- [ ] Deterministic context builder
- [ ] Real artifact generation (not mocks)

**Verification**:
```bash
npm run test:verify  # All tests pass
kgen artifact generate --graph examples/api.ttl --template rest-service
ls -la generated/  # Real files created
kgen determinism verify generated/proof.json  # Cryptographic proof valid
```

---

## 🚨 CRITICAL DEPENDENCY GRAPH

### Build Order Dependencies
```mermaid
graph TD
    A[kgen-schemas] --> B[kgen-core/ports]
    B --> C[kgen-adapters]
    B --> D[kgen-core/engine]
    C --> D
    D --> E[kgen-cli]
    D --> F[kgen-templates]
    E --> G[End-to-End Pipeline]
    F --> G
```

### Cross-Package Dependencies
- **kgen-core** depends on: kgen-schemas
- **kgen-adapters** depends on: kgen-core (ports only), external libs (n3, isomorphic-git, etc.)
- **kgen-cli** depends on: kgen-core, kgen-adapters
- **kgen-templates** depends on: kgen-adapters (TemplatePort)

### External Dependencies
- **N3.js**: Already in kgen-core, move to RdfAdapter
- **@noble/hashes**: Already in kgen-core, move to HashAdapter
- **isomorphic-git**: Already in kgen-core, move to GitAdapter
- **tar-stream**: Move to CasAdapter implementation

---

## 🛡️ RISK ASSESSMENT MATRIX

| Risk | Probability | Impact | Mitigation Strategy |
|------|-------------|--------|-------------------|
| **Adapter Interface Mismatch** | Medium | High | Implement adapters incrementally, maintain backward compatibility |
| **N3.js Integration Issues** | Low | Medium | N3.js already working in kgen-core, just needs extraction |
| **Template System Breaking** | Medium | High | Maintain existing template interfaces during migration |
| **Performance Regression** | Low | Medium | Benchmark each phase, optimize critical paths |
| **Test Coverage Loss** | Low | High | Run full test suite after each change |
| **CLI Compatibility Break** | Medium | High | Version CLI commands, provide migration guide |

### Critical Risk Mitigation

#### **Template System Continuity**
```javascript
// Maintain existing template interface during migration
class LegacyTemplateAdapter {
  render(template, context) {
    // Bridge to new TemplatePort interface
    return this.newAdapter.render(template, context);
  }
}
```

#### **Incremental Adapter Migration**
```javascript
// Allow mixed old/new implementations during transition
const adapters = {
  cas: USE_NEW_ADAPTER ? new FsCasAdapter() : legacyCas,
  rdf: USE_NEW_ADAPTER ? new N3RdfAdapter() : legacyRdf,
  // etc.
};
```

---

## 📐 PORT INTERFACE SPECIFICATIONS

### Complete Port Contracts (From REFACTOR.md)

```javascript
// @kgen/core/src/ports.mjs
export const CasPort = {
  get: (hex) => /* Uint8Array|Buffer|string */,
  put: (bytes) => /* hex string */
};

export const UriResolverPort = {
  resolve: (uri) => /* {digest, bytes, text} */
};

export const RdfPort = {
  parseTurtle: (ttl) => /* RDFStore */,
  validateShacl: (data, shapes) => /* {conformant: true} */,
  runSparql: (query, data) => /* Promise<Select|Ask> */
};

export const TemplatePort = {
  render: (templateText, ctx) => /* Uint8Array */
};

export const GitPort = {
  head: () => /* string */,
  anchor: (noteBase64) => /* {commit, noteBase64} */
};

export const RegistryPort = {
  publish: (manifest, blob) => /* kpack://... */,
  fetch: (uri) => /* Uint8Array */
};

export const SigningPort = {
  sign: (bytes) => /* Uint8Array */,
  verify: (bytes, sig) => /* boolean */
};

export const HashPort = {
  b3hex: (bytes) => /* string */
};

export const CanonPort = {
  json: (obj) => /* RFC8785 stable string */,
  turtle: (ttl) => /* stable formatted string */
};
```

---

## 🎯 SUCCESS CRITERIA & VERIFICATION

### Technical Success Criteria

#### **Architecture Compliance**
```bash
# Verify package structure matches target
ls packages/ | grep -E "kgen-(core|schemas|adapters|cli|templates)$" | wc -l
# Expected: 5

# Verify port interfaces complete
node -e "import('@kgen/core/ports').then(ports => console.log(Object.keys(ports).length))"
# Expected: 9 ports (Cas, UriResolver, Rdf, Template, Git, Registry, Signing, Hash, Canon)
```

#### **Functional Verification**
```bash
# End-to-end pipeline test
kgen artifact generate \
  --graph examples/api.ttl \
  --template rest-service \
  --output generated/api/

# Verify real files generated (not mocks)
file generated/api/server.js
# Expected: JavaScript source code

# Verify deterministic output
kgen determinism verify generated/api/proof.json
# Expected: ✅ Cryptographic proof valid
```

#### **Performance Benchmarks**
```bash
# RDF processing speed
npm run test:performance
# Expected: <100ms for 10K triples

# CAS performance
npm run benchmark:quick
# Expected: >1000 MB/s throughput, >90% hit rate
```

### Business Success Criteria

#### **CLI Promise Fulfillment**
All README "Quick Start" examples must work:
```bash
kgen init my-project
kgen ingest run manifest.json --source data.csv
kgen artifact generate --graph ontology.ttl --template api
kgen determinism create generated/ --proof proof.json
```

#### **Developer Experience**
```bash
# Package imports work correctly
node -e "import('@kgen/core').then(({createEngine}) => console.log('✅'))"
node -e "import('@kgen/adapters').then(adapters => console.log('✅'))"
node -e "import('@kgen/schemas').then(schemas => console.log('✅'))"

# Tests pass across all packages
npm run test:verify
# Expected: ALL TESTS PASS message
```

---

## 🚀 IMPLEMENTATION ROADMAP

### Week 1: Foundation (Days 1-3)
**Monday**: Extract kgen-schemas package, define all schemas
**Tuesday**: Complete port interface definitions in kgen-core
**Wednesday**: Create kgen-adapters package structure

### Week 2: Adapters (Days 4-6)
**Thursday**: Implement CasPort, HashPort, CanonPort adapters
**Friday**: Implement RdfPort, TemplatePort adapters
**Monday**: Implement GitPort, RegistryPort, SigningPort adapters

### Week 3: Integration (Days 7-9)
**Tuesday**: Integrate CLI with new engine interface
**Wednesday**: Fix template system integration
**Thursday**: End-to-end testing and verification

### Milestones
- **Day 3**: Architecture foundation complete, interfaces defined
- **Day 6**: All adapters implemented, core engine pure functional
- **Day 9**: End-to-end pipeline working, all tests pass

---

## 🏁 CONCLUSION

This architectural blueprint provides a systematic path to transform KGEN into a clean Ports & Adapters architecture while preserving its advanced capabilities.

### Key Strategic Decisions
1. **Leverage Existing Strengths**: Keep working CAS, RDF, and crypto systems
2. **Clean Architecture**: Separate concerns with pure functional core
3. **Incremental Migration**: Maintain functionality during refactoring
4. **Comprehensive Testing**: BDD scenarios verify behavior preservation

### Expected Outcomes
- **Clean Architecture**: True Ports & Adapters with pluggable components
- **Enterprise Ready**: Real crypto, deterministic guarantees, scalable adapters
- **Developer Friendly**: Clear interfaces, comprehensive documentation
- **Performance Maintained**: Keep 90%+ CAS hit rates and high throughput

### Confidence Level: **HIGH**
This plan builds on proven working components, follows established patterns, and maintains comprehensive test coverage throughout implementation.

**Next Action**: Begin Phase 1 implementation with schemas package extraction.

---

*Generated by Ultra-Intelligence System Architect*
*For KGEN Hive Mind Swarm - Session ID: swarm-hive-1757897937790*