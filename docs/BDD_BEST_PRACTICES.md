# KGEN BDD Testing Best Practices

## Overview

This document establishes best practices for Behavior-Driven Development (BDD) testing in KGEN using vitest-cucumber. These practices ensure consistency, maintainability, and reliability across the KGEN monorepo.

## Core Principles

### 1. Truth Protocol Compliance

All BDD scenarios must provide **externally verifiable evidence** of system behavior:

```gherkin
# ✅ GOOD: Verifiable with external tools
Scenario: Generate deterministic artifact
  When I run "kgen artifact generate --template docs/readme"
  Then the generated file must have SHA256 hash "a1b2c3d4e5f6..."
  And kgen validate can verify the artifact integrity

# ❌ BAD: Unverifiable claims
Scenario: Generate artifact
  When I run some generation command
  Then the artifact should be correct
```

### 2. Ontology-Driven Scenarios

Scenarios should reflect the RDF/semantic web nature of KGEN:

```gherkin
# ✅ GOOD: Tests semantic relationships
Scenario: Validate SHACL constraints
  Given a knowledge graph with project metadata
  And SHACL shapes requiring dct:title property
  When I validate the graph against shapes
  Then validation should pass
  And the conformance report should show zero violations

# ❌ BAD: Generic validation
Scenario: Validate data
  When I validate some data
  Then it should be valid
```

### 3. Deterministic Focus

Every scenario should test deterministic behavior:

```gherkin
# ✅ GOOD: Tests deterministic output
Scenario: Byte-identical generation across runs
  Given identical input graph and template
  When I generate artifacts twice
  Then both outputs must have identical checksums
  And generation metadata must match

# ❌ BAD: Non-deterministic expectations
Scenario: Generate documentation
  When I generate docs
  Then docs should look good
```

## Feature Writing Guidelines

### Feature Structure Template

```gherkin
Feature: [Domain Concept] [Action/Behavior]
  As a [specific user role in KGEN ecosystem]
  I need [concrete capability or requirement]
  So that [business value or technical benefit]

  Background:
    Given [common setup that applies to all scenarios]
    And [additional shared context]

  @tag1 @tag2 @priority-high
  Scenario: [Specific behavior description]
    Given [precise initial state]
    When [concrete action or event]
    Then [measurable outcome]
    And [additional verification]

  @tag1 @tag3 @integration
  Scenario Outline: [Parameterized behavior]
    Given [context with <parameter>]
    When [action with <parameter>]
    Then [outcome with <expected_result>]
    
    Examples:
      | parameter | expected_result |
      | value1    | result1        |
      | value2    | result2        |
```

### Domain-Specific Language Patterns

#### KGEN CLI Commands

```gherkin
# Pattern: Command execution with validation
When I run "kgen [command] [args]"
Then the command should exit with code [expected_code]
And the output should contain "[expected_text]"
And the generated files should match the expected structure

# Pattern: Error handling
When I run "kgen [command]" with invalid parameters
Then the command should exit with code [error_code]
And the error message should explain "[specific_issue]"
And no artifacts should be generated
```

#### RDF and SHACL Operations

```gherkin
# Pattern: Graph validation
Given a knowledge graph at "[path]"
And SHACL shapes at "[shapes_path]"
When I run "kgen validate graph [path] --shacl"
Then the validation should [pass|fail]
And the conformance report should show [N] violations

# Pattern: SPARQL querying
Given a knowledge graph with [entity_type] entities
When I query for [specific_property]
Then the results should contain [expected_values]
And the result count should be [N]
```

#### Artifact Generation

```gherkin
# Pattern: Template-based generation
Given a template "[template_name]" 
And knowledge graph data "[data_file]"
When I run "kgen artifact generate --template [template] --data [data]"
Then an artifact should be created at "[output_path]"
And the artifact should be valid [format_type]
And the content should include [specific_elements]

# Pattern: Deterministic verification
When I generate the same artifact twice
Then both outputs must have identical SHA256 hashes
And the generation timestamps should be recorded
And no intermediate files should remain
```

### Tagging Strategy

Use consistent tags for test organization and execution:

```gherkin
# Core functionality tags
@core @cli @templates @validation @rules

# Testing scope tags  
@unit @integration @e2e @performance

# Priority tags
@critical @high @medium @low

# Component tags
@kgen-cli @kgen-core @kgen-templates @kgen-rules

# Compliance tags
@hipaa @gdpr @sox @21cfr

# Platform tags
@linux @macos @windows @docker

# Performance tags
@benchmark @load-test @memory-test @concurrent
```

