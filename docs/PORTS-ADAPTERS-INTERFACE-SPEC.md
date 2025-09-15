# KGEN PORTS & ADAPTERS INTERFACE SPECIFICATION
**Complete Technical Specification for Port Contracts**

**Generated**: 2025-09-14
**Architect**: System Architecture Designer (Ultra-Intelligence)
**Purpose**: Definitive interface contracts for KGEN adapter implementations
**Reference**: REFACTOR.md PlantUML diagrams

---

## 🏗️ ARCHITECTURAL OVERVIEW

### Ports & Adapters Pattern Implementation

```plantuml
@startuml KGEN_Ports_Adapters_Detail
!define INTERFACE interface
!define IMPLEMENTATION class

package "Core (Pure Functional)" {
  INTERFACE CasPort {
    +get(hex: string): Uint8Array|Buffer|string
    +put(bytes: Uint8Array|Buffer|string): string
  }

  INTERFACE UriResolverPort {
    +resolve(uri: string): {digest, bytes, text}
  }

  INTERFACE RdfPort {
    +parseTurtle(ttl: string): RDFStore
    +validateShacl(data: RDFStore, shapes: string): {conformant: true}
    +runSparql(query: string, data: RDFStore): Promise<Select|Ask>
  }

  INTERFACE TemplatePort {
    +render(templateText: string, ctx: object): Uint8Array
  }

  INTERFACE GitPort {
    +head(): string
    +anchor(noteBase64: string): {commit, noteBase64}
  }

  INTERFACE RegistryPort {
    +publish(manifest: any, blob: Uint8Array): string
    +fetch(uri: string): Uint8Array
  }

  INTERFACE SigningPort {
    +sign(bytes: Uint8Array|Buffer|string): Uint8Array
    +verify(bytes: Uint8Array|Buffer|string, sig: Uint8Array): boolean
  }

  INTERFACE HashPort {
    +b3hex(bytes: Uint8Array|Buffer|string): string
  }

  INTERFACE CanonPort {
    +json(obj: any): string
    +turtle(ttl: string): string
  }

  class Engine {
    +loadContract(frontmatterObj)
    +buildContext(resolved): Promise
    +render(templateUri, ctxObj): Uint8Array
    +proof(fm, outputs): object
  }
}

package "Adapters (Side Effects)" {
  IMPLEMENTATION FsCasAdapter implements CasPort
  IMPLEMENTATION UriResolverAdapter implements UriResolverPort
  IMPLEMENTATION N3RdfAdapter implements RdfPort
  IMPLEMENTATION NunjucksTemplateAdapter implements TemplatePort
  IMPLEMENTATION IsomorphicGitAdapter implements GitPort
  IMPLEMENTATION PacoteRegistryAdapter implements RegistryPort
  IMPLEMENTATION SigstoreAdapter implements SigningPort
  IMPLEMENTATION Blake3HashAdapter implements HashPort
  IMPLEMENTATION CanonAdapter implements CanonPort
}

Engine ..> CasPort
Engine ..> UriResolverPort
Engine ..> RdfPort
Engine ..> TemplatePort
Engine ..> GitPort
Engine ..> RegistryPort
Engine ..> SigningPort
Engine ..> HashPort
Engine ..> CanonPort

@enduml
```

---

## 📋 PORT INTERFACE CONTRACTS

### 1. CasPort (Content-Addressed Storage)

```javascript
/**
 * Content-Addressed Storage port for immutable blob storage
 * @interface CasPort
 */
export const CasPort = {
  /**
   * Retrieve content by hex digest
   * @param {string} hex - BLAKE3 hex digest
   * @returns {Uint8Array|Buffer|string} Content bytes or text
   * @throws {Error} If hex not found in storage
   */
  get: (hex) => {},

  /**
   * Store content and return digest
   * @param {Uint8Array|Buffer|string} bytes - Content to store
   * @returns {string} BLAKE3 hex digest
   * @throws {Error} If storage operation fails
   */
  put: (bytes) => {}
};
```

