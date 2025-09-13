# KGEN Monorepo Implementation Guide
## Agent #2 - System Architect Implementation Instructions

### Executive Summary

This guide provides step-by-step instructions for implementing the unified KGEN monorepo architecture. The implementation follows a zero-downtime migration strategy with automated tooling to ensure consistency and reliability.

## Pre-Implementation Checklist

### Environment Requirements
- ✅ Node.js >= 18.0.0
- ✅ pnpm >= 8.15.1
- ✅ Git repository with clean working directory
- ✅ All current tests passing (recommended)

### Backup Strategy
```bash
# Create backup branch before migration
git checkout -b backup/pre-monorepo-migration
git push origin backup/pre-monorepo-migration

# Return to main branch
git checkout master
```

## Implementation Phases

### Phase 1: Structure Preparation (30 minutes)

#### Step 1.1: Run Package Standardization
```bash
# Dry run first to preview changes
node tools/standardize-packages.js --dry-run

# Apply standardization
node tools/standardize-packages.js

# Verify package.json files are updated
git status
```

#### Step 1.2: Update Workspace Configuration
The standardization script automatically updates:
- ✅ `pnpm-workspace.yaml` with catalog dependencies
- ✅ Root `package.json` with monorepo scripts
- ✅ All package `package.json` files with @kgen/ namespaces

#### Step 1.3: Install Dependencies
```bash
# Clean install with new configuration
rm -rf node_modules packages/*/node_modules
pnpm install

# Verify workspace linkage
pnpm ls --depth=0
```

### Phase 2: Test Migration (45 minutes)

#### Step 2.1: Migrate Tests by Package
```bash
# Dry run to see what will be moved
node tools/migrate-tests.js --dry-run

# Migrate CLI tests
node tools/migrate-tests.js --package=kgen-cli

# Migrate Core tests
node tools/migrate-tests.js --package=kgen-core

# Migrate Rules tests
node tools/migrate-tests.js --package=kgen-rules

# Migrate Templates tests
node tools/migrate-tests.js --package=kgen-templates

# Or migrate all at once
node tools/migrate-tests.js
```

#### Step 2.2: Update Test Configurations
```bash
# Copy template configurations to each package
cp tools/templates/package.vitest.config.js packages/kgen-cli/vitest.config.js
cp tools/templates/package.vitest.config.js packages/kgen-core/vitest.config.js
cp tools/templates/package.vitest.config.js packages/kgen-rules/vitest.config.js
cp tools/templates/package.vitest.config.js packages/kgen-templates/vitest.config.js

# Update root cucumber config
cp tools/templates/root.vitest.cucumber.config.js vitest.cucumber.config.js
```

#### Step 2.3: Fix Import Paths
The migration script automatically updates import paths, but manual verification is recommended:

```bash
# Check for any remaining TypeScript references
rg "\.ts[\"']" packages/ --type js

# Fix any remaining import issues manually
# Common patterns to replace:
# - "../../../tests/support" → "@test-utils"
# - "../../packages/kgen-core" → "@kgen/core"
```

### Phase 3: Examples Configuration (15 minutes)

#### Step 3.1: Convert Workshop to Package
```bash
# Move workshop content
mkdir -p packages/kgen-workshop/src
mkdir -p packages/kgen-workshop/tests

# Move workshop files (manual step - content is unique)
mv examples/workshop/materials packages/kgen-workshop/
mv examples/workshop/knowledge packages/kgen-workshop/
mv examples/workshop/tutorials packages/kgen-workshop/

# The standardization script creates package.json automatically
```

#### Step 3.2: Update Workshop Structure
```bash
# Create workshop source structure
mkdir -p packages/kgen-workshop/src
touch packages/kgen-workshop/src/index.js
touch packages/kgen-workshop/src/workshop.js
touch packages/kgen-workshop/src/validate.js

# Move workshop tests
mkdir -p packages/kgen-workshop/tests
# Move relevant workshop tests from tests/ to packages/kgen-workshop/tests/
```

### Phase 4: Verification and Testing (20 minutes)

#### Step 4.1: Run Verification Script
```bash
# Comprehensive verification
node tools/verify-monorepo.js --verbose

# Fix any issues found
node tools/verify-monorepo.js --fix

# Verify all packages are properly configured
pnpm ls --recursive
```

#### Step 4.2: Test Each Package Individually
```bash
# Test each package
pnpm --filter @kgen/core test
pnpm --filter @kgen/cli test
pnpm --filter @kgen/rules test
pnpm --filter @kgen/templates test
pnpm --filter @kgen/workshop test
```

#### Step 4.3: Run Integration Tests
```bash
# Test integration scenarios
pnpm test:integration

# Test complete workflow
pnpm test:all

# Verify build process
pnpm build
```

## Troubleshooting Guide

### Common Issues and Solutions

#### Issue 1: Import Resolution Failures
```bash
# Symptoms: Cannot resolve module '@kgen/core'
# Solution: Verify workspace links
pnpm ls --depth=0

# If broken, reinstall
rm -rf node_modules packages/*/node_modules
pnpm install
```

#### Issue 2: Test Configuration Errors
```bash
# Symptoms: vitest config not found
# Solution: Verify config files exist
find packages/ -name "vitest.config.js" -ls

# Copy from template if missing
cp tools/templates/package.vitest.config.js packages/{package}/vitest.config.js
```

