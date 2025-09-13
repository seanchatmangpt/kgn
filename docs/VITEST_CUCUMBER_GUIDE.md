# KGEN Vitest-Cucumber Testing Guide

## Overview

KGEN uses **vitest-cucumber** as the primary testing framework for behavior-driven development (BDD). This guide provides comprehensive documentation for writing, running, and maintaining Gherkin scenarios and step definitions in the KGEN monorepo.

## Table of Contents

1. [Why BDD with Vitest-Cucumber](#why-bdd-with-vitest-cucumber)
2. [Project Structure](#project-structure)
3. [Configuration](#configuration)
4. [Writing Features](#writing-features)
5. [Step Definitions](#step-definitions)
6. [Running Tests](#running-tests)
7. [Best Practices](#best-practices)
8. [Examples](#examples)
9. [Troubleshooting](#troubleshooting)

## Why BDD with Vitest-Cucumber

### Benefits for KGEN Development

1. **Verifiable Requirements**: Gherkin scenarios serve as living documentation of system behavior
2. **Ontology-Driven Verification**: Test scenarios can verify RDF/SHACL constraints and semantic requirements
3. **Deterministic Artifact Testing**: BDD scenarios validate byte-identical output across environments
4. **Stakeholder Communication**: Non-technical stakeholders can read and understand test scenarios
5. **Truth Protocol Compliance**: Scenarios provide externally verifiable evidence of system behavior

### Integration with KGEN Architecture

- **Semantic Validation**: Test SHACL shape compliance through Gherkin scenarios
- **Artifact Generation**: Verify deterministic template rendering with Given/When/Then steps
- **CLI Testing**: Validate command-line interface behavior with realistic user scenarios
- **Provenance Verification**: Test attestation and audit trail generation

## Project Structure

```
kgen/
├── tests/
│   ├── features/                    # Main BDD test directory
│   │   ├── core/                   # Core engine features
│   │   │   ├── artifact-generation.feature
│   │   │   ├── artifact-generation.steps.js
│   │   │   ├── provenance-attestation.feature
│   │   │   └── provenance-attestation.steps.js
│   │   ├── cli/                    # CLI command features
│   │   │   ├── kgen-cli-commands.feature
│   │   │   ├── kgen-cli-commands.steps.js
│   │   │   ├── drift-detection.feature
│   │   │   └── drift-detection.steps.js
│   │   ├── templates/              # Template engine features
│   │   │   ├── template-engine.feature
│   │   │   └── template-engine.steps.js
│   │   ├── rules/                  # Rules engine features
│   │   │   ├── compliance-engine.feature
│   │   │   └── compliance-engine.steps.js
│   │   ├── integration/            # End-to-end workflows
│   │   │   ├── end-to-end-workflows.feature
│   │   │   └── end-to-end-workflows.steps.js
│   │   └── performance/            # Performance testing
│   │       ├── kgen-performance-benchmarks.feature
│   │       └── kgen-performance-benchmarks.steps.js
│   ├── setup.ts                   # Global test setup
│   └── test-data/                 # Test fixtures and data
├── packages/                      # Package-specific tests
│   └── kgen-*/tests/features/     # Package-level BDD tests
├── vitest.config.js              # Main Vitest config (unit tests)
├── vitest.cucumber.config.js     # Cucumber-specific config
└── package.json                  # Test scripts
```

## Configuration

### Main Vitest Config (`vitest.config.js`)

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
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        'coverage/',
        '**/*.d.ts',
        '**/*.config.{js,ts}',
        '**/tests/**',
        '**/examples/**'
      ]
    }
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

### Cucumber-Specific Config (`vitest.cucumber.config.js`)

```javascript
import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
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
    testTimeout: 30000,
    hookTimeout: 10000,
    reporter: ['verbose', 'json'],
    outputFile: {
      json: './coverage/cucumber-results.json'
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
  define: {
    'process.env.KGEN_TEST_MODE': '"cucumber"',
    'process.env.KGEN_TEST_DATA_DIR': `"${resolve(process.cwd(), 'tests/test-data')}"`
  }
})
```

## Writing Features

### Feature File Structure

Every `.feature` file should follow this structure:

```gherkin
Feature: Feature Name
  As a [role]
  I need [goal/desire]  
  So that [benefit/value]

  Background:
    Given [common setup steps]
    And [additional setup]

  Scenario: Basic scenario description
    Given [initial context]
    When [action occurs]  
    Then [expected outcome]
    And [additional verification]

  Scenario Outline: Parameterized scenario description
    Given [parameterized context with <parameter>]
    When [action with <parameter>]
    Then [expected outcome with <parameter>]
    
    Examples:
      | parameter | expected_value |
      | value1    | result1       |
      | value2    | result2       |
```

### KGEN-Specific Gherkin Patterns

#### Artifact Generation Testing

```gherkin
Feature: Deterministic Artifact Generation
  As a KGEN user
  I need generated artifacts to be byte-identical across environments
  So that I can trust the reproducibility of the generation process

  Scenario: Multiple generation runs produce identical outputs
    Given a knowledge graph file "project-data.ttl"
    And a template file "code/component.njk"
    When I run kgen artifact generate twice with identical parameters
    Then both generated artifacts must have identical SHA256 hashes
    And the generation metadata must be identical
```

#### SHACL Validation Testing

```gherkin
Feature: SHACL Validation Engine
  As a KGEN developer  
  I need to validate RDF data against SHACL shapes
  So that I can ensure data quality and business rule compliance

  Scenario: Valid data passes SHACL validation
    Given a knowledge graph with valid project metadata
    And SHACL shapes requiring dct:title and dct:description
    When I run kgen validate graph with SHACL validation
    Then the validation must pass
    And no SHACL violations should be reported
```

#### CLI Command Testing

```gherkin
Feature: KGEN CLI Commands
  As a KGEN user
  I need reliable command-line interface operations
  So that I can integrate KGEN into automated workflows

  Scenario: Generate command with valid parameters
    Given a project directory with kgen.config.js
    And knowledge graph data in knowledge/project.ttl
    When I run "kgen artifact generate --template docs/readme --output README.md"
    Then the command should exit with code 0
    And a README.md file should be created
    And the file should contain rendered template content
```

### Tags for Test Organization

Use tags to organize and filter test scenarios:

```gherkin
@core @artifact-generation @deterministic
Scenario: Byte-identical generation across platforms

@cli @integration @drift-detection  
Scenario: Semantic drift detection in CI/CD

@performance @load-testing @benchmark
Scenario: High-volume artifact generation performance

@compliance @hipaa @gdpr
Scenario: Compliance rule validation
```

## Step Definitions

### Basic Step Definition Structure

```javascript
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { execSync } from 'child_process'
import { readFileSync, writeFileSync } from 'fs'
import { resolve } from 'path'

const feature = await loadFeature('./tests/features/core/artifact-generation.feature')

describeFeature(feature, ({ Scenario, Background, Given, When, Then, And, But }) => {
  
  // Shared context across steps
  let testContext = {}
  
  Background(({ Given, And }) => {
    Given('a clean KGEN project directory named {string}', (projectName) => {
      testContext.projectDir = resolve(process.env.KGEN_TEST_DATA_DIR, projectName)
      // Setup project directory
      setupTestProject(testContext.projectDir)
    })
    
    And('the directory contains a {string} file', (filename) => {
      const filepath = resolve(testContext.projectDir, filename)
      testContext.configFile = filepath
      expect(existsSync(filepath)).toBe(true)
    })
  })
  
  Scenario('Deterministic artifact generation', ({ Given, When, Then, And }) => {
    
    Given('the template {string} exists', (templatePath) => {
      const fullPath = resolve(testContext.projectDir, templatePath)
      testContext.templatePath = fullPath
      expect(existsSync(fullPath)).toBe(true)
    })
    
    When('I run the KGEN command {string} and capture the output file path', (command) => {
      const fullCommand = `cd ${testContext.projectDir} && kgen ${command}`
      const result = execSync(fullCommand, { encoding: 'utf8' })
      testContext.firstOutput = result
      testContext.firstGeneratedFile = extractOutputPath(result)
    })
    
    And('I record the SHA256 hash of the generated artifact', () => {
      testContext.firstHash = calculateSHA256(testContext.firstGeneratedFile)
    })
    
    And('I run the KGEN command {string} a second time', (command) => {
      const fullCommand = `cd ${testContext.projectDir} && kgen ${command}`  
      const result = execSync(fullCommand, { encoding: 'utf8' })
      testContext.secondOutput = result
      testContext.secondGeneratedFile = extractOutputPath(result)
    })
    
    And('I record the SHA256 hash of the second generated artifact', () => {
      testContext.secondHash = calculateSHA256(testContext.secondGeneratedFile)
    })
    
    Then('the first hash must be identical to the second hash', () => {
      expect(testContext.firstHash).toBe(testContext.secondHash)
      expect(testContext.firstHash).toMatch(/^[a-f0-9]{64}$/) // Valid SHA256
    })
  })
})

// Helper functions
function setupTestProject(projectDir) {
  // Implementation for setting up test project
}

function calculateSHA256(filepath) {
  // Implementation for SHA256 calculation
}

function extractOutputPath(commandOutput) {
  // Implementation for extracting file path from command output
}
```

### Advanced Step Definition Patterns

#### File System Operations

```javascript
Given('a knowledge graph file {string}', (filename) => {
  const filepath = resolve(testContext.projectDir, filename)
  testContext.graphFile = filepath
  
  // Create sample RDF data
  const rdfContent = `
    @prefix dct: <http://purl.org/dc/terms/> .
    @prefix kgen: <http://kgen.dev/ontology#> .
    
    <project:main> a kgen:Project ;
      dct:title "Test Project" ;
      dct:description "A test project for BDD scenarios" .
  `
  
  writeFileSync(filepath, rdfContent, 'utf8')
  expect(existsSync(filepath)).toBe(true)
})

When('I modify the knowledge graph by adding {string}', (additionalTriples) => {
  const currentContent = readFileSync(testContext.graphFile, 'utf8')
  const newContent = currentContent + '\n' + additionalTriples
  writeFileSync(testContext.graphFile, newContent, 'utf8')
})

Then('the generated artifact file must not be empty', () => {
  const stats = statSync(testContext.generatedFile)
  expect(stats.size).toBeGreaterThan(0)
})
```

#### CLI Command Execution

```javascript
When('I run {string}', (command) => {
  try {
    const result = execSync(command, {
      cwd: testContext.projectDir,
      encoding: 'utf8',
      stdio: 'pipe'
    })
    testContext.commandOutput = result
    testContext.exitCode = 0
  } catch (error) {
    testContext.commandOutput = error.stdout || error.stderr
    testContext.exitCode = error.status
  }
})

Then('the command should exit with code {int}', (expectedCode) => {
  expect(testContext.exitCode).toBe(expectedCode)
})

And('the output should contain {string}', (expectedText) => {
  expect(testContext.commandOutput).toContain(expectedText)
})
```

#### JSON Schema Validation

```javascript
Then('the JSON output must contain a {string} field', (fieldPath) => {
  const jsonOutput = JSON.parse(testContext.commandOutput)
  const fieldValue = getNestedProperty(jsonOutput, fieldPath)
  expect(fieldValue).toBeDefined()
})

And('the {string} field must match the pattern {string}', (fieldPath, pattern) => {
  const jsonOutput = JSON.parse(testContext.commandOutput)
  const fieldValue = getNestedProperty(jsonOutput, fieldPath)
  expect(fieldValue).toMatch(new RegExp(pattern))
})

function getNestedProperty(obj, path) {
  return path.split('.').reduce((current, key) => current?.[key], obj)
}
```

## Running Tests

### Essential Commands

```bash
# Run all BDD scenarios
npm run test:cucumber

# Run specific feature
npm run test:cucumber -- --testNamePattern="Feature: Artifact Generation"

# Run scenarios with specific tags
npm run test:cucumber -- --grep="@core"

# Continuous testing during development
npm run test:cucumber:watch

# Generate coverage report
npm run test:cucumber:coverage

# Run both BDD and unit tests
npm run test && npm run test:cucumber
```

### CI/CD Integration

```bash
# In GitHub Actions or CI pipeline
- name: Run BDD Tests
  run: |
    npm run test:cucumber
    npm run test:cucumber:coverage
    
- name: Verify Test Results
  run: |
    # Ensure all critical scenarios pass
    npm run test:cucumber -- --grep="@critical"
    
    # Check coverage thresholds
    npx c8 check-coverage --lines 80 --functions 80
```

### Filtering and Targeting Tests

```bash
# Run only performance tests  
npm run test:cucumber -- --grep="@performance"

# Run core functionality tests
npm run test:cucumber -- --testNamePattern="Feature: KGEN Core"

# Exclude slow integration tests
npm run test:cucumber -- --grep="@integration" --invert

# Run specific scenario by name
npm run test:cucumber -- --testNamePattern="Deterministic artifact generation"
```

## Best Practices

### Feature Writing Best Practices

1. **Use Domain Language**: Write scenarios using KGEN domain terminology
2. **Be Specific**: Avoid vague terms like "should work" or "is correct"
3. **Test Behavior, Not Implementation**: Focus on user-observable behavior
4. **Keep Scenarios Independent**: Each scenario should be runnable in isolation
5. **Use Background for Common Setup**: Reduce duplication with Background sections

### Step Definition Best Practices

1. **Stateful Context**: Use shared context objects to pass data between steps
2. **Error Handling**: Wrap CLI commands in try/catch blocks
3. **Cleanup**: Ensure test artifacts are cleaned up after scenarios
4. **Reusable Steps**: Create generic, reusable step definitions
5. **Async Operations**: Handle asynchronous operations properly

### KGEN-Specific Best Practices

1. **Verify Deterministic Output**: Always test that identical inputs produce identical outputs
2. **Test SHACL Compliance**: Include scenarios for data validation requirements  
3. **Validate Provenance**: Test attestation and audit trail generation
4. **Check File Integrity**: Verify generated files using checksums
5. **Test CLI Exit Codes**: Validate proper error codes for different failure modes

### Performance Considerations

1. **Use Test Data Fixtures**: Pre-create test data rather than generating in steps
2. **Parallel Execution**: Configure scenarios to run in parallel where possible
3. **Mock External Dependencies**: Use mocks for external services and file systems
4. **Cleanup Resources**: Properly cleanup test artifacts to prevent resource leaks

## Examples

### Complete Feature Example

```gherkin
Feature: KGEN CLI Artifact Generation
  As a software developer using KGEN
  I need to generate code artifacts from RDF knowledge graphs
  So that I can automate documentation and code generation in my projects

  Background:
    Given a KGEN project directory named "cli-test-project"
    And the project contains a kgen.config.js configuration file
    And the project contains knowledge graph data at "knowledge/api-spec.ttl"
    And the project contains a template at "templates/openapi/spec.njk"

  @core @cli @artifact-generation
  Scenario: Generate OpenAPI specification from RDF data
    Given the knowledge graph contains API endpoint definitions
    And the OpenAPI template is configured for JSON output
    When I run "kgen artifact generate --template openapi/spec --format json --output api-spec.json"
    Then the command should exit with code 0
    And an api-spec.json file should be created in the project root
    And the JSON file should be valid OpenAPI 3.0 specification
    And the specification should contain endpoints from the knowledge graph

  @deterministic @reproducibility
  Scenario: Multiple generation runs produce identical outputs
    Given the knowledge graph and template files are unchanged
    When I run "kgen artifact generate --template openapi/spec --format json" twice
    Then both generated files must have identical SHA256 hashes
    And both generation timestamps must be recorded in attestation metadata

  @validation @shacl @error-handling
  Scenario: Generation fails with invalid RDF data
    Given the knowledge graph violates SHACL shape constraints  
    When I run "kgen artifact generate --template openapi/spec --validate"
    Then the command should exit with code 2
    And the error output should contain SHACL validation failures
    And no output artifact should be created

  @provenance @attestation @audit
  Scenario: Generation creates attestation bundle
    Given the project is configured for provenance tracking
    When I run "kgen artifact generate --template openapi/spec --attest"
    Then an attestation.json file should be created alongside the artifact
    And the attestation should contain the knowledge graph hash
    And the attestation should contain the template hash
    And the attestation should contain the generated artifact hash
    And the attestation should be cryptographically signed
```

### Complete Step Definition Example

```javascript
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber'
import { expect } from 'vitest'
import { execSync } from 'child_process'
import { readFileSync, writeFileSync, existsSync, statSync, rmSync } from 'fs'
import { resolve, join } from 'path'
import { createHash } from 'crypto'

const feature = await loadFeature('./tests/features/cli/kgen-cli-commands.feature')

describeFeature(feature, ({ Background, Scenario, Given, When, Then, And }) => {
  
  let testContext = {}
  
  // Helper functions
  const setupKGENProject = (projectName) => {
    const projectDir = resolve(process.env.KGEN_TEST_DATA_DIR, projectName)
    
    // Create project structure
    execSync(`mkdir -p ${projectDir}/knowledge ${projectDir}/templates/openapi`)
    
    // Create kgen.config.js
    const configContent = `
      export default {
        inputDir: './knowledge',
        templatesDir: './templates',
        outputDir: './generated',
        attestation: {
          enabled: true,
          signer: 'test-key'
        }
      }
    `
    writeFileSync(join(projectDir, 'kgen.config.js'), configContent)
    
    return projectDir
  }
  
  const calculateHash = (filepath) => {
    const content = readFileSync(filepath)
    return createHash('sha256').update(content).digest('hex')
  }
  
  Background(({ Given, And }) => {
    Given('a KGEN project directory named {string}', (projectName) => {
      testContext.projectDir = setupKGENProject(projectName)
      testContext.projectName = projectName
    })
    
    And('the project contains a kgen.config.js configuration file', () => {
      const configPath = join(testContext.projectDir, 'kgen.config.js')
      expect(existsSync(configPath)).toBe(true)
    })
    
    And('the project contains knowledge graph data at {string}', (dataPath) => {
      const fullPath = join(testContext.projectDir, dataPath)
      
      const rdfContent = `
        @prefix api: <http://example.com/api#> .
        @prefix dct: <http://purl.org/dc/terms/> .
        @prefix kgen: <http://kgen.dev/ontology#> .
        
        <api:users> a api:Endpoint ;
          dct:title "User Management API" ;
          api:path "/api/users" ;
          api:method "GET", "POST" ;
          api:description "CRUD operations for user entities" .
          
        <api:user-by-id> a api:Endpoint ;
          dct:title "User by ID" ;
          api:path "/api/users/{id}" ;
          api:method "GET", "PUT", "DELETE" ;
          api:pathParameter [
            api:name "id" ;
            api:type "integer" ;
            api:required true
          ] .
      `
      
      writeFileSync(fullPath, rdfContent, 'utf8')
      testContext.knowledgeGraphPath = fullPath
    })
    
    And('the project contains a template at {string}', (templatePath) => {
      const fullPath = join(testContext.projectDir, templatePath)
      
      const templateContent = `
        {
          "openapi": "3.0.0",
          "info": {
            "title": "{{ graph | sparql('SELECT ?title WHERE { ?endpoint dct:title ?title }') | first.title }}",
            "version": "1.0.0"
          },
          "paths": {
            {% for endpoint in graph | sparql('SELECT ?endpoint ?path ?method WHERE { ?endpoint a api:Endpoint ; api:path ?path ; api:method ?method }') %}
            "{{ endpoint.path }}": {
              "{{ endpoint.method | lower }}": {
                "operationId": "{{ endpoint.endpoint | localname }}",
                "responses": {
                  "200": {
                    "description": "Success"
                  }
                }
              }
            }{% if not loop.last %},{% endif %}
            {% endfor %}
          }
        }
      `
      
      writeFileSync(fullPath, templateContent, 'utf8')
      testContext.templatePath = fullPath
    })
  })
  
  Scenario('Generate OpenAPI specification from RDF data', ({ Given, When, Then, And }) => {
    
    Given('the knowledge graph contains API endpoint definitions', () => {
      // Verify RDF content was created properly in Background
      const content = readFileSync(testContext.knowledgeGraphPath, 'utf8')
      expect(content).toContain('api:Endpoint')
      expect(content).toContain('api:path')
    })
    
    And('the OpenAPI template is configured for JSON output', () => {
      const content = readFileSync(testContext.templatePath, 'utf8')
      expect(content).toContain('"openapi": "3.0.0"')
      expect(content).toContain('"paths"')
    })
    
    When('I run {string}', (command) => {
      try {
        const result = execSync(`cd ${testContext.projectDir} && kgen ${command}`, {
          encoding: 'utf8',
          stdio: 'pipe'
        })
        testContext.commandOutput = result
        testContext.exitCode = 0
      } catch (error) {
        testContext.commandOutput = error.stdout || error.stderr
        testContext.exitCode = error.status
        testContext.errorOutput = error.stderr
      }
    })
    
    Then('the command should exit with code {int}', (expectedCode) => {
      if (testContext.exitCode !== expectedCode) {
        console.error('Command output:', testContext.commandOutput)
        console.error('Error output:', testContext.errorOutput)
      }
      expect(testContext.exitCode).toBe(expectedCode)
    })
    
    And('an api-spec.json file should be created in the project root', () => {
      testContext.generatedFile = join(testContext.projectDir, 'api-spec.json')
      expect(existsSync(testContext.generatedFile)).toBe(true)
    })
    
    And('the JSON file should be valid OpenAPI 3.0 specification', () => {
      const content = readFileSync(testContext.generatedFile, 'utf8')
      const spec = JSON.parse(content) // Will throw if invalid JSON
      
      expect(spec.openapi).toBe('3.0.0')
      expect(spec.info).toBeDefined()
      expect(spec.paths).toBeDefined()
      expect(typeof spec.paths).toBe('object')
    })
    
    And('the specification should contain endpoints from the knowledge graph', () => {
      const content = readFileSync(testContext.generatedFile, 'utf8')
      const spec = JSON.parse(content)
      
      // Verify endpoints from RDF data are present
      expect(spec.paths['/api/users']).toBeDefined()
      expect(spec.paths['/api/users/{id}']).toBeDefined()
    })
  })
  
  Scenario('Multiple generation runs produce identical outputs', ({ Given, When, Then, And }) => {
    
    Given('the knowledge graph and template files are unchanged', () => {
      // Record initial file hashes to verify no changes
      testContext.initialGraphHash = calculateHash(testContext.knowledgeGraphPath)
      testContext.initialTemplateHash = calculateHash(testContext.templatePath)
    })
    
    When('I run {string} twice', (command) => {
      // First run
      execSync(`cd ${testContext.projectDir} && kgen ${command}`, { encoding: 'utf8' })
      const firstOutput = join(testContext.projectDir, 'api-spec.json')
      testContext.firstHash = calculateHash(firstOutput)
      testContext.firstGeneratedContent = readFileSync(firstOutput, 'utf8')
      
      // Second run  
      execSync(`cd ${testContext.projectDir} && kgen ${command}`, { encoding: 'utf8' })
      const secondOutput = join(testContext.projectDir, 'api-spec.json')
      testContext.secondHash = calculateHash(secondOutput)
      testContext.secondGeneratedContent = readFileSync(secondOutput, 'utf8')
    })
    
    Then('both generated files must have identical SHA256 hashes', () => {
      expect(testContext.firstHash).toBe(testContext.secondHash)
      expect(testContext.firstHash).toMatch(/^[a-f0-9]{64}$/) // Valid SHA256 format
    })
    
    And('both generation timestamps must be recorded in attestation metadata', () => {
      // Check for attestation files if provenance is enabled
      const attestationPath = join(testContext.projectDir, 'api-spec.json.attest.json')
      if (existsSync(attestationPath)) {
        const attestation = JSON.parse(readFileSync(attestationPath, 'utf8'))
        expect(attestation.generation).toBeDefined()
        expect(attestation.generation.timestamp).toBeDefined()
      }
    })
  })
  
  // Cleanup after each scenario
  afterEach(() => {
    if (testContext.projectDir && existsSync(testContext.projectDir)) {
      rmSync(testContext.projectDir, { recursive: true, force: true })
    }
    testContext = {}
  })
})
```

## Troubleshooting

### Common Issues

#### Feature File Not Found
```bash
Error: Feature file not found: ./tests/features/example.feature
```
**Solution**: Ensure feature files are in the correct directory and have `.feature` extension.

#### Step Definition Missing
```bash
Error: Step definition not found for "Given I have a test scenario"
```
**Solution**: Implement the missing step definition in a `.steps.js` file.

#### Timeout Issues
```bash
Error: Test timeout exceeded
```
**Solution**: Increase timeout in vitest config or optimize slow operations:
```javascript
test: {
  testTimeout: 30000,  // 30 seconds
  hookTimeout: 10000   // 10 seconds
}
```

#### Async Step Problems
```javascript
// ❌ Wrong - missing await
When('I run async command', (command) => {
  execPromise(command) // Promise not awaited
})

// ✅ Correct - properly handle async
When('I run async command', async (command) => {
  await execPromise(command)
})
```

### Debugging Tips

#### Enable Verbose Output
```bash
npm run test:cucumber -- --reporter=verbose
```

#### Debug Specific Scenarios
```bash
npm run test:cucumber -- --testNamePattern="Generate OpenAPI specification"
```

#### Check Test Data
```javascript
// Add debug logging in step definitions
console.log('Test context:', JSON.stringify(testContext, null, 2))
console.log('Generated file:', readFileSync(testContext.generatedFile, 'utf8'))
```

#### Validate JSON Output
```javascript
// Use JSON schema validation for complex JSON
import Ajv from 'ajv'
const ajv = new Ajv()

Then('the JSON should match the schema', () => {
  const schema = { /* OpenAPI schema */ }
  const data = JSON.parse(testContext.commandOutput)
  const valid = ajv.validate(schema, data)
  expect(valid).toBe(true)
})
```

## Integration with KGEN Development Workflow

### BDD-First Development Process

1. **Write Gherkin scenarios** describing the desired behavior
2. **Run scenarios** (they should fail initially)
3. **Implement step definitions** with minimal code
4. **Develop features** to make scenarios pass
5. **Refactor** while keeping scenarios green
6. **Add unit tests** for implementation details

### Continuous Integration

```yaml
# .github/workflows/test.yml
name: KGEN Test Suite
on: [push, pull_request]

jobs:
  bdd-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run test:cucumber
      - run: npm run test:cucumber:coverage
      - uses: codecov/codecov-action@v3
        with:
          files: ./coverage/lcov.info
```

### Pre-commit Hooks

```json
{
  "husky": {
    "hooks": {
      "pre-commit": "npm run test:cucumber -- --grep='@critical' && npm run test"
    }
  }
}
```

This guide provides comprehensive coverage of vitest-cucumber testing in KGEN. For additional examples and advanced patterns, refer to the test files in the `tests/features/` directory.