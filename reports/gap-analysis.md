# Gap Analysis: Unjucks → kgen-templates Migration

> **Cartographer Agent Analysis** | **Date**: 2024-01-01 | **Session**: swarm-1757789613773

## Migration Overview

The unjucks system is a comprehensive templating and code generation platform with advanced semantic web capabilities, while kgen-templates is currently a minimal deterministic Nunjucks wrapper. This analysis identifies critical gaps and provides actionable migration requirements.

---

## **Critical Gaps Analysis** 🚨

### 1. **RDF/Semantic Web Stack** (100% Gap)
**Impact**: HIGH | **Effort**: MEDIUM | **Risk**: LOW

**Missing Capabilities:**
- RDF data loading from multiple sources (file, URI, inline)
- Turtle/N3 parsing with comprehensive error handling
- 12 custom RDF template filters for SPARQL-like queries
- Template variable extraction from RDF ontologies
- Semantic validation and type checking

**Migration Requirements:**
```javascript
// Required new packages
@kgen/templates-rdf/
├── rdf-data-loader.js     // Multi-source RDF loading
├── turtle-parser.js       // N3.js integration
├── rdf-filters.js         // Template filter suite
└── semantic-processor.js  // RDF → template context
```

**BDD Test Scenarios:**
```gherkin
@rdf @variable-extraction @ontology
Scenario: Extract template variables from RDF ontology
  Given I have an RDF graph with entity definitions
  When I extract template variables from the graph
  Then I should get structured template context
```

### 2. **Office Document Processing Engine** (85% Gap)
**Impact**: MEDIUM | **Effort**: HIGH | **Risk**: MEDIUM

**Current State**: kgen-templates has basic Office templates but no processing engine

**Missing Capabilities:**
- Word (.docx) processing with variable substitution
- Excel (.xlsx) processing with data tables and formulas
- PowerPoint (.pptx) processing with slide generation
- Batch processing with concurrency control
- Template validation with detailed error reporting
- Plugin architecture for custom processors

**Migration Requirements:**
```javascript
// Required processing engines
@kgen/templates-office/
├── processors/
│   ├── word-processor.js      // .docx processing
│   ├── excel-processor.js     // .xlsx processing
│   └── powerpoint-processor.js// .pptx processing
├── validation/
│   └── office-validator.js    // Template validation
└── batch/
    └── batch-processor.js     // Concurrent processing
```

### 3. **File Injection System** (100% Gap)
**Impact**: HIGH | **Effort**: MEDIUM | **Risk**: LOW

**Missing Capabilities:**
- Atomic file operations with rollback
- Multiple injection modes (append, prepend, after, before, lineAt)
- Idempotency checking to prevent duplicate injections
- Content diff tracking and merge conflict resolution

**Migration Requirements:**
```javascript
// Required injection system
@kgen/templates-core/
└── injection/
    ├── file-injector.js       // Core injection logic
    ├── atomic-operations.js   // Transactional file ops
    └── merge-resolver.js      // Conflict resolution
```

### 4. **Advanced Custom Filters** (60% Gap)
**Impact**: MEDIUM | **Effort**: LOW | **Risk**: LOW

**Current State**: Basic filters exist, missing advanced capabilities

**Missing Filters:**
- File/path utilities: `filename`, `basename`, `dirname`
- Code generation helpers: `indent`, `comment`
- Array utilities: `groupBy`, advanced `sortBy`
- Advanced string processing: `slug`, `wordCount`, `truncate`

**Migration Requirements:**
- Extend existing `src/filters/index.js` with missing filter functions
- Ensure all filters support deterministic mode
- Add comprehensive test coverage for filter behaviors

### 5. **CLI Framework** (100% Gap)
**Impact**: MEDIUM | **Effort**: MEDIUM | **Risk**: LOW

**Missing Capabilities:**
- Interactive template generation workflow
- Template discovery and listing
- Variable prompting with validation
- Help system with examples
- Dry-run and force modes

**Migration Requirements:**
```javascript
// Required CLI package
@kgen/templates-cli/
├── commands/
│   ├── generate.js           // Template generation
│   ├── list.js              // Discovery & listing
│   └── help.js              // Help system
├── prompts/
│   └── interactive.js       // User input handling
└── validation/
    └── cli-validator.js     // Input validation
```

---

## **Deterministic Compliance Issues** ⚠️

### Nondeterministic Patterns Requiring Fixes

**1. Time-based Operations**
```javascript
// ❌ Nondeterministic
export const now = () => new Date().toISOString();

// ✅ Deterministic Alternative
export const timestamp = (deterministicMode) => {
  return deterministicMode ? '2024-01-01T00:00:00.000Z' : new Date().toISOString();
};
```

