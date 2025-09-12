# KGEN Vitest-Cucumber Testing Architecture

**Document Version:** 1.0  
**Date:** January 2025  
**Status:** Architecture Design  
**Audience:** KGEN Development Swarm

## Executive Summary

This document defines the comprehensive testing architecture for KGEN using vitest-cucumber, building upon the existing Vitest foundation to provide Behavior-Driven Development (BDD) capabilities that align with KGEN's deterministic and verifiable principles.

## Architecture Overview

### Current State Analysis

KGEN currently has:
- **Vitest** as the primary testing framework with configuration in `vitest.config.js`
- **Existing feature files** in `/tests/features/` covering core functionality
- **Performance tests** for the CAS system with comprehensive validation
- **Monorepo structure** with testing across 4 core packages:
  - `@kgen/cli` - Command-line interface
  - `@kgen/core` - Core engine (RDF, CAS, validation)
  - `@kgen/rules` - N3.js rule packs
  - `@kgen/templates` - Template processing engine

### Integration Strategy

The vitest-cucumber integration will use **`@amiceli/vitest-cucumber`** (version 5.2.1+) as the primary integration tool, selected for:
- **Active maintenance** (updated 6 days ago as of research)
- **Vitest 2.0+ compatibility** (required since v3.4.4)
- **Native Vitest integration** (uses `describe` and `test` functions under the hood)
- **Code generation support** for spec files from feature files
- **Multi-language support** for Gherkin scenarios

## Directory Structure

### Recommended Testing Organization

```
tests/
├── features/                          # Gherkin feature files (existing)
│   ├── core/
│   │   ├── kgen-core-functionality.feature
│   │   ├── content-addressed-storage.feature
│   │   └── rdf-validation.feature
│   ├── cli/
│   │   ├── kgen-cli-commands.feature
│   │   └── command-validation.feature
│   ├── templates/
│   │   ├── template-generation.feature
│   │   └── template-determinism.feature
│   └── rules/
│       ├── compliance-validation.feature
│       └── rule-execution.feature
├── specs/                             # Generated/manual vitest-cucumber specs
│   ├── core/
│   │   ├── kgen-core-functionality.spec.ts
│   │   └── content-addressed-storage.spec.ts
│   ├── cli/
│   │   └── kgen-cli-commands.spec.ts
│   ├── templates/
│   │   └── template-generation.spec.ts
│   └── rules/
│       └── compliance-validation.spec.ts
├── step-definitions/                  # Reusable step definitions
│   ├── common/
│   │   ├── file-operations.steps.ts
│   │   ├── command-execution.steps.ts
│   │   └── validation.steps.ts
│   ├── core/
│   │   ├── cas.steps.ts
│   │   ├── rdf.steps.ts
│   │   └── shacl.steps.ts
│   ├── cli/
│   │   └── commands.steps.ts
│   └── templates/
│       └── generation.steps.ts
├── fixtures/                          # Test data and fixtures
│   ├── graphs/                        # RDF/Turtle test files
│   ├── templates/                     # Test template files
│   ├── expected-outputs/              # Expected generation results
│   └── test-projects/                 # Complete test project structures
├── setup/                             # Test setup and configuration
│   ├── cucumber.setup.ts              # Vitest-cucumber configuration
│   ├── test-environment.ts           # Test environment setup
│   └── hooks.ts                      # Before/After hooks
└── utils/                            # Testing utilities
    ├── test-helpers.ts               # Common test utilities
    ├── assertion-helpers.ts          # Custom assertions
    └── mock-providers.ts             # Mock implementations
```

## Testing Architecture Patterns

### 1. Feature File Organization

#### Tagging Strategy
Features use hierarchical tags for organization and selective execution:

```gherkin
@core @cas @storage @performance
Feature: Content-Addressed Storage System
```

**Tag Categories:**
- **Component tags**: `@core`, `@cli`, `@templates`, `@rules`
- **Feature tags**: `@cas`, `@validation`, `@generation`, `@drift`
- **Quality tags**: `@performance`, `@deterministic`, `@provenance`
- **Integration tags**: `@cicd`, `@workflow`, `@migration`

#### Scenario Structure
Following the existing pattern in KGEN features:

```gherkin
Background:
  Given a clean KGEN project directory named "test-project"
  And the directory contains a "kgen.config.js" file

@deterministic @artifacts
Scenario: Deterministic Artifact Generation
  Given the template "_templates/code/component.njk" exists
  When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component"
  Then the first hash must be identical to the second hash
```

### 2. Step Definition Patterns

#### Modular Step Organization

**Common Steps** (`/tests/step-definitions/common/`):
```typescript
// file-operations.steps.ts
import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'

Given('a clean KGEN project directory named {string}', async (dirName: string) => {
  // Implementation
})

When('I run the KGEN command {string}', async (command: string) => {
  // Implementation
})

Then('the command must exit with code {int}', async (expectedCode: number) => {
  // Implementation
})
```

**Domain-Specific Steps** (`/tests/step-definitions/core/cas.steps.ts`):
```typescript
// cas.steps.ts
import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { CAS } from '@kgen/core'

Given('a CAS storage system is initialized', async () => {
  // Initialize CAS with test configuration
})

When('I store {int} test artifacts in CAS', async (count: number) => {
  // Bulk storage operation
})

Then('the cache hit rate should exceed {int}%', async (expectedRate: number) => {
  // Validate hit rate performance
})
```

### 3. Integration with Existing Vitest Configuration

