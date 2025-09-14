# KGEN Migration Requirements & Completion Plan
**Migration Planner Analysis Report**
**Date:** 2025-09-13
**Status:** Critical Migration Gaps Identified

## Executive Summary

Analysis of BDD migration features reveals **4 critical migration paths** with specific requirements for backward compatibility, data migration, and version upgrade paths. Current test status shows **significant implementation gaps** requiring immediate attention.

---

## 1. CORE FILTERS MIGRATION PATH

### 1.1 Migration Requirements
Based on `core-filters-migration.feature`, the migration requires:

**47 Core Filters** with complete mocking system:
- **Text Processing**: upper, lower, capitalize, title, camelCase, snakeCase, kebabCase, pascalCase, swapCase, reverse
- **String Manipulation**: truncate, pad, trim, ltrim, rtrim, repeat, replace, slice, substring
- **Array Processing**: join, first, last, length, reverse, sort, unique, slice, includes, map, filter
- **Date/Time**: date, dateFormat, timeAgo, duration, timestamp, toDate (with frozen time)
- **Number Formatting**: number, round, floor, ceil, abs, currency, percent, filesize, ordinal, scientific
- **Encoding/Security**: escape, unescape, urlencode, urldecode, base64encode, base64decode, jsonEncode, jsonDecode
- **Validation**: isEmpty, isNumber, isEmail, isUrl, matches, startsWith, endsWith
- **Markdown/Markup**: markdown, striptags, nl2br
- **Default Values**: default, or, ifEmpty
- **I18n**: currency, translate, pluralize (with mocked locales)

### 1.2 Critical Requirements
- **Deterministic Output**: All filters must produce identical results across runs
- **Complete Mocking**: No external dependencies (date libraries, formatters, validators)
- **Performance**: Each filter execution < 1ms
- **Error Handling**: Consistent error behavior with mocked failure scenarios
- **Filter Chaining**: Complex pipelines must work deterministically

### 1.3 Backward Compatibility
- **Unjucks API Compatibility**: All existing filter names and signatures preserved
- **Migration Shim**: Provide compatibility layer for legacy templates
- **Gradual Migration**: Support mixed unjucks/kgen filter usage during transition

---

## 2. DETERMINISTIC RENDERING MIGRATION

### 2.1 Requirements from `deterministic-rendering-migration.feature`

**Core Determinism Requirements:**
- **Identical Output**: 100 parallel renders must produce byte-identical results
- **Frozen Time**: All timestamps locked to "2024-01-01T00:00:00.000Z"
- **Deterministic UUIDs**: Predictable ID generation (deterministic-uuid-0, deterministic-uuid-1, etc.)
- **Deterministic Hashing**: Hash functions return predictable values (sha256-11-deterministic)
- **Random Seed**: Fixed seed (0.42) for any randomness
- **Cross-Platform**: Identical output on Linux/Mac/Windows with mocked OS operations

**Performance Requirements:**
- **High Load**: 1000 concurrent templates in < 3 seconds
- **Memory Efficiency**: < 10MB memory increase, < 80% CPU usage
- **No Race Conditions**: Thread-safe deterministic rendering

**YAML Frontmatter Processing:**
- **Complex Frontmatter**: Support computed values, environment variables, nested structures
- **Template Variables**: Full variable substitution in frontmatter
- **JSON Validation**: Output must be valid JSON structure
- **Golden File Testing**: Exact matches against reference outputs

### 2.2 Migration Strategy
- **Mock All External Dependencies**: File system, OS operations, time, crypto, network
- **Environment Isolation**: Complete mocking of environment variables and system calls
- **Error Simulation**: Deterministic error handling with mocked failure scenarios
- **Memory Management**: Predictable GC behavior and mock object cleanup

---

## 3. RDF/SPARQL MIGRATION PATH

### 3.1 Requirements from `rdf-sparql-migration.feature`

**Triple Store Operations:**
- **Mocked Triple Store**: Fake RDF database with deterministic ordering
- **SPARQL Query Engine**: Stubbed query parser and execution
- **SHACL Validation**: Mocked constraint checking
- **Ontology Reasoning**: Simulated OWL/RDFS entailment
- **Graph Traversal**: Mocked path finding algorithms

