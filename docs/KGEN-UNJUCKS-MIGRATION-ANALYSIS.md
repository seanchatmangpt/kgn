# KGEN-Unjucks Migration Analysis Documentation
## 80/20 Ultrathink Approach with London BDD

**Date:** 2025-09-13
**Author:** Hive Mind Collective Intelligence
**Purpose:** Document the migration path from unjucks capabilities to KGEN packages using London BDD approach

---

## Executive Summary

This document analyzes the migration requirements from ~/unjucks to ~/kgen/packages, following the 80/20 principle with London BDD testing methodology. Based on the migration plan in `~/unjucks-to-kgen.txt`, the focus is on establishing deterministic templating with comprehensive mocking and test-driven development.

---

## 1. Current State Analysis

### 1.1 Unjucks Repository Structure
The unjucks repository contains a mature codebase with:
- **234 directories** of mixed concerns
- **Complex src/ directory** with 81 subdirectories including kgen, templates, monitoring, etc.
- **Mixed JavaScript patterns** across multiple domains
- **Significant enterprise features** (monitoring, security, distributed systems)

### 1.2 KGEN Repository Structure (Target)
The KGEN monorepo follows a clean architecture:
```
packages/
├── kgen-cli/           # Command-line interface
├── kgen-core/          # Core engine (RDF, templates, provenance)
├── kgen-rules/         # N3.js rule packs for compliance
├── kgen-templates/     # Template packs with deterministic rendering
└── test-utils/         # Shared test utilities with mocking support
```

### 1.3 Critical Migration File Analysis
From `~/unjucks-to-kgen.txt`, the migration plan defines:
- **12 Specialized Agents** for different aspects
- **Phases 0-3** with specific deliverables
- **Deterministic requirements** as non-negotiable
- **Port-in plan** from prior work with strict filtering

---

## 2. Key Pattern Replacements (index.js Anti-patterns)

### 2.1 Identified Anti-patterns in Current Code

#### Pattern 1: Complex Orchestration in index.js
**Current (unjucks/src/kgen/index.js):**
```javascript
// ANTI-PATTERN: Kitchen sink orchestrator
class KGenEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    this.config = {...config, ...options};
    this.subsystems = new Map();
    this.healthChecks = new Map();
    // 15+ subsystems initialized here
  }
}
```

**Best Practice Replacement:**
- Split into focused modules with single responsibilities
- Use dependency injection instead of internal instantiation
- Implement factory pattern for complex object creation
- Test doubles for all external dependencies

#### Pattern 2: Direct Module Exports
**Current (kgen-templates/src/index.js):**
```javascript
// ANTI-PATTERN: Re-exporting everything
export * from './engine/template-engine.js';
export * from './filters/index.js';
export * from './parser/frontmatter.js';
// ... 20+ more exports
```

**Best Practice Replacement:**
- Create explicit API surfaces with contracts
- Use barrel exports sparingly and intentionally
- Implement facade pattern for complex subsystem access
- Mock-friendly interfaces for testing

#### Pattern 3: Missing Test Isolation
**Current:** Mixed integration in feature files without proper mocking

**Best Practice Replacement:**
- Full London BDD approach with complete mocking
- Test doubles for all collaborators
- Behavior verification over state verification
- Outside-in TDD workflow

---

## 3. London BDD Implementation Strategy

### 3.1 Core Principles
1. **Mock Everything External** - No real file system, network, or database access
2. **Behavior-Driven** - Focus on interactions, not implementation
3. **Outside-In** - Start from user-facing features, work inward
4. **Test Doubles First** - Create mocks/stubs before implementation

### 3.2 Feature Structure
```
features/
├── deterministic-filters.feature    # Filter behavior with mocks
├── mock-rendering.feature          # Template rendering isolation
├── template-rendering-enhanced.feature  # Complex scenarios
└── step_definitions/
    ├── validation_steps.ts          # Validation mocks
    └── enhanced-template-steps.js  # Template test doubles
```

### 3.3 Example Migration: Filter System

