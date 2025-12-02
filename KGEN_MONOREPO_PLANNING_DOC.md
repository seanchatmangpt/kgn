# KGEN Monorepo Planning Document

## Executive Summary

KGEN (Knowledge Graph Enhanced Code Generation) is implemented as a pnpm-based monorepo following modern JavaScript/TypeScript best practices. This document outlines the current structure, identifies issues with the TypeScript-to-JavaScript migration, and provides a comprehensive plan for implementing proper monorepo patterns with vitest-cucumber testing.

## Current Monorepo Structure

### Package Architecture

```
kgen/
├── packages/
│   ├── kgen-cli/          # CLI interface and commands
│   ├── kgen-core/         # Core CAS system and RDF operations
│   ├── kgen-rules/        # Rules engine and compliance
│   └── kgen-templates/    # Template engine and rendering
├── examples/              # Example projects and workshops
├── tests/                 # Integration and BDD tests
├── docs/                  # Documentation and ADRs
└── ontologies/           # SHACL shapes and RDF vocabularies
```

### Workspace Configuration

**Root `package.json`:**
- Uses `"type": "module"` for ES modules
- Defines workspaces: `["packages/*"]`
- Centralized scripts for testing, building, and releasing
- Uses pnpm as package manager

**`pnpm-workspace.yaml`:**
- Defines workspace packages: `packages/*`, `examples/*`
- Centralized dependency catalog for version management
- Shared configuration for all packages

### Package Dependencies

```mermaid
graph TD
    A[kgen-cli] --> B[kgen-core]
    C[kgen-rules] --> B[kgen-core]
    D[kgen-templates] --> B[kgen-core]
    
    A --> E[citty]
    A --> F[c12]
    A --> G[consola]
    
    B --> H[n3]
    B --> I[fs-extra]
    
    C --> J[n3]
    C --> K[jsonld]
    C --> L[rdflib]
    
    D --> M[nunjucks]
    D --> N[gray-matter]
    D --> O[yaml]
```

## Current Issues Identified

### 1. TypeScript to JavaScript Migration Problems

**Issues:**
- Mixed TypeScript/JavaScript files causing import resolution failures
- Setup files still referencing `.ts` extensions
- Missing type definitions after conversion
- Vitest configuration pointing to non-existent TypeScript files

**Impact:**
- Test suite completely broken (54 failed test suites)
- Import resolution errors in setup files
- Build and development workflow disrupted

### 2. Testing Infrastructure Issues

**Current State:**
- Vitest configured for both unit tests and cucumber BDD tests
- Separate configurations: `vitest.config.js` and `vitest.cucumber.config.js`
- Mixed testing approaches across packages
- Inconsistent test file naming and organization

**Problems:**
- Setup files reference non-existent TypeScript files
- Cucumber configuration points to `.ts` setup file
- Test world and support utilities not properly converted

### 3. Monorepo Pattern Inconsistencies