**Implementation Requirements:**
- Must use BLAKE3 hashing for content addressing
- Must be idempotent (same content → same digest)
- Must handle binary and text content
- Should implement LRU eviction for cache management
- Must persist storage across process restarts

**Test Interface:**
```javascript
describe('CasPort', () => {
  it('should store and retrieve content deterministically', () => {
    const content = 'test content';
    const digest1 = casPort.put(content);
    const digest2 = casPort.put(content);
    expect(digest1).toEqual(digest2);
    expect(casPort.get(digest1)).toEqual(content);
  });
});
```

---

### 2. UriResolverPort (URI Resolution)

```javascript
/**
 * URI resolution port for content-addressed URIs
 * @interface UriResolverPort
 */
export const UriResolverPort = {
  /**
   * Resolve URI to content with verification
   * @param {string} uri - Content URI (blake3://, kpack://, file://, https://)
   * @returns {{digest: string, bytes: Uint8Array, text: string}} Resolved content
   * @throws {Error} If URI cannot be resolved or digest mismatch
   */
  resolve: (uri) => {}
};
```

**URI Formats Supported:**
- `blake3://hex` - Direct content-addressed reference
- `kpack://blake3:hex` - KPack registry reference
- `file://path` - Local filesystem reference
- `https://url` - Remote HTTP reference

**Implementation Requirements:**
- Must verify digest matches content for blake3:// URIs
- Must cache resolved content using CasPort
- Must handle redirects and content negotiation for HTTP
- Must support streaming for large content

**Test Interface:**
```javascript
describe('UriResolverPort', () => {
  it('should resolve and verify content-addressed URIs', async () => {
    const uri = 'blake3://1234567890abcdef...';
    const result = await uriResolver.resolve(uri);
    expect(result.digest).toEqual('1234567890abcdef...');
    expect(result.bytes).toBeInstanceOf(Uint8Array);
    expect(result.text).toEqual(new TextDecoder().decode(result.bytes));
  });
});
```

---

### 3. RdfPort (RDF Processing)

```javascript
/**
 * RDF processing port for semantic operations
 * @interface RdfPort
 */
export const RdfPort = {
  /**
   * Parse Turtle/RDF into queryable store
   * @param {string} ttl - Turtle/RDF content
   * @returns {RDFStore} N3.js Store or compatible interface
   * @throws {Error} If parsing fails
   */
  parseTurtle: (ttl) => {},

  /**
   * Validate RDF data against SHACL shapes
   * @param {RDFStore} data - RDF data store
   * @param {string} shapesTtl - SHACL shapes in Turtle
   * @returns {{conformant: boolean, violations?: Array}} Validation result
   * @throws {Error} If validation engine fails
   */
  validateShacl: (data, shapesTtl) => {},

  /**
   * Execute SPARQL-like query on RDF store
   * @param {string} query - SPARQL query string
   * @param {RDFStore} data - RDF data store
   * @returns {Promise<{type: 'select'|'ask', head?: Array, rows?: Array, boolean?: boolean}>}
   * @throws {Error} If query execution fails
   */
  runSparql: (query, data) => {}
};
```

**Implementation Requirements:**
- Must use N3.js Store for compatibility with existing code
- Must support Turtle, N-Triples, and JSON-LD formats
- Must implement SHACL validation (basic constraint checking)
- Must support SELECT and ASK query types
- Should optimize for common query patterns

**Test Interface:**
```javascript
describe('RdfPort', () => {
  it('should parse Turtle and execute SPARQL queries', async () => {
    const ttl = '@prefix ex: <http://example.org/> . ex:subject ex:predicate "value" .';
    const store = rdfPort.parseTurtle(ttl);

    const query = 'SELECT ?s ?p ?o WHERE { ?s ?p ?o }';
    const result = await rdfPort.runSparql(query, store);

    expect(result.type).toEqual('select');
    expect(result.rows).toHaveLength(1);
  });
});
```

