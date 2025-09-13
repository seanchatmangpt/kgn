# KGEN Testing Infrastructure

## Overview

The KGEN monorepo uses a comprehensive Vitest-based testing infrastructure with BDD support via vitest-cucumber. This document outlines the testing architecture and usage patterns.

## Architecture

### Base Configuration

- **`vitest.config.base.js`**: Shared base configuration for all packages
- **`vitest.config.js`**: Root-level unit test configuration
- **`vitest.cucumber.config.js`**: BDD/Cucumber test configuration

### Package-Specific Configurations

Each package extends the base configuration with specialized settings:

- **`packages/kgen-cli/vitest.config.js`**: CLI-specific testing
- **`packages/kgen-core/vitest.config.js`**: Core engine testing
- **`packages/kgen-rules/vitest.config.js`**: N3.js rules testing
- **`packages/kgen-templates/vitest.config.js`**: Template engine testing

## Test Structure

```
tests/
├── setup.js                    # Global test setup
├── monorepo-setup.js           # Monorepo-specific utilities
├── cucumber-setup.js           # BDD test setup
├── features/                   # Cucumber feature files
│   ├── cli/                   # CLI feature tests
│   ├── core/                  # Core engine features
│   └── step-definitions/      # Shared step definitions
└── fixtures/                  # Test data and fixtures

packages/*/
├── tests/
│   ├── setup.js              # Package-specific setup
│   ├── fixtures/             # Package test fixtures
│   └── **/*.{test,spec}.js   # Unit tests
├── src/
│   └── **/*.{test,spec}.js   # Co-located tests
└── vitest.config.js          # Package test config
```

## Available Test Scripts

### Root Level
- `npm run test` - Run all unit and integration tests
- `npm run test:unit` - Run unit tests across all packages
- `npm run test:integration` - Run integration/BDD tests
- `npm run test:coverage` - Run tests with coverage
- `npm run test:cucumber` - Run BDD scenarios only
- `npm run test:verify` - Comprehensive test verification
- `npm run test:aggregate-coverage` - Aggregate coverage from all packages

### Package Level
- `npm run test` - Run package-specific tests
- `npm run test:watch` - Watch mode for development
- `npm run test:coverage` - Package coverage analysis
- `npm run test:cucumber` - Package BDD tests

## Features

### Parallel Execution
Tests are configured to run in parallel for maximum performance:
```javascript
poolOptions: {
  threads: {
    singleThread: false,
    isolate: true
  }
}
```

### Coverage Aggregation
Coverage reports are collected per package and can be aggregated:
- Individual package coverage: `coverage/[package-name]/`
- Cucumber coverage: `coverage/cucumber/`

### BDD Integration
Full cucumber support with:
- Feature files in `tests/features/**/*.feature`
- Step definitions in `tests/**/*.steps.js`
- Package-specific feature tests

### Package Isolation
Each package has isolated test environments with:
- Package-specific setup files
- Dedicated temp directories
- Environment variable configuration

## Test Utilities

### Shared Utilities
- `@test/utils` - Common test utilities
- `@test/fixtures` - Shared test fixtures
- Package aliases for easy imports

### Package-Specific Utilities
Each package provides specialized test utilities:
- CLI: Mock configurations, temporary ontologies
- Core: RDF graph creation, SHACL shapes
- Rules: N3 rule files, test data
- Templates: Template creation, context data

## Configuration Details

### Base Configuration Features
- Global test setup and teardown
- Shared aliases and utilities
- Coverage collection and reporting
- Parallel execution optimization
- Environment variable management

### Package Configuration Features
- Extends base with package-specific settings
- Cucumber plugin integration
- Custom timeouts for different workloads
- Package-specific environment variables

## Usage Examples

### Running Tests
```bash
# All tests
npm run test

# Specific package
cd packages/kgen-cli
npm test

# BDD tests only
npm run test:cucumber

# With coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

### Adding New Tests

#### Unit Test
```javascript
// packages/kgen-core/src/engine.test.js
import { describe, it, expect } from 'vitest'
import { Engine } from './engine.js'

describe('Engine', () => {
  it('should process RDF graphs', async () => {
    const engine = new Engine()
    const result = await engine.process(testGraph)
    expect(result).toBeDefined()
  })
})
```

#### BDD Feature
```gherkin
# tests/features/cli/validate.feature
Feature: Graph Validation
  As a developer
  I want to validate RDF graphs
  So that I can ensure data quality

  Scenario: Valid graph validation
    Given I have a valid RDF graph "test-graph.ttl"
    When I run "kgen validate graph test-graph.ttl"
    Then the validation should pass
    And I should see "Validation successful"
```

## Best Practices

1. **Test Organization**: Keep tests close to source code when possible
2. **Isolation**: Use package-specific setup for environment configuration
3. **Coverage**: Aim for >80% coverage across all metrics
4. **BDD First**: Write feature files before implementation
5. **Parallel Safe**: Ensure tests don't interfere with each other
6. **Cleanup**: Always clean up temporary files and state

## Troubleshooting

### Common Issues
1. **Module Not Found**: Ensure vitest is installed at root level
2. **Timeout Errors**: Increase timeout for slow operations (RDF, N3)
3. **Coverage Issues**: Check file paths in coverage configuration
4. **BDD Failures**: Verify step definitions match feature scenarios

### Debug Commands
```bash
# Verbose test output
KGEN_TEST_VERBOSE=true npm test

# Debug specific package
cd packages/kgen-core
npm run test:watch

# Check configuration
npx vitest --help
```

## Performance

The testing infrastructure is optimized for:
- **Parallel execution** across packages and within packages
- **Isolated environments** to prevent interference
- **Efficient cleanup** to minimize resource usage
- **Fast feedback** with watch mode support

Expected performance:
- Unit tests: <100ms per test
- Integration tests: <5s per scenario
- Full test suite: <2 minutes

This infrastructure supports the KGEN development workflow with reliable, fast, and comprehensive testing capabilities.