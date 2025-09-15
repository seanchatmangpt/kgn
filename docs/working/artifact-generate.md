# KGEN Artifact Generation - Template Engine Implementation Architecture

**Date:** 2025-09-14
**Status:** CRITICAL - MISSING IMPLEMENTATION
**Priority:** HIGH - Blocks artifact generation workflow

## Executive Summary

The KGEN artifact generation command currently fails with "template engine not found" because the template engine integration is incomplete. This document provides a comprehensive implementation architecture for the missing template engine functionality that will enable RDF knowledge graphs to be transformed into code artifacts.

## Current State Analysis

### Working Components ✅
- **Template Engine Class Exists**: `@kgen/templates` package has complete `TemplateEngine` and `EnhancedTemplateEngine` classes
- **Nunjucks Integration**: Functional template rendering with frontmatter support
- **Template Discovery**: CLI command finds templates in multiple search paths
- **Context Pipeline**: Graph content, hashing, and metadata preparation works
- **Deterministic Rendering**: Consistent output generation implemented

### Missing Integration Points ❌
- **Template Engine Import**: The CLI imports `TemplateEngine` but instantiation fails
- **RDF → Template Context**: No transformation from RDF triples to template variables
- **Template Type Detection**: No automatic selection of template types based on RDF content
- **SPARQL Query Engine**: Missing RDF query capabilities for data extraction
- **Template Variable Resolution**: No mapping from ontology properties to template variables

### Error Root Cause
The `packages/kgen-cli/src/commands/artifact/generate.js` file imports `TemplateEngine` from `@kgen/templates` but fails to instantiate it properly. The template engine exists but the integration layer is incomplete.

## Data Flow Architecture

### Current Expected Flow (Broken)
```
RDF Graph (.ttl) → TemplateEngine → Template (.njk) → Generated Artifact
     ↓                  ↓              ↓                    ↓
   [WORKS]           [FAILS]       [WORKS]            [BLOCKED]
```

### Required Implementation Flow
```
RDF Graph → SPARQL Query → Context Variables → Template Engine → Artifact
    ↓           ↓              ↓                ↓                ↓
  [WORKS]    [MISSING]      [MISSING]        [EXISTS]        [TARGET]
```

## Implementation Architecture

### 1. RDF Context Extraction Engine

**Location**: `packages/kgen-core/src/template-context/rdf-extractor.js`

**Responsibilities**:
- Parse TTL/RDF input using existing `@kgen/core` RDF capabilities
- Execute SPARQL queries to extract template-relevant data
- Transform RDF triples into flat key-value template variables
- Handle ontology namespace resolution

**Key Components**:
```javascript
class RDFTemplateExtractor {
  constructor(rdfGraph) {
    this.graph = rdfGraph;
    this.sparqlEngine = new SPARQLEngine(rdfGraph);
  }

  async extractTemplateContext() {
    return {
      classes: await this.extractClasses(),
      properties: await this.extractProperties(),
      individuals: await this.extractIndividuals(),
      metadata: await this.extractMetadata()
    };
  }
}
```

### 2. Template Type Resolver

**Location**: `packages/kgen-cli/src/template/type-resolver.js`

**Responsibilities**:
- Analyze RDF content to determine appropriate template type
- Map ontology patterns to specific template categories
- Support user-specified template override

**Template Type Mapping**:
- **owl:Class** → `class-js`, `interface-ts`, `schema-json`
- **owl:ObjectProperty** → `property-js`, `relation-sql`
- **owl:DatatypeProperty** → `field-js`, `column-sql`
- **rdf:Individual** → `instance-js`, `data-json`
- **Custom annotation** → User-defined template

### 3. Enhanced Template Engine Integration

**Location**: `packages/kgen-cli/src/template/integration.js`

**Responsibilities**:
- Bridge RDF extraction with template engine
- Provide KGEN-specific template discovery
- Handle template variable validation against RDF schema

**Integration Interface**:
```javascript
class KGENTemplateIntegration {
  constructor(templateEngine, rdfExtractor) {
    this.engine = templateEngine;
    this.extractor = rdfExtractor;
  }

  async generateArtifact(rdfGraph, templateType, outputPath) {
    const context = await this.extractor.extractTemplateContext();
    const template = await this.resolveTemplate(templateType);
    return await this.engine.render(template, context);
  }
}
```

### 4. Template Discovery Enhancement

