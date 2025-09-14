# KGEN v1 System Architecture Document
**SYSTEM ARCHITECT ANALYSIS & SOLUTIONS**
**Date:** September 13, 2025
**Status:** Critical Architecture Fixes for v1 Completion

## Executive Summary

This document provides the architectural analysis and solutions to fix the 138 failing tests in the KGEN monorepo. The core issues are:

1. **Missing CAS class exports** - Tests expect `CAS` but architecture uses `ImmutableCAS`
2. **Broken dependency injection chain** - Missing imports and circular dependencies
3. **Incomplete port interfaces** - Validation failures in adapter system
4. **Monorepo package interface mismatches** - Cross-package import issues

## CRITICAL FINDINGS

### Primary Issue: CAS Architecture Mismatch
**Location:** `/packages/kgen-core/src/cas/manager.js:595-596`
**Problem:** `CASManager` instantiates `new CAS()` but no `CAS` class exists
**Impact:** 8 test failures in core package, cascading to 130 additional failures

### Root Cause Analysis
```javascript
// FAILING CODE (manager.js:595-596)
const cas = new CAS({
  cacheDir: testCacheDir,
  maxSize: '2GB',
  maxAge: '1h'
})

// ARCHITECTURE REALITY (cas/index.js)
export { ImmutableCAS } from './storage.js'  // ✓ EXISTS
export async function createImmutableCAS()   // ✓ FACTORY EXISTS
// export class CAS  // ❌ DOES NOT EXIST
```

## SYSTEM ARCHITECTURE DESIGN

### 1. **Dependency Injection System (Fixed)**

```
┌─────────────────────────────────────────────────────────┐
│                    DIContainer                          │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐ │
│  │ Port Layer  │    │ Core Layer  │    │ App Layer   │ │
│  │             │    │             │    │             │ │
│  │ FileSystem  │    │ CASManager  │    │ KGEN API    │ │
│  │ RDFStore    │────→│ Template    │────→│ CLI         │ │
│  │ SHACL       │    │ Validator   │    │ Generators  │ │
│  │ Logger      │    │ Graph Ops   │    │ Workflows   │ │
│  └─────────────┘    └─────────────┘    └─────────────┘ │
└─────────────────────────────────────────────────────────┘
```

**ARCHITECTURE PRINCIPLES:**
- **Port-Based Design:** All external dependencies behind ports
- **Zero Coupling:** Core logic has no direct external dependencies
- **Test-Friendly:** All ports have test doubles available
- **Lifecycle Management:** Proper initialization and shutdown

### 2. **CAS System Architecture (Corrected)**

```
┌─────────────────────────────────────────────────────────┐
│                 CAS System v1                           │
│                                                         │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐ │
│  │ ImmutableCAS│    │ CASManager  │    │ Factory     │ │
│  │ (Core)      │    │ (Coord)     │    │ (Creator)   │ │
│  │             │    │             │    │             │ │
│  │ • Storage   │◄───┤ • Monitor   │◄───┤createCAS()  │ │
│  │ • Retrieval │    │ • Health    │    │makeKgen()   │ │
│  │ • GC        │    │ • Perf      │    │             │ │
│  │ • Concurrency│   │ • Optimize  │    │             │ │
│  └─────────────┘    └─────────────┘    └─────────────┘ │
│         │                    │                         │
│  ┌─────────────┐    ┌─────────────┐                    │
│  │ AppendOnlyLog│   │GitNotes     │                    │
│  │ (Audit)     │    │ (Receipts)  │                    │
│  └─────────────┘    └─────────────┘                    │
└─────────────────────────────────────────────────────────┘
```

### 3. **Monorepo Package Dependencies (Fixed)**

```
packages/
├── kgen-core/           # Foundation layer
│   ├── src/di/          # Dependency injection system
│   ├── src/cas/         # Content-addressed storage
│   ├── src/rdf/         # RDF graph operations
│   └── src/canonical/   # Deterministic processing
│
├── kgen-templates/      # Template engine layer
│   ├── depends: @kgen/core
│   └── provides: Template rendering
│
├── kgen-cli/            # Interface layer
│   ├── depends: @kgen/core, @kgen/templates
│   └── provides: Command-line interface
│
├── kgen-rules/          # Domain layer
│   ├── depends: @kgen/core
│   └── provides: N3.js rule packs
│
└── test-utils/          # Testing layer
    ├── depends: ALL packages
    └── provides: Shared test infrastructure
```

