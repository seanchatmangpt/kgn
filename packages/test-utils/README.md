# @kgen/test-utils

Comprehensive test utilities package for the KGEN monorepo. Provides fixtures, helpers, mocks, builders, and setup utilities for consistent testing across all KGEN packages.

## Features

- 🏗️ **Test Data Builders** - Fluent builders for creating test data
- 🎭 **Mock Services** - Complete mocking infrastructure for external services
- 📦 **Test Fixtures** - Pre-built test data for common scenarios
- 🛠️ **Helper Utilities** - File system, database, async, and assertion helpers
- ⚙️ **Test Setup** - Automated test environment configuration
- 🚀 **Quick Setup** - Preconfigured setups for common test scenarios

## Installation

```bash
npm install @kgen/test-utils --save-dev
```

## Quick Start

```javascript
import { describe, it, expect } from 'vitest';
import {
  createProject,
  createKnowledgeGraph,
  createArtifact,
  quickSetup,
  expectValidArtifact
} from '@kgen/test-utils';

// Setup test environment
const { getEnvironment, getMocks } = quickSetup.integration();

describe('My KGEN Tests', () => {
  it('should create a valid project', () => {
    const project = createProject()
      .withName('test-project')
      .asBasicProject()
      .build();

    expect(project.name).toBe('test-project');
    expect(project.knowledgeGraphs).toContain('knowledge/project.ttl');
  });

  it('should generate valid artifacts', () => {
    const artifact = createArtifact()
      .asJavaScriptFile()
      .build();

    expectValidArtifact(artifact);
    expect(artifact.mimeType).toBe('application/javascript');
  });
});
```

## Test Data Builders

Builders provide a fluent API for creating test data with sensible defaults.

### Project Builder

```javascript
import { createProject } from '@kgen/test-utils';

const project = createProject()
  .withName('my-project')
  .withDescription('A test project')
  .withKnowledgeGraph('knowledge/test.ttl')
  .withTemplate('_templates/**/*.njk')
  .withValidation(true, ['shapes.ttl'])
  .build();
```

### Knowledge Graph Builder

```javascript
import { createKnowledgeGraph } from '@kgen/test-utils';

const graph = createKnowledgeGraph()
  .addProject('test:Project', 'Test Project', 'A test project')
  .addArtifact('test:Artifact', 'Test Artifact', 'output.txt', 'test:Project')
  .addTemplate('test:Template', 'Test Template', '_templates/test.njk', 'output.txt')
  .build();
```

### Artifact Builder

```javascript
import { createArtifact } from '@kgen/test-utils';

// Preset artifacts
const jsFile = createArtifact().asJavaScriptFile().build();
const mdFile = createArtifact().asMarkdownFile().build();
const jsonFile = createArtifact().asJSONFile().build();
```

## Mock Services

Comprehensive mocking infrastructure for external dependencies.

```javascript
import { MockFileSystem, MockCLIRunner } from '@kgen/test-utils';

const fs = new MockFileSystem();
const cli = new MockCLIRunner();

// Mock file operations
fs.addFile('/test/file.txt', 'Test content');
await fs.mocks.readFile('/test/file.txt'); // 'Test content'

// Mock CLI commands
cli.mockKgenGenerate({ artifacts: ['output.txt'], generated: 1 });
const result = await cli.mocks.exec('kgen generate');
```

## Helper Utilities

### File System Helpers

```javascript
import {
  pathExists,
  ensureDir,
  writeFile,
  readFile,
  createTempDir,
  expectFileToExist
} from '@kgen/test-utils';

await ensureDir('/test/directory');
await writeFile('/test/file.txt', 'content');
await expectFileToExist('/test/file.txt');
```

### Custom Assertions

```javascript
import {
  expectValidArtifact,
  expectValidKnowledgeGraph,
  expectValidationSuccess
} from '@kgen/test-utils';

expectValidArtifact(artifact);
expectValidKnowledgeGraph(graph);
expectValidationSuccess(validationResult);
```

## Test Setup

Automated test environment configuration.

```javascript
import { quickSetup } from '@kgen/test-utils';

// Preconfigured setups
const integrationSetup = quickSetup.integration();
const cliSetup = quickSetup.cli();
const performanceSetup = quickSetup.performance();
```

## File Structure

```
packages/test-utils/
├── fixtures/           # Pre-built test data
│   ├── knowledge-graphs.js
│   ├── templates.js
│   ├── configs.js
│   └── artifacts.js
├── helpers/           # Utility functions
│   ├── filesystem.js
│   ├── database.js
│   ├── environment.js
│   └── assertions.js
├── mocks/            # Mock services
│   ├── filesystem.js
│   ├── cli.js
│   └── network.js
├── builders/         # Test data builders
│   ├── project-builder.js
│   ├── knowledge-graph-builder.js
│   └── artifact-builder.js
├── setup.js         # Test environment setup
├── index.js         # Main exports
└── examples/        # Usage examples
```

## API Reference

### Builders
- `createProject()` - Project configuration builder
- `createKnowledgeGraph()` - RDF/JSON-LD knowledge graph builder
- `createTemplate()` - Template configuration builder
- `createArtifact()` - Artifact builder with hash validation
- `createCLICommand()` - CLI command specification builder

### Mock Services
- `MockFileSystem` - Complete file system mocking
- `MockCLIRunner` - CLI command execution mocking
- `MockNetworkServices` - HTTP request/response mocking
- `MockTemplateEngine` - Template rendering mocking

### Test Setup
- `quickSetup` - Preconfigured test environments
- `setupTestSuite()` - Custom test environment setup
- `testUtils` - Global test utilities

## Contributing

When adding new test utilities:

1. Add to the appropriate directory (`helpers/`, `fixtures/`, `mocks/`, `builders/`)
2. Export from the relevant index file
3. Add to the main package index
4. Update this README with usage examples
5. Add tests for the utility itself

## License

MIT