### Scenario Naming Conventions

```gherkin
# ✅ GOOD: Specific, action-oriented names
Scenario: Generate LaTeX document from RDF project data
Scenario: Validate SHACL constraints on malformed input graph
Scenario: Detect semantic drift in CI/CD pipeline integration
Scenario: Inject code template into existing source file

# ❌ BAD: Vague or implementation-focused names  
Scenario: Test generation functionality
Scenario: Check validation
Scenario: Happy path scenario
Scenario: Method returns correct value
```

## Step Definition Guidelines

### Step Definition Patterns

#### Given Steps (Setup)

```javascript
// File system setup
Given('a KGEN project directory named {string}', (projectName) => {
  testContext.projectDir = setupTestProject(projectName)
})

Given('a knowledge graph file {string} containing {string}', (filename, contentDescription) => {
  const rdfContent = createRDFContent(contentDescription)
  const filepath = join(testContext.projectDir, filename)
  writeFileSync(filepath, rdfContent, 'utf8')
  testContext.graphFile = filepath
})

Given('SHACL shapes requiring {string} property', (propertyName) => {
  const shapesContent = createSHACLShapes(propertyName)
  const shapesFile = join(testContext.projectDir, 'shapes.ttl')
  writeFileSync(shapesFile, shapesContent, 'utf8')
  testContext.shapesFile = shapesFile
})
```

#### When Steps (Actions)

```javascript
// Command execution
When('I run {string}', async (command) => {
  try {
    const result = await execAsync(command, { cwd: testContext.projectDir })
    testContext.commandResult = result
    testContext.exitCode = 0
  } catch (error) {
    testContext.commandResult = error
    testContext.exitCode = error.code
  }
})

When('I generate artifact {string} from template {string}', async (artifactName, templateName) => {
  const command = `kgen artifact generate --template ${templateName} --output ${artifactName}`
  await executeKGENCommand(command)
})

When('I modify the knowledge graph by adding {string}', (additionalTriples) => {
  appendToFile(testContext.graphFile, '\n' + additionalTriples)
})
```

#### Then Steps (Assertions)

```javascript
// Verification patterns
Then('the command should exit with code {int}', (expectedCode) => {
  expect(testContext.exitCode).toBe(expectedCode)
})

Then('the output should contain {string}', (expectedText) => {
  expect(testContext.commandResult.stdout).toContain(expectedText)
})

Then('the generated artifact must have SHA256 hash {string}', (expectedHash) => {
  const actualHash = calculateSHA256(testContext.generatedFile)
  expect(actualHash).toBe(expectedHash)
})

Then('the JSON output must conform to schema {string}', (schemaName) => {
  const jsonData = JSON.parse(testContext.commandResult.stdout)
  const schema = loadJSONSchema(schemaName)
  const valid = ajv.validate(schema, jsonData)
  expect(valid).toBe(true)
})
```

### Context Management

```javascript
// Shared test context pattern
class TestContext {
  constructor() {
    this.projectDir = null
    this.tempFiles = []
    this.generatedArtifacts = []
    this.commandResults = []
  }
  
  cleanup() {
    // Clean up temporary files and directories
    this.tempFiles.forEach(file => {
      if (existsSync(file)) unlinkSync(file)
    })
    
    if (this.projectDir && existsSync(this.projectDir)) {
      rmSync(this.projectDir, { recursive: true })
    }
  }
  
  recordArtifact(filepath) {
    this.generatedArtifacts.push(filepath)
    this.tempFiles.push(filepath)
  }
}

// Usage in step definitions
let testContext = new TestContext()

// Cleanup after each scenario
afterEach(() => {
  testContext.cleanup()
  testContext = new TestContext()
})
```

### Error Handling

```javascript
// Robust command execution
async function executeKGENCommand(command, options = {}) {
  const fullCommand = `cd ${testContext.projectDir} && kgen ${command}`
  
  try {
    const result = await execAsync(fullCommand, {
      encoding: 'utf8',
      timeout: options.timeout || 30000,
      ...options
    })
    
    return {
      stdout: result.stdout,
      stderr: result.stderr,
      exitCode: 0
    }
  } catch (error) {
    // Capture both success and failure scenarios
    return {
      stdout: error.stdout || '',
      stderr: error.stderr || '',
      exitCode: error.code || 1,
      error: error.message
    }
  }
}
```

## Data Management

### Test Data Organization

