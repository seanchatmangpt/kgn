# KGEN - Knowledge Graph Engine

[![npm version](https://img.shields.io/npm/v/@kgen/cli.svg)](https://www.npmjs.com/package/@kgen/cli)
[![Node.js CI](https://github.com/kgen/kgen/workflows/Node.js%20CI/badge.svg)](https://github.com/kgen/kgen/actions)
[![Documentation](https://img.shields.io/badge/docs-kgen.dev-blue.svg)](https://kgen.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**Deterministic artifact generation from RDF knowledge graphs.**

KGEN transforms semantic web data into various output formats through template-driven generation, ensuring complete reproducibility and provenance tracking. Perfect for documentation generation, compliance reporting, and semantic web applications.

## 🚀 Quick Start

### Installation

```bash
# Install globally
npm install -g @kgen/cli

# Or use with npx
npx @kgen/cli --version
```

### Basic Usage

```bash
# Initialize a new project
kgen init my-project --template academic

# Generate artifacts from RDF data
kgen generate charter.njk --data project.ttl --format pdf

# Validate RDF against SHACL shapes
kgen validate project.ttl --shapes shapes.ttl

# Check for drift in generated artifacts
kgen drift check --baseline main
```

## ✨ Key Features

### 🎯 Deterministic Generation
- **Byte-identical outputs** from identical inputs across all environments
- **Content-addressed caching** with SHA-256 integrity verification
- **Drift detection** to identify unexpected changes in generated artifacts

### 🧠 Semantic Web Native
- **RDF/Turtle support** with N3.js parsing and SPARQL querying
- **SHACL validation** for data quality and business rule enforcement
- **Ontology integration** with reasoning and inference capabilities

### 🏢 Enterprise Ready
- **Compliance frameworks** for HIPAA, SOX, GDPR, and 21 CFR Part 11
- **Cryptographic provenance** with digital signatures and audit trails
- **Security sandboxing** for safe template execution

### 🔧 Developer Experience
- **Git-first workflow** with standard development practices
- **19 CLI commands** covering complete generation lifecycle
- **Template library** with academic, API, and compliance templates
- **Hot reloading** with development server and file watching

## 📚 Documentation

- **[Getting Started Guide](docs/guides/getting-started.md)** - Complete tutorial and walkthrough
- **[API Reference](docs/API.md)** - Comprehensive API documentation
- **[Architecture Decision Records](docs/adr/)** - Design decisions and rationale
- **[Project Charter](docs/KGEN-v1-Charter.md)** - Project scope and objectives
- **[Contributing Guide](docs/CONTRIBUTING.md)** - Development and contribution guidelines

## 🎓 Examples

### Academic Paper Generation
```bash
cd examples/academic-paper
kgen generate paper.njk --data research.ttl --format pdf
```

### API Documentation
```bash
cd examples/api-service  
kgen generate openapi.njk --data api-spec.ttl --format json
```

### Workshop Tutorial
Complete self-hosting demonstration:
```bash
cd examples/workshop
node bootstrap/kgen-bootstrap.js
# Generates all documentation from RDF data
```

## 🤝 Community & Support

### Getting Help
- **📖 Documentation**: [Complete documentation in docs/](docs/)
- **🐙 GitHub Issues**: [Report issues and request features](https://github.com/kgen/kgen/issues)
- **💬 Discussions**: [Community discussions](https://github.com/kgen/kgen/discussions)

### Contributing
We welcome contributions! See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) for guidelines.

- **🐛 Bug Reports**: Use issue templates
- **✨ Feature Requests**: Describe use cases
- **📖 Documentation**: Improve guides and examples
- **🧪 Testing**: Add test cases and examples

## 📄 License

KGEN is released under the [MIT License](LICENSE).

---

<div align="center">

**Built with ❤️ by the KGEN community**

*Transforming knowledge graphs into action since 2024*

</div>
