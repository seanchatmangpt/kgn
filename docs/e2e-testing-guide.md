# End-to-End Testing Guide

## Overview

The KGEN autonomic ingestion and generation pipeline includes comprehensive end-to-end testing to ensure determinism, validation, and zero-touch operation. This guide covers running these tests both in CI/CD and locally.

## Test Architecture

```
┌─────────────────┐
│  Test Fixtures  │──────┐
└─────────────────┘      │
                         ▼
┌─────────────────┐    ┌──────────────────┐
│   Source Docs   │───▶│ Ingestion Stage  │
│ (CSV, MD, JSON) │    │   (Adapt)        │
└─────────────────┘    └──────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │ Normalize Stage  │
                       │ (LLM Transpile)  │
                       └──────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │ Validate Stage   │
                       │    (SHACL)       │
                       └──────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │ Generate Stage   │
                       │   (Templates)    │
                       └──────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │  Verification    │
                       │ (Determinism)    │
                       └──────────────────┘
```

## Running Tests

### 1. BDD Scenarios (Cucumber)

Run the Gherkin-based behavior tests:

```bash
# Run all E2E scenarios
npm run test:cucumber -- tests/e2e/features/ingestion-pipeline.feature

# Run specific scenarios by tag
npm run test:cucumber -- --grep "@critical"
npm run test:cucumber -- --grep "@determinism"

# Watch mode for development
npm run test:cucumber:watch
```

### 2. Pipeline Runner Script

Execute the full pipeline with test fixtures:

```bash
# Run complete E2E pipeline
node tests/e2e/run-pipeline.js

# With debug output
DEBUG=true node tests/e2e/run-pipeline.js

# Deterministic mode (always enabled by default)
DETERMINISTIC=true node tests/e2e/run-pipeline.js

# Custom output directory
OUTPUT_DIR=/tmp/kgen-e2e node tests/e2e/run-pipeline.js
```

### 3. GitHub Actions Workflow

The CI/CD pipeline runs automatically on:
- Push to main/master branch
- Pull requests to main/master
- Manual workflow dispatch

View workflow: `.github/workflows/e2e-ingest-generate.yml`

## Local Testing with act

### Installation

```bash
# macOS
brew install act

# Linux
curl https://raw.githubusercontent.com/nektos/act/master/install.sh | sudo bash

# Windows (via Chocolatey)
choco install act-cli
```

### Running GitHub Actions Locally

```bash
# Run the complete E2E workflow
act -W .github/workflows/e2e-ingest-generate.yml

# Run specific job
act -W .github/workflows/e2e-ingest-generate.yml -j ingest-generate

# With custom Docker image
act -W .github/workflows/e2e-ingest-generate.yml -P ubuntu-latest=node:20

# Verbose output
act -W .github/workflows/e2e-ingest-generate.yml -v

# List available jobs
act -W .github/workflows/e2e-ingest-generate.yml -l
```

### act Configuration

Create `.actrc` in project root:

```
# Default Docker image
-P ubuntu-latest=node:20-bullseye

# Architecture
--container-architecture linux/amd64

# Reuse containers
--reuse

# Artifact directory
--artifact-server-path .act/artifacts
```

## Test Scenarios

### Critical Path Tests

1. **Determinism Verification**
   - Same inputs → byte-identical outputs
   - Temperature=0, seed=42 for LLM
   - Canonical JSON serialization
   - Merkle root consistency

2. **SHACL Validation**
   - Valid data passes through
   - Invalid data creates REJECT.KPACK
   - Quarantine directory structure
   - Validation reports

3. **Format Support**
   - CSV with headers
   - Markdown documents
   - JSON objects/arrays
   - Excel sheets (future)
   - Word documents (future)

4. **Git Anchoring**
   - Determinism proofs
   - Git notes attachment
   - Immutable audit trail
   - Verification commands

### Performance Benchmarks

Target KPIs for v1:
- Pipeline latency: < 5 minutes
- Determinism rate: 100%
- BDD test pass rate: 100%
- Proof coverage: 100%

## Debugging E2E Tests

### Common Issues

