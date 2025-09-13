# KGEN Testing Framework Documentation

## Overview

KGEN uses a comprehensive testing strategy that combines **vitest-cucumber** for behavior-driven development (BDD) with **vitest** for unit testing. This dual approach ensures both user requirements and implementation details are thoroughly verified.

## Architecture

```
KGEN Testing Stack
├── Primary: vitest-cucumber (BDD Testing)
│   ├── Gherkin Feature Files (.feature)
│   ├── Step Definitions (.steps.js/.steps.ts)
│   └── Test Data & Fixtures
├── Secondary: vitest (Unit Testing)
│   ├── Unit Tests (.test.js/.test.ts)
│   ├── Integration Tests (.spec.js/.spec.ts)
│   └── Mocks & Stubs
└── Supporting Tools
    ├── Test Coverage (c8/v8)
    ├── Performance Testing
    └── Visual Regression Testing
```

## Testing Philosophy

### BDD-First Approach

1. **Behavior Definition**: Write Gherkin scenarios describing user requirements
2. **Step Implementation**: Create step definitions that interact with the system
3. **Feature Development**: Build features to satisfy BDD scenarios
4. **Unit Testing**: Add unit tests for implementation details and edge cases

### Testing Pyramid for KGEN

```
         /\
        /  \  E2E BDD Scenarios
       /    \  (User journeys, workflows)
      /      \
     /________\
    /          \  Integration BDD + Unit Tests
   /            \  (Component interaction)
  /______________\
 /                \  Unit Tests + Step Definitions
/                  \  (Function/class level)
```

## Framework Components

### 1. Vitest-Cucumber (Primary)

**Purpose**: Behavior-driven testing with Gherkin syntax
**Scope**: User scenarios, system behavior, acceptance criteria

```javascript
// Example BDD test structure
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber'

const feature = await loadFeature('./tests/features/cli/artifact-generation.feature')

describeFeature(feature, ({ Scenario, Given, When, Then, And }) => {
  Scenario('Generate deterministic artifact', ({ Given, When, Then }) => {
    Given('a template file {string}', (templateName) => {
      // Setup step
    })
    
    When('I run {string}', (command) => {
      // Action step
    })
    
    Then('the output should be deterministic', () => {
      // Verification step
    })
  })
})
```

### 2. Vitest (Secondary)

**Purpose**: Unit testing, mocking, performance testing
**Scope**: Function behavior, edge cases, implementation details

```javascript
// Example unit test
import { describe, it, expect, vi } from 'vitest'
import { generateArtifact } from '@kgen/core'

describe('generateArtifact', () => {
  it('should handle empty template gracefully', () => {
    const result = generateArtifact('', {})
    expect(result).toEqual({ content: '', metadata: {} })
  })
  
  it('should throw on invalid template syntax', () => {
    expect(() => generateArtifact('{{ invalid }', {})).toThrow()
  })
})
```

## Directory Structure

