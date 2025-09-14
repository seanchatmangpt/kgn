# RDF/SPARQL Requirements Specification

Based on analysis of BDD feature files and existing implementation, this document identifies RDF and SPARQL requirements and implementation gaps for the KGEN project.

## Feature Files Analyzed

1. `features/rdf-sparql-advanced.feature` - Advanced RDF/SPARQL integration
2. `features/03-rdf-sparql.feature` - Basic RDF/SPARQL processing
3. `packages/kgen-templates/tests/bdd/features/rdf-sparql-integration.feature` - Template integration

## Current Implementation Status

### ✅ **Implemented Components**

1. **N3 Library Integration** (`packages/kgen-core/package.json`)
   - N3.js v1.17.2 dependency properly configured
   - Used in canonical RDF processing

2. **RDF Template Filters** (`packages/kgen-templates/src/filters/rdf.js`)
   - 12 RDF utility functions implemented as mocks/stubs
   - Basic prefix expansion/contraction
   - Mock SPARQL query execution
   - RDF literal and resource formatting

3. **RDF Canonicalization** (`packages/kgen-core/src/canonical/rdf-canonicalizer.js`)
   - Full URDNA2015 canonicalization algorithm
   - Deterministic blank node handling
   - N3 parser/writer integration

4. **Bounded SPARQL Engine** (`packages/kgen-core/src/rdf/sparql-bounded.js`)
   - Complete AST-based SPARQL parser
   - Compile-time optimization with bitset indexing
   - LOUDS path indexing for graph traversal
   - Performance-optimized query execution

5. **Test Infrastructure**
   - Knowledge graph fixtures (`packages/test-utils/fixtures/knowledge-graphs.js`)
   - JSON-LD and Turtle test data
   - BDD test runner integration

### ❌ **Missing/Incomplete Components**

## 1. SPARQL Query Execution

### Requirements from BDD Features:

#### Basic Query Support
- **SELECT queries** with pattern matching
- **CONSTRUCT queries** for graph construction
- **Variable binding** and result projection
- **Multiple triple patterns** in BGP (Basic Graph Pattern)
- **Deterministic result ordering** for stable output

#### Advanced Query Features
- **OPTIONAL patterns** for optional matching
- **UNION patterns** for alternative patterns
- **FILTER expressions** for result filtering
- **Property paths** for traversal queries
- **Subqueries** and nested patterns

### Current Gaps:
- Mock SPARQL implementation only returns hardcoded results
- No actual SPARQL query parsing beyond bounded implementation
- No integration with N3 store for real query execution
- Missing SPARQL 1.1 features (OPTIONAL, UNION, FILTER)

### Implementation Priority: **CRITICAL**

## 2. RDF Graph Manipulation

### Requirements from BDD Features:

#### Graph Operations
- **Load RDF data** from Turtle, N-Triples, JSON-LD formats
- **Parse and validate** RDF syntax
- **Store triples** in queryable format
- **Serialize graphs** to various formats
- **Namespace handling** with prefix resolution

#### Graph Storage
- **In-memory triple store** for template processing
- **Index structures** for efficient querying
- **Graph merging** and union operations
- **Quad support** for named graphs

### Current Gaps:
- No unified RDF store interface
- Limited format support beyond N3 parser capabilities
- No graph manipulation API for templates
- Missing namespace management utilities

### Implementation Priority: **HIGH**

## 3. Ontology Processing

### Requirements from BDD Features:

#### Ontology Loading
- **OWL/RDFS ontology parsing** and validation
- **Class hierarchy** inference and querying
- **Property definitions** extraction
- **Instance data** processing

#### Schema Integration
- **Ontology-aware code generation**
- **Class and property metadata** extraction
- **Inheritance relationships** processing
- **Domain/range constraints** validation

### Current Gaps:
- Ontology manager is TypeScript stub with TODO comments
- No OWL/RDFS reasoning capabilities
- Missing ontology validation
- No semantic relationship extraction

### Implementation Priority: **HIGH**

## 4. Triple Store Integration

### Requirements from BDD Features:

#### Store Operations
- **Efficient triple storage** with indexing
- **Concurrent query execution** without interference
- **Large dataset support** (100,000+ triples)
- **Memory management** for bounded resource usage

#### Performance Requirements
- **Query execution < 100ms** for pattern queries
- **Stable memory usage** during operations
- **Linear performance scaling** for concurrent operations
- **1,288 MB/s throughput** (per existing CAS system requirements)

### Current Gaps:
- No persistent triple store implementation
- Limited to bounded SPARQL engine prototype
- No integration with existing CAS (Content-Addressed Storage) system
- Missing performance benchmarks for RDF operations

### Implementation Priority: **MEDIUM**

## 5. Advanced Query Features

### Requirements from BDD Features:

#### SPARQL 1.1 Features
- **Property paths** (`?subject ex:property+ ?object`)
- **Aggregation functions** (COUNT, SUM, AVG, etc.)
- **Grouping and ordering** (GROUP BY, ORDER BY)
- **Service calls** for federated queries
- **Update operations** (INSERT, DELETE)

