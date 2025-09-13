# KGEN Test Structure Documentation

## Overview

The KGEN monorepo has been reorganized to follow modern monorepo testing patterns with co-located package tests, shared utilities, and centralized E2E integration testing.

## Test Organization

### Package-Level Tests
Each package now contains its own test directory with package-specific tests:

```
packages/
├── kgen-cli/tests/
│   ├── features/           # BDD/Gherkin features for CLI
│   ├── step-definitions/   # Cucumber step implementations
│   ├── *.test.js          # Unit tests
│   └── vitest.cucumber.config.js
├── kgen-core/tests/
│   ├── features/           # BDD features for core engine
│   ├── step-definitions/   # Core-specific step definitions
│   ├── *.test.js          # Unit tests
│   └── vitest.cucumber.config.js
├── kgen-templates/tests/   # Template engine tests
├── kgen-rules/tests/       # Rules engine tests
└── test-utils/            # Shared testing utilities
```

### Root-Level E2E Tests
The root `tests/` directory now contains only end-to-end integration tests:

```
tests/
├── e2e/
│   ├── features/           # E2E BDD scenarios
│   └── step-definitions/   # E2E step implementations
└── vitest.cucumber.config.js
```

## Test Scripts

### Root Package.json Scripts
- `pnpm test` - Run all package tests + E2E
- `pnpm test:packages` - Run unit tests in all packages
- `pnpm test:packages:cucumber` - Run BDD tests in all packages
- `pnpm test:e2e` - Run E2E integration tests
- `pnpm test:all` - Complete test suite
- `pnpm test:coverage` - Coverage across all packages

### Package-Level Scripts
Each package supports:
- `pnpm test` - Unit tests for that package
- `pnpm test:watch` - Watch mode for unit tests
- `pnpm test:cucumber` - BDD tests for that package
- `pnpm test:cucumber:watch` - Watch mode for BDD tests
- `pnpm test:all` - Both unit and BDD tests
- `pnpm test:coverage` - Coverage for that package

## Shared Test Utilities

The `@kgen/test-utils` package provides:

### Core Utilities
- `testUtils` - Global test helper instance
- `KGENTestUtils` - Test utilities class for creating test projects, executing commands, managing test data

### Assertion Helpers
- `assertFileExists()`, `assertFileNotEmpty()`
- `assertCommandSucceeded()`, `assertCommandFailed()`
- `assertValidJSON()`, `assertValidOntology()`
- `assertDeterministicGeneration()` - For testing deterministic artifact generation

### Test Fixtures
- Sample ontologies, templates, SHACL shapes
- Performance test data with large datasets
- `createSampleProject()` helper for setting up test scenarios

## BDD Testing

### Framework
- **Primary**: `@amiceli/vitest-cucumber` for BDD scenarios
- **Secondary**: `vitest` for unit tests

### Feature Files
- Package-specific: `packages/*/tests/features/**/*.feature`
- E2E integration: `tests/e2e/features/**/*.feature`

### Step Definitions
- Package-specific: `packages/*/tests/step-definitions/**/*.{js,ts}`
- Shared E2E: `tests/e2e/step-definitions/**/*.{js,ts}`

## Test Data Management

### Fixtures Location
- Shared fixtures: `packages/test-utils/test-data/`
- Package-specific fixtures: `packages/*/tests/fixtures/`

### Sample Data
- `sample-project.ttl` - Basic RDF ontology
- `sample-shacl.ttl` - SHACL validation shapes
- `sample-templates/` - Nunjucks template examples

## Running Tests

### Individual Package Testing
```bash
# Test specific package
cd packages/kgen-cli
pnpm test

# BDD tests for package
pnpm test:cucumber

# Watch mode
pnpm test:watch
```

### Monorepo Testing
```bash
# All package tests
pnpm test:packages

# All BDD tests
pnpm test:packages:cucumber

# E2E integration tests
pnpm test:e2e

# Complete test suite
pnpm test:all
```

### CI/CD Testing
```bash
# Full pipeline verification
pnpm test:all

# Coverage reporting
pnpm test:coverage
```

## Test Development Workflow

### BDD-First Development
1. Write Gherkin scenarios describing feature behavior
2. Create failing step definitions (red phase)
3. Implement minimal code to pass scenarios (green phase)
4. Refactor while keeping scenarios passing (refactor phase)
5. Add unit tests for implementation details
6. Verify with both BDD and unit test suites

### Adding New Tests

#### For Package-Specific Features
```bash
# Add to appropriate package
packages/kgen-cli/tests/features/new-feature.feature
packages/kgen-cli/tests/step-definitions/new-feature.steps.js
packages/kgen-cli/tests/new-feature.test.js
```

#### For Cross-Package Integration
```bash
# Add to E2E tests
tests/e2e/features/integration-feature.feature
tests/e2e/step-definitions/integration.steps.js
```

## Benefits of New Structure

### 1. **Co-Location**: Tests live with the code they test
### 2. **Isolation**: Package tests can run independently
### 3. **Shared Utilities**: Common test helpers reduce duplication
### 4. **Clear Separation**: Unit vs Integration vs E2E testing
### 5. **Scalability**: Easy to add new packages with tests
### 6. **CI Efficiency**: Can run package tests in parallel

## Migration Notes

### What Changed
- Tests moved from root `tests/` to `packages/*/tests/`
- Shared utilities extracted to `@kgen/test-utils`
- Import paths updated to use workspace packages
- Test scripts reorganized for clarity
- E2E tests isolated in `tests/e2e/`

### Import Updates
```javascript
// OLD
import { testUtils } from '../../tests/step-definitions/common.js';

// NEW
import { testUtils } from '@kgen/test-utils';
```

### Script Updates
```json
// OLD
"test": "vitest --config ../../vitest.cucumber.config.js"

// NEW
"test": "vitest --config vitest.cucumber.config.js"
```

## Verification Commands

Verify the test structure works correctly:

```bash
# Verify package tests
pnpm test:packages

# Verify BDD tests
pnpm test:packages:cucumber

# Verify E2E tests
pnpm test:e2e

# Verify complete suite
pnpm test:all
```