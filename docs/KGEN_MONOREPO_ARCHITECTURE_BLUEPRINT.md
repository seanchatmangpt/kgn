# KGEN Monorepo Architecture Blueprint
## Agent #2 - System Architect

### Executive Summary

This document defines the unified monorepo architecture for KGEN (Knowledge Graph Enhanced Code Generation) that follows modern JavaScript monorepo patterns with zero-downtime migration strategy. The architecture enforces the @kgen/ namespace convention, co-locates tests with packages, and establishes consistent workspace patterns.

## Current State Analysis

### Structure Assessment
```
kgen/
├── packages/               # ✅ Core packages structure good
│   ├── kgen-cli/          # ✅ Already using @kgen/cli namespace
│   ├── kgen-core/         # ✅ Core functionality isolated
│   ├── kgen-rules/        # ✅ Rules engine separated
│   └── kgen-templates/    # ✅ Template engine isolated
├── tests/                 # ❌ Centralized tests need distribution
├── examples/              # ❌ Not configured as workspace packages
├── docs/                  # ✅ Documentation centralized appropriately
└── ontologies/           # ✅ Shared ontologies at root
```

### Critical Issues Identified
1. **Test Distribution**: 127 test files centralized instead of co-located
2. **Workspace Configuration**: Examples not treated as packages
3. **TypeScript Remnants**: Mixed JS/TS files causing import failures
4. **Script Inconsistency**: Non-standard script naming across packages
5. **Dependency Management**: Mixed workspace:* and direct dependencies

## Target Architecture

### 1. Unified Directory Structure

```
kgen/                                    # Root workspace
├── packages/                           # Core functionality packages
│   ├── kgen-cli/                      # CLI interface package
│   │   ├── src/                       # Source code
│   │   ├── tests/                     # Package-specific tests
│   │   │   ├── unit/                  # Unit tests
│   │   │   ├── integration/           # Integration tests
│   │   │   └── fixtures/              # Test fixtures
│   │   ├── bin/                       # CLI executables
│   │   ├── package.json               # Package configuration
│   │   └── vitest.config.js          # Package test config
│   ├── kgen-core/                     # Core engine package
│   │   ├── src/                       # RDF, CAS, validation logic
│   │   ├── tests/                     # Core-specific tests
│   │   │   ├── unit/
│   │   │   ├── integration/
│   │   │   └── fixtures/
│   │   ├── package.json
│   │   └── vitest.config.js
│   ├── kgen-rules/                    # Rules engine package
│   │   ├── src/                       # N3.js rule packs
│   │   ├── tests/
│   │   ├── package.json
│   │   └── vitest.config.js
│   ├── kgen-templates/                # Template system package
│   │   ├── src/                       # Template engine
│   │   ├── tests/
│   │   ├── templates/                 # Built-in templates
│   │   ├── package.json
│   │   └── vitest.config.js
│   └── kgen-workshop/                 # Workshop example as package
│       ├── src/                       # Workshop materials
│       ├── tests/                     # Workshop-specific tests
│       ├── materials/                 # Tutorial content
│       ├── knowledge/                 # Example knowledge graphs
│       ├── package.json
│       └── vitest.config.js
├── tests/                             # Integration tests only
│   ├── e2e/                          # End-to-end scenarios
│   ├── performance/                   # Performance benchmarks
│   ├── features/                      # BDD integration features
│   │   ├── integration/              # Cross-package scenarios
│   │   └── workflow/                 # Complete workflow tests
│   ├── step-definitions/             # Shared step definitions
│   ├── support/                      # Test utilities
│   └── worlds/                       # Test world context
├── docs/                             # Project documentation
│   ├── architecture/                 # Architecture decisions
│   ├── api/                          # API documentation
│   └── guides/                       # Development guides
├── ontologies/                       # Shared ontologies
│   ├── core/                         # Core ontologies
│   ├── shacl/                        # SHACL shapes
│   └── examples/                     # Example ontologies
├── tools/                            # Development tooling
│   ├── scripts/                      # Build and dev scripts
│   └── configs/                      # Shared configurations
└── .github/                          # GitHub workflows and templates
```

