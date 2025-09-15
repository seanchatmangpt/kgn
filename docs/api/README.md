# KGEN v1.0 API Documentation

Welcome to the KGEN (Knowledge Graph Enhanced Code Generation) API documentation. This comprehensive guide covers all public APIs, CLI commands, port interfaces, and template systems.

## 🎯 Quick Navigation

### Core APIs
- [**@kgen/core API Reference**](./core-api.md) - Core engine, RDF processing, CAS system
- [**@kgen/templates API Reference**](./templates-api.md) - Template engine, filters, injection system
- [**CLI Commands Reference**](./cli-api.md) - Complete command-line interface

### Port System
- [**Port Interfaces Documentation**](./ports-api.md) - SignPort, GitPort, PackPort interfaces
- [**Integrated Workflows**](./workflows-api.md) - ByteStar compliance, attestation workflows

### Template System
- [**Template Engine API Reference**](./template-engine-api.md) - Complete template engine with 4-phase pipeline
- [**Filter System Reference**](./filters-api.md) - Complete filter library with examples

### Migration & Guides
- [**Unjucks to KGEN Migration Guide**](./migration-guide.md) - Step-by-step migration from Unjucks
- [**Performance Optimization Guide**](./performance-guide.md) - Optimization strategies and benchmarking

## 🚀 Getting Started

### Installation
```bash
npm install @kgen/core @kgen/cli @kgen/templates
```

### Basic Usage
```javascript
import { makeKgen } from '@kgen/core';
import { createEngine } from '@kgen/templates';

// Create KGEN instance
const kgen = await makeKgen();

// Create template engine
const templateEngine = createEngine({
  deterministicMode: true,
  enableInjection: true
});

// Generate artifacts
const result = await kgen.generateArtifact({
  graph: './knowledge/api-model.ttl',
  template: 'api-service',
  output: './generated/'
});
```

### CLI Quick Start
```bash
# Initialize new project
kgen init

# Generate artifacts interactively
kgen artifact generate

# List available generators
kgen generators list

# Execute specific generator
kgen generators execute api-service --interactive
```

## 📋 API Overview

### Core Components

| Component | Description | Package |
|-----------|-------------|---------|
| **Core Engine** | RDF processing, CAS, dependency injection | `@kgen/core` |
| **Template Engine** | Nunjucks-based templating with deterministic rendering | `@kgen/templates` |
| **CLI Interface** | Interactive command-line tools | `@kgen/cli` |
| **Port System** | External integrations (Git, Signing, Packaging) | `@kgen/core/ports` |

### Key Features

- **Deterministic Generation** - Same input always produces identical output
- **Content-Addressed Storage** - Immutable artifact storage with provenance
- **RDF Knowledge Graphs** - SPARQL-based data processing
- **Interactive CLI** - Context-aware prompts and help system
- **Extensible Templates** - Rich filter system with inheritance
- **Cryptographic Attestation** - Signed artifacts with audit trails

## 🧪 Testing & Validation

All APIs are thoroughly tested with:
- **BDD Scenarios** - Behavior-driven development with vitest-cucumber
- **Unit Tests** - Comprehensive implementation coverage
- **Integration Tests** - End-to-end workflow validation
- **Performance Benchmarks** - Optimized for production workloads

### Running Tests
```bash
# BDD tests
npm run test:cucumber

# Unit tests
npm test

# Full test suite
npm run test:all

# Performance benchmarks
npm run benchmark
```

## 🔧 Configuration

### Global Configuration
```javascript
// kgen.config.js
export default {
  templates: {
    deterministicMode: true,
    cacheEnabled: true,
    customFilters: './filters/'
  },
  core: {
    casStorage: './.kgen/cas',
    enablePorts: true
  },
  cli: {
    interactive: true,
    format: 'auto'
  }
};
```

### Environment Variables
```bash
# Core settings
KGEN_CAS_STORAGE=./.kgen/cas
KGEN_CACHE_SIZE=1000

# Template settings
KGEN_DETERMINISTIC_MODE=true
KGEN_TEMPLATE_PATH=./templates

# CLI settings
KGEN_FORMAT=json
KGEN_VERBOSE=false
```

## 📚 Advanced Topics

- [**Custom Filter Development**](./filters-api.md#custom-filters)
- [**Template Inheritance Patterns**](./template-engine.md#inheritance)
- [**Injection System Usage**](./templates-api.md#injection-system)
- [**Performance Optimization**](./performance-guide.md)
- [**Cryptographic Signing**](./ports-api.md#sign-port)
- [**Git Integration**](./ports-api.md#git-port)

## 🛠️ Contributing

See the [contribution guidelines](../CONTRIBUTING.md) for information on:
- API design patterns
- Testing requirements
- Documentation standards
- Performance considerations

## 📄 License

KGEN is released under the MIT License. See [LICENSE](../../LICENSE) for details.

---

**Version:** v1.0.0
**Last Updated:** September 2024
**Compatibility:** Node.js 18+ required