```
kgen/
├── tests/                                # Main test directory
│   ├── features/                        # BDD Feature files
│   │   ├── core/                       # Core engine features
│   │   │   ├── artifact-generation.feature
│   │   │   ├── artifact-generation.steps.js
│   │   │   ├── content-addressed-storage.feature
│   │   │   ├── content-addressed-storage.steps.js
│   │   │   ├── provenance-attestation.feature
│   │   │   ├── provenance-attestation.steps.js
│   │   │   ├── validation-engine.feature
│   │   │   └── validation-engine.steps.js
│   │   ├── cli/                        # CLI command features
│   │   │   ├── kgen-cli-commands.feature
│   │   │   ├── kgen-cli-commands.steps.js
│   │   │   ├── drift-detection.feature
│   │   │   └── drift-detection.steps.js
│   │   ├── templates/                  # Template engine features
│   │   │   ├── template-engine.feature
│   │   │   └── template-engine.steps.js
│   │   ├── rules/                      # Rules engine features
│   │   │   ├── compliance-engine.feature
│   │   │   └── compliance-engine.steps.js
│   │   ├── integration/                # End-to-end workflows
│   │   │   ├── end-to-end-workflows.feature
│   │   │   └── end-to-end-workflows.steps.js
│   │   └── performance/                # Performance scenarios
│   │       ├── kgen-performance-benchmarks.feature
│   │       ├── kgen-load-testing.feature
│   │       ├── kgen-memory-optimization.feature
│   │       ├── kgen-concurrency-parallel.feature
│   │       └── kgen-regression-detection.feature
│   ├── setup.ts                       # Global test setup
│   ├── helpers/                       # Test utilities
│   │   ├── file-operations.js
│   │   ├── command-execution.js
│   │   ├── rdf-helpers.js
│   │   └── validation-helpers.js
│   └── test-data/                     # Static test fixtures
│       ├── graphs/                    # Sample RDF graphs
│       ├── templates/                 # Test templates
│       ├── shapes/                    # SHACL shapes
│       └── expected-outputs/          # Baseline outputs
├── packages/                          # Package-specific tests
│   ├── kgen-cli/tests/               # CLI unit tests
│   │   ├── commands/                 # Command tests
│   │   ├── features/                 # CLI-specific BDD tests
│   │   └── *.test.js                 # Unit test files
│   ├── kgen-core/tests/              # Core engine tests
│   │   ├── cas/                      # Content-addressed storage
│   │   ├── shacl/                    # SHACL validation tests
│   │   ├── features/                 # Core BDD tests
│   │   └── *.test.js                 # Unit test files
│   ├── kgen-templates/tests/         # Template engine tests
│   │   ├── features/                 # Template BDD tests
│   │   └── *.test.js                 # Unit test files
│   └── kgen-rules/tests/             # Rules engine tests
│       ├── features/                 # Rules BDD tests
│       └── *.test.js                 # Unit test files
├── vitest.config.js                  # Main Vitest config
├── vitest.cucumber.config.js         # BDD-specific config
└── package.json                      # Test scripts
```

## Configuration Files

### Main Vitest Configuration (`vitest.config.js`)

```javascript
import { defineConfig } from 'vitest/config'
import { resolve } from 'path'
import { defineConfig as defineCucumberConfig } from '@amiceli/vitest-cucumber'

export default defineConfig({
  plugins: [
    defineCucumberConfig({
      features: [
        'tests/**/*.feature',
        'packages/**/*.feature'
      ],
      step_definitions: [
        'tests/**/*.steps.{js,ts}',
        'packages/**/*.steps.{js,ts}'
      ]
    })
  ],
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      exclude: [
        'node_modules/',
        'dist/',
        'coverage/',
        '**/*.d.ts',
        '**/*.config.{js,ts}',
        '**/tests/**',
        '**/examples/**'
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 70,
        statements: 80
      }
    },
    include: [
      'packages/**/*.{test,spec}.{js,ts}',
      'tests/**/*.{test,spec}.{js,ts}'
    ],
    exclude: [
      'node_modules/',
      'dist/',
      'coverage/',
      'features/**',
      '**/features/**/*.spec.{js,ts}'
    ]
  },
  resolve: {
    alias: {
      '@kgen/core': resolve(__dirname, 'packages/kgen-core/src'),
      '@kgen/cli': resolve(__dirname, 'packages/kgen-cli/src'),
      '@kgen/rules': resolve(__dirname, 'packages/kgen-rules/src'),
      '@kgen/templates': resolve(__dirname, 'packages/kgen-templates/src')
    }
  }
})
```

### BDD-Specific Configuration (`vitest.cucumber.config.js`)

```javascript
import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    
    // BDD-specific settings
    include: [
      'tests/**/*.spec.{js,ts}',
      'tests/**/*.feature.{js,ts}'
    ],
    exclude: [
      'node_modules/',
      'dist/',
      'coverage/',
      'packages/**'
    ],
    
    // Timeouts for scenario execution
    testTimeout: 30000,
    hookTimeout: 10000,
    
    // Detailed reporting for BDD scenarios
    reporter: ['verbose', 'json', 'html'],
    outputFile: {
      json: './coverage/cucumber-results.json',
      html: './coverage/cucumber-report.html'
    }
  },
  
  resolve: {
    alias: {
      '@kgen/core': resolve(process.cwd(), 'packages/kgen-core/src'),
      '@kgen/cli': resolve(process.cwd(), 'packages/kgen-cli/src'),
      '@kgen/rules': resolve(process.cwd(), 'packages/kgen-rules/src'),
      '@kgen/templates': resolve(process.cwd(), 'packages/kgen-templates/src')
    }
  },
  
  // Environment variables for BDD tests
  define: {
    'process.env.KGEN_TEST_MODE': '"cucumber"',
    'process.env.KGEN_TEST_DATA_DIR': `"${resolve(process.cwd(), 'tests/test-data')}"`
  }
})
```