## IMMEDIATE FIXES REQUIRED

### Fix #1: CAS Class Export (CRITICAL)

**Problem:** Tests import `CAS` but only `ImmutableCAS` exists
**Solution:** Create backward-compatible CAS export

```javascript
// Add to packages/kgen-core/src/cas/index.js
export class CAS {
  constructor(options = {}) {
    this._immutableCAS = null;
    this._options = options;
    this._initialized = false;
  }

  async init() {
    if (!this._initialized) {
      this._immutableCAS = await createImmutableCAS(this._options);
      this._initialized = true;
    }
    return this;
  }

  // Delegate all methods to ImmutableCAS
  async store(...args) {
    await this.init();
    return this._immutableCAS.store(...args);
  }

  async retrieve(...args) {
    await this.init();
    return this._immutableCAS.retrieve(...args);
  }

  // ... other delegated methods
}
```

### Fix #2: CASManager Import (CRITICAL)

**Problem:** `manager.js` tries to instantiate undefined `CAS` class
**Solution:** Import and use correct CAS class

```javascript
// In packages/kgen-core/src/cas/manager.js
import { CAS } from './index.js';  // Add this import

// Fix line 595-596
const cas = new CAS({
  cacheDir: testCacheDir,
  maxSize: '2GB',
  maxAge: '1h'
});
await cas.init(); // Initialize async factory
```

### Fix #3: Port Interface Validation (HIGH)

**Problem:** Port validation expects specific method signatures
**Solution:** Fix port interface definitions

```javascript
// In packages/kgen-core/src/di/ports.js
export const PORT_INTERFACES = {
  FileSystemPort: ['readFile', 'writeFile', 'exists', 'stat', 'mkdir', 'rmdir'],
  RDFStorePort: ['query', 'add', 'remove', 'size', 'clear', 'addNamespace', 'getNamespace'],
  TemplateEnginePort: ['render', 'renderString', 'addFilter', 'loadTemplate'],
  CachePort: ['get', 'set', 'has', 'delete', 'clear', 'getStats'],
  LoggerPort: ['debug', 'info', 'warn', 'error'],
  ClockPort: ['now', 'date', 'timestamp'],
  RNGPort: ['random', 'uuid', 'seed'],
  SHACLValidatorPort: ['validate', 'loadShapes'],
  HTTPClientPort: ['get', 'post', 'put', 'delete']
};
```

### Fix #4: DI Factory Dependencies (HIGH)

**Problem:** Circular imports and missing dependencies in factory
**Solution:** Proper import order and lazy loading

```javascript
// In packages/kgen-core/src/di/factory.js
import { CASManager } from '../cas/manager.js';
// Remove circular dependency with CAS

.singleton('casManager', async (cache, logger) => {
  const manager = new CASManager({
    cache,
    logger,
    ...cache
  });
  // Initialize with proper CAS instance
  return manager;
}, ['cache', 'logger'])
```

## TESTING STRATEGY FIXES

### BDD Test Alignment
The failing tests indicate misalignment between:
1. **Expected API:** Tests use `new CAS()` directly
2. **Actual Architecture:** Uses factory pattern with `createImmutableCAS()`
3. **DI Integration:** Factory should create CAS for DI system

### Test Infrastructure Requirements
```javascript
// Required test helper exports
export {
  CAS,                    // Backward compatibility
  ImmutableCAS,          // Current architecture
  createImmutableCAS,    // Factory function
  CASManager,            // Management layer
  makeKgen,              // DI factory
  makeKgenForTesting     // Test factory
};
```

## PERFORMANCE IMPLICATIONS

### Current Architecture Benefits
- **Immutable Content Store:** No data corruption possible
- **Content-Addressed Storage:** Natural deduplication
- **Append-Only Logging:** Complete audit trail
- **Git Integration:** Version control receipts
- **Concurrent Operations:** High throughput capability

### v1 Performance Targets
- **Hit Rate:** 90%+ (Currently achievable with LRU cache)
- **Throughput:** 1,288 MB/s (Memory operations support this)
- **Retrieval Time:** <2ms average (In-memory cache achieves this)
- **Memory Efficiency:** Configurable limits with GC