---

### 4. TemplatePort (Template Rendering)

```javascript
/**
 * Template rendering port for deterministic code generation
 * @interface TemplatePort
 */
export const TemplatePort = {
  /**
   * Render template with context to binary output
   * @param {string} templateText - Template source code
   * @param {object} ctx - Template context variables
   * @returns {Uint8Array} Rendered output as bytes
   * @throws {Error} If template compilation or rendering fails
   */
  render: (templateText, ctx) => {}
};
```

**Context Object Structure:**
```javascript
const templateContext = {
  // Semantic data from RDF queries
  slices: {
    classes: { type: 'select', head: ['class', 'label'], rows: [...] },
    properties: { type: 'select', head: ['prop', 'domain'], rows: [...] }
  },

  // Metadata for deterministic rendering
  meta: {
    determinism: { seed: 'abc123', tz: 'UTC', toolchain: 'kgen-v1.0.0' },
    inputs: { ontologies: {...}, shapes: {...}, queries: {...} },
    slices: { count: 2, merkle: 'def456' },
    graphs: { quads: 1234 }
  },

  // Stable canonical JSON representation
  stable: '{"classes":[...],"meta":{...}}',

  // Deterministic context
  seed: 'abc123',
  tz: 'UTC'
};
```

**Implementation Requirements:**
- Must produce deterministic output (same context → same result)
- Must support Nunjucks template syntax for compatibility
- Must handle binary output generation (images, PDFs, etc.)
- Should provide template compilation caching
- Must sanitize template context to prevent code injection

**Test Interface:**
```javascript
describe('TemplatePort', () => {
  it('should render templates deterministically', () => {
    const template = 'Hello {{name}}!';
    const context = { name: 'World' };

    const output1 = templatePort.render(template, context);
    const output2 = templatePort.render(template, context);

    expect(output1).toEqual(output2);
    expect(new TextDecoder().decode(output1)).toEqual('Hello World!');
  });
});
```

---

### 5. GitPort (Git Operations)

```javascript
/**
 * Git operations port for provenance anchoring
 * @interface GitPort
 */
export const GitPort = {
  /**
   * Get current HEAD commit SHA
   * @returns {string} 40-character SHA-1 hash
   * @throws {Error} If not in git repository or HEAD invalid
   */
  head: () => {},

  /**
   * Anchor proof as git note
   * @param {string} noteBase64 - Base64-encoded note content
   * @returns {{commit: string, noteBase64: string}} Anchoring result
   * @throws {Error} If git operation fails
   */
  anchor: (noteBase64) => {}
};
```

**Implementation Requirements:**
- Must use isomorphic-git for browser/Node.js compatibility
- Must handle git repositories with or without remotes
- Must create git notes for provenance tracking
- Should validate git repository state before operations
- Must handle authentication for remote operations

**Test Interface:**
```javascript
describe('GitPort', () => {
  it('should get HEAD and anchor notes', () => {
    const head = gitPort.head();
    expect(head).toMatch(/^[a-f0-9]{40}$/);

    const proof = btoa(JSON.stringify({ proof: 'test' }));
    const result = gitPort.anchor(proof);

    expect(result.commit).toMatch(/^[a-f0-9]{40}$/);
    expect(result.noteBase64).toEqual(proof);
  });
});
```

---

### 6. RegistryPort (Package Registry)

```javascript
/**
 * Package registry port for KPack distribution
 * @interface RegistryPort
 */
export const RegistryPort = {
  /**
   * Publish KPack to registry
   * @param {object} manifest - KPack manifest object
   * @param {Uint8Array} blob - Compressed package blob
   * @returns {string} Published URI (kpack://blake3:...)
   * @throws {Error} If publishing fails
   */
  publish: (manifest, blob) => {},

  /**
   * Fetch KPack from registry
   * @param {string} uri - KPack URI to fetch
   * @returns {Uint8Array} Package blob content
   * @throws {Error} If package not found or fetch fails
   */
  fetch: (uri) => {}
};
```