**Current Search Paths** (Working):
- `templates/`
- `_templates/`
- Absolute paths

**Enhancement Required**:
- `packages/kgen-templates/src/templates/`  ← Built-in templates
- `node_modules/@kgen/templates/templates/`  ← Package templates
- User workspace `_templates/`  ← Project-specific

### 5. Built-in Template Library

**Location**: `packages/kgen-templates/src/templates/`

**80/20 Quick Win Templates**:
1. **`class-js.njk`** - JavaScript ES6 class generation
2. **`interface-ts.njk`** - TypeScript interface generation
3. **`schema-json.njk`** - JSON Schema generation
4. **`data-json.njk`** - Sample data generation

**Template Structure**:
```nunjucks
---
name: JavaScript Class Generator
description: Generate ES6 classes from OWL Class definitions
type: class
targetLanguage: javascript
variables:
  className: OWL Class name
  properties: OWL Properties
  methods: Derived methods
---
export class {{ className | pascalCase }} {
  constructor({{ properties | constructorArgs }}) {
    {% for prop in properties -%}
    this.{{ prop.name }} = {{ prop.name }};
    {% endfor %}
  }

  {% for prop in properties -%}
  get{{ prop.name | pascalCase }}() {
    return this.{{ prop.name }};
  }

  set{{ prop.name | pascalCase }}(value) {
    this.{{ prop.name }} = value;
  }
  {% endfor %}
}
```

## Integration Points

### CLI Command Integration
**File**: `packages/kgen-cli/src/commands/artifact/generate.js`

**Required Changes**:
1. Replace direct `TemplateEngine` instantiation with `KGENTemplateIntegration`
2. Add RDF context extraction before template rendering
3. Enhance template discovery to include built-in templates

### Template Engine Factory
**File**: `packages/kgen-templates/src/kgen-factory.js` (NEW)

```javascript
export function createKGENTemplateEngine(options = {}) {
  const templateEngine = new EnhancedTemplateEngine({
    templatesDir: options.templatesDir || './templates',
    deterministicMode: true,
    enableInheritance: true,
    ...options
  });

  const rdfExtractor = new RDFTemplateExtractor();

  return new KGENTemplateIntegration(templateEngine, rdfExtractor);
}
```

### Template Variable Resolver
**Location**: `packages/kgen-core/src/template-context/variable-resolver.js`

**Responsibilities**:
- Map RDF predicates to template variable names
- Handle namespace prefixes and URI resolution
- Provide type coercion for template variables
- Support custom variable mapping via configuration

## Verification Strategy

### Step-by-Step Test Scenarios

#### Scenario 1: Basic Class Generation
**Input**: Simple OWL class with properties
```turtle
@prefix ex: <http://example.org/> .
ex:Person a owl:Class ;
    rdfs:label "Person" ;
    ex:hasProperty ex:name, ex:age .
```

**Expected Output**: JavaScript class with constructor and getters/setters
```javascript
export class Person {
  constructor(name, age) {
    this.name = name;
    this.age = age;
  }
  // ... getters/setters
}
```

#### Scenario 2: Template Discovery
**Test**: Verify template search path resolution
1. Built-in template: `kgen artifact generate --template class-js`
2. User template: `kgen artifact generate --template ./my-template.njk`
3. Project template: `kgen artifact generate --template project-class`

#### Scenario 3: Error Handling
**Test**: Graceful failure modes
1. Invalid RDF syntax
2. Missing template variables
3. Template rendering errors
4. Output file permission issues

### Performance Benchmarks

**Current State**: Command fails immediately
**Target Performance**:
- Simple class (5-10 properties): < 500ms
- Complex ontology (50+ classes): < 5 seconds
- Large enterprise ontology (500+ classes): < 30 seconds

**Memory Usage**:
- Small RDF graph (< 1MB): < 50MB peak memory
- Large RDF graph (10MB+): < 200MB peak memory

### Integration Tests

1. **End-to-End Generation**:
   ```bash
   kgen artifact generate --graph examples/ontologies/person.ttl --template class-js
   ```

2. **Template Variable Validation**:
   - Verify all RDF properties mapped to template variables
   - Test missing variable detection and helpful error messages

3. **Deterministic Output**:
   - Same input should produce identical output (byte-for-byte)
   - Test hash consistency across multiple runs

4. **Built-in Template Library**:
   - Verify all shipped templates render without errors
   - Test template discovery from package location

