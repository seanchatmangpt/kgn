# KGEN Quick Start Guide

Get up and running with KGEN in 5 minutes. This guide covers installation, basic usage, and your first knowledge graph transformation.

## Prerequisites

- Node.js 18+ (20+ recommended)
- npm or pnpm package manager
- Git (for anchoring features)
- Ollama (optional, for AI features)

## Installation

### Basic Installation

```bash
# Install globally
npm install -g @kgen/cli

# Verify installation
kgen --version
```

### AI-Powered Installation (Recommended)

For AI-powered ingestion capabilities:

```bash
# Install Ollama
curl -fsSL https://ollama.com/install.sh | sh

# Start Ollama service
ollama serve

# Pull the default model
ollama pull qwen3-coder:30b

# Install KGEN
npm install -g @kgen/cli
```

## Your First Ingestion

Transform CSV data into RDF knowledge graph:

### 1. Create Test Data

```bash
# Create sample CSV
cat > users.csv << EOF
id,name,email,role
001,Alice Johnson,alice@example.com,admin
002,Bob Smith,bob@example.com,user
003,Charlie Brown,charlie@example.com,moderator
EOF
```

### 2. Create Ingestion Manifest

```bash
cat > manifest.json << EOF
{
  "apiVersion": "kpack/ingest-v1",
  "name": "quickstart",
  "version": "1.0.0",
  "mapping": {
    "model": "qwen3-coder:30b",
    "temperature": 0,
    "seed": 42
  },
  "pipeline": {
    "stages": [
      { "name": "adapt", "type": "adapt" },
      { "name": "transpile", "type": "transpile" }
    ],
    "deterministic": true
  },
  "output": {
    "directory": "./INGESTED"
  }
}
EOF
```

### 3. Run Ingestion

```bash
# Run the ingestion pipeline
kgen ingest run manifest.json --source users.csv --deterministic

# Check the output
ls -la ./INGESTED/
cat ./INGESTED/*/output.ttl
```

### 4. Verify Determinism

```bash
# Create determinism proof
kgen determinism create ./INGESTED --proof proof.json

# Verify the proof
kgen determinism verify proof.json
```

## Basic Commands

### Ingestion Pipeline

```bash
# Run full pipeline with all features
kgen ingest run manifest.json \
  --source data.csv \
  --output ./output \
  --deterministic \
  --anchor \
  --json

# Generate mapping from data to ontology
kgen ingest map \
  --source data.csv \
  --ontology ontology.ttl \
  --output mapping.rq

# Validate data without processing
kgen ingest validate \
  --source data.csv \
  --manifest manifest.json \
  --verbose
```

### Artifact Generation

```bash
# Generate from RDF graph
kgen artifact generate \
  --graph knowledge.ttl \
  --template api-service \
  --output ./generated

# Check for drift
kgen artifact drift \
  --directory ./generated \
  --baseline main

# Explain artifacts
kgen artifact explain \
  --file generated/api.yaml
```

### Validation

```bash
# Validate RDF against SHACL
kgen validate graph data.ttl \
  --shacl shapes.ttl \
  --report report.json

# Validate artifacts
kgen validate artifacts ./generated \
  --manifest kpack.json
```

### Determinism & Provenance

```bash
# Create determinism proof
kgen determinism create ./output \
  --inputs ./source \
  --outputs ./generated \
  --proof proof.json

# Verify proof
kgen determinism verify proof.json

# Compare two proofs
kgen determinism compare proof1.json proof2.json

# Anchor to Git
kgen git-anchor create proof.json

# Verify anchor
kgen git-anchor verify HEAD
```

## Project Templates

Initialize projects with templates:

```bash
# Academic paper project
kgen init my-paper --template academic
cd my-paper
kgen artifact generate --graph research.ttl --template paper

# API service project
kgen init my-api --template api-service
cd my-api
kgen artifact generate --graph api.ttl --template openapi

# Compliance project
kgen init compliance --template hipaa
cd compliance
kgen artifact generate --graph patient.ttl --template compliance-report
```

## Testing Your Pipeline

### E2E Pipeline Test

```bash
# Run complete E2E test
npm run test:e2e:pipeline

# Test with GitHub Actions locally
npm run test:e2e:ci

# Debug mode
DEBUG=true node tests/e2e/run-pipeline.js
```

### BDD Testing

```bash
# Run behavior tests
npm run test:cucumber

# Watch mode
npm run test:cucumber:watch

# Specific scenarios
npm run test:cucumber -- --grep "@critical"
```

## Environment Variables

Configure KGEN behavior:

```bash
# Set deterministic mode
export DETERMINISTIC=true

# Set timezone for reproducibility
export TZ=UTC
export LC_ALL=C.UTF-8

# Enable debug output
export DEBUG=true
export KGEN_DEBUG=true

# Use mock LLM (for testing)
export USE_MOCK_LLM=true
```

## Common Workflows

### Data to Knowledge Graph

```bash
# 1. Prepare your data (CSV, JSON, Markdown)
# 2. Create ingestion manifest
# 3. Run ingestion
kgen ingest run manifest.json --source data.csv

# 4. Validate output
kgen validate graph ./INGESTED/output.ttl --shacl shapes.ttl

# 5. Generate artifacts
kgen artifact generate --graph ./INGESTED/output.ttl --template report
```

### CI/CD Integration

```yaml
# .github/workflows/kgen.yml
name: KGEN Pipeline
on: [push]

jobs:
  ingest-generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: npm install -g @kgen/cli
      - run: kgen ingest run manifest.json --source data.csv
      - run: kgen determinism verify ./DETERMINISM/proof.json
```

### Local Development

```bash
# Watch for changes
kgen server start --watch

# Development server
kgen server start --port 3000

# Hot reload templates
kgen template watch --input templates/ --output generated/
```

## Troubleshooting

### Ollama Not Available

If Ollama is not installed or running:

```bash
# Check if Ollama is running
curl http://localhost:11434/api/tags

# Install if needed
curl -fsSL https://ollama.com/install.sh | sh

# Start service
ollama serve &

# Pull model
ollama pull qwen3-coder:30b
```

### Determinism Issues

Ensure environment is configured:

```bash
# Set deterministic environment
export DETERMINISTIC=true
export TZ=UTC
export LC_ALL=C.UTF-8

# Clear cache
rm -rf .kgen/cache

# Run with fixed seed
kgen ingest run manifest.json --seed 42
```

### Git Anchor Failures

Initialize Git if needed:

```bash
# Initialize repository
git init

# Configure notes
git config notes.displayRef refs/notes/kgen

# Create initial commit
git add .
git commit -m "Initial commit"
```

## Next Steps

- 📖 Read the [Ingestion Guide](ingestion-guide.md) for advanced ingestion
- 🧪 Explore [E2E Testing](e2e-testing-guide.md) for pipeline validation
- 📦 Learn about [KPack Integration](KPACK-INTEGRATION.md)
- 🎓 Try the [Examples](../examples/) for real-world usage
- 🤝 Join the [Community](https://github.com/kgen/kgen/discussions)

## Getting Help

```bash
# Built-in help
kgen --help
kgen ingest --help
kgen artifact generate --help

# Documentation
open https://kgen.dev/docs

# Community
open https://github.com/kgen/kgen/discussions
```

---

**Ready to transform your data into knowledge?** Start with the examples and build from there!