# KGEN v1.0 Integration Test Strategy
## Agent #9: Integration Test Strategist - KGEN Hive Mind

### 🎯 Integration Test Mission
Create a comprehensive integration test strategy that validates KGEN v1.0 across all packages, ensuring critical user journeys work end-to-end with real systems and no mock dependencies.

## 📋 Current Test Landscape Analysis

### ✅ Existing Test Assets
- **BDD Features**: Comprehensive Gherkin scenarios in `tests/features/`
- **E2E Workflows**: Complete workflow tests in `tests/e2e/`
- **Unit Tests**: Package-specific tests in `packages/*/tests/`
- **Performance Tests**: Load testing and benchmarks
- **Step Definitions**: vitest-cucumber automation

### ❌ Integration Test Gaps
- **Cross-package integration**: No tests validating package interactions
- **Real system validation**: Tests use mocks instead of real filesystems/APIs
- **Example project validation**: No automated testing of workshop examples
- **CI/CD pipeline integration**: Limited validation of drift detection in real pipelines

## 🛤️ Critical User Journeys for Integration Testing

### 1. **Complete Artifact Generation Pipeline** 🟢 Ready
```javascript
describe('E2E: Complete Artifact Generation Pipeline', () => {
  it('should generate artifacts from RDF knowledge graph', async () => {
    // 1. Load real RDF file from examples/workshop/
    // 2. Apply real template from packages/kgen-templates/
    // 3. Generate output using kgen-core engine
    // 4. Verify deterministic output with real filesystem
    // 5. Validate provenance attestation
  });
});
```

### 2. **SHACL Validation Against Real Ontologies** 🟢 Ready
```javascript
describe('E2E: SHACL Validation Integration', () => {
  it('should validate graphs against real SHACL shapes', async () => {
    // 1. Load real ontology from ontologies/
    // 2. Load real SHACL shapes
    // 3. Run validation via kgen-core
    // 4. Verify constraint violations are properly reported
  });
});
```

### 3. **CLI Command Integration** 🟡 Pending
```javascript
describe('E2E: CLI Command Integration', () => {
  it('should execute CLI commands against real filesystem', async () => {
    // 1. Create temporary project directory
    // 2. Execute kgen CLI commands via spawn()
    // 3. Verify real file creation and modification
    // 4. Test drift detection with real lockfiles
  });
});
```

### 4. **Template Engine Multi-Format Generation** 🟢 Ready
```javascript
describe('E2E: Multi-Format Template Processing', () => {
  it('should generate Office and LaTeX documents', async () => {
    // 1. Process .docx.njk template with real data
    // 2. Generate actual .docx file
    // 3. Verify file is valid Office document
    // 4. Test LaTeX template generation
  });
});
```

### 5. **Rules Engine Compliance Validation** 🟡 Pending
```javascript
describe('E2E: Rules Engine Integration', () => {
  it('should validate compliance rules against real projects', async () => {
    // 1. Load compliance rules from kgen-rules
    // 2. Apply to real project structure
    // 3. Verify governance violations detected
    // 4. Test remediation workflows
  });
});
```

## 🔗 Cross-Package Integration Points

### Package Dependency Matrix
```
kgen-cli ──→ kgen-core ──→ kgen-templates
    │            │              │
    └────────────┴──────────────┴──→ kgen-rules
                 │
                 └──→ test-utils
```

### Integration Test Coverage
- **🟢 kgen-cli → kgen-core**: Command execution with core engine
- **🟡 kgen-core → kgen-templates**: Template processing integration
- **🔴 kgen-core → kgen-rules**: Compliance rule application (BLOCKED - needs rules engine)
- **🟢 kgen-cli → filesystem**: Real file operations and drift detection
- **🟡 all packages → test-utils**: Shared testing utilities

## 📁 Example Projects Integration Tests

### Workshop Example Validation 🟢 Ready
```javascript
describe('Example Projects Integration', () => {
  describe('Workshop Example', () => {
    it('should complete full workshop workflow', async () => {
      const workshopDir = 'examples/workshop';

      // 1. Validate workshop knowledge graph loads
      await kgen.validateGraph(`${workshopDir}/knowledge/project.ttl`);

      // 2. Generate all workshop artifacts
      await kgen.generateArtifacts(workshopDir);

      // 3. Verify generated artifacts are functional
      await validateGeneratedCode(workshopDir);

      // 4. Test drift detection works
      await testDriftDetection(workshopDir);
    });
  });
});
```

### Self-Dogfooding Tests 🟡 Pending
```javascript
describe('KGEN Self-Dogfooding', () => {
  it('should generate KGEN CLI commands using KGEN itself', async () => {
    // 1. Use KGEN to generate new CLI command
    // 2. Verify generated command integrates properly
    // 3. Test command execution works
  });
});
```

## 🚨 Minimal Smoke Test Suite (CI/CD Gates)

### Phase 1: Core Functionality Gates
```javascript
// tests/integration/smoke/core-smoke.test.js
describe('🚨 SMOKE: Core Functionality', () => {
  it('loads and validates sample RDF graph', async () => {
    const result = await kgen.validateGraph('tests/test-data/sample-project.ttl');
    expect(result.valid).toBe(true);
  });

  it('generates artifact from real template', async () => {
    const output = await kgen.generateArtifact({
      graph: 'tests/test-data/sample-project.ttl',
      template: 'tests/test-data/sample-templates/component.njk'
    });
    expect(output.success).toBe(true);
    expect(output.artifact).toBeDefined();
  });

  it('detects semantic drift in real filesystem', async () => {
    const driftResult = await kgen.detectDrift('./tests/test-data/drift-test');
    expect(driftResult).toBeDefined();
  });
});
```