**BDD Scenario (London Style):**
```gherkin
Feature: Deterministic Filter Execution
  Background:
    Given I have a mocked template engine
    And all external dependencies are stubbed

  Scenario: Text filters produce consistent output
    Given a mock template renderer
    And stubbed filter implementations for "upper", "lower", "capitalize"
    When I apply text filter "upper" to "hello world"
    Then the output is exactly "HELLO WORLD"
    And no external file system calls were made
    And the mock was called exactly once
```

**Implementation with Mocks:**
```javascript
// Test doubles for deterministic testing
const mockRenderer = {
  applyFilter: jest.fn((filterName, input) => {
    const filters = {
      upper: (s) => s.toUpperCase(),
      lower: (s) => s.toLowerCase()
    };
    return filters[filterName](input);
  })
};

// Verify behavior, not state
expect(mockRenderer.applyFilter).toHaveBeenCalledWith('upper', 'hello world');
expect(mockRenderer.applyFilter).toHaveBeenCalledTimes(1);
```

---

## 4. 80/20 Prioritization Matrix

### 4.1 High Impact (80% Value) - P0
| Capability | Source | Target | London BDD Approach |
|------------|--------|--------|-------------------|
| **Deterministic Rendering** | unjucks/src/kgen/deterministic/ | kgen-templates/src/renderer/ | Mock all randomness, time, external data |
| **Core Filters** | unjucks filters scattered | kgen-templates/src/filters/ | Test doubles for each filter category |
| **Template Engine** | unjucks template system | kgen-templates/src/engine/ | Mock file system, use in-memory templates |
| **RDF/SPARQL** | unjucks/src/sparql-engine.js | kgen-core/src/rdf/ | Fake triple store with predefined data |
| **CAS/Attestation** | unjucks/src/attestation/ | kgen-core/src/cas/ | Mock hash functions, deterministic IDs |

### 4.2 Medium Impact (15% Value) - P1
| Capability | Source | Target | Approach |
|------------|--------|--------|----------|
| **CLI Commands** | unjucks/src/cli/ | kgen-cli/src/commands/ | Mock console I/O, file operations |
| **Validation** | unjucks/src/validation/ | kgen-rules/src/ | Stub SHACL validators |
| **Injection System** | New in KGEN | kgen-templates/src/injection/ | Test marker detection without files |

### 4.3 Low Impact (5% Value) - P2
| Capability | Source | Target | Approach |
|------------|--------|--------|----------|
| **Monitoring** | unjucks/src/monitoring/ | Defer to v1.1 | Not critical for v1 |
| **Distribution** | unjucks/src/distributed/ | Defer | Complex, low initial value |
| **ML Query** | unjucks/src/ml-query/ | Defer | Advanced feature |

---

## 5. Critical Capabilities to Migrate

### 5.1 From Unjucks (Must Have)
1. **Template Processing Pipeline**
   - Frontmatter parsing
   - Variable extraction
   - Filter application
   - Deterministic output

2. **RDF/SPARQL Operations**
   - Stable triple ordering
   - Deterministic query results
   - SHACL validation

3. **Content-Addressed Storage**
   - Digest calculation
   - Attestation generation
   - Drift detection

### 5.2 New in KGEN (Enhancement)
1. **Injection System**
   - Atomic operations
   - Idempotency guarantees
   - Rollback capabilities

2. **London BDD Testing**
   - Complete mock isolation
   - Behavior verification
   - Fast, deterministic tests

---

## 6. Implementation Roadmap

### Phase 0: Baseline & Gap Analysis (Complete)
✅ Repository structure analyzed
✅ Capability map created
✅ Anti-patterns identified
✅ Migration plan established

### Phase 1: Core Engine Migration (Current)
🔄 Implement deterministic renderer with mocks
🔄 Port essential filters with test doubles
🔄 Establish RDF/SPARQL with fake stores
🔄 Create CAS with mock digests

### Phase 2: CLI & Integration
⏳ Build CLI commands with I/O mocks
⏳ Implement validation with stub validators
⏳ Wire injection system with test markers
⏳ Create integration tests with full mocking