### 2. Package Namespace Strategy

All packages follow the `@kgen/` scoped naming convention:

| Package | Namespace | Purpose |
|---------|-----------|---------|
| kgen-cli | @kgen/cli | Command-line interface |
| kgen-core | @kgen/core | Core engine functionality |
| kgen-rules | @kgen/rules | Rules engine and compliance |
| kgen-templates | @kgen/templates | Template system |
| kgen-workshop | @kgen/workshop | Workshop and examples |

### 3. Workspace Configuration

#### Root `pnpm-workspace.yaml`
```yaml
packages:
  - 'packages/*'                       # All core packages
  - 'examples/*'                       # Example packages (workshop)

catalog:
  # Core dependencies
  vitest: ^1.2.0
  '@amiceli/vitest-cucumber': ^4.1.1
  eslint: ^8.56.0
  n3: ^1.17.2
  citty: ^0.1.5
  consola: ^3.2.3
  fs-extra: ^11.3.1

shared:
  engines:
    node: '>=18.0.0'
  packageManager: 'pnpm@8.15.1'
```

#### Root `package.json` Scripts
```json
{
  "scripts": {
    "build": "pnpm -r build",
    "test": "pnpm -r test",
    "test:unit": "pnpm -r test",
    "test:integration": "vitest --config vitest.cucumber.config.js",
    "test:e2e": "vitest --config tests/e2e/vitest.config.js",
    "test:all": "pnpm test:unit && pnpm test:integration && pnpm test:e2e",
    "test:watch": "pnpm -r test:watch",
    "test:cucumber": "vitest --config vitest.cucumber.config.js",
    "test:cucumber:watch": "vitest --config vitest.cucumber.config.js --watch",
    "test:cucumber:coverage": "vitest --config vitest.cucumber.config.js --coverage",
    "lint": "pnpm -r lint",
    "lint:fix": "pnpm -r lint:fix",
    "clean": "pnpm -r clean && rm -rf node_modules",
    "dev": "pnpm -r dev",
    "changeset": "changeset",
    "version-packages": "changeset version",
    "release": "pnpm build && changeset publish"
  }
}
```

### 4. Standardized Package Configuration

#### Template `package.json` for Core Packages
```json
{
  "name": "@kgen/{package-name}",
  "version": "1.0.0",
  "description": "KGEN {Package Description}",
  "type": "module",
  "main": "./src/index.js",
  "exports": {
    ".": "./src/index.js",
    "./submodule": "./src/submodule/index.js"
  },
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest --watch",
    "test:coverage": "vitest run --coverage",
    "test:cucumber": "vitest --config ../../vitest.cucumber.config.js --run",
    "lint": "eslint src/ tests/ --ext .js,.mjs",
    "lint:fix": "eslint src/ tests/ --ext .js,.mjs --fix",
    "clean": "rm -rf dist/ coverage/ .vitest/",
    "dev": "vitest --watch",
    "build": "echo 'No build step required for ES modules'"
  },
  "dependencies": {
    "@kgen/core": "workspace:*"
  },
  "devDependencies": {
    "vitest": "catalog:",
    "@vitest/coverage-v8": "catalog:",
    "eslint": "catalog:",
    "@amiceli/vitest-cucumber": "catalog:"
  },
  "files": ["src/", "README.md"],
  "engines": {
    "node": ">=18.0.0"
  },
  "repository": {
    "type": "git",
    "url": "https://github.com/dfllss/kgen.git",
    "directory": "packages/{package-name}"
  },
  "publishConfig": {
    "access": "public"
  }
}
```

### 5. Test Strategy Architecture

#### Three-Tier Testing Model

1. **Unit Tests (Package Level)**
   - Location: `packages/{package}/tests/unit/`
   - Purpose: Package-specific functionality
   - Runner: Vitest (per-package config)
   - Speed: Fast (< 1s per test)