#### Issue 3: TypeScript Import Errors
```bash
# Symptoms: Cannot find module '.ts'
# Solution: Find and fix remaining TypeScript references
rg "\.ts[\"']" packages/ --type js
# Replace with .js extensions
```

#### Issue 4: Test File Not Found
```bash
# Symptoms: Test files not found after migration
# Solution: Verify migration completed
find packages/ -name "*.test.js" -o -name "*.spec.js" | wc -l
# Should find migrated tests

# Re-run migration if needed
node tools/migrate-tests.js --package={specific-package}
```

#### Issue 5: Workspace Dependency Errors
```bash
# Symptoms: Package not found despite workspace:* reference
# Solution: Verify package names match exactly
cat packages/*/package.json | jq -r '.name'
# Should show @kgen/* names

# Update references if needed
```

## Validation Checklist

### ✅ Structure Validation
- [ ] All packages have `@kgen/` namespace
- [ ] All packages use `type: "module"`
- [ ] All internal dependencies use `workspace:*`
- [ ] Tests are co-located with packages
- [ ] Root tests contain only integration scenarios

### ✅ Functionality Validation
- [ ] `pnpm install` completes successfully
- [ ] `pnpm test:all` passes
- [ ] `pnpm lint` passes with no errors
- [ ] `pnpm build` completes successfully
- [ ] CLI executable works: `./packages/kgen-cli/bin/kgen --version`

### ✅ Development Workflow Validation
- [ ] Package-specific development works: `cd packages/kgen-core && pnpm test:watch`
- [ ] Cross-package imports work correctly
- [ ] BDD tests execute successfully
- [ ] Performance tests complete

## Post-Implementation Steps

### 1. Update Documentation
```bash
# Update package READMEs
for pkg in packages/*/; do
  echo "Updating README for $(basename $pkg)"
  # Update development instructions in each package README
done

# Update main project README
# Add monorepo development instructions
```

### 2. Update CI/CD Pipeline
```bash
# The GitHub Actions workflow is already created at:
# .github/workflows/monorepo-ci.yml

# Commit and push to enable
git add .github/workflows/monorepo-ci.yml
git commit -m "Add monorepo CI/CD pipeline"
git push
```

### 3. Team Communication
```markdown
## Monorepo Migration Complete! 🎉

### New Development Patterns:

**Working on a specific package:**
```bash
cd packages/kgen-core
pnpm test:watch
```

**Running all tests:**
```bash
pnpm test:all
```

**Package imports:**
```javascript
import { CoreEngine } from '@kgen/core'
import { CLI } from '@kgen/cli'
```

**Workspace commands:**
```bash
pnpm --filter @kgen/core build
pnpm --filter @kgen/cli test
```
```

### 4. Performance Monitoring
```bash
# Establish baseline metrics
pnpm test --grep="performance" --reporter=json > baseline-metrics.json

# Monitor build times
time pnpm build

# Monitor test execution times
time pnpm test:all
```

## Rollback Plan (Emergency Only)

If critical issues are discovered:

```bash
# Rollback to backup branch
git checkout backup/pre-monorepo-migration

# Or selective rollback
git checkout HEAD~N -- package.json pnpm-workspace.yaml
git checkout HEAD~N -- packages/

# Reinstall dependencies
pnpm install
```

## Success Metrics

### Immediate Success (Day 1)
- ✅ All tests passing
- ✅ CI/CD pipeline green
- ✅ Zero import resolution errors
- ✅ Build time < 30 seconds
- ✅ Test execution time < 2 minutes

### Short-term Success (Week 1)
- ✅ Developer adoption of new patterns
- ✅ Package development velocity maintained
- ✅ No production issues related to monorepo
- ✅ Documentation updated and comprehensive

### Long-term Success (Month 1)
- ✅ Improved development experience feedback
- ✅ Reduced dependency management overhead
- ✅ Faster onboarding for new developers
- ✅ Improved test isolation and reliability

## Advanced Configuration

### Custom Package Scripts
Each package can have specialized scripts:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest --watch",
    "test:coverage": "vitest run --coverage",
    "dev:cli": "node --watch bin/kgen",
    "dev:core": "vitest --watch",
    "benchmark": "vitest --run --grep='benchmark'"
  }
}
```

### Selective Testing
```bash
# Test only changed packages
pnpm test:changed

# Test with specific pattern
pnpm test --grep="integration"

# Test specific package with coverage
pnpm --filter @kgen/core test:coverage
```

### Development Optimization
```bash
# Parallel development
pnpm --parallel test:watch

# Turbo for task caching (optional enhancement)
npx turbo test build lint
```

## Conclusion

This implementation guide provides a systematic approach to migrating KGEN to a unified monorepo structure. The automated tooling ensures consistency while the phased approach minimizes risk. The resulting architecture provides:

- **Better Developer Experience**: Co-located tests, consistent tooling
- **Improved Maintainability**: Clear package boundaries, standardized configuration
- **Enhanced Performance**: Parallel testing, optimized CI/CD
- **Future Scalability**: Easy to add new packages and features

Follow this guide step-by-step, and the KGEN monorepo will be successfully unified while maintaining all existing functionality and improving development workflows.