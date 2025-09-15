# KGEN Test Suite Repair Strategy

## 🚨 TEST FAILURE ANALYSIS

### Current Test Status (As of Analysis)
- **Total Tests Run:** 25 BDD scenarios (PASSING)
- **Traditional Unit Tests:** Status unknown (345 failing reported)
- **Promise Rejections:** 211 unhandled (CRITICAL)
- **Test Coverage:** Incomplete validation

### The Test Success Illusion

**WARNING:** The 25 passing BDD scenarios give false confidence because:
1. They test **mock implementations** not real functionality
2. **No SHACL validation** is actually tested (bypassed)
3. **No real RDF processing** occurs in scenarios
4. Tests pass **because they test fake behaviors**

## Test Failure Categories

### 1. Promise Rejection Failures (211 Count - CRITICAL)
**Root Causes:**
- **Async/await misuse** - Missing await keywords
- **Unhandled promise chains** - .then() without .catch()
- **Race conditions** - Promises resolving out of order
- **Resource cleanup** - Files/connections not properly closed
- **Error propagation** - Errors not bubbled up correctly

**Impact:** Silent failures, memory leaks, unreliable behavior

### 2. SHACL Validation Test Failures (Estimated 50-100)
**Root Causes:**
- **No real validation** - Tests expect validation but get fake results
- **Missing test fixtures** - No invalid RDF files for negative testing
- **Mock validation engines** - Tests against fake SHACL implementations
- **Hardcoded expectations** - Tests expect specific errors that never occur

### 3. RDF Processing Test Failures (Estimated 75-125)
**Root Causes:**
- **Format parsing** - Turtle, JSON-LD, N-Triples parsers failing
- **Namespace resolution** - Prefix expansion not working
- **Graph querying** - SPARQL queries returning empty results
- **Serialization** - Output format generation broken

### 4. CLI Command Test Failures (Estimated 50-75)
**Root Causes:**
- **Argument parsing** - Command-line options not processed correctly
- **File I/O** - Reading/writing files in wrong locations
- **Path resolution** - Relative/absolute path confusion
- **Exit codes** - Commands not returning proper success/failure codes

### 5. Template Processing Test Failures (Estimated 25-50)
**Root Causes:**
- **Engine integration** - Handlebars/Nunjucks not properly configured
- **Variable substitution** - Template variables not resolving
- **Output generation** - Generated files malformed or empty
- **Error handling** - Template errors not caught properly

### 6. File System Test Failures (Estimated 20-40)
**Root Causes:**
- **Permissions** - Cannot write to intended directories
- **Path traversal** - Security checks blocking legitimate operations
- **File watching** - Change detection not working
- **Cleanup** - Temporary files not removed after tests

## Test Prioritization Strategy

### 🔥 CRITICAL PRIORITY (Fix First - 48 hours)

#### 1. Promise Rejection Audit
**Action:** Find and fix all unhandled promise rejections
```bash
# Search for common promise rejection patterns
grep -r "\.then(" packages/ --include="*.js" | grep -v "\.catch"
grep -r "async\s" packages/ --include="*.js" | grep -v "await"
grep -r "Promise\." packages/ --include="*.js"
```

**Fix Strategy:**
- Add .catch() handlers to all .then() chains
- Add try/catch around all await calls
- Use Promise.allSettled() instead of Promise.all() where appropriate
- Add proper error logging with context

#### 2. Core SHACL Validation Tests
**Action:** Create real SHACL validation tests that FAIL currently
```bash
# These tests should FAIL until validation is implemented
npm test -- --testNamePattern="SHACL"
```

**Test Requirements:**
- Test with **invalid RDF** that should trigger violations
- Test with **missing required properties**
- Test with **wrong datatypes**
- Test with **constraint violations**
- Verify **real error messages** are generated

#### 3. RDF Parsing Foundation Tests
**Action:** Verify core RDF operations work
```bash
# Test basic RDF functionality
npm test -- --testNamePattern="RDF|Graph|Parse"
```

### 🚨 HIGH PRIORITY (Fix Second - 72 hours)

#### 4. CLI Command Integration Tests
**Action:** Test actual CLI commands end-to-end
```bash
# Test real command execution
npm test -- --testNamePattern="CLI|Command"
```