1. **Ollama Not Available**
   ```bash
   # Install Ollama
   curl -fsSL https://ollama.com/install.sh | sh

   # Start service
   ollama serve

   # Pull model
   ollama pull qwen3-coder:30b
   ```

2. **Git Anchor Failures**
   ```bash
   # Initialize git if needed
   git init

   # Configure git notes
   git config notes.displayRef refs/notes/kgen
   ```

3. **Determinism Mismatches**
   - Check environment variables (TZ, LC_ALL)
   - Verify LLM temperature=0
   - Ensure file sorting is stable
   - Check for timestamp issues

### Debug Output

Enable detailed logging:

```bash
# Set debug environment variable
export DEBUG=true
export KGEN_DEBUG=true

# Run with verbose output
npm test -- --reporter=verbose

# Check intermediate files
ls -la .tmp/e2e-output/
```

### Test Artifacts

Test outputs are saved to:
- `.tmp/e2e-output/` - Local test runs
- `.act/artifacts/` - act workflow runs
- `./INGESTED/` - Default ingestion output
- `./GENERATED/` - Generated artifacts
- `./QUARANTINE/` - Failed validations

## Verification Commands

After running tests, verify outputs:

```bash
# Verify determinism proof
npx kgen determinism verify ./INGESTED/DETERMINISM/proof.json

# Check Git anchor
npx kgen git-anchor verify HEAD

# Compare two runs
diff -r .tmp/e2e-output/run1 .tmp/e2e-output/run2

# Check SHACL validation
npx kgen validate graph ./INGESTED/output.ttl --shacl ./test-fixtures/shapes.shacl.ttl
```

## Writing New E2E Tests

### 1. Add Gherkin Scenario

Edit `tests/e2e/features/ingestion-pipeline.feature`:

```gherkin
@new-feature
Scenario: My new test scenario
  Given I have test data
  When I run the pipeline
  Then expected outcome occurs
```

### 2. Implement Step Definitions

Edit `tests/e2e/features/ingestion-pipeline.steps.js`:

```javascript
Given('I have test data', async () => {
  // Setup test data
});

When('I run the pipeline', async () => {
  // Execute pipeline
});

Then('expected outcome occurs', async () => {
  // Verify results
});
```

### 3. Add to CI/CD

Update `.github/workflows/e2e-ingest-generate.yml` if needed.

## Continuous Integration

### GitHub Actions Matrix

The workflow tests against:
- Node.js: v20 (LTS)
- OS: Ubuntu Latest
- Deterministic environment variables

### Artifacts

CI/CD saves these artifacts:
- `pipeline-artifacts` - All generated outputs
- `test-fixtures` - Input test data
- `test-report` - Summary report

Download artifacts from GitHub Actions UI or API.

## Best Practices

1. **Always Test Determinism**
   - Run pipeline twice
   - Compare outputs byte-for-byte
   - Verify merkle roots

2. **Use Fixtures**
   - Keep test data in `tests/e2e/fixtures/`
   - Version control test data
   - Use canonical formats

3. **Clean State**
   - Each test should start fresh
   - Clean up temp directories
   - Reset environment variables

4. **Comprehensive Validation**
   - Test happy path
   - Test error cases
   - Test edge cases
   - Test performance

## Troubleshooting

### Q: Tests pass locally but fail in CI?

Check environment differences:
- Node.js version
- Environment variables
- File system case sensitivity
- Line endings (CRLF vs LF)

### Q: Determinism tests failing?

Ensure:
- `DETERMINISTIC=true` is set
- LLM temperature=0
- Seed value is fixed
- No timestamps in output

### Q: Git anchor not working?

Verify:
- Git repository exists
- Git notes are enabled
- Correct permissions

### Q: Ollama errors?

Options:
- Use mock LLM for testing
- Install Ollama locally
- Use fallback to OpenAI

## Summary

The E2E testing suite ensures:
- ✅ Deterministic outputs
- ✅ SHACL validation gates
- ✅ Multi-format support
- ✅ Git anchoring
- ✅ Zero-touch operation
- ✅ Cryptographic attestation

Run tests regularly to maintain pipeline integrity and catch regressions early.