**Critical Features:**
- **Serialization**: Multiple RDF formats (Turtle, JSON-LD, RDF/XML, N-Triples)
- **Namespace Management**: Prefix resolution and URI validation
- **Query Optimization**: Mocked SPARQL query planner
- **Streaming**: Large RDF dataset processing with memory limits
- **Federation**: Cross-endpoint queries with mocked services
- **Caching**: Query result caching with deterministic eviction
- **Transactions**: ACID compliance simulation

### 3.2 Backward Compatibility
- **SPARQL 1.1 Compliance**: Full query language support
- **Standard Ontologies**: Support for RDF, RDFS, OWL, SHACL
- **Format Compatibility**: All standard RDF serialization formats
- **Endpoint Compatibility**: REST API compatibility with existing SPARQL endpoints

---

## 4. CAS ATTESTATION MIGRATION PATH

### 4.1 Requirements from `cas-attestation-migration.feature`

**Content-Addressed Storage:**
- **Deterministic Hashing**: Mocked cryptographic functions (sha256-X-deterministic pattern)
- **Content Verification**: Integrity checking with simulated corruption
- **Multiple Backends**: Filesystem, S3, IPFS, database (all mocked)
- **Deduplication**: Content similarity detection and storage optimization

**Digital Attestation:**
- **PKI Infrastructure**: Mocked certificate authorities and validation chains
- **Digital Signatures**: Stubbed signing and verification operations
- **Trusted Timestamping**: RFC 3161 compliance with mocked TSA endpoints
- **Provenance Tracking**: Full audit trail with deterministic logging

**Critical Security Features:**
- **Policy Enforcement**: Compliance rule engine with mocked evaluation
- **Chain Validation**: Trust path construction and revocation checking
- **Cross-System Interoperability**: Protocol adapters (SAML, JWT, custom formats)
- **Backup/Recovery**: Disaster recovery with integrity verification

### 4.2 Migration Security
- **No Real Crypto**: All cryptographic operations mocked for determinism
- **Audit Compliance**: Full audit trail preservation during migration
- **Certificate Migration**: Smooth transition of trust relationships
- **Policy Continuity**: Existing security policies must remain enforced

---

## 5. DATA MIGRATION STRATEGIES

### 5.1 Template Migration
```javascript
// Legacy Unjucks Template
{% set user = data.user %}
{{ user.name | upper | truncate(20) }}
{{ moment().format('YYYY-MM-DD') }}

// Migrated KGEN Template (with deterministic mocks)
{% set user = data.user %}
{{ user.name | upper | truncate(20) }}
{{ now() | dateFormat('YYYY-MM-DD') }}
```

### 5.2 Filter Migration Matrix
| Legacy Filter | KGEN Equivalent | Mock Requirements |
|---------------|-----------------|------------------|
| `moment()`    | `now() \| dateFormat()` | Frozen time |
| `lodash.upperCase()` | `upper` | String mock |
| `validator.isEmail()` | `isEmail` | Validation mock |
| `marked()` | `markdown` | Parser mock |
| `base64.encode()` | `base64encode` | Encoding mock |

### 5.3 Configuration Migration
- **Environment Variables**: Mock all env vars for determinism
- **External APIs**: Replace with mocked endpoints
- **File System**: Virtual file system with predictable responses
- **Database Connections**: Mocked persistence layer

---

## 6. VERSION UPGRADE PATHS

### 6.1 Phased Migration Strategy

**Phase 1: Foundation (Weeks 1-2)**
- Set up complete mocking infrastructure
- Implement all 47 core filters with mocks
- Create deterministic test environment
- **Deliverable**: All filters pass BDD tests

**Phase 2: Engine Migration (Weeks 3-4)**
- Port template parsing engine
- Implement deterministic rendering
- Add YAML frontmatter support
- **Deliverable**: Template engine passes all BDD scenarios

**Phase 3: Advanced Features (Weeks 5-6)**
- RDF/SPARQL operations with mocked triple store
- CAS and attestation system
- Cross-platform compatibility testing
- **Deliverable**: All migration features complete

**Phase 4: Production Readiness (Weeks 7-8)**
- Performance optimization
- Integration testing
- Legacy compatibility validation
- **Deliverable**: Production-ready migration