**Implementation Requirements:**
- Must use Pacote for npm-compatible registry operations
- Must support private and public registries
- Must verify package integrity using Blake3 digests
- Should implement package caching for performance
- Must handle authentication and authorization

**Test Interface:**
```javascript
describe('RegistryPort', () => {
  it('should publish and fetch KPacks', async () => {
    const manifest = { name: 'test-kpack', version: '1.0.0' };
    const blob = new Uint8Array([1, 2, 3, 4]);

    const uri = await registryPort.publish(manifest, blob);
    expect(uri).toMatch(/^kpack:\/\/blake3:[a-f0-9]+$/);

    const fetched = await registryPort.fetch(uri);
    expect(fetched).toEqual(blob);
  });
});
```

---

### 7. SigningPort (Cryptographic Signing)

```javascript
/**
 * Cryptographic signing port for attestation
 * @interface SigningPort
 */
export const SigningPort = {
  /**
   * Sign content with private key
   * @param {Uint8Array|Buffer|string} bytes - Content to sign
   * @returns {Uint8Array} Digital signature
   * @throws {Error} If signing operation fails
   */
  sign: (bytes) => {},

  /**
   * Verify signature against content
   * @param {Uint8Array|Buffer|string} bytes - Original content
   * @param {Uint8Array} sig - Signature to verify
   * @returns {boolean} True if signature valid
   * @throws {Error} If verification operation fails
   */
  verify: (bytes, sig) => {}
};
```

**Implementation Requirements:**
- Must use Ed25519 signatures for performance and security
- Must support key generation and management
- Should integrate with hardware security modules (HSMs)
- Must handle key serialization and deserialization
- Should provide signature format compatibility

**Test Interface:**
```javascript
describe('SigningPort', () => {
  it('should sign and verify content', () => {
    const content = 'sensitive content';
    const signature = signingPort.sign(content);

    expect(signature).toBeInstanceOf(Uint8Array);
    expect(signingPort.verify(content, signature)).toBe(true);
    expect(signingPort.verify('different content', signature)).toBe(false);
  });
});
```

---

### 8. HashPort (Cryptographic Hashing)

```javascript
/**
 * Cryptographic hashing port for content addressing
 * @interface HashPort
 */
export const HashPort = {
  /**
   * Compute BLAKE3 hash as hex string
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @returns {string} BLAKE3 hex digest (64 characters)
   * @throws {Error} If hashing operation fails
   */
  b3hex: (bytes) => {}
};
```

**Implementation Requirements:**
- Must use BLAKE3 algorithm for speed and security
- Must handle binary and text input consistently
- Must produce lowercase hex output
- Should optimize for streaming large content
- Must be deterministic across platforms

**Test Interface:**
```javascript
describe('HashPort', () => {
  it('should compute BLAKE3 hashes deterministically', () => {
    const content = 'test content';
    const hash1 = hashPort.b3hex(content);
    const hash2 = hashPort.b3hex(content);

    expect(hash1).toEqual(hash2);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).toEqual('af1349b9f5f9a1a6a0404dea36dcc9499bcb25c9adc112b7cc9a93cae41f3262');
  });
});
```

---

### 9. CanonPort (Canonical Serialization)

```javascript
/**
 * Canonical serialization port for deterministic output
 * @interface CanonPort
 */
export const CanonPort = {
  /**
   * Canonical JSON serialization (RFC8785-like)
   * @param {any} obj - JavaScript object to serialize
   * @returns {string} Stable JSON string
   * @throws {Error} If object cannot be serialized
   */
  json: (obj) => {},

  /**
   * Canonical Turtle formatting
   * @param {string} ttl - Turtle content to canonicalize
   * @returns {string} Stable formatted Turtle
   * @throws {Error} If Turtle parsing fails
   */
  turtle: (ttl) => {}
};
```

