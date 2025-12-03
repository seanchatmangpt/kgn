# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2025-12-03

### Added

- **3-Level Intelligent Cache**: Upgraded CacheManager with L1/L2/L3 hierarchy
  - L1: 1,000 hot entries (sub-ms access)
  - L2: 5,000 warm entries (ms access)
  - L3: 15,000 cold entries (disk-like latency)
  - Intelligent promotion: L3→L2 after 1+ access, L2→L1 after 3+ accesses
  - Comprehensive statistics tracking (hits/misses per level, promotions, evictions)
  - Cache warm-up capability for pre-populating hot data

- **PlantUML Architecture Diagrams**: 4 new C4 diagrams in `docs/architecture/`
  - `rdf-engine-c4-component.puml` - RDF Engine component diagram
  - `rdf-processing-pipeline.puml` - 8-step deterministic processing flow
  - `hexagonal-architecture.puml` - Ports & adapters pattern
  - `cache-hierarchy.puml` - 3-level cache visualization

- **80/20 Validation Tests**: Comprehensive test suite validating core features
  - 26 tests covering 9 test suites
  - Cache hit rate validation (90%+ target achieved: 90.9%)
  - Deterministic output verification
  - SHACL validation testing
  - SPARQL query execution tests
  - Timeout handling tests
  - Cache promotion tests
  - Transaction coordinator tests
  - Template rendering tests
  - Engine statistics tests

### Changed

- Updated `unrdf` dependency from v4.0.0 to v4.1.1
- Renamed packages from `@kgen/*` scope to unscoped `kgn-*` format for npm publishing

### Performance

- Cache hit rate: 90.9% (target: 90%+)
- 3-Level Cache hit rate: 100%
- L1 Hit Rate: 70% (hot cache effective)
- Promotions working correctly: L3→L2 and L2→L1

## [1.0.0] - 2025-12-02

### Added

- Initial release of KGN (Knowledge Graph Enhanced Code Generation)
- Core RDF engine with unrdf v4.0.0 backend
- SPARQL query execution with deterministic result ordering
- SHACL validation support
- Nunjucks template rendering with custom filters
- Atomic transaction support with idempotency tracking
- Timeout/cancellation handling with AbortController
- Graph canonicalization and SHA-256 hashing
- Multi-format parsing (Turtle, JSON-LD)

### Packages

- `kgn-core` - Core engine and RDF processing
- `kgn-cli` - Command-line interface
- `kgn-schemas` - JSON schemas for validation
- `kgn-templates` - Template packs
- `kgn-rules` - N3.js rule packs
- `kgn-adapters` - Output format adapters
- `kgn-test-utils` - Shared test utilities