**Requirements:**
- Test **actual file generation** not mocked
- Test **real validation** commands
- Test **error handling** with bad inputs
- Test **exit codes** match expectations

#### 5. Template Engine Integration Tests
**Action:** Test real template processing
```bash
# Test template functionality
npm test -- --testNamePattern="Template|Generate"
```

### 📊 MEDIUM PRIORITY (Fix Third - 1 week)

#### 6. File System and I/O Tests
#### 7. Performance and Load Tests
#### 8. Cross-package Integration Tests

## Test Repair Workflow

### Phase 1: Stop the Bleeding (Day 1)
1. **Identify promise rejections** - Add logging to catch all unhandled rejections
2. **Add emergency error handlers** - Prevent test suite crashes
3. **Disable flaky tests** - Skip tests that cause failures until fixed
4. **Baseline measurement** - Get accurate count of real failures

### Phase 2: Foundation Repair (Days 2-3)
1. **Fix core RDF parsing** - Ensure basic graph operations work
2. **Implement basic SHACL** - Replace fake validation with minimal real validation
3. **Repair CLI infrastructure** - Fix command parsing and execution
4. **Add proper test fixtures** - Create valid/invalid test data

### Phase 3: Integration Restoration (Week 1)
1. **End-to-end CLI testing** - Test complete workflows
2. **Template processing repair** - Fix generation pipeline
3. **Cross-package integration** - Test package interactions
4. **Performance benchmarking** - Ensure tests run efficiently

## BDD Test Enhancement Strategy

### Current BDD Test Problems

The passing BDD tests are **testing mocks and stubs**, not real functionality:

```javascript
// CURRENT (FAKE)
Given('a clean project directory', () => {
  // Mock file system - doesn't test real file operations
});

When('I validate', () => {
  // Calls fake validation that always returns true
});

Then('it should pass', () => {
  // Expects fake success
});
```

### Enhanced BDD Tests (REAL)

```javascript
// ENHANCED (REAL)
Given('a clean project directory', () => {
  // Create ACTUAL temporary directory
  // Verify file system permissions work
});

When('I validate against SHACL shapes', () => {
  // Call REAL validation with actual SHACL engine
  // Process real RDF files
});

Then('it should identify specific violations', () => {
  // Verify ACTUAL error messages
  // Check real constraint violations
});
```

### New BDD Scenarios Required

```gherkin
Feature: Real SHACL Validation
  Scenario: Invalid command name pattern
    Given an RDF file with command name "Create-Project"
    When I validate against CLI shapes
    Then validation should fail
    And report pattern violation "must be lowercase"
    And exit code should be non-zero

  Scenario: Missing required properties
    Given an artifact missing generation timestamp
    When I validate against artifact shapes
    Then validation should fail
    And report missing property "prov:generatedAtTime"
    And violation count should be 1

  Scenario: Constraint violation details
    Given a quality score of 150
    When I validate against artifact shapes
    Then validation should fail
    And report "exceeds maximum 100"
    And suggest valid range "0-100"
```

## Test Infrastructure Requirements

### 1. Real Test Fixtures
**Create files in:** `tests/fixtures/`
- `valid-cli.ttl` - Proper CLI command definitions
- `invalid-cli.ttl` - CLI commands with violations
- `valid-artifacts.ttl` - Compliant artifact definitions
- `invalid-artifacts.ttl` - Artifacts with constraint violations
- `malformed.ttl` - Syntactically invalid RDF
- `large-graph.ttl` - Performance testing data

### 2. Test Environment Setup
```javascript
// tests/setup/environment.js
beforeEach(async () => {
  // Create isolated test environment
  testDir = await fs.mkdtemp('/tmp/kgen-test-');
  process.chdir(testDir);

  // Copy test fixtures
  await copyFixtures(testDir);

  // Configure test logging
  process.env.KGEN_LOG_LEVEL = 'error';
});

afterEach(async () => {
  // Clean up test environment
  process.chdir(originalDir);
  await fs.rm(testDir, { recursive: true });
});
```