## Test Scripts

### Package.json Scripts

```json
{
  "scripts": {
    "test": "vitest",
    "test:watch": "vitest --watch",
    "test:coverage": "vitest --coverage",
    
    "test:cucumber": "vitest run --config vitest.cucumber.config.js",
    "test:cucumber:watch": "vitest --watch --config vitest.cucumber.config.js",
    "test:cucumber:coverage": "vitest run --coverage --config vitest.cucumber.config.js",
    
    "test:unit": "vitest run --config vitest.config.js",
    "test:unit:watch": "vitest --watch --config vitest.config.js",
    
    "test:all": "pnpm run test:cucumber && pnpm run test:unit",
    "test:critical": "vitest run --grep='@critical'",
    "test:integration": "vitest run --grep='@integration'",
    "test:performance": "vitest run --grep='@performance' --timeout=60000",
    
    "test:packages": "pnpm -r test",
    "test:packages:coverage": "pnpm -r test:coverage"
  }
}
```

### Advanced Test Commands

```bash
# Run tests by specific tags
npm run test:cucumber -- --grep="@core"
npm run test:cucumber -- --grep="@cli and @integration"
npm run test:cucumber -- --grep="@performance" --timeout=60000

# Run tests for specific components
npm run test:cucumber -- tests/features/core/
npm run test:cucumber -- tests/features/cli/
npm run test:cucumber -- packages/kgen-core/tests/features/

# Parallel execution with custom settings
npm run test:cucumber -- --threads=4 --no-isolate
npm run test:unit -- --run --threads=8

# Coverage with specific thresholds
npm run test:cucumber:coverage -- --coverage.lines=90
npm run test:unit:coverage -- --coverage.functions=85

# Debug mode
npm run test:cucumber -- --inspect-brk
npm run test:unit -- --inspect-brk --no-coverage
```

## Test Data Management

### Static Test Fixtures

```
tests/test-data/
├── graphs/
│   ├── valid-project.ttl          # Well-formed project graph
│   ├── invalid-project.ttl        # Malformed data for error testing
│   ├── complex-project.ttl        # Large graph for performance testing
│   ├── minimal-project.ttl        # Minimal valid graph
│   └── compliance-project.ttl     # HIPAA/GDPR test data
├── templates/
│   ├── basic-readme.njk           # Simple template
│   ├── complex-api-docs.njk       # Complex template with loops
│   ├── latex-report.tex.njk       # LaTeX template
│   └── office-document.docx.njk   # Office template
├── shapes/
│   ├── project-shapes.ttl         # Basic SHACL shapes
│   ├── strict-shapes.ttl          # Comprehensive constraints
│   └── compliance-shapes.ttl      # Regulatory requirement shapes
└── expected-outputs/
    ├── readme-expected.md          # Expected generation results
    ├── api-spec-expected.json      # Expected API documentation
    └── report-expected.pdf         # Expected report output
```

### Dynamic Test Data Generation

```javascript
// tests/helpers/test-data-builder.js
export class KGENTestDataBuilder {
  constructor() {
    this.prefixes = new Map([
      ['dct', 'http://purl.org/dc/terms/'],
      ['kgen', 'http://kgen.dev/ontology#'],
      ['foaf', 'http://xmlns.com/foaf/0.1/'],
      ['schema', 'https://schema.org/']
    ])
    this.triples = []
  }
  
  addProject(id, metadata = {}) {
    const {
      title = 'Test Project',
      description = 'A test project for KGEN scenarios',
      version = '1.0.0',
      license = 'MIT'
    } = metadata
    
    this.triples.push(`<project:${id}> a kgen:Project ;`)
    this.triples.push(`  dct:title "${title}" ;`)
    this.triples.push(`  dct:description "${description}" ;`)
    this.triples.push(`  schema:version "${version}" ;`)
    this.triples.push(`  dct:license "${license}" .`)
    
    return this
  }
  
  addDependency(projectId, depId, version) {
    this.triples.push(`<project:${projectId}> kgen:dependsOn [`)
    this.triples.push(`  kgen:package <project:${depId}> ;`)
    this.triples.push(`  kgen:version "${version}"`)
    this.triples.push(`] .`)
    
    return this
  }
  
  addComplianceRequirement(projectId, framework, level = 'required') {
    this.triples.push(`<project:${projectId}> kgen:compliance [`)
    this.triples.push(`  kgen:framework "${framework}" ;`)
    this.triples.push(`  kgen:level "${level}"`)
    this.triples.push(`] .`)
    
    return this
  }
  
  build() {
    const prefixDeclarations = Array.from(this.prefixes.entries())
      .map(([prefix, uri]) => `@prefix ${prefix}: <${uri}> .`)
      .join('\n')
      
    return prefixDeclarations + '\n\n' + this.triples.join('\n')
  }
}

// Usage in step definitions
Given('a knowledge graph with HIPAA compliance requirements', () => {
  const graph = new KGENTestDataBuilder()
    .addProject('healthcare-app', {
      title: 'Healthcare Application',
      description: 'HIPAA-compliant patient management system'
    })
    .addComplianceRequirement('healthcare-app', 'HIPAA', 'required')
    .addComplianceRequirement('healthcare-app', '21CFR', 'recommended')
    .build()
    
  writeTestFile('compliance-project.ttl', graph)
})
```