```
tests/
├── test-data/                    # Static test fixtures
│   ├── graphs/                  # Sample RDF graphs
│   │   ├── valid-project.ttl
│   │   ├── invalid-project.ttl
│   │   └── complex-project.ttl
│   ├── shapes/                  # SHACL shape definitions
│   │   ├── project-shapes.ttl
│   │   └── compliance-shapes.ttl
│   ├── templates/               # Test templates
│   │   ├── basic-readme.njk
│   │   └── api-docs.njk
│   └── expected-outputs/        # Expected generation results
│       ├── readme-expected.md
│       └── api-spec-expected.json
├── fixtures/                    # Dynamic test data generators
│   ├── graph-builder.js
│   ├── template-builder.js
│   └── project-builder.js
└── helpers/                     # Test utilities
    ├── file-operations.js
    ├── command-execution.js
    └── validation-helpers.js
```

### Dynamic Test Data Generation

```javascript
// Graph builder for test scenarios
class RDFGraphBuilder {
  constructor() {
    this.prefixes = new Map([
      ['dct', 'http://purl.org/dc/terms/'],
      ['kgen', 'http://kgen.dev/ontology#'],
      ['foaf', 'http://xmlns.com/foaf/0.1/']
    ])
    this.triples = []
  }
  
  addProject(id, title, description) {
    this.triples.push(`<project:${id}> a kgen:Project ;`)
    this.triples.push(`  dct:title "${title}" ;`)
    this.triples.push(`  dct:description "${description}" .`)
    return this
  }
  
  addPerson(id, name, email) {
    this.triples.push(`<person:${id}> a foaf:Person ;`)
    this.triples.push(`  foaf:name "${name}" ;`)
    this.triples.push(`  foaf:mbox <mailto:${email}> .`)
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
Given('a knowledge graph with project {string} and maintainer {string}', 
  (projectName, maintainerEmail) => {
    const graph = new RDFGraphBuilder()
      .addProject('main', projectName, 'Test project for BDD scenarios')
      .addPerson('maintainer', 'Test Maintainer', maintainerEmail)
      .build()
      
    const graphFile = join(testContext.projectDir, 'knowledge/project.ttl')
    writeFileSync(graphFile, graph, 'utf8')
    testContext.graphFile = graphFile
})
```

## Performance Considerations

### Efficient Test Execution

```javascript
// Parallel scenario execution configuration
export default defineConfig({
  test: {
    // Enable parallel execution
    threads: true,
    maxThreads: 4,
    minThreads: 2,
    
    // Optimize for BDD scenarios
    testTimeout: 30000,
    setupFiles: ['./tests/setup.ts'],
    
    // Isolate test environments
    isolate: true,
    
    // Pool configuration for stability
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: false,
        isolate: true
      }
    }
  }
})
```

### Resource Management

```javascript
// Efficient cleanup patterns
class ResourceManager {
  constructor() {
    this.resources = new Set()
  }
  
  createTempDir(prefix = 'kgen-test') {
    const dir = mkdtempSync(join(tmpdir(), prefix))
    this.resources.add(dir)
    return dir
  }
  
  createTempFile(content, extension = '.tmp') {
    const file = join(this.createTempDir(), `test-${Date.now()}${extension}`)
    writeFileSync(file, content, 'utf8')
    return file
  }
  
  cleanup() {
    for (const resource of this.resources) {
      try {
        if (existsSync(resource)) {
          const stat = statSync(resource)
          if (stat.isDirectory()) {
            rmSync(resource, { recursive: true, force: true })
          } else {
            unlinkSync(resource)
          }
        }
      } catch (error) {
        console.warn(`Failed to cleanup resource ${resource}:`, error.message)
      }
    }
    this.resources.clear()
  }
}

// Global resource management
const resourceManager = new ResourceManager()

afterEach(() => {
  resourceManager.cleanup()
})
```

### Caching and Reuse

```javascript
// Cache expensive operations
const testDataCache = new Map()

function getCachedRDFGraph(graphType) {
  if (!testDataCache.has(graphType)) {
    const graph = generateRDFGraph(graphType)
    testDataCache.set(graphType, graph)
  }
  return testDataCache.get(graphType)
}

// Reuse compiled templates
const templateCache = new Map()

function getCachedTemplate(templateName) {
  if (!templateCache.has(templateName)) {
    const template = loadAndCompileTemplate(templateName)
    templateCache.set(templateName, template)
  }
  return templateCache.get(templateName)
}
```

## Continuous Integration Integration

### GitHub Actions Configuration