### 3. Error Assertion Helpers
```javascript
// tests/helpers/assertions.js
export const assertValidationFails = (result, expectedViolations) => {
  expect(result.conforms).toBe(false);
  expect(result.violations).toHaveLength(expectedViolations);
  expect(result.violations[0].message).toContain('violation');
};

export const assertCommandExitCode = async (command, expectedCode) => {
  try {
    await execCommand(command);
    if (expectedCode !== 0) {
      throw new Error('Expected command to fail but it succeeded');
    }
  } catch (error) {
    expect(error.code).toBe(expectedCode);
  }
};
```

## Verification Requirements

### Before Claiming Tests Pass:
```bash
# 1. Run ALL tests and verify they actually test real functionality
npm test 2>&1 | tee test-results.log

# 2. Check for promise rejections
grep -i "unhandled" test-results.log
grep -i "rejection" test-results.log

# 3. Verify SHACL tests fail with invalid inputs
echo "invalid rdf content" > test-invalid.ttl
kgen validate graph test-invalid.ttl --shacl
# Should return non-zero exit code and specific error messages

# 4. Test BDD scenarios with real data
npm run test:cucumber -- --testNamePattern="Real.*Validation"

# 5. Check test coverage includes validation logic
npm run test:coverage
# Validation functions should show >80% coverage
```

### Success Criteria

**Tests can only be considered "fixed" when:**
1. **Zero unhandled promise rejections**
2. **SHACL validation tests FAIL with invalid inputs** (proving they test real validation)
3. **BDD scenarios test actual file operations** not mocks
4. **CLI commands tested end-to-end** with real file I/O
5. **Error messages match actual constraint violations**
6. **Exit codes correctly indicate success/failure**

## Test Maintenance Strategy

### 1. Continuous Monitoring
- **Promise rejection detection** in CI/CD
- **Test flakiness monitoring** - Track intermittent failures
- **Performance regression detection** - Alert on slow tests

### 2. Test Quality Gates
- **No mocks in critical paths** - Validate real functionality
- **Error scenario coverage** - Test failure modes
- **End-to-end coverage** - Complete workflow testing

### 3. Documentation Standards
- **Test purpose documentation** - What each test validates
- **Failure analysis guides** - How to debug test failures
- **Test data management** - Fixture creation and maintenance

---

## REMEMBER: REAL TESTS FAIL

**If validation tests are passing, they're probably fake.** Real tests should FAIL when given invalid inputs. The goal is not to make tests pass, but to make tests **accurately reflect reality**.

**Current Priority:** Fix the 211 promise rejections first, then implement real SHACL validation that will initially FAIL many tests - and that's exactly what we want.

## Required Testing Utilities and Libraries (Added by Hive Mind)

### Essential Testing NPM Packages (80/20 Priority)
```json
{
  "rdf-validate-shacl": "^0.5.6",  // Real SHACL validation testing
  "@thi.ng/rdf": "^0.8.0",         // Additional RDF format support
  "jsonld": "^8.3.2",              // JSON-LD processing for tests
  "fast-glob": "^3.3.3",           // File pattern matching for test discovery
  "sinon": "^19.0.0"               // Mocking utilities for London TDD
}
```

### Required Test Utility Functions
- **shacl-test-helpers.js** - Real SHACL validation test utilities
- **rdf-test-utils.js** - RDF format testing and generation
- **cli-test-utils.js** - Real CLI command execution testing
- **bdd-test-utils.js** - Enhanced BDD scenario utilities
- **test-data-generators.js** - Generate valid/invalid test data
- **determinism-test-utils.js** - Verify deterministic generation

### Essential Test Fixtures
- `valid-cli.ttl` - Proper CLI command definitions
- `invalid-cli.ttl` - CLI commands with SHACL violations
- `valid-artifacts.ttl` - Compliant artifact definitions
- `invalid-artifacts.ttl` - Artifacts with violations
- `malformed.ttl` - Syntactically invalid RDF
- `large-graph.ttl` - Performance testing (1000+ nodes)

### Critical Testing Requirements
1. Tests must fail with invalid data (no more fake validation)
2. Handle all promise rejections (211 currently unhandled)
3. Test real file operations (not mocks)
4. Validate actual command execution with real I/O