### 6.2 Rollback Strategy
- **Dual Runtime**: Support both unjucks and KGEN engines during transition
- **Feature Flags**: Gradual feature rollout with instant rollback capability
- **Data Integrity**: All migrations must be reversible without data loss
- **Monitoring**: Real-time migration success tracking

---

## 7. BACKWARD COMPATIBILITY REQUIREMENTS

### 7.1 API Compatibility
- **Filter Interface**: All existing filter signatures preserved
- **Template Syntax**: Full unjucks template compatibility
- **Configuration**: Existing config files work without modification
- **CLI Interface**: All command-line options preserved

### 7.2 Migration Shims
```javascript
// Compatibility Layer
export const UnjucksCompatibility = {
  filters: {
    // Map old filter names to new implementations
    moment: (date) => mockDateFormat(date),
    lodash_upper: (str) => mockUpperCase(str),
    // ... all legacy filters
  },
  environment: {
    // Mock environment for determinism
    NODE_ENV: 'test',
    TZ: 'UTC'
  }
};
```

### 7.3 Breaking Changes (Documented)
- **Time Behavior**: All time operations now deterministic (not real-time)
- **External Dependencies**: Network calls and file system access mocked
- **Performance**: Some operations faster due to mocking
- **Debugging**: Different stack traces due to mock implementations

---

## 8. CRITICAL GAPS & IMMEDIATE ACTIONS

### 8.1 Current Test Failures
**116 Failed Unit Tests** and **25 Failed BDD Tests** indicate:
- Missing filter implementations
- Incomplete mocking infrastructure
- Configuration issues with vitest-cucumber
- Missing step definitions for BDD scenarios

### 8.2 Immediate Actions Required

**Priority 1 (This Week):**
1. **Fix vitest-cucumber configuration** - BDD tests not parsing .feature files
2. **Implement missing core filters** - 47 filters with complete mocks
3. **Create deterministic test environment** - Frozen time, mocked UUIDs, etc.

**Priority 2 (Next Week):**
1. **Complete template engine migration** - Deterministic rendering pipeline
2. **Implement RDF/SPARQL mocks** - Triple store and query operations
3. **Set up CAS attestation mocks** - Content addressing and signatures

**Priority 3 (Following Weeks):**
1. **Cross-platform testing** - Linux/Mac/Windows compatibility
2. **Performance optimization** - Meet BDD performance requirements
3. **Integration testing** - End-to-end migration validation

---

## 9. SUCCESS CRITERIA

### 9.1 Technical Metrics
- [ ] **All 47 core filters** implemented with < 1ms execution time
- [ ] **100% deterministic rendering** - byte-identical outputs across runs
- [ ] **All BDD scenarios passing** - Complete feature coverage
- [ ] **Performance targets met** - 1000 templates in < 3 seconds
- [ ] **Memory efficiency** - < 100MB peak usage
- [ ] **Zero external dependencies** - Complete mocking isolation

### 9.2 Migration Metrics
- [ ] **100% API compatibility** - No breaking changes for users
- [ ] **Successful template migration** - All legacy templates work
- [ ] **Data integrity preserved** - No data loss during migration
- [ ] **Rollback tested** - Can revert to unjucks if needed

### 9.3 Quality Metrics
- [ ] **All tests passing** - Unit tests and BDD scenarios
- [ ] **Documentation complete** - Migration guide and API docs
- [ ] **Security validation** - Attestation and provenance working
- [ ] **Cross-platform verified** - Linux/Mac/Windows compatibility

---

## CONCLUSION

The migration from unjucks to KGEN requires **significant implementation work** across 4 major domains. The current failing tests indicate substantial gaps that must be addressed immediately. Success depends on:

1. **Complete mocking infrastructure** for deterministic operations
2. **47 core filters** with full compatibility
3. **Deterministic rendering engine** meeting performance requirements
4. **RDF/SPARQL and CAS systems** with mocked dependencies

**Estimated completion:** 8 weeks with dedicated team focus on closing the current implementation gaps.

**Critical Path:** Fix BDD test configuration → Implement core filters → Complete template engine → Add advanced features → Production validation.

The migration is **technically feasible** but requires immediate action on the failing tests and missing implementations identified in this analysis.