```yaml
name: BDD Test Suite
on: [push, pull_request]

jobs:
  bdd-tests:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
        node-version: [18, 20]
        
    steps:
      - name: Checkout
        uses: actions/checkout@v4
        
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: ${{ matrix.node-version }}
          cache: 'pnpm'
          
      - name: Install dependencies
        run: pnpm install --frozen-lockfile
        
      - name: Run BDD critical scenarios
        run: pnpm test:cucumber -- --grep="@critical"
        
      - name: Run full BDD suite
        run: pnpm test:cucumber
        
      - name: Generate coverage report
        run: pnpm test:cucumber:coverage
        
      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./coverage/cucumber-lcov.info
          flags: bdd-tests
```

### Quality Gates

```bash
#!/bin/bash
# scripts/quality-gate.sh

echo "Running KGEN BDD Quality Gate..."

# Critical scenarios must pass
echo "Checking critical scenarios..."
pnpm test:cucumber -- --grep="@critical" || {
  echo "❌ Critical BDD scenarios failed"
  exit 1
}

# Core functionality coverage
echo "Checking core functionality coverage..."
pnpm test:cucumber -- --grep="@core" --coverage || {
  echo "❌ Core BDD scenarios failed"
  exit 1
}

# Performance benchmarks
echo "Running performance scenarios..."
pnpm test:cucumber -- --grep="@performance" --timeout=60000 || {
  echo "❌ Performance BDD scenarios failed"
  exit 1
}

# Integration tests
echo "Running integration scenarios..."
pnpm test:cucumber -- --grep="@integration" || {
  echo "❌ Integration BDD scenarios failed"
  exit 1
}

echo "✅ All BDD quality gates passed"
```

## Troubleshooting Guide

### Common Issues and Solutions

#### Scenario Timeouts

```gherkin
# Problem: Long-running scenarios timeout
Scenario: Generate large documentation set
  When I process 1000 RDF files
  Then all documentation should be generated

# Solution: Break into smaller scenarios or increase timeout
@slow @timeout-extended
Scenario: Generate documentation batch 1-100
  When I process RDF files 1 to 100
  Then documentation batch 1 should be generated
```

#### Flaky Assertions

```javascript
// Problem: File system race conditions
Then('the file should be created', () => {
  expect(existsSync(testContext.outputFile)).toBe(true)
})

// Solution: Add retry logic
Then('the file should be created', async () => {
  await waitForCondition(
    () => existsSync(testContext.outputFile),
    { timeout: 5000, interval: 100 }
  )
  expect(existsSync(testContext.outputFile)).toBe(true)
})

async function waitForCondition(condition, options = {}) {
  const { timeout = 5000, interval = 100 } = options
  const start = Date.now()
  
  while (Date.now() - start < timeout) {
    if (condition()) return true
    await new Promise(resolve => setTimeout(resolve, interval))
  }
  
  throw new Error(`Condition not met within ${timeout}ms`)
}
```

#### Memory Leaks

```javascript
// Problem: Test contexts not cleaned up properly
let testContext = {}

// Solution: Explicit cleanup with memory monitoring
class TestContext {
  constructor() {
    this.cleanup = this.cleanup.bind(this)
    process.on('exit', this.cleanup)
  }
  
  cleanup() {
    // Explicit cleanup logic
    this.largeDataStructures = null
    this.fileStreams?.forEach(stream => stream.destroy())
    this.childProcesses?.forEach(proc => proc.kill())
  }
}
```

## Migration from Legacy Tests

### Converting Unit Tests to BDD

```javascript
// Legacy unit test
describe('KGEN CLI', () => {
  it('should generate artifact', () => {
    const result = generateArtifact('template.njk', 'data.ttl')
    expect(result).toBeDefined()
    expect(result.success).toBe(true)
  })
})

// Converted BDD scenario
Feature: KGEN CLI Artifact Generation
  Scenario: Generate artifact from template and data
    Given a template file "template.njk"
    And knowledge graph data "data.ttl"
    When I run "kgen artifact generate --template template.njk --data data.ttl"
    Then the command should exit with code 0
    And an artifact file should be created
    And the artifact should contain rendered content
```

### Incremental Adoption Strategy

1. **Start with critical paths**: Convert the most important user journeys first
2. **Parallel development**: Run both unit tests and BDD scenarios during transition
3. **Feature-by-feature**: Convert one feature at a time to maintain stability
4. **Documentation-driven**: Use BDD scenarios to document new features
5. **Team training**: Ensure all developers understand Gherkin syntax and BDD principles

This comprehensive guide establishes the foundation for consistent, reliable, and maintainable BDD testing in KGEN. Follow these practices to ensure your scenarios provide genuine value and maintain the high quality standards expected in the KGEN ecosystem.