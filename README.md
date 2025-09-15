# KGEN - Knowledge Graph Engine

[![npm version](https://img.shields.io/npm/v/@kgen/cli.svg)](https://www.npmjs.com/package/@kgen/cli)
[![Node.js CI](https://github.com/kgen/kgen/workflows/Node.js%20CI/badge.svg)](https://github.com/kgen/kgen/actions)
[![E2E Pipeline](https://github.com/kgen/kgen/workflows/E2E%20Ingest%20Generate/badge.svg)](https://github.com/kgen/kgen/actions)
[![Documentation](https://img.shields.io/badge/docs-kgen.dev-blue.svg)](https://kgen.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**Deterministic artifact generation from RDF knowledge graphs with AI-powered autonomic ingestion.**

KGEN transforms any enterprise data (CSV, JSON, Markdown, Word, PDF) into canonical RDF knowledge graphs through zero-touch AI pipelines, then generates verified artifacts with cryptographic provenance. Built for compliance, determinism, and autonomic operation.

## 🎯 Enterprise Capabilities (V1) - ✅ PRODUCTION READY

### ✅ Autonomic Financial Reporting
- **End-to-End Automation** - Complete quarterly close process automation
- **CSV to Board Reports** - Transform general ledger data into board-ready financial statements
- **Cryptographic Verification** - SHA-256 content hashing with deterministic generation
- **Financial Accuracy** - SPARQL-based calculations with SHACL validation
- **Audit Trail** - Complete provenance from source data to final report

### ✅ Semantic Web Integration
- **OWL Ontologies** - Financial domain modeling with accounting principles
- **SHACL Validation** - Business rule enforcement and data quality gates
- **RDF Knowledge Graphs** - Semantic data transformation and querying
- **SPARQL Analytics** - Complex financial calculations and reporting
- **N3.js Processing** - Production-ready RDF parsing and validation

### Autonomic Ingestion Pipeline
- **Zero-touch operation** - Fully automated document processing
- **AI-powered transpilation** - Qwen3-Coder:30b LLM for intelligent data normalization
- **Multi-format support** - CSV, JSON, Markdown, Word, PDF ingestion
- **SHACL validation gates** - Automatic quarantine of non-conforming data
- **Deterministic outputs** - Temperature=0, seed=42 for reproducible AI processing

### Cryptographic Provenance
- **BLAKE3 content addressing** - Cryptographic integrity for all artifacts
- **Merkle tree proofs** - Hierarchical verification of transformations
- **Git anchoring** - Immutable audit trail via git-notes
- **SLSA attestations** - Supply chain security for generated artifacts
- **KPack bundles** - Self-contained knowledge packages with embedded proofs

## 🚀 Quick Start

### Installation

```bash
# Install globally
npm install -g @kgen/cli

# Or use with npx
npx @kgen/cli --version

# Install with Ollama for AI capabilities
curl -fsSL https://ollama.com/install.sh | sh
ollama pull qwen3-coder:30b
```

### Basic Usage

```bash
# Initialize a new project
kgen init my-project --template academic

# Run autonomic ingestion pipeline
kgen ingest run manifest.json --source data.csv --deterministic

# Generate artifacts from RDF data
kgen artifact generate --graph knowledge.ttl --template api-service

# Create determinism proof
kgen determinism create ./output --proof proof.json

# Anchor proofs to Git
kgen git-anchor create proof.json

# Validate with SHACL shapes
kgen validate graph knowledge.ttl --shacl shapes.ttl
```

## 📊 Production Use Case: Autonomic Financial Reporting

KGEN's flagship capability - **complete automation of quarterly financial reporting**:

```bash
# Run the end-to-end financial reporting test
cd tests/e2e/financial-reporting
node run-test.js

# Results:
# ✅ CSV ledger data → RDF knowledge graph
# ✅ SPARQL financial calculations
# ✅ Board-ready markdown reports
# ✅ Cryptographic verification (SHA-256)
# ✅ Deterministic generation (byte-for-byte identical)
# ✅ Complete audit trail with Git anchoring

# Example Output:
# Revenue: $90,000.00
# COGS: $45,000.00
# Gross Profit: $45,000.00
# Net Income: $38,000.00
```

**Business Value:**
- **Zero manual work** - Complete automation from CSV to board report
- **Mathematical certainty** - SPARQL-based calculations with SHACL validation
- **Audit compliance** - Cryptographic proofs and provenance tracking
- **Enterprise ready** - Production-tested with real financial scenarios

## 🤖 AI-Powered Ingestion

### Zero-Touch Pipeline

```bash
# Create ingestion manifest
cat > sales-ingest.json << EOF
{
  "apiVersion": "kpack/ingest-v1",
  "name": "sales-pipeline",
  "mapping": {
    "model": "qwen3-coder:30b",
    "temperature": 0,
    "seed": 42
  },
  "validation": {
    "shapes": "./shapes.shacl.ttl"
  }
}
EOF

# Run ingestion
kgen ingest run sales-ingest.json \
  --source ./data/sales.xlsx \
  --output ./INGESTED \
  --deterministic \
  --anchor

# Results:
# ✓ Canonical Turtle RDF generated
# ✓ SHACL validation passed
# ✓ Determinism proof created
# ✓ Git anchor attached
```

### Supported Formats

| Format | Extension | Adapter | Features |
|--------|-----------|---------|----------|
| CSV | .csv | ✅ | Headers, custom delimiters |
| JSON | .json, .jsonl | ✅ | Objects, arrays, streaming |
| Excel | .xlsx, .xls | ✅ | Multiple sheets, named ranges |
| Markdown | .md | ✅ | Tables, structured content |
| Word | .docx | ✅ | Table extraction |
| PDF | .pdf | ✅ | Best-effort text extraction |

## ✨ Key Features

### 🎯 Deterministic Generation
- **Byte-identical outputs** from identical inputs across all environments
- **AI determinism** with temperature=0 and fixed seeds
- **Content-addressed caching** with BLAKE3 integrity verification
- **Drift detection** to identify unexpected changes in generated artifacts
- **Merkle tree proofs** for hierarchical verification

### 🧠 Knowledge Graph Native
- **RDF/Turtle support** with N3.js parsing and SPARQL querying
- **SHACL validation** for data quality and business rule enforcement
- **Ontology integration** with schema validation and type checking
- **Pre-computation** of answer slices at build time
- **Universal IR** - All data converts to canonical Turtle RDF

### 🏢 Enterprise Ready
- **Compliance frameworks** for HIPAA, SOX, GDPR, and 21 CFR Part 11
- **Cryptographic provenance** with BLAKE3 signatures and audit trails
- **Security sandboxing** for safe template execution
- **Autonomic operation** via cron, GitHub Actions, or event triggers
- **KPack marketplace** for knowledge package distribution

### 🔧 Developer Experience
- **Git-first workflow** with standard development practices
- **E2E testing** with GitHub Actions and local `act` runner
- **BDD scenarios** with vitest-cucumber for behavior testing
- **19+ CLI commands** covering complete generation lifecycle
- **Template library** with academic, API, and compliance templates

## 🧪 Testing

### Comprehensive Test Suites

```bash
# Run all BDD scenarios (primary testing)
npm run test:cucumber

# Run E2E pipeline tests
npm run test:e2e
npm run test:e2e:pipeline

# Run GitHub Actions locally with act
npm run test:e2e:ci

# Run unit tests
npm test

# Run everything
npm run test:all

# Continuous testing
npm run test:cucumber:watch
```

### E2E Pipeline Verification

```bash
# Test complete ingestion → generation pipeline
node tests/e2e/run-pipeline.js

# Verify determinism (runs pipeline twice)
DEBUG=true node tests/e2e/run-pipeline.js

# Test with GitHub Actions locally
act -W .github/workflows/e2e-ingest-generate.yml
```

### Testing Framework

- **E2E**: Complete pipeline testing with determinism verification
- **BDD**: [vitest-cucumber](https://vitest-cucumber.miceli.click/) with Gherkin scenarios
- **Unit**: [vitest](https://vitest.dev/) for implementation details
- **CI/CD**: GitHub Actions with `act` for local testing
- **Coverage**: c8/v8 with HTML and LCOV reporting

See [docs/e2e-testing-guide.md](docs/e2e-testing-guide.md) for comprehensive testing documentation.

## 📚 Documentation

### Core Documentation
- **[Quick Start Guide](docs/QUICKSTART.md)** - Get running in 5 minutes
- **[Ingestion Guide](docs/ingestion-guide.md)** - Autonomic data ingestion
- **[E2E Testing Guide](docs/e2e-testing-guide.md)** - Pipeline testing
- **[API Reference](docs/API.md)** - Complete CLI reference
- **[KPack Integration](docs/KPACK-INTEGRATION.md)** - Knowledge packages

### Architecture & Design
- **[V1 Final Specification](docs/KGEN-V1-FINAL.md)** - Complete v1 design
- **[Project Charter](docs/KGEN-v1-Charter.md)** - Project scope and objectives
- **[Architecture Decision Records](docs/adr/)** - Design decisions and rationale
- **[Release Notes](RELEASE-NOTES-V1.md)** - Latest features and changes

### Development
- **[Contributing Guide](docs/CONTRIBUTING.md)** - Development guidelines
- **[Vitest Cucumber Guide](docs/VITEST_CUCUMBER_GUIDE.md)** - BDD testing
- **[Validation Report](VALIDATION_REPORT.md)** - Test results

## 🎓 Examples

### Academic Paper Generation
```bash
cd examples/academic-paper
kgen artifact generate --graph research.ttl --template paper --format pdf
```

### API Documentation from Ingested Data
```bash
# Ingest API specification from Markdown
kgen ingest run manifest.json --source api-spec.md

# Generate OpenAPI from RDF
kgen artifact generate --graph ./INGESTED/output.ttl --template openapi
```

### Sales Data Pipeline
```bash
cd examples/ingest-manifests
kgen ingest run sales-data.ingest.json --source ../data/sales.csv

# View results
cat ./INGESTED/*/kpack.json
```

## 🔒 Enterprise Requirements Validation

### Running Compliance Checks

```bash
# Run full E2E validation with act
act -W .github/workflows/e2e-ingest-generate.yml

# Verify determinism
npx kgen determinism verify ./DETERMINISM/proof.json

# Check Git anchoring
npx kgen git-anchor verify HEAD

# Validate SHACL compliance
npx kgen validate graph output.ttl --shacl shapes.ttl
```

### KPIs & Success Metrics

| Metric | Target | Status |
|--------|--------|--------|
| Determinism Rate | 100% | ✅ |
| BDD Test Pass Rate | 100% | ✅ |
| Pipeline Latency | < 5 min | ✅ |
| Proof Coverage | 100% | ✅ |
| SHACL Validation | 100% | ✅ |

## 🛠️ Advanced Features

### KPack Marketplace
```bash
# Publish knowledge package
kgen marketplace publish ./INGESTED/my-kpack \
  --category "business-intelligence" \
  --tags "sales,analytics"

# Search marketplace
kgen marketplace search --category "compliance"

# Install package
kgen marketplace install compliance-pack-v2
```

### Determinism Proofs
```bash
# Create proof
kgen determinism create ./output \
  --inputs ./source \
  --outputs ./generated \
  --proof proof.json

# Verify proof
kgen determinism verify proof.json

# Compare environments
kgen determinism compare proof1.json proof2.json
```

### Git Anchoring
```bash
# Anchor proof to commit
kgen git-anchor create proof.json

# Verify anchor
kgen git-anchor verify HEAD

# List all anchors
git notes --ref=kgen/determinism list
```

## 🤝 Community & Support

### Getting Help
- **📖 Documentation**: [Complete documentation in docs/](docs/)
- **🐙 GitHub Issues**: [Report issues and request features](https://github.com/kgen/kgen/issues)
- **💬 Discussions**: [Community discussions](https://github.com/kgen/kgen/discussions)
- **📧 Enterprise**: Contact for enterprise support

### Contributing
We welcome contributions! See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for guidelines.

- **🐛 Bug Reports**: Use issue templates with BDD scenarios
- **✨ Feature Requests**: Describe use cases with Gherkin scenarios
- **📖 Documentation**: Improve guides and examples
- **🧪 Testing**: Add E2E scenarios and unit tests

### Testing Contributions

All contributions must include:
1. **E2E tests** for pipeline changes in `tests/e2e/`
2. **Gherkin scenarios** describing behavior in `tests/features/`
3. **Step definitions** implementing test automation
4. **Unit tests** for implementation details

```bash
# Before submitting PRs
npm run test:all

# Run critical scenarios
npm run test:cucumber -- --grep="@critical"

# Verify E2E pipeline
npm run test:e2e:pipeline
```

## 📄 License

KGEN is released under the [MIT License](LICENSE).

---

<div align="center">

**Built with ❤️ by the KGEN community**

*Transforming knowledge graphs into deterministic truth since 2024*

[Website](https://kgen.dev) • [Documentation](docs/) • [Examples](examples/) • [Issues](https://github.com/kgen/kgen/issues)

</div>