**Implementation Requirements:**
- Must sort object keys deterministically
- Must handle circular references gracefully
- Must produce stable output across JavaScript engines
- Should implement RFC8785 canonical JSON
- Must normalize Turtle formatting consistently

**Test Interface:**
```javascript
describe('CanonPort', () => {
  it('should produce canonical JSON deterministically', () => {
    const obj = { b: 2, a: 1, c: { z: 3, y: 4 } };
    const canonical1 = canonPort.json(obj);
    const canonical2 = canonPort.json(obj);

    expect(canonical1).toEqual(canonical2);
    expect(canonical1).toEqual('{"a":1,"b":2,"c":{"y":4,"z":3}}');
  });
});
```

---

## 🔧 ADAPTER IMPLEMENTATION GUIDE

### Implementation Priority Order

1. **HashPort** → Blake3HashAdapter (Foundation for everything)
2. **CanonPort** → CanonAdapter (Required for deterministic output)
3. **CasPort** → FsCasAdapter (Storage foundation)
4. **RdfPort** → N3RdfAdapter (Semantic processing)
5. **UriResolverPort** → UriResolverAdapter (Content resolution)
6. **TemplatePort** → NunjucksTemplateAdapter (Code generation)
7. **GitPort** → IsomorphicGitAdapter (Provenance)
8. **SigningPort** → SigstoreAdapter (Attestation)
9. **RegistryPort** → PacoteRegistryAdapter (Distribution)

### Adapter Package Structure

```bash
packages/kgen-adapters/
├── src/
│   ├── cas/
│   │   └── fs-cas-adapter.js
│   ├── crypto/
│   │   ├── blake3-hash-adapter.js
│   │   └── sigstore-adapter.js
│   ├── canonical/
│   │   └── canon-adapter.js
│   ├── rdf/
│   │   └── n3-rdf-adapter.js
│   ├── template/
│   │   └── nunjucks-template-adapter.js
│   ├── git/
│   │   └── isomorphic-git-adapter.js
│   ├── registry/
│   │   └── pacote-registry-adapter.js
│   ├── uri/
│   │   └── uri-resolver-adapter.js
│   └── index.js
├── tests/
│   └── [mirror src structure]
└── package.json
```

### Configuration Pattern

```javascript
// packages/kgen-adapters/src/index.js
export function createDefaultAdapters(config = {}) {
  return {
    cas: new FsCasAdapter(config.cas),
    hash: new Blake3HashAdapter(),
    canon: new CanonAdapter(),
    rdf: new N3RdfAdapter(config.rdf),
    uri: new UriResolverAdapter(config.uri),
    template: new NunjucksTemplateAdapter(config.template),
    git: new IsomorphicGitAdapter(config.git),
    signing: new SigstoreAdapter(config.signing),
    registry: new PacoteRegistryAdapter(config.registry)
  };
}
```

---

## 🧪 TESTING STRATEGY

### Port Contract Testing

Each port must have comprehensive contract tests:

```javascript
// packages/kgen-adapters/tests/contracts/cas-port.contract.test.js
export function testCasPortContract(createAdapter) {
  describe('CasPort Contract', () => {
    let adapter;

    beforeEach(() => {
      adapter = createAdapter();
    });

    it('should store and retrieve content deterministically', () => {
      const content = 'test content';
      const digest1 = adapter.put(content);
      const digest2 = adapter.put(content);

      expect(digest1).toEqual(digest2);
      expect(adapter.get(digest1)).toEqual(content);
    });

    it('should handle binary content', () => {
      const binary = new Uint8Array([0, 1, 2, 3, 255]);
      const digest = adapter.put(binary);
      const retrieved = adapter.get(digest);

      expect(retrieved).toEqual(binary);
    });

    it('should throw on missing content', () => {
      expect(() => adapter.get('nonexistent')).toThrow();
    });
  });
}
```

### Adapter Implementation Testing

