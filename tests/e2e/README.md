# E2E Tests for KGEN Autonomic Pipeline

End-to-end tests for the KGEN ingestion and generation pipeline, ensuring determinism, validation, and zero-touch operation.

## Quick Start

```bash
# Run all E2E tests
npm run test:e2e

# Run pipeline test directly
npm run test:e2e:pipeline

# Run with GitHub Actions locally (requires act)
npm run test:e2e:ci
```

## Test Coverage

### ✅ Implemented Features

- **Ingestion Pipeline**
  - CSV data ingestion
  - Markdown document processing
  - JSON object/array handling
  - Multi-format support

- **Determinism**
  - Byte-identical outputs
  - Reproducible LLM transpilation
  - Merkle root verification
  - Content hash validation

- **Validation**
  - SHACL shape validation
  - REJECT.KPACK quarantine
  - Validation reports
  - Error handling

- **Generation**
  - Artifact generation from RDF
  - Template rendering
  - Cryptographic signing
  - Attestation bundles

- **Git Integration**
  - Determinism proof anchoring
  - Git notes attachment
  - Immutable audit trail
  - Commit verification

## Test Structure

```
tests/e2e/
├── features/                 # Gherkin scenarios
│   ├── ingestion-pipeline.feature
│   └── ingestion-pipeline.steps.js
├── fixtures/                 # Test data (generated)
├── run-pipeline.js          # Pipeline runner script
├── setup.js                 # Test environment setup
└── README.md                # This file
```

## Running Tests

### BDD Tests (Cucumber)

```bash
# Run all scenarios
npm run test:e2e

# Run specific tags
npm run test:e2e -- --grep "@critical"
npm run test:e2e -- --grep "@determinism"
```

### Pipeline Script

```bash
# Basic run
node tests/e2e/run-pipeline.js

# With debug output
DEBUG=true node tests/e2e/run-pipeline.js

# Custom output
OUTPUT_DIR=/tmp/test node tests/e2e/run-pipeline.js
```

### GitHub Actions (Local)

```bash
# Requires act installed
brew install act  # macOS

# Run workflow
act -W .github/workflows/e2e-ingest-generate.yml

# Specific job
act -j ingest-generate

# Verbose
act -v
```

## Test Scenarios

| Scenario | Status | Tags |
|----------|--------|------|
| CSV Ingestion | ✅ | `@critical @determinism` |
| Markdown Ingestion | ✅ | `@critical @determinism` |
| JSON Ingestion | ✅ | `@critical` |
| SHACL Validation | ✅ | `@critical @validation` |
| Byte-Identity | ✅ | `@critical @determinism` |
| Artifact Generation | ✅ | `@generation` |
| Zero-Touch Operation | ✅ | `@autonomic` |
| LLM Determinism | ✅ | `@llm @determinism` |
| Git Anchoring | ✅ | `@git-anchor` |
| Performance SLA | ✅ | `@performance` |
| Error Recovery | ✅ | `@error-recovery` |

## Performance Targets

- **Pipeline Latency**: < 5 minutes
- **Determinism Rate**: 100%
- **Test Pass Rate**: 100%
- **Memory Usage**: < 1GB

## Debugging

### Enable Debug Output

```bash
export DEBUG=true
export KGEN_DEBUG=true
npm run test:e2e
```

### Check Outputs

```bash
# Test artifacts
ls -la .tmp/e2e/

# Pipeline outputs
ls -la ./INGESTED/
ls -la ./GENERATED/

# Quarantine (failures)
ls -la ./QUARANTINE/
```

### Common Issues

1. **Ollama not available**: Tests will use mock LLM
2. **Git not initialized**: Git anchor tests will skip
3. **Determinism failures**: Check env vars (TZ, LC_ALL)

## CI/CD Integration

Tests run automatically on:
- Push to main/master
- Pull requests
- Manual dispatch

View results:
- GitHub Actions tab
- Downloaded artifacts
- Test reports

## Writing New Tests

1. Add scenario to `features/ingestion-pipeline.feature`
2. Implement steps in `features/ingestion-pipeline.steps.js`
3. Run locally: `npm run test:e2e`
4. Verify in CI: `npm run test:e2e:ci`

## Maintenance

### Clean Test Data

```bash
# Remove temp files
npm run clean

# Manual cleanup
rm -rf .tmp/e2e
rm -rf .act/artifacts
```

### Update Fixtures

Edit `run-pipeline.js` to modify test data generation.

### Update Workflow

Edit `.github/workflows/e2e-ingest-generate.yml` for CI changes.

## Support

- Documentation: `/docs/e2e-testing-guide.md`
- Issues: GitHub Issues
- PRD: KGEN Autonomic Ingestion & Generation PRD v1