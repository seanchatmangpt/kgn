# @kgen/test-utils

Shared testing utilities for the KGEN monorepo. This package provides common test helpers, fixtures, and matchers used across all KGEN packages.

## Installation

This is an internal workspace package:

```bash
pnpm add @kgen/test-utils --workspace-only
```

## Usage

### Basic Test Utilities

```javascript
import { testUtils, assertFileExists, assertCommandSucceeded } from '@kgen/test-utils';

describe('My Test', () => {
  beforeEach(() => {
    testUtils.resetContext();
    testUtils.createTestProject('my-test');
  });

  it('should create files', async () => {
    testUtils.createFile('test.js', 'console.log("test");');
    assertFileExists('test.js');

    await testUtils.executeKGENCommand('validate --file test.js');
    assertCommandSucceeded();
  });

  afterEach(() => {
    testUtils.cleanup();
  });
});
```

### Available Exports

#### Core Utilities
- `testUtils` - Global test utilities instance
- `KGENTestUtils` - Test utilities class

#### Assertion Helpers
- `assertFileExists(path, message?)`
- `assertFileNotEmpty(path, message?)`
- `assertCommandSucceeded(message?)`
- `assertCommandFailed(expectedCode?, message?)`
- `assertValidJSON(path, message?)`
- `assertOutputContains(text, message?)`
- `assertValidOntology(path, message?)`
- `assertValidTemplate(path, message?)`
- `assertDeterministicGeneration(hash1, hash2, message?)`

#### Test Fixtures
- `sampleOntology` - Basic RDF/OWL ontology
- `sampleTemplate` - Nunjucks template
- `sampleSHACLShapes` - SHACL validation shapes
- `sampleConfig` - KGEN configuration
- `createSampleProject(testUtils)` - Create complete test project

#### Performance Fixtures
- `performanceFixtures.largeOntology()` - Large ontology with 100+ entities
- `performanceFixtures.complexTemplate` - Complex Nunjucks template

## Test Data

The `test-data/` directory contains sample files:
- `sample-project.ttl` - Example ontology
- `sample-shacl.ttl` - SHACL shapes
- `sample-templates/` - Template examples

## File Structure

```
packages/test-utils/
├── src/
│   ├── index.js        # Main exports
│   ├── helpers.js      # Core test utilities
│   ├── fixtures.js     # Test data and fixtures
│   └── matchers.js     # Custom assertion helpers
├── test-data/          # Sample files and fixtures
│   ├── sample-project.ttl
│   ├── sample-shacl.ttl
│   └── sample-templates/
├── tests/              # Tests for the utilities themselves
├── package.json
└── README.md
```

## Contributing

When adding new test utilities:

1. Add to the appropriate module (`helpers.js`, `fixtures.js`, or `matchers.js`)
2. Export from `index.js`
3. Add JSDoc documentation
4. Include tests in the `tests/` directory
5. Update this README

## Development

```bash
# Test the utilities
pnpm test

# Watch mode
pnpm test:watch

# Coverage
pnpm test:coverage
```