#### Enhanced Vitest Config
The existing `vitest.config.js` needs minimal modifications:

```javascript
import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: [
      './tests/setup.ts',
      './tests/setup/cucumber.setup.ts'  // Add cucumber setup
    ],
    include: [
      'packages/**/*.{test,spec}.{js,ts}',
      'tests/**/*.{test,spec}.{js,ts}',
      'tests/specs/**/*.spec.ts'          // Include cucumber specs
    ],
    // ... existing configuration
  },
  // ... existing aliases and configuration
})
```

#### Cucumber Setup File
```typescript
// tests/setup/cucumber.setup.ts
import { beforeAll, afterAll } from 'vitest'
import { setupTestEnvironment, teardownTestEnvironment } from './test-environment'

beforeAll(async () => {
  await setupTestEnvironment()
})

afterAll(async () => {
  await teardownTestEnvironment()
})
```

## Testing Workflows

### 1. Component Testing Workflows

#### Core Engine Testing
```gherkin
Feature: KGEN Core Engine Validation
  @core @rdf @validation
  Scenario: RDF Graph Processing
    Given a valid Turtle graph "test-data.ttl"
    When I load the graph using KGEN core
    Then the graph should be parsed correctly
    And SHACL validation should pass
```

#### CLI Testing
```gherkin
Feature: CLI Command Validation  
  @cli @commands
  Scenario Outline: Command execution
    When I run "kgen <command> <args>"
    Then the command should <expectation>
    
    Examples:
      | command | args | expectation |
      | artifact generate | --graph test.ttl --template basic | succeed with artifact output |
      | validate graph | invalid.ttl --shacl | fail with validation errors |
```

### 2. Integration Testing Workflows

#### End-to-End Generation Testing
```gherkin
@integration @e2e @deterministic
Scenario: Complete Generation Workflow
  Given a KGEN project with all required components
  When I execute the complete generation pipeline
  Then all artifacts should be generated deterministically
  And provenance attestations should be created
  And drift detection should work correctly
```

### 3. Performance Testing Integration

#### CAS Performance Validation
Integrate existing performance tests with BDD scenarios:

```gherkin
@performance @cas @benchmarks  
Scenario: CAS Performance Validation
  Given a CAS system with standard configuration
  When I execute the performance benchmark suite
  Then the hit rate should exceed 90%
  And throughput should exceed 1000 MB/s
  And retrieval time should be under 2ms average
```

## Implementation Strategy

### Phase 1: Foundation Setup
1. **Install Dependencies**
   ```bash
   npm install -D @amiceli/vitest-cucumber
   ```

2. **Configure Integration**
   - Update vitest configuration
   - Create cucumber setup files
   - Establish directory structure

3. **Migration Strategy**
   - Existing feature files are already well-structured
   - Generate initial spec files using CLI tool:
     ```bash
     npx @amiceli/vitest-cucumber --feature tests/features/core/kgen-core-functionality.feature --space tests/specs/core/kgen-core-functionality.spec.ts
     ```

### Phase 2: Step Definition Development
1. **Common Step Library**
   - File operations
   - Command execution
   - Validation helpers

2. **Domain-Specific Steps**
   - CAS operations
   - RDF/SHACL validation
   - Template generation
   - CLI command testing

### Phase 3: Integration and Validation
1. **Existing Test Integration**
   - Maintain existing Vitest unit tests
   - Add BDD scenarios for integration testing
   - Performance tests remain as specialized Vitest tests

2. **CI/CD Integration**
   - Tag-based test execution
   - Performance regression detection
   - Determinism validation

## Benefits and Alignment with KGEN Principles

### 1. Deterministic Testing
- **Reproducible scenarios** through standardized step definitions
- **Hash-based validation** for artifact generation consistency
- **Environment isolation** through proper setup/teardown

### 2. Semantic Validation
- **SHACL integration** in BDD scenarios
- **Graph validation workflows** with clear pass/fail criteria
- **Compliance rule testing** through structured scenarios

### 3. Developer Experience
- **Natural language scenarios** improve test readability
- **Reusable step definitions** reduce test maintenance
- **Tag-based execution** enables targeted testing

### 4. Self-Hosting Capability
- **KGEN can test itself** through the feature scenarios
- **Generated documentation** from feature files
- **Provenance tracking** of test execution results

## Migration Considerations

### From Existing Tests
1. **Preserve Existing Performance Tests**
   - Keep specialized performance tests in Vitest
   - Add BDD scenarios for performance validation gates
   - Maintain benchmark capabilities

2. **Enhance Feature Coverage**
   - Existing feature files are well-designed
   - Add step definitions to make them executable
   - Expand scenarios for edge cases

3. **Maintain Monorepo Structure**
   - Package-specific test organization
   - Shared step definitions across packages
   - Consistent testing patterns

### Risk Mitigation
1. **IDE Support**: Recent VS Code extensions support vitest-cucumber
2. **Coverage Integration**: Ensure coverage reporting includes BDD scenarios
3. **Maintenance Overhead**: Use code generation and shared step libraries

## Conclusion

This vitest-cucumber architecture aligns perfectly with KGEN's principles of determinism, semantic validation, and verifiable artifacts. The BDD approach will enhance the existing robust testing foundation while providing better documentation and communication of system behavior through executable specifications.

The architecture supports KGEN's self-hosting capabilities by enabling the system to test itself through structured scenarios, ensuring that the "eat your own dogfood" principle is maintained throughout the development process.