### Phase 3: Production Readiness
⏳ Cross-platform testing (Linux/Mac/Windows)
⏳ Performance benchmarks with mock data
⏳ Documentation completion
⏳ v1.0 release preparation

---

## 7. Best Practices Implementation Guide

### 7.1 Replace index.js Patterns
```javascript
// ❌ AVOID: Everything in index.js
export class KGenEngine {
  constructor() {
    this.subsystem1 = new Subsystem1();
    this.subsystem2 = new Subsystem2();
    // ... 20 more
  }
}

// ✅ BETTER: Dependency injection with interfaces
export function createKGenEngine(dependencies) {
  const { renderer, filters, validator } = dependencies;
  return {
    render: (template, data) => renderer.render(template, data),
    validate: (data) => validator.validate(data)
  };
}

// In tests:
const mockRenderer = { render: jest.fn() };
const engine = createKGenEngine({ renderer: mockRenderer });
```

### 7.2 London BDD Test Structure
```javascript
// Step 1: Define behavior
Given('a mock template renderer', function() {
  this.mockRenderer = createMockRenderer();
});

// Step 2: Setup expectations
When('I render template {string}', function(template) {
  this.mockRenderer.expectCall('render', template);
  this.result = this.mockRenderer.render(template);
});

// Step 3: Verify interactions
Then('the renderer was called with correct parameters', function() {
  this.mockRenderer.verify();
});
```

### 7.3 Determinism Guarantees
```javascript
// All non-deterministic operations must be mockable
const createDeterministicEnvironment = () => ({
  time: () => '2024-01-01T00:00:00.000Z',
  random: () => 0.5,
  uuid: () => 'deterministic-uuid-v4',
  hash: (content) => 'sha256-' + content.length
});
```

---

## 8. Migration Validation Checklist

### Core Requirements
- [ ] All tests run with complete mocking (no external dependencies)
- [ ] Deterministic output across all platforms
- [ ] No index.js anti-patterns remain
- [ ] Full London BDD coverage for critical paths
- [ ] Byte-identical output for same inputs

### Quality Gates
- [ ] 100% mock coverage for external systems
- [ ] Zero non-deterministic operations without mocks
- [ ] All filters produce consistent output
- [ ] Template rendering fully isolated
- [ ] CLI commands testable without file system

### Documentation
- [ ] Migration guide complete
- [ ] BDD scenarios documented
- [ ] Mock patterns explained
- [ ] API contracts defined
- [ ] Best practices codified

---

## 9. Risk Mitigation

### Technical Risks
1. **Complex State Management**
   - Mitigation: Use pure functions, immutable data

2. **Non-deterministic Dependencies**
   - Mitigation: Comprehensive mocking layer

3. **Cross-platform Differences**
   - Mitigation: Normalize all inputs/outputs

### Process Risks
1. **Scope Creep**
   - Mitigation: Strict 80/20 prioritization

2. **Test Brittleness**
   - Mitigation: Focus on behavior, not implementation

---

## 10. Success Metrics

### Quantitative
- Test execution time: < 5 seconds for full suite
- Mock coverage: 100% of external dependencies
- Determinism: 100% byte-identical outputs
- Code reduction: 30% less code than unjucks

### Qualitative
- Clear separation of concerns
- Testable without external systems
- Maintainable mock infrastructure
- Self-documenting BDD scenarios

---

## Conclusion

The migration from unjucks to KGEN represents a significant architectural improvement, moving from a monolithic, tightly-coupled system to a modular, test-driven architecture. By applying the 80/20 principle and London BDD methodology, we focus on the highest-value capabilities while ensuring complete testability and determinism.

The key to success is maintaining strict discipline around mocking, avoiding index.js anti-patterns, and ensuring every component is testable in isolation. This approach will result in a faster, more maintainable, and more reliable system.

---

**Next Steps:**
1. Complete Phase 1 core engine migration
2. Implement comprehensive mock infrastructure
3. Port critical filters with test doubles
4. Establish CI/CD with cross-platform validation
5. Document all behavioral contracts

**Remember:** Test behavior, not implementation. Mock everything external. Keep it deterministic.