### Phase 2: CLI Integration Gates
```javascript
// tests/integration/smoke/cli-smoke.test.js
describe('🚨 SMOKE: CLI Integration', () => {
  it('executes basic CLI commands', async () => {
    const { stdout } = await execAsync('node packages/kgen-cli/bin/cli.js --version');
    expect(stdout).toMatch(/1\.0\.0/);
  });

  it('validates CLI artifact generation', async () => {
    const result = await execAsync('node packages/kgen-cli/bin/cli.js artifact generate --graph tests/test-data/sample-project.ttl --template component');
    expect(result.code).toBe(0);
  });
});
```

### Phase 3: End-to-End Workflow Gates
```javascript
// tests/integration/smoke/e2e-smoke.test.js
describe('🚨 SMOKE: E2E Workflows', () => {
  it('completes full generation workflow', async () => {
    // Create temporary project
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-smoke-'));

    try {
      // Copy test data
      await fs.copy('tests/test-data/', path.join(tempDir, 'project'));

      // Run full workflow
      const result = await kgen.fullWorkflow(tempDir);
      expect(result.success).toBe(true);

      // Verify outputs exist
      const outputs = await fs.readdir(path.join(tempDir, 'generated'));
      expect(outputs.length).toBeGreaterThan(0);

    } finally {
      await fs.remove(tempDir);
    }
  });
});
```

## 🎖️ Integration Test Status Tracking

### Status Definitions
- **🟢 Ready to run**: Feature complete, can execute tests
- **🟡 Pending**: Feature partially implemented, tests need adaptation
- **🔴 Blocked**: Dependencies missing, cannot execute tests

### v1.0 Integration Test Status Matrix

| Integration Test Category | Status | Blocker | ETA |
|---------------------------|--------|---------|-----|
| **Core Pipeline Tests** | 🟢 Ready | None | Ready |
| **SHACL Validation** | 🟢 Ready | None | Ready |
| **CLI Integration** | 🟡 Pending | CLI commands need completion | 2 days |
| **Template Multi-Format** | 🟢 Ready | None | Ready |
| **Rules Engine** | 🔴 Blocked | Rules engine not implemented | 1 week |
| **Workshop Example** | 🟢 Ready | None | Ready |
| **Self-Dogfooding** | 🟡 Pending | Template meta-generation | 3 days |
| **Smoke Tests** | 🟢 Ready | None | Ready |

## 🎯 Integration Test Execution Framework

### Test Runners Configuration
```javascript
// vitest.integration.config.js
export default {
  test: {
    include: ['tests/integration/**/*.test.js'],
    timeout: 30000, // Longer timeout for real system tests
    setupFiles: ['tests/integration/setup.js'],
    env: {
      TEST_MODE: 'integration',
      KGEN_TEST_DIR: 'tests/integration/fixtures'
    }
  }
};
```

### Package Scripts Integration
```json
{
  "test:integration": "vitest run --config=vitest.integration.config.js",
  "test:integration:watch": "vitest --config=vitest.integration.config.js",
  "test:smoke": "vitest run tests/integration/smoke/",
  "test:examples": "vitest run tests/integration/examples/",
  "test:cross-package": "vitest run tests/integration/cross-package/"
}
```

## 🚀 Integration Test Enablement Plan

### Phase 1: Foundation (Ready Now) ⚡
- [x] Analyze existing test structure
- [x] Define integration test strategy
- [x] Create smoke test suite structure
- [ ] Set up integration test configuration
- [ ] Create integration test fixtures and utilities

### Phase 2: Core Integration (1-2 days) 🎯
- [ ] Implement cross-package integration tests
- [ ] Create real filesystem operation tests
- [ ] Build example project validation tests
- [ ] Set up CI/CD integration test gates

### Phase 3: Advanced Integration (3-5 days) 🔥
- [ ] Complete CLI command integration tests
- [ ] Implement self-dogfooding test suite
- [ ] Add performance integration tests
- [ ] Create multi-environment test scenarios

### Phase 4: Production Readiness (1 week) 💎
- [ ] Rules engine integration (pending engine completion)
- [ ] Comprehensive compliance testing
- [ ] Security hardening integration tests
- [ ] Production monitoring integration

## 🎖️ Success Criteria for v1.0

### Minimal Acceptance Criteria
1. **Smoke tests pass**: Core functionality validated
2. **Example project works**: Workshop generates successfully
3. **CLI commands execute**: Basic CLI integration functional
4. **Real filesystem operations**: No mocks in critical paths

### Full Integration Success
1. **All 🟢 Ready tests pass**: 100% success rate
2. **🟡 Pending tests addressed**: CLI and dogfooding complete
3. **Performance benchmarks met**: Integration tests complete under time limits
4. **CI/CD pipeline integration**: Automated validation in place

---

**Integration Test Strategist Agent #9 - KGEN Hive Mind**
*"Trust, but verify. With real systems, real data, and real results."*