2. **Integration Tests (Package Level)**
   - Location: `packages/{package}/tests/integration/`
   - Purpose: Cross-module functionality within package
   - Runner: Vitest (per-package config)
   - Speed: Medium (1-5s per test)

3. **E2E Tests (Root Level)**
   - Location: `tests/e2e/`
   - Purpose: Complete workflow validation
   - Runner: Vitest-Cucumber (root config)
   - Speed: Slow (5-30s per test)

#### BDD Testing Architecture

```javascript
// Root vitest.cucumber.config.js
import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/cucumber-setup.js'],
    include: [
      'tests/**/*.feature.js',
      'tests/**/*.spec.js',
      'packages/**/tests/**/*.feature.js'
    ],
    testTimeout: 30000,
    hookTimeout: 10000
  },
  resolve: {
    alias: {
      '@kgen/core': resolve(process.cwd(), 'packages/kgen-core/src'),
      '@kgen/cli': resolve(process.cwd(), 'packages/kgen-cli/src'),
      '@kgen/rules': resolve(process.cwd(), 'packages/kgen-rules/src'),
      '@kgen/templates': resolve(process.cwd(), 'packages/kgen-templates/src'),
      '@kgen/workshop': resolve(process.cwd(), 'packages/kgen-workshop/src')
    }
  }
})
```

### 6. Migration Plan

#### Phase 1: Structure Preparation (Zero Downtime)
1. **Create new package directories** with tests subdirectories
2. **Update workspace configuration** to include new structure
3. **Standardize package.json files** using template
4. **Fix TypeScript remnants** and import issues

#### Phase 2: Test Migration (Package by Package)
1. **Migrate CLI tests** from `tests/` to `packages/kgen-cli/tests/`
2. **Migrate Core tests** from `tests/` to `packages/kgen-core/tests/`
3. **Migrate Rules tests** from `tests/` to `packages/kgen-rules/tests/`
4. **Migrate Template tests** from `tests/` to `packages/kgen-templates/tests/`
5. **Keep integration tests** in root `tests/` directory

#### Phase 3: Examples Configuration
1. **Convert workshop to package** at `packages/kgen-workshop/`
2. **Update examples structure** for workspace compatibility
3. **Add example-specific tests** and configurations

#### Phase 4: Verification and Optimization
1. **Run full test suite** to ensure no regressions
2. **Optimize test performance** with parallel execution
3. **Update CI/CD pipelines** for new structure
4. **Update documentation** and developer guides

### 7. Test File Mapping Strategy

Current test files need redistribution based on functionality:

#### CLI Package Tests
- `tests/features/cli/` → `packages/kgen-cli/tests/features/`
- `tests/cucumber/steps/cli-*.js` → `packages/kgen-cli/tests/step-definitions/`
- `tests/step-definitions/drift-detection.js` → `packages/kgen-cli/tests/step-definitions/`

#### Core Package Tests
- `tests/features/core/` → `packages/kgen-core/tests/features/`
- `tests/step-definitions/artifact-generation.js` → `packages/kgen-core/tests/step-definitions/`
- `tests/step-definitions/validation.js` → `packages/kgen-core/tests/step-definitions/`
- `tests/step-definitions/provenance.js` → `packages/kgen-core/tests/step-definitions/`

#### Rules Package Tests
- `tests/features/rules/` → `packages/kgen-rules/tests/features/`

#### Templates Package Tests
- `tests/features/templates/` → `packages/kgen-templates/tests/features/`
- `tests/step-definitions/frontmatter.js` → `packages/kgen-templates/tests/step-definitions/`

#### Integration Tests (Remain at Root)
- `tests/features/integration/` → Keep in `tests/e2e/`
- `tests/features/performance/` → Keep in `tests/performance/`
- `tests/support/` → Keep as shared utilities
- `tests/worlds/` → Keep as shared test context

### 8. Dependency Management Strategy

#### Internal Dependencies
All internal package references must use `workspace:*` protocol:

```json
{
  "dependencies": {
    "@kgen/core": "workspace:*",
    "@kgen/rules": "workspace:*"
  }
}
```

#### External Dependencies
Use pnpm catalog for shared dependencies:

```json
{
  "devDependencies": {
    "vitest": "catalog:",
    "eslint": "catalog:",
    "@amiceli/vitest-cucumber": "catalog:"
  }
}
```

### 9. Development Workflow Integration

#### Local Development
```bash
# Install all dependencies
pnpm install

# Run all tests
pnpm test:all

# Run tests in watch mode
pnpm test:watch

# Lint all packages
pnpm lint

# Clean all packages
pnpm clean
```

#### Package-Specific Development
```bash
# Work on CLI package
cd packages/kgen-cli
pnpm test:watch

# Work on Core package
cd packages/kgen-core
pnpm test:cucumber
```

### 10. CI/CD Pipeline Architecture

#### GitHub Actions Workflow
```yaml
name: KGEN Monorepo CI
on: [push, pull_request]

jobs:
  test-packages:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        package: [kgen-cli, kgen-core, kgen-rules, kgen-templates, kgen-workshop]
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - run: pnpm install
      - run: pnpm --filter @kgen/${{ matrix.package }} test
      - run: pnpm --filter @kgen/${{ matrix.package }} lint

  test-integration:
    runs-on: ubuntu-latest
    needs: test-packages
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v2
      - run: pnpm install
      - run: pnpm test:integration
      - run: pnpm test:e2e
```

### 11. Benefits of This Architecture

#### Development Benefits
- **Co-located Tests**: Tests live with the code they test
- **Independent Development**: Each package can be developed independently
- **Consistent Tooling**: Standardized scripts and configurations
- **Zero Downtime Migration**: Gradual migration without breaking changes

#### Maintenance Benefits
- **Clear Boundaries**: Package responsibilities are well-defined
- **Scalable Structure**: Easy to add new packages
- **Dependency Management**: Clear dependency graph with workspace protocol
- **Testing Strategy**: Three-tier testing provides appropriate coverage

#### Performance Benefits
- **Parallel Testing**: Package tests can run in parallel
- **Selective Testing**: Can test only changed packages
- **Faster CI/CD**: Matrix builds for package isolation
- **Better Caching**: Package-level caching strategies

### 12. Risk Mitigation

#### Migration Risks
- **Breaking Changes**: Maintain backward compatibility during migration
- **Test Coverage Loss**: Verify test coverage before and after migration
- **Import Resolution**: Update all import paths systematically
- **Dependency Conflicts**: Use workspace protocol to prevent version conflicts

#### Mitigation Strategies
1. **Automated Migration Scripts**: Create scripts for systematic file movement
2. **Test Verification**: Run full test suite after each migration phase
3. **Rollback Plan**: Maintain ability to rollback any phase
4. **Documentation Updates**: Keep documentation current throughout migration

## Implementation Timeline

| Phase | Duration | Deliverables |
|-------|----------|-------------|
| Phase 1 | 1 day | Structure preparation, package.json standardization |
| Phase 2 | 2 days | Test migration, import path updates |
| Phase 3 | 1 day | Examples configuration, workshop package |
| Phase 4 | 1 day | Verification, optimization, documentation |

## Success Criteria

### Technical Metrics
- ✅ All tests passing (0 failed test suites)
- ✅ Build time < 30 seconds
- ✅ Test execution time < 2 minutes
- ✅ Lint errors = 0
- ✅ All packages using @kgen/ namespace
- ✅ All internal dependencies using workspace:*

### Process Metrics
- ✅ Developer onboarding time < 30 minutes
- ✅ Package development cycle < 2 hours
- ✅ CI/CD pipeline success rate > 98%
- ✅ Zero breaking changes during migration

This architectural blueprint provides a comprehensive roadmap for unifying the KGEN monorepo with modern JavaScript patterns, ensuring maintainability, scalability, and developer productivity while maintaining the deterministic code generation capabilities that are core to the KGEN philosophy.