```javascript
// packages/kgen-adapters/tests/fs-cas-adapter.test.js
import { testCasPortContract } from './contracts/cas-port.contract.test.js';
import { FsCasAdapter } from '../src/cas/fs-cas-adapter.js';

describe('FsCasAdapter', () => {
  testCasPortContract(() => new FsCasAdapter({
    baseDir: '/tmp/test-cas'
  }));

  describe('Implementation Specific', () => {
    it('should persist storage across instances', () => {
      const adapter1 = new FsCasAdapter({ baseDir: '/tmp/test-cas' });
      const digest = adapter1.put('persistent content');

      const adapter2 = new FsCasAdapter({ baseDir: '/tmp/test-cas' });
      expect(adapter2.get(digest)).toEqual('persistent content');
    });
  });
});
```

---

## 🎯 INTEGRATION VERIFICATION

### End-to-End Test Pattern

```javascript
// packages/kgen-core/tests/integration/ports-adapters.integration.test.js
describe('Ports & Adapters Integration', () => {
  it('should complete full artifact generation pipeline', async () => {
    // Arrange
    const adapters = createDefaultAdapters();
    const engine = createEngine(adapters, deterministicContext);

    // Act
    const contract = engine.loadContract(testFrontmatter);
    const context = await engine.buildContext(contract);
    const artifact = engine.render('test://template', context);
    const proof = engine.proof(contract.fm, [{ uri: 'test://output', bytes: artifact }]);

    // Assert
    expect(artifact).toBeInstanceOf(Uint8Array);
    expect(proof.apiVersion).toEqual('kpack/determinism-v1');
    expect(proof.outputs).toHaveLength(1);
  });
});
```

### Performance Verification

```javascript
describe('Adapter Performance', () => {
  it('should maintain performance benchmarks', async () => {
    const startTime = performance.now();

    // Perform standard operations
    const digest = hashAdapter.b3hex('large content');
    const rdfStore = rdfAdapter.parseTurtle(largeTtlFile);
    const queryResult = await rdfAdapter.runSparql(complexQuery, rdfStore);

    const endTime = performance.now();
    expect(endTime - startTime).toBeLessThan(100); // <100ms requirement
  });
});
```

---

## 🏁 IMPLEMENTATION CHECKLIST

### Phase 1: Port Definitions
- [ ] Create @kgen/core/src/ports.mjs with all 9 port interfaces
- [ ] Add JSDoc documentation for each port method
- [ ] Create TypeScript definitions for IDE support
- [ ] Write contract test suites for each port

### Phase 2: Adapter Implementations
- [ ] Implement Blake3HashAdapter (foundation)
- [ ] Implement CanonAdapter (deterministic serialization)
- [ ] Implement FsCasAdapter (storage)
- [ ] Implement N3RdfAdapter (semantic processing)
- [ ] Implement UriResolverAdapter (content resolution)
- [ ] Implement NunjucksTemplateAdapter (code generation)
- [ ] Implement IsomorphicGitAdapter (provenance)
- [ ] Implement SigstoreAdapter (attestation)
- [ ] Implement PacoteRegistryAdapter (distribution)

### Phase 3: Integration
- [ ] Create createEngine(ports, ctx) method in kgen-core
- [ ] Integrate adapters with CLI commands
- [ ] Verify end-to-end pipeline functionality
- [ ] Run comprehensive test suite
- [ ] Benchmark performance characteristics

### Phase 4: Verification
- [ ] All contract tests pass
- [ ] All integration tests pass
- [ ] Performance benchmarks met
- [ ] CLI commands functional
- [ ] Documentation complete

---

**IMPLEMENTATION CONFIDENCE: HIGH (95%)**

This specification provides complete interface contracts for implementing clean Ports & Adapters architecture in KGEN. The interfaces are designed based on proven working components and follow established patterns.

*Next Action: Begin port interface implementation in @kgen/core/src/ports.mjs*