**2. Random Generation**
```javascript
// ❌ Nondeterministic
export const uuid = () => crypto.randomUUID();

// ✅ Deterministic Alternative
export const hash = (content) => crypto.createHash('sha256').update(content).digest('hex');
```

**3. File System Dependencies**
```javascript
// ❌ Nondeterministic
const mtime = fs.statSync(file).mtime;

// ✅ Deterministic Alternative
const buildTime = deterministicMode ? '2024-01-01T00:00:00.000Z' : fs.statSync(file).mtime;
```

---

## **London BDD Integration Requirements** 🧪

### Required Test Behaviors

**1. Template Composition Behaviors**
```gherkin
@template @composition @deterministic
Scenario: Multi-level template inheritance renders consistently
  Given I have a base template with blocks
  And I have a child template extending the base
  When I render the child template with variables
  Then the output should include base template content
  And child template overrides should be applied
  And rendering should be byte-identical across runs
```

**2. RDF Integration Behaviors**
```gherkin
@rdf @integration @variables
Scenario: RDF ontology provides template variables
  Given I have an RDF ontology defining entity properties
  When I load the ontology as a template data source
  Then extracted variables should match ontology structure
  And template rendering should use RDF-derived context
```

**3. Office Processing Behaviors**
```gherkin
@office @batch @concurrent
Scenario: Batch office document processing
  Given I have multiple office templates and data sets
  When I process them concurrently with batch processor
  Then all documents should be generated successfully
  And processing should complete within performance limits
```

---

## **Migration Strategy & Priorities**

### **Phase 1: Foundation (Weeks 1-3)**
**Priority**: P0 - Critical gaps that block basic functionality

1. **Complete Custom Filters** (Week 1)
   - Add missing utility filters to `src/filters/index.js`
   - Ensure deterministic mode compliance
   - Add comprehensive filter tests

2. **File Injection System** (Weeks 2-3)
   - Implement core injection logic
   - Add atomic operations with rollback
   - Create idempotency checking

### **Phase 2: High-Value Features (Weeks 4-9)**
**Priority**: P1 - High-impact features for semantic capabilities

1. **RDF/Semantic Stack** (Weeks 4-6)
   - Implement RDF data loader
   - Add Turtle parser integration
   - Create RDF template filters
   - Build semantic template processor

2. **Office Processing Engine** (Weeks 7-9)
   - Implement Word/Excel/PowerPoint processors
   - Add batch processing capabilities
   - Create validation framework

### **Phase 3: Ecosystem (Weeks 10-12)**
**Priority**: P1 - Developer experience improvements

1. **CLI Framework** (Weeks 10-11)
   - Interactive generation workflow
   - Template discovery system
   - Help and documentation

2. **Advanced Features** (Week 12)
   - Template inheritance system
   - Plugin architecture foundation
   - Performance optimizations

---

## **Risk Assessment**

### **LOW RISK** ✅
- Custom filters extension
- File injection system
- CLI framework
- RDF integration (well-isolated)

### **MEDIUM RISK** ⚠️
- Office processing engine (complex dependencies)
- Batch processing (concurrency complexity)
- Template inheritance (potential breaking changes)

### **HIGH RISK** 🚨
- Core engine modifications (could break existing functionality)
- Deterministic compliance (requires careful testing)

---

## **Success Metrics**

### **Coverage Targets**
- **P0 Features**: 100% coverage by end of Phase 1
- **P1 Features**: 90% coverage by end of Phase 2
- **Overall System**: 75% unjucks feature parity by end of Phase 3

### **Quality Gates**
- All new features must have deterministic mode
- 100% BDD test coverage for new behaviors
- No regression in existing kgen-templates functionality
- Performance must not degrade beyond 20% for core operations

### **Delivery Milestones**
- **Week 3**: File injection system operational
- **Week 6**: RDF integration complete with filters
- **Week 9**: Office processing engine functional
- **Week 12**: Full CLI framework and ecosystem ready

---

## **Next Steps**

1. **Immediate (This Sprint)**
   - Begin custom filters completion
   - Set up BDD test framework for new features
   - Create package structure for new modules

2. **Short Term (Next 2 Sprints)**
   - Implement file injection system
   - Begin RDF integration development
   - Establish deterministic testing patterns

3. **Medium Term (Next 6 Sprints)**
   - Complete RDF/semantic capabilities
   - Implement office processing engines
   - Launch CLI framework

The migration strategy balances delivering high-impact features quickly while maintaining the deterministic guarantees that make kgen-templates valuable for reproducible builds.