**Issues:**
- Inconsistent package.json structures across packages
- Mixed dependency management (some packages use workspace:* others don't)
- Inconsistent build scripts and configurations
- No standardized testing approach across packages

## Recommended Monorepo Structure

### 1. Package Organization

```
kgen/
├── packages/
│   ├── kgen-cli/              # CLI package
│   │   ├── src/               # Source code
│   │   ├── tests/             # Package-specific tests
│   │   ├── package.json       # Package configuration
│   │   └── vitest.config.js   # Package test config
│   ├── kgen-core/             # Core functionality
│   │   ├── src/
│   │   ├── tests/
│   │   ├── package.json
│   │   └── vitest.config.js
│   ├── kgen-rules/            # Rules engine
│   │   ├── src/
│   │   ├── tests/
│   │   ├── package.json
│   │   └── vitest.config.js
│   └── kgen-templates/        # Template system
│       ├── src/
│       ├── tests/
│       ├── package.json
│       └── vitest.config.js
├── tests/                     # Integration tests
│   ├── support/              # Test utilities and mocks
│   ├── features/             # Cucumber feature files
│   ├── step-definitions/     # Step implementations
│   └── worlds/               # Test world context
├── examples/                 # Example projects
├── docs/                     # Documentation
└── tools/                    # Build and development tools
```

### 2. Standardized Package Configuration

**Template `package.json` for all packages:**
```json
{
  "name": "@kgen/package-name",
  "version": "1.0.0",
  "type": "module",
  "main": "./src/index.js",
  "exports": {
    ".": "./src/index.js",
    "./submodule": "./src/submodule/index.js"
  },
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest --watch",
    "test:cucumber": "vitest run --config ../../vitest.cucumber.config.js",
    "lint": "eslint src/ --ext .js,.mjs",
    "lint:fix": "eslint src/ --ext .js,.mjs --fix",
    "build": "echo 'No build step required for ES modules'"
  },
  "dependencies": {
    "@kgen/kgen-core": "workspace:*"
  },
  "devDependencies": {
    "vitest": "^1.2.0",
    "eslint": "^8.56.0",
    "@amiceli/vitest-cucumber": "^4.1.1"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

### 3. Testing Strategy

**Three-Tier Testing Approach:**

1. **Unit Tests** (Package Level)
   - Each package has its own `vitest.config.js`
   - Tests package-specific functionality
   - Fast execution, isolated testing

2. **Integration Tests** (Monorepo Level)
   - Located in `/tests` directory
   - Tests cross-package functionality
   - Uses shared test utilities and mocks

3. **BDD Tests** (Feature Level)
   - Cucumber feature files in `/tests/features`
   - Step definitions in `/tests/step-definitions`
   - End-to-end user scenarios

## Implementation Plan

### Phase 1: Fix TypeScript Migration Issues (Immediate)

**Priority: Critical**

1. **Complete TypeScript to JavaScript Conversion**
   ```bash
   # Convert remaining TypeScript files
   find . -name "*.ts" -not -path "./node_modules/*" -exec mv {} {}.js \;
   
   # Update all import statements
   find . -name "*.js" -exec sed -i 's/\.ts"/\.js"/g' {} \;
   find . -name "*.js" -exec sed -i "s/\.ts'/\.js'/g" {} \;
   ```

2. **Fix Setup Files**
   - Convert `tests/setup.ts` → `tests/setup.js`
   - Convert `tests/cucumber-setup.ts` → `tests/cucumber-setup.js`
   - Update vitest configurations to reference `.js` files

3. **Update Test World and Support Files**
   - Convert `tests/worlds/TestWorld.ts` → `tests/worlds/TestWorld.js`
   - Ensure all support utilities are JavaScript

### Phase 2: Standardize Package Structure (Week 1)

**Priority: High**

1. **Standardize Package Configurations**
   - Align all `package.json` files with template
   - Ensure consistent dependency management
   - Standardize build and test scripts

2. **Implement Consistent Testing**
   - Each package gets its own `vitest.config.js`
   - Standardized test file naming: `*.test.js`, `*.spec.js`
   - Consistent test utilities and mocks

3. **Update Workspace Dependencies**
   - Use `workspace:*` for internal dependencies
   - Leverage pnpm catalog for shared dependencies
   - Ensure proper dependency resolution

### Phase 3: Implement Vitest-Cucumber Integration (Week 2)

**Priority: High**

1. **Configure Cucumber Testing**
   ```javascript
   // vitest.cucumber.config.js
   import { defineConfig } from 'vitest/config'
   import { resolve } from 'path'
   
   export default defineConfig({
     test: {
       globals: true,
       environment: 'node',
       setupFiles: ['./tests/cucumber-setup.js'],
       include: [
         'tests/**/*.feature.js',
         'tests/**/*.spec.js'
       ],
       testTimeout: 30000,
       hookTimeout: 10000
     },
     resolve: {
       alias: {
         '@kgen/core': resolve(process.cwd(), 'packages/kgen-core/src'),
         '@kgen/cli': resolve(process.cwd(), 'packages/kgen-cli/src'),
         '@kgen/rules': resolve(process.cwd(), 'packages/kgen-rules/src'),
         '@kgen/templates': resolve(process.cwd(), 'packages/kgen-templates/src')
       }
     }
   })
   ```

2. **Implement Cucumber Features**
   ```javascript
   // tests/features/cli-operations.feature.spec.js
   import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber'
   
   const feature = await loadFeature('./cli-operations.feature')
   
   describeFeature(feature, ({ Scenario }) => {
     Scenario('Generate artifacts from knowledge graph', ({ Given, When, Then }) => {
       Given('I have a valid knowledge graph', () => {
         // Setup knowledge graph
       })
       
       When('I run kgen artifact generate', async () => {
         // Execute CLI command
       })
       
       Then('artifacts should be generated', () => {
         // Verify artifacts
       })
     })
   })
   ```

3. **Create Test World Integration**
   - Integrate TestWorld with cucumber scenarios
   - Implement step definitions using TestWorld
   - Ensure proper cleanup and isolation

### Phase 4: Optimize Monorepo Workflow (Week 3)

**Priority: Medium**

1. **Implement Build Pipeline**
   ```json
   // Root package.json scripts
   {
     "scripts": {
       "build": "pnpm -r build",
       "test": "pnpm -r test",
       "test:integration": "vitest --config vitest.cucumber.config.js",
       "test:all": "pnpm test && pnpm test:integration",
       "lint": "pnpm -r lint",
       "lint:fix": "pnpm -r lint:fix"
     }
   }
   ```

2. **Add Development Tools**
   - Implement watch mode for development
   - Add hot reload for CLI development
   - Create development environment setup

3. **Documentation and Examples**
   - Update README files for each package
   - Create monorepo development guide
   - Add example projects and tutorials

## Testing Strategy with Vitest-Cucumber

### 1. Feature File Organization

```
tests/
├── features/
│   ├── cli-operations.feature
│   ├── artifact-generation.feature
│   ├── validation-compliance.feature
│   └── template-rendering.feature
├── step-definitions/
│   ├── cli-steps.js
│   ├── artifact-steps.js
│   ├── validation-steps.js
│   └── template-steps.js
├── support/
│   ├── world.js
│   ├── hooks.js
│   └── fixtures/
└── worlds/
    └── TestWorld.js
```

### 2. Step Definition Pattern

```javascript
// tests/step-definitions/cli-steps.js
import { Given, When, Then } from '@amiceli/vitest-cucumber'
import { TestWorld } from '../worlds/TestWorld.js'

Given('I have a KGEN project', async () => {
  const world = TestWorld.getInstance()
  await world.createProject('test-project')
})

When('I run {string}', async (command) => {
  const world = TestWorld.getInstance()
  const result = await world.executeKgenCommand(command)
  world.setContext('lastCommandResult', result)
})

Then('the command should succeed', () => {
  const world = TestWorld.getInstance()
  const result = world.getContext('lastCommandResult')
  expect(result.exitCode).toBe(0)
})
```

### 3. Test World Integration

```javascript
// tests/worlds/TestWorld.js
export class TestWorld {
  static instance = null
  
  static getInstance() {
    if (!TestWorld.instance) {
      TestWorld.instance = new TestWorld()
    }
    return TestWorld.instance
  }
  
  async createProject(name) {
    // Implementation
  }
  
  async executeKgenCommand(command) {
    // Implementation
  }
  
  setContext(key, value) {
    // Implementation
  }
  
  getContext(key) {
    // Implementation
  }
}
```

## Benefits of This Approach

### 1. Monorepo Advantages
- **Shared Dependencies**: Centralized version management
- **Consistent Tooling**: Unified build, test, and lint processes
- **Cross-Package Testing**: Integration tests across package boundaries
- **Simplified Development**: Single repository for all related packages

### 2. Vitest-Cucumber Benefits
- **BDD Approach**: Business-readable test scenarios
- **Integration Testing**: End-to-end user workflows
- **Maintainable Tests**: Clear separation of concerns
- **Fast Execution**: Vitest's performance advantages

### 3. JavaScript-First Benefits
- **Simplified Build**: No TypeScript compilation step
- **Faster Development**: Direct execution without transpilation
- **Better Tooling**: Native ES module support
- **Reduced Complexity**: Fewer configuration files

## Risk Mitigation

### 1. Migration Risks
- **Breaking Changes**: Gradual migration with backward compatibility
- **Test Failures**: Comprehensive test suite before migration
- **Dependency Issues**: Careful dependency management

### 2. Testing Risks
- **Test Isolation**: Proper cleanup between scenarios
- **Performance**: Optimized test execution
- **Maintenance**: Clear documentation and examples

## Success Metrics

### 1. Technical Metrics
- All tests passing (0 failed test suites)
- Build time < 30 seconds
- Test execution time < 2 minutes
- Lint errors = 0

### 2. Development Metrics
- Developer onboarding time < 1 hour
- Feature development cycle < 1 day
- Bug resolution time < 4 hours
- Documentation coverage > 90%

## Conclusion

This planning document provides a comprehensive roadmap for implementing a proper monorepo structure with vitest-cucumber testing. The phased approach ensures minimal disruption while achieving the desired architecture. The focus on JavaScript-first development simplifies the toolchain while maintaining all the benefits of modern monorepo patterns.

The implementation should prioritize fixing the immediate TypeScript migration issues, then systematically implement the standardized monorepo patterns and testing infrastructure. This will result in a robust, maintainable, and developer-friendly codebase that supports the KGEN project's goals of deterministic code generation with semantic validation.