#### Template Integration
- **Embedded SPARQL in templates** (`{% sparql "query" %}`)
- **Query result injection** into template context
- **Template variable binding** from RDF data
- **Filter pipeline integration** with SPARQL results

### Current Gaps:
- Template engine doesn't support embedded SPARQL
- No SPARQL 1.1 feature implementation
- Missing query result formatting for templates
- No variable injection mechanism

### Implementation Priority: **MEDIUM**

## 6. RDF Validation and Constraints

### Requirements from BDD Features:

#### SHACL Validation
- **SHACL shape parsing** and processing
- **Constraint validation** against RDF data
- **Validation reports** with detailed results
- **Integration with template generation** for validation-aware code

#### Data Quality
- **Syntax validation** for RDF formats
- **Semantic consistency** checking
- **Constraint violation** reporting
- **Automated data repair** suggestions

### Current Gaps:
- SHACL validation returns mock "always passes" results
- No actual shape constraint processing
- Missing validation report generation
- No integration with code generation pipeline

### Implementation Priority: **HIGH**

## 7. Inference and Reasoning

### Requirements from BDD Features:

#### RDFS Reasoning
- **Class hierarchy** inference (`rdfs:subClassOf`)
- **Property hierarchy** inference (`rdfs:subPropertyOf`)
- **Domain and range** inference
- **Type propagation** through relationships

#### OWL Reasoning
- **Class equivalence** (`owl:equivalentClass`)
- **Property characteristics** (transitive, symmetric, etc.)
- **Cardinality constraints** validation
- **Consistency checking** for logical contradictions

### Current Gaps:
- No reasoning engine implementation
- Inference function is a no-op stub
- Missing logical rule application
- No integration with template generation

### Implementation Priority: **LOW**

## Implementation Roadmap

### Phase 1: Core RDF Operations (CRITICAL - Week 1-2)
1. **Real SPARQL Query Engine**
   - Replace mock implementation with actual N3-based execution
   - Implement SELECT and CONSTRUCT query support
   - Add pattern matching and variable binding

2. **RDF Store Integration**
   - Create unified RDF store interface
   - Integrate with existing N3 Store capabilities
   - Add graph loading and serialization utilities

### Phase 2: Template Integration (HIGH - Week 3-4)
1. **Template SPARQL Support**
   - Add embedded SPARQL query processing
   - Implement query result injection into templates
   - Create RDF-aware template filters

2. **Ontology Processing**
   - Implement ontology loading and parsing
   - Add class/property metadata extraction
   - Create ontology-aware code generation

### Phase 3: Advanced Features (MEDIUM - Week 5-6)
1. **SHACL Validation**
   - Implement constraint shape processing
   - Add validation reporting
   - Integrate with template generation pipeline

2. **Performance Optimization**
   - Add query performance benchmarks
   - Implement efficient indexing strategies
   - Optimize for large dataset processing

### Phase 4: Extended Capabilities (LOW - Week 7-8)
1. **SPARQL 1.1 Features**
   - Add property paths and aggregation
   - Implement UPDATE operations
   - Add federated query support

2. **Basic Reasoning**
   - Implement RDFS inference rules
   - Add basic OWL reasoning capabilities
   - Integrate reasoning with query execution

## Acceptance Criteria

### Functional Requirements
- [ ] All BDD scenarios in RDF/SPARQL feature files pass
- [ ] SPARQL queries execute against real RDF data
- [ ] Template integration supports embedded SPARQL
- [ ] Ontology loading works with OWL/RDFS files
- [ ] SHACL validation provides accurate results
- [ ] Performance meets < 100ms query execution requirement

### Non-Functional Requirements
- [ ] Memory usage remains stable during operations
- [ ] Concurrent queries execute without interference
- [ ] Large datasets (100K+ triples) are supported
- [ ] All code follows JavaScript ES modules standards
- [ ] Test coverage ≥ 90% for RDF/SPARQL components

## Dependencies and Integration Points

### External Dependencies
- **N3.js** (already integrated) - RDF parsing and serialization
- **SPARQL.js** (needed) - SPARQL query parsing
- **RDF-Ext** (optional) - Extended RDF utilities
- **SHACL-Engine** (needed) - SHACL validation

### Internal Integration
- **KGEN Templates** - RDF filter integration
- **KGEN Core** - CAS system integration for RDF caching
- **KGEN CLI** - Command-line RDF validation and querying
- **Test Utils** - BDD test infrastructure for RDF scenarios

## Risk Assessment

### High Risk
- **Performance degradation** with large RDF datasets
- **Memory leaks** in long-running SPARQL operations
- **Semantic inconsistencies** in generated code

### Medium Risk
- **SPARQL compliance** gaps affecting interoperability
- **Template integration complexity** with embedded queries
- **Ontology loading** failures with complex OWL files

### Low Risk
- **Reasoning engine** complexity (not immediately required)
- **Federated query** implementation challenges
- **Advanced SHACL** constraint support

---

**Document Status**: Draft v1.0
**Last Updated**: 2025-01-13
**Next Review**: After Phase 1 implementation completion