## Performance Testing Integration

### Benchmark Scenarios

```gherkin
Feature: KGEN Performance Benchmarks
  As a KGEN user
  I need the system to perform efficiently under load
  So that it can handle production workloads

  @performance @benchmark @memory
  Scenario: Memory usage remains stable during large batch generation
    Given 1000 RDF files with 10KB average size
    And 50 different templates
    When I generate artifacts for all combinations
    Then peak memory usage should not exceed 512MB
    And memory should be released after each batch
    And generation time should scale linearly

  @performance @benchmark @concurrent
  Scenario: Concurrent artifact generation maintains deterministic output
    Given identical input data and templates
    When I run 10 parallel generation processes
    Then all outputs must have identical checksums
    And total execution time should be less than 2x sequential time
    And no race conditions should occur in file creation
```

### Performance Step Definitions

```javascript
// Performance monitoring helpers
class PerformanceMonitor {
  constructor() {
    this.startTime = null
    this.endTime = null
    this.memoryBaseline = null
    this.memoryPeak = 0
  }
  
  start() {
    this.startTime = performance.now()
    this.memoryBaseline = process.memoryUsage()
    
    // Start memory monitoring
    this.memoryInterval = setInterval(() => {
      const current = process.memoryUsage().heapUsed
      this.memoryPeak = Math.max(this.memoryPeak, current)
    }, 100)
  }
  
  stop() {
    this.endTime = performance.now()
    clearInterval(this.memoryInterval)
    return this.getResults()
  }
  
  getResults() {
    return {
      duration: this.endTime - this.startTime,
      memoryBaseline: this.memoryBaseline.heapUsed,
      memoryPeak: this.memoryPeak,
      memoryDelta: this.memoryPeak - this.memoryBaseline.heapUsed
    }
  }
}

// Performance assertions
Then('peak memory usage should not exceed {int}MB', (maxMemoryMB) => {
  const results = testContext.performanceResults
  const peakMemoryMB = results.memoryPeak / (1024 * 1024)
  expect(peakMemoryMB).toBeLessThanOrEqual(maxMemoryMB)
})

Then('generation time should scale linearly', () => {
  const { singleFileTime, batchTime, batchSize } = testContext.performanceResults
  const expectedTime = singleFileTime * batchSize
  const actualTime = batchTime
  const scalingFactor = actualTime / expectedTime
  
  // Allow 50% overhead for batch processing
  expect(scalingFactor).toBeLessThanOrEqual(1.5)
})
```

## Coverage and Quality Metrics

### Coverage Configuration

```javascript
// vitest.config.js coverage settings
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      
      // Coverage thresholds
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 70,
        statements: 80
      },
      
      // Include patterns
      include: [
        'packages/*/src/**/*.{js,ts}',
        '!packages/*/src/**/*.d.ts'
      ],
      
      // Exclude patterns
      exclude: [
        'node_modules/',
        'dist/',
        'coverage/',
        '**/*.config.{js,ts}',
        '**/tests/**',
        '**/test-data/**',
        '**/examples/**',
        '**/*.stories.{js,ts}',
        '**/*.mock.{js,ts}'
      ]
    }
  }
})
```

### Quality Gates

