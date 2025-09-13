# KGEN v1.0 Integration Test Suite
**Agent #9: Integration Test Strategist - KGEN Hive Mind**

## 🎯 Mission Statement

The KGEN v1.0 Integration Test Suite validates that all packages work together seamlessly in real-world scenarios, with no mocks, no placeholders, and complete end-to-end functionality verification.

## 📋 Test Categories

### 🚨 Smoke Tests (`smoke/`)
**Status: 🟢 Ready to run**
- **Core Smoke Tests**: Basic functionality verification
- **CLI Smoke Tests**: Command-line interface integration
- **E2E Smoke Tests**: Complete workflow validation

**Purpose**: Minimal tests that MUST pass for v1.0 release

### 🎯 Example Project Tests (`examples/`)
**Status: 🟢 Ready to run**
- **Workshop Integration**: Validates examples/workshop/ works end-to-end
- **Self-Dogfooding**: KGEN generating KGEN components

**Purpose**: Validate real user scenarios and example projects

### 🔗 Cross-Package Tests (`cross-package/`)
**Status: 🟡 Pending**
- **Package Integration**: Tests interaction between kgen-cli, kgen-core, kgen-templates, kgen-rules
- **Filesystem Operations**: Real file system integration across packages
- **Template Processing**: End-to-end template engine integration

**Purpose**: Ensure packages work together without integration issues

## 🚀 Quick Start

### Run All Integration Tests
```bash
npm run test:integration
```

### Run Specific Test Categories
```bash
# Smoke tests only (fast, essential)
npm run test:smoke

# Example project validation
npm run test:examples

# Cross-package integration
npm run test:cross-package
```

### Watch Mode (Development)
```bash
npm run test:integration:watch
```

## 📊 Test Status Matrix

| Test Category | Status | Coverage | Blocker | ETA |
|---------------|--------|----------|---------|-----|
| **Smoke Tests** | 🟢 Ready | Core functionality | None | Ready |
| **CLI Integration** | 🟡 Pending | Command execution | CLI completion | 2 days |
| **Template Engine** | 🟢 Ready | Multi-format generation | None | Ready |
| **Rules Engine** | 🔴 Blocked | Compliance validation | Rules not implemented | 1 week |
| **Workshop Example** | 🟢 Ready | End-to-end workflow | None | Ready |
| **Cross-Package** | 🟡 Pending | Package interactions | Some packages incomplete | 3 days |

## ⚙️ Configuration

Integration tests use a separate Vitest configuration:
- **Config File**: `vitest.integration.config.js`
- **Setup File**: `setup.js`
- **Timeout**: 30 seconds (for real filesystem operations)
- **Temp Directory**: Automatically managed per test run

## 🧪 Test Principles

### 1. Real Systems Only
- ❌ No mocks, stubs, or fake implementations
- ✅ Real filesystem operations
- ✅ Actual package imports and execution
- ✅ Complete end-to-end workflows

### 2. Verifiable Results
- ✅ Check actual file creation and content
- ✅ Validate deterministic generation
- ✅ Verify semantic drift detection
- ✅ Test real CLI command execution

### 3. Production-like Scenarios
- ✅ Use realistic project structures
- ✅ Test with substantial knowledge graphs
- ✅ Validate multi-format template processing
- ✅ Exercise error handling and edge cases

## 🔧 Development Workflow

### Adding New Integration Tests

1. **Choose Category**: Determine if test belongs in smoke/, examples/, or cross-package/
2. **Create Test File**: Follow naming convention: `category-name.test.js`
3. **Use Real Data**: No mocks - use actual files and filesystem
4. **Test End-to-End**: Validate complete workflows, not just individual functions
5. **Update Status**: Mark test status in documentation

### Integration Test Checklist

- [ ] Test uses real filesystem operations
- [ ] Test validates actual output files exist and have content
- [ ] Test cleans up temporary files
- [ ] Test has appropriate timeout for real operations
- [ ] Test provides clear error messages for debugging
- [ ] Test status is documented in README and strategy docs

## 🎖️ Success Criteria

### v1.0 Release Gates

**Minimum Requirements (Must Pass):**
- ✅ All smoke tests pass
- ✅ Workshop example generates successfully
- ✅ Basic CLI commands execute without errors
- ✅ Core functionality works with real filesystems

**Full Integration Success:**
- ✅ All 🟢 Ready tests have 100% pass rate
- ✅ All 🟡 Pending tests are addressed or have clear timeline
- ✅ Performance benchmarks met (tests complete within timeout)
- ✅ CI/CD pipeline integration functional

### Performance Expectations

- **Smoke Tests**: < 30 seconds total
- **Example Tests**: < 2 minutes total
- **Cross-Package Tests**: < 5 minutes total
- **Full Integration Suite**: < 10 minutes total

## 📊 Monitoring and Reporting

### Test Results
- **JUnit XML**: Generated for CI/CD integration
- **Coverage Reports**: Located in `coverage/integration/`
- **Test Summary**: Generated in `test-results/integration-summary.json`

### Continuous Integration
Integration tests are designed to run in CI/CD pipelines with:
- Automatic cleanup of temporary files
- Proper error reporting and logging
- Environment-specific configuration
- Retry logic for filesystem operations

## 🚨 Troubleshooting

### Common Issues

**"Cannot resolve module" errors:**
- Check that packages are built: `npm run build`
- Verify package.json has correct exports
- Ensure you're running from KGEN root directory

**Filesystem permission errors:**
- Check temp directory permissions
- Verify tests are cleaning up properly
- Run with appropriate user permissions

**Test timeouts:**
- Check for infinite loops in generation
- Verify large test files aren't causing issues
- Consider increasing timeout for complex scenarios

### Debug Mode
```bash
# Run with verbose output
KGEN_TEST_VERBOSE=true npm run test:integration

# Run specific test file
npx vitest tests/integration/smoke/core-smoke.test.js
```

## 🤝 Contributing

Integration tests are critical for KGEN v1.0 stability. When contributing:

1. **Real Systems**: Never use mocks in integration tests
2. **Complete Workflows**: Test end-to-end scenarios, not isolated functions
3. **Clear Documentation**: Update status matrices and README
4. **CI Compatibility**: Ensure tests work in CI/CD environments
5. **Performance**: Keep tests fast but thorough

---

**"Integration tests don't lie. They validate that KGEN works as promised in real-world scenarios."**

*Integration Test Strategist Agent #9 - KGEN Hive Mind*