## 80/20 Quick Win Implementation

### Minimal Viable Template Engine (Maximum Value)

**Phase 1 - Core Integration (80% of value)**:
1. Fix CLI template engine instantiation
2. Implement basic RDF context extraction
3. Create single `class-js.njk` template
4. Add template search path for built-in templates

**Deliverables**:
- Working `kgen artifact generate` command
- JavaScript class generation from OWL classes
- Basic error handling and validation

**Effort**: ~2-3 hours implementation + 1 hour testing

### Phase 2 - Template Library (20% of effort, 20% of value)
1. Add `interface-ts.njk`, `schema-json.njk` templates
2. Enhance RDF context extraction with advanced SPARQL
3. Add template type auto-detection
4. Comprehensive error handling

**Benefits of 80/20 Approach**:
- Unblocks immediate artifact generation workflow
- Provides concrete validation of architecture
- Delivers user value quickly
- Foundation for incremental expansion

## Technical Dependencies

### Internal Dependencies (Available)
- `@kgen/core` - RDF parsing and SPARQL engine
- `@kgen/templates` - Complete template engine implementation
- `packages/kgen-cli` - Command structure and file I/O

### External Dependencies (Installed)
- `nunjucks` - Template rendering engine
- `gray-matter` - Frontmatter parsing
- `crypto` - Content hashing

### Missing Components (Need Implementation)
- RDF → Template context mapping
- Template type resolution logic
- Enhanced template discovery
- KGEN-specific template integration layer

## Risk Assessment

### High Risk - Implementation Complexity
**Risk**: RDF → Template variable mapping could be complex for advanced ontologies
**Mitigation**: Start with simple property mapping, iterate based on user feedback

### Medium Risk - Template Discovery
**Risk**: Template search path conflicts between user/built-in templates
**Mitigation**: Clear precedence order, verbose logging of template resolution

### Low Risk - Performance
**Risk**: Large ontologies might cause memory issues
**Mitigation**: Streaming SPARQL processing, lazy template loading

## Success Criteria

### Technical Success
- [ ] `kgen artifact generate` command completes successfully
- [ ] Generated artifacts compile/validate in target language
- [ ] Deterministic output (same input = same output)
- [ ] Template discovery works for built-in and user templates

### User Experience Success
- [ ] Clear error messages for common failure modes
- [ ] Intuitive template selection and discovery
- [ ] Generated code follows language best practices
- [ ] Fast generation for typical ontology sizes (< 2 seconds)

---

**Next Actions**:
1. Implement `RDFTemplateExtractor` class in `@kgen/core`
2. Create `KGENTemplateIntegration` bridge class
3. Fix CLI command template engine instantiation
4. Add first built-in template (`class-js.njk`)
5. Test end-to-end workflow with simple ontology

This architecture provides a clear path from the current broken state to a fully functional artifact generation system, with a focus on delivering immediate value through the 80/20 approach.

## 🚀 HIVE MIND ANALYSIS: Working Implementations from ~/unjucks

### 📦 Essential NPM Packages (Verified Working in unjucks)
```json
{
  "n3": "^1.26.0",           // RDF processing - FOUNDATION (not rdflib!)
  "sparqljs": "^3.7.3",      // SPARQL query parsing
  "nunjucks": "^3.2.4",      // Template engine
  "gray-matter": "^4.0.3",   // Frontmatter parsing
  "rdf-validate-shacl": "^0.6.5", // SHACL validation
  "hash-wasm": "^4.12.0",    // BLAKE3 for determinism
  "fs-extra": "^11.3.1"      // Enhanced file operations
}
```

### 🎯 80/20 Priority: Core Working Utilities from unjucks

#### TIER 1: Must-Have Components (80% Value)
1. **RDF Processor** (`/packages/kgen-core/src/rdf/processor.js`)
   - Full N3.js integration with event-driven architecture
   - Multi-format support: Turtle, N-Triples, N-Quads, Notation3
   - SPARQL query engine with SELECT, CONSTRUCT, ASK, DESCRIBE
   - Prefix management with standard vocabularies

2. **SPARQL Context Bridge** (`src/kgen/cli/sparql-adapter.js`)
   - Automated RDF → template variable extraction
   - Query execution against RDF stores
   - Result transformation to template-friendly formats