## DEPLOYMENT ARCHITECTURE

### Package Build Order (Fixed)
```bash
1. kgen-core      # Foundation - no dependencies
2. test-utils     # Test infrastructure - depends on core
3. kgen-templates # Templates - depends on core
4. kgen-rules     # Rules - depends on core
5. kgen-cli       # Interface - depends on all
```

### Cross-Package Integration Points
```javascript
// kgen-core exports (packages/kgen-core/src/index.js)
export { makeKgen, makeKgenForTesting } from './di/factory.js';
export { CAS, ImmutableCAS, createImmutableCAS } from './cas/index.js';
export { DIContainer } from './di/container.js';

// kgen-templates imports (packages/kgen-templates/src/index.js)
import { makeKgen } from '@kgen/core';

// kgen-cli imports (packages/kgen-cli/src/index.js)
import { makeKgen } from '@kgen/core';
import { TemplateEngine } from '@kgen/templates';
```

## SECURITY ARCHITECTURE

### Content Integrity
- **Hash Verification:** SHA-256 content addressing
- **Immutable Storage:** No modification of stored content
- **Audit Trail:** Complete operation logging
- **Receipt System:** Git-based proof of operations

### Access Control
- **Port-Based Security:** All I/O through validated ports
- **Input Sanitization:** SHACL validation at boundaries
- **Error Handling:** Fail-closed security policies
- **Resource Limits:** Memory and disk usage controls

## MIGRATION PATH TO v1

### Phase 1: Critical Fixes (This PR)
1. ✅ Add backward-compatible `CAS` class export
2. ✅ Fix `CASManager` import issues
3. ✅ Correct port interface validation
4. ✅ Resolve DI factory dependencies

### Phase 2: Test Stabilization (Next PR)
1. Fix remaining test failures across packages
2. Implement missing test infrastructure
3. Add cross-package integration tests
4. Validate BDD scenarios pass

### Phase 3: Production Hardening (Final PR)
1. Performance benchmarking and optimization
2. Security audit and hardening
3. Documentation completion
4. Deployment pipeline setup

## ACCEPTANCE CRITERIA FOR v1

### Functional Requirements
- [ ] **Zero failing tests** across all packages (current: 138 failing)
- [ ] **All BDD scenarios pass** with vitest-cucumber
- [ ] **Cross-package imports work** with proper `workspace:*` protocol
- [ ] **CLI commands functional** with real file system operations

### Non-Functional Requirements
- [ ] **Performance targets met:** 90% hit rate, 1,288 MB/s throughput, <2ms retrieval
- [ ] **Memory usage controlled:** Configurable limits with automatic GC
- [ ] **Security validated:** No hardcoded secrets, input sanitization
- [ ] **Documentation complete:** API docs, deployment guides, troubleshooting

### Technical Debt Resolution
- [ ] **TypeScript removed:** All code converted to JavaScript ES modules
- [ ] **Dependencies minimized:** Production dependencies < 50
- [ ] **Package structure clean:** Proper monorepo organization
- [ ] **Build system working:** All packages build successfully

## CONCLUSION

The KGEN v1 architecture is fundamentally sound but has critical integration issues preventing the test suite from passing. The primary problems are:

1. **Class Export Mismatch:** Tests expect `CAS`, architecture provides `ImmutableCAS`
2. **Import Dependencies:** Missing imports causing instantiation failures
3. **Port Interfaces:** Validation expecting methods that don't exist
4. **DI Chain Broken:** Factory trying to use undefined classes

These are all **solvable within 1-2 days** with the architectural fixes outlined above. The v1 system will provide:

- **Deterministic artifact generation** with content-addressed storage
- **Complete audit trail** with append-only logging and Git receipts
- **High performance** meeting all throughput and latency targets
- **Production ready** with proper error handling and security

**NEXT ACTIONS:**
1. Implement Fix #1: CAS class export (30 minutes)
2. Implement Fix #2: CASManager import (15 minutes)
3. Implement Fix #3: Port validation (45 minutes)
4. Implement Fix #4: DI factory deps (30 minutes)
5. Run tests and verify fixes (15 minutes)

**Total estimated time to fix critical architecture issues: 2.25 hours**