```bash
#!/bin/bash
# scripts/test-quality-gate.sh

echo "🧪 Running KGEN Test Quality Gate"

# Step 1: Critical BDD scenarios must pass
echo "Step 1: Running critical BDD scenarios..."
pnpm test:cucumber -- --grep="@critical" || {
  echo "❌ Critical BDD scenarios failed"
  exit 1
}

# Step 2: Core functionality BDD coverage
echo "Step 2: Running core BDD scenarios..."
pnpm test:cucumber -- --grep="@core" || {
  echo "❌ Core BDD scenarios failed"
  exit 1
}

# Step 3: Unit test coverage
echo "Step 3: Running unit tests with coverage..."
pnpm test:unit:coverage || {
  echo "❌ Unit test coverage insufficient"
  exit 1
}

# Step 4: Integration scenarios
echo "Step 4: Running integration scenarios..."
pnpm test:cucumber -- --grep="@integration" || {
  echo "❌ Integration scenarios failed"
  exit 1
}

# Step 5: Performance benchmarks
echo "Step 5: Running performance benchmarks..."
pnpm test:cucumber -- --grep="@performance" --timeout=60000 || {
  echo "❌ Performance benchmarks failed"
  exit 1
}

# Step 6: Security and compliance tests
echo "Step 6: Running compliance scenarios..."
pnpm test:cucumber -- --grep="@security or @compliance" || {
  echo "❌ Security/compliance scenarios failed"
  exit 1
}

echo "✅ All quality gates passed!"
```

## IDE Integration

### VS Code Configuration

```json
// .vscode/settings.json
{
  "vitest.enable": true,
  "vitest.commandLine": "pnpm test",
  "vitest.include": [
    "**/*.{test,spec}.{js,ts}",
    "**/features/**/*.steps.{js,ts}"
  ],
  "vitest.exclude": [
    "**/node_modules/**",
    "**/dist/**",
    "**/coverage/**"
  ],
  
  "cucumber.features": [
    "tests/**/*.feature",
    "packages/**/*.feature"
  ],
  "cucumber.steps": [
    "tests/**/*.steps.js",
    "packages/**/*.steps.js"
  ],
  "cucumber.snippets": true,
  
  "files.associations": {
    "*.feature": "gherkin"
  }
}
```

### VS Code Extensions

```json
// .vscode/extensions.json
{
  "recommendations": [
    "ms-vscode.vscode-typescript-next",
    "ZixuanChen.vitest-explorer",
    "alexkrechik.cucumberautocomplete",
    "stevejpurves.cucumber",
    "bradlc.vscode-tailwindcss",
    "esbenp.prettier-vscode"
  ]
}
```

## Troubleshooting

### Common Issues

#### Test Isolation Problems

```javascript
// Problem: Shared state between tests
let sharedContext = {}

// Solution: Use beforeEach/afterEach for isolation
describe('Test suite', () => {
  let testContext
  
  beforeEach(() => {
    testContext = {
      tempFiles: [],
      resources: new Set()
    }
  })
  
  afterEach(() => {
    cleanup(testContext)
  })
})
```

#### Async/Await Issues

```javascript
// Problem: Not handling promises properly
When('I run async command', (command) => {
  executeCommand(command) // Promise not awaited
})

// Solution: Properly handle async operations
When('I run async command', async (command) => {
  await executeCommand(command)
})
```

#### Memory Leaks in Long Tests

```javascript
// Problem: Not cleaning up resources
class TestRunner {
  constructor() {
    this.processes = []
    this.files = []
  }
  
  // Add cleanup method
  cleanup() {
    this.processes.forEach(proc => proc.kill())
    this.files.forEach(file => {
      if (existsSync(file)) unlinkSync(file)
    })
  }
}

// Use in afterEach
afterEach(() => {
  testRunner.cleanup()
})
```

### Debugging Tips

```javascript
// Enable debug logging
process.env.DEBUG = 'kgen:*'

// Add step debugging
When('I debug this step', () => {
  console.log('Test context:', testContext)
  console.log('Environment:', process.env)
  debugger // For --inspect-brk
})

// Performance profiling
const profiler = {
  start: () => console.time('scenario'),
  end: () => console.timeEnd('scenario')
}
```

This comprehensive testing framework documentation establishes KGEN as a robust, well-tested system that follows industry best practices for both BDD and unit testing approaches.