3. **Deterministic Renderer** (`/packages/kgen-core/src/deterministic/renderer.ts`)
   - Nunjucks-based with deterministic guarantees
   - Content-addressed caching for reproducible builds
   - Custom filters: hash, contentId, sort, stripMetadata

4. **Template Integration** (`src/kgen/integration/unjucks-template-bridge.js`)
   - Semantic-driven template processing pipeline
   - Frontmatter processing for template metadata
   - Dynamic output paths with variable resolution

#### TIER 2: Enhanced Features (20% Value)
- **SHACL Validator** (`/packages/kgen-rules/src/validator/shacl.js`)
- **RDF Store** (`/packages/kgen-core/src/rdf/store.js`) with transactions
- **Content Cache** (`src/kgen/deterministic/content-cache.js`)
- **Semantic Graph Indexer** (`src/kgen/rdf/semantic-graph-indexer.js`)

### 🏗️ Working Architecture Pattern from unjucks

```javascript
// VERIFIED WORKING PATTERN from unjucks
// Data Flow: RDF → N3 Parser → SPARQL → Template Context → Nunjucks → Output

// 1. RDF Processing with N3.js
const parser = new N3.Parser();
const store = new N3.Store();
parser.parse(rdfContent, (error, quad) => {
  if (quad) store.addQuad(quad);
});

// 2. SPARQL Context Extraction
const query = `
  SELECT ?class ?property ?label WHERE {
    ?class a owl:Class ;
           rdfs:label ?label ;
           ?property ?value .
  }
`;
const results = await sparqlEngine.execute(query, store);

// 3. Template Context Building
const context = {
  $kgen: { operationId, timestamp, version },
  $semantic: results.metadata,
  entities: results.entities,
  properties: results.properties
};

// 4. Deterministic Rendering
const rendered = await templateEngine.render(template, context);
```

### 📋 Working File Locations in unjucks

#### Core RDF Processing
- `/src/kgen/rdf/index.js` - Main RDF processor
- `/src/kgen/rdf/canonical-processor.js` - Deterministic canonicalization
- `/src/sparql-engine.js` - SPARQL query processing
- `/src/kgen/cli/sparql-adapter.js` - CLI SPARQL integration

#### Template Engine
- `/src/lib/template-engine.js` - Enhanced Nunjucks integration
- `/src/kgen/deterministic/core-renderer.js` - Core rendering engine
- `/src/lib/nunjucks-filters.js` - Custom template filters
- `/src/kgen/integration/unjucks-template-bridge.js` - RDF-template bridge

#### Validation & Quality
- `/packages/kgen-core/src/shacl/shapes.js` - SHACL shape parsing
- `/src/kgen/validation/shacl-validation-engine.js` - Validation engine
- `/src/lib/semantic-validator.js` - Semantic compliance

#### Performance & Caching
- `/src/kgen/deterministic/content-cache.js` - Content-addressed storage
- `/src/kgen/cache/lru-cache.js` - LRU cache implementation
- `/src/kgen/performance/rdf-stream-optimizer.js` - Streaming RDF

### 🔧 Configuration Requirements (from unjucks)

```javascript
// Working configuration pattern
export default {
  rdf: {
    parser: 'n3',  // NOT rdflib!
    formats: ['turtle', 'n-triples', 'json-ld'],
    prefixes: {
      rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
      rdfs: 'http://www.w3.org/2000/01/rdf-schema#',
      owl: 'http://www.w3.org/2002/07/owl#'
    }
  },
  template: {
    engine: 'nunjucks',
    deterministic: true,
    caching: true,
    searchPaths: [
      './templates',
      './_templates',
      'node_modules/@kgen/templates/templates'
    ]
  },
  sparql: {
    defaultLimit: 1000,
    timeout: 30000,
    optimize: true
  }
};
```

### ✅ Integration Points Summary

1. **N3.js Foundation** - Replace basic RDF parser with full N3.js
2. **SPARQL Bridge** - Implement automated context extraction
3. **Template Factory** - Use working pattern from unjucks
4. **Deterministic Pipeline** - Leverage existing 87-file foundation
5. **SHACL Validation** - Add quality assurance layer

### 🎯 Next Steps (6-Day Implementation)

**Days 1-2**: Implement N3.js RDF processor from unjucks patterns
**Days 3-4**: Add SPARQL context bridge and template integration
**Days 5-6**: Real BLAKE3 crypto and end-to-end testing

**Success Metric**: All README "Quick Start" examples work with real implementations.