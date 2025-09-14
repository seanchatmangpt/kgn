# @kgen/core API Reference

The `@kgen/core` package provides the fundamental engine for knowledge graph processing, content-addressed storage, and artifact generation.

## Table of Contents

- [Main Factory Functions](#main-factory-functions)
- [Dependency Injection System](#dependency-injection-system)
- [Content-Addressed Storage (CAS)](#content-addressed-storage-cas)
- [RDF Graph Operations](#rdf-graph-operations)
- [Canonical Layer](#canonical-layer)
- [Port System](#port-system)

## Installation

```bash
npm install @kgen/core
```

## Main Factory Functions

### `makeKgen(config?)`

Creates a KGEN instance with full dependency injection and service composition.

```javascript
import { makeKgen } from '@kgen/core';

// Basic usage
const kgen = await makeKgen();

// With custom configuration
const kgen = await makeKgen({
  cache: { maxSize: 2000 },
  logging: { level: 'debug' },
  ports: {
    // Custom port implementations
    customSignPort: new MySignPort()
  }
});
```

#### Configuration Options

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `ports` | Object | `{}` | Custom port implementations |
| `clock` | ClockPort | null | Custom clock implementation |
| `rng` | RNGPort | null | Custom random number generator |
| `cache` | Object | `{}` | Cache configuration |
| `logging` | Object | `{}` | Logging configuration |

#### Returns

A KGEN instance with the following properties:

```javascript
{
  // Core services
  cas: CASManager,           // Content-addressed storage
  graph: GraphOperations,    // RDF operations
  templates: TemplateRenderer, // Template rendering
  validator: Validator,      // SHACL validation
  generator: ArtifactGenerator, // Artifact generation

  // Utilities
  logger: Logger,
  clock: Clock,
  rng: RNG,
  container: DIContainer,    // DI container for extensions

  // Convenience methods
  loadGraph(path: string): Promise<Graph>,
  saveGraph(path: string, format?: string): Promise<boolean>,
  generateArtifact(template: string, context: Object, options?: Object): Promise<Object>,
  validateGraph(graphPath: string, shapesPath: string): Promise<ValidationResult>,

  // Lifecycle
  shutdown(): Promise<void>,
  extend(name: string, factory: Function, dependencies?: string[]): KGEN
}
```

### `makeKgenForTesting(fakes?)`

Creates a KGEN instance optimized for testing with deterministic behavior.

```javascript
import { makeKgenForTesting } from '@kgen/core';

// Use default test doubles
const kgen = makeKgenForTesting();

// With custom test doubles
const kgen = makeKgenForTesting({
  fileSystem: customMemoryFS,
  clock: customDeterministicClock
});
```

#### Test Helpers Provided

- **Memory File System**: In-memory file operations
- **Deterministic Clock**: Fixed timestamps for reproducible tests
- **Deterministic RNG**: Predictable random numbers
- **Memory Cache**: Fast in-memory caching
- **Silent Logger**: Captures logs without output

## Dependency Injection System

### `DIContainer`

Provides lightweight dependency injection for service composition.

```javascript
import { DIContainer } from '@kgen/core';

const container = new DIContainer();

// Register services
container
  .value('config', { apiUrl: 'https://api.example.com' })
  .singleton('httpClient', (config) => new HttpClient(config), ['config'])
  .transient('requestHandler', (httpClient) => new RequestHandler(httpClient), ['httpClient']);

// Resolve services
const handler = container.resolve('requestHandler');

// Validate container
container.validate(); // Throws if circular dependencies or missing dependencies
```

#### Methods

| Method | Description |
|--------|-------------|
| `value(name, value)` | Register a constant value |
| `singleton(name, factory, deps?)` | Register a singleton service |
| `transient(name, factory, deps?)` | Register a transient service |
| `resolve(name)` | Resolve a service instance |
| `validate()` | Validate container configuration |

## Content-Addressed Storage (CAS)

### `createImmutableCAS(options?)`

Creates a complete immutable content-addressed storage system with logging, receipts, and concurrency control.

```javascript
import { createImmutableCAS } from '@kgen/core';

const cas = await createImmutableCAS({
  storageDir: './cas-storage',
  logDir: './cas-logs',
  enableGitReceipts: true,
  maxConcurrentOps: 10
});

// Store content
const result = await cas.store('my-key', 'Hello, World!', {
  contentType: 'text/plain',
  author: 'kgen'
});

// Retrieve content
const content = await cas.retrieve('my-key');

// Generate diff between versions
const diff = await cas.generateDiff(hash1, hash2);

// Apply diff to create new version
const newContent = await cas.applyDiff(baseHash, diffHash);
```

#### Configuration Options

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `storageDir` | string | `'./cas-storage'` | Content storage directory |
| `logDir` | string | `'./cas-logs'` | Audit log directory |
| `gitDir` | string | `process.cwd()` | Git repository directory |
| `enableGitReceipts` | boolean | `true` | Enable Git Notes receipts |
| `enableConcurrencyControl` | boolean | `true` | Enable concurrency limiting |
| `maxConcurrentOps` | number | `10` | Maximum concurrent operations |

#### Core Methods

```typescript
interface ImmutableCAS {
  // Content operations
  store(key: string, content: any, metadata?: Object, signal?: AbortSignal): Promise<StoreResult>;
  retrieve(keyOrHash: string, signal?: AbortSignal): Promise<RetrieveResult | null>;
  has(keyOrHash: string): Promise<boolean>;
  remove(keyOrHash: string): Promise<boolean>;

  // Batch operations
  storeBatch(entries: StoreEntry[], signal?: AbortSignal): Promise<PromiseSettledResult[]>;
  retrieveBatch(keys: string[], signal?: AbortSignal): Promise<PromiseSettledResult[]>;

  // Diff operations
  generateDiff(fromHash: string, toHash: string, options?: Object, signal?: AbortSignal): Promise<DiffResult>;
  applyDiff(baseHash: string, diffHash: string, signal?: AbortSignal): Promise<ApplyResult>;

  // Metadata operations
  getHashByKey(key: string): Promise<string | null>;
  getAllEntries(): Promise<CASEntry[]>;
  getStats(): Promise<CASStats>;

  // System operations
  shutdown(): Promise<void>;
}
```

#### Storage Result Types

```typescript
interface StoreResult {
  hash: string;
  size: number;
  existed: boolean;
  operationId: string;
  metadata: Object;
}

interface RetrieveResult {
  hash: string;
  content: any;
  metadata: Object;
  size: number;
}

interface DiffResult {
  diffHash: string;
  size: number;
  operations: DiffOperation[];
}

interface CASStats {
  totalEntries: number;
  totalSize: number;
  storageUtilization: number;
  averageEntrySize: number;
  lastGC: Date | null;
}
```

### `CASManager`

High-level manager for coordinating CAS operations with additional features.

```javascript
import { CASManager } from '@kgen/core';

const manager = new CASManager({
  cache: cacheService,
  logger: loggerService
});

await manager.init(casInstance, retrievalService, gcService);

// Enhanced operations with caching and logging
const result = await manager.storeWithCache('key', content);
const cached = await manager.retrieveWithCache('key');

// Garbage collection
await manager.runGC({ maxAge: 86400000 }); // 24 hours

// Performance monitoring
const metrics = await manager.getPerformanceMetrics();
```

## RDF Graph Operations

### `GraphOperations`

Provides RDF graph loading, querying, and validation capabilities.

```javascript
import { GraphOperations } from '@kgen/core';

const operations = new GraphOperations();

// Load graph from Turtle string
const graph = await operations.loadGraph(turtleString, 'my-graph');

// Query with SPARQL-like interface
const results = await operations.query(`
  SELECT ?subject ?predicate ?object
  WHERE {
    ?subject ?predicate ?object .
  }
`, 'my-graph');

// Validate graph structure
const validation = await operations.validateGraph(graph);
```

#### Methods

```typescript
interface GraphOperations {
  loadGraph(rdfString: string, graphId?: string): Promise<Graph>;
  query(queryString: string, graphId?: string): Promise<QueryResult>;
  validateGraph(graph: Object): Promise<ValidationResult>;
  getAllGraphs(): Graph[];
  removeGraph(graphId: string): boolean;
}

interface Graph {
  id: string;
  content: string;
  triples: Triple[];
  timestamp: number;
}

interface QueryResult {
  results: Triple[];
  success: boolean;
  error?: string;
  graphId: string;
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}
```

## Canonical Layer

The canonical layer ensures deterministic, reproducible output across all KGEN operations.

### `CanonicalLayer`

Main interface for canonical operations.

```javascript
import { CanonicalLayer } from '@kgen/core';

const canonical = new CanonicalLayer();

// Canonicalize various data types
const canonicalJson = await canonical.canonicalizeJSON(data);
const canonicalRdf = await canonical.canonicalizeRDF(graph);
const canonicalTar = await canonical.canonicalizeTar(files);
```

### Individual Canonicalizers

#### `StableJSONStringify`

```javascript
import { StableJSONStringify } from '@kgen/core';

const canonical = StableJSONStringify({
  space: 2,                    // Pretty print with 2 spaces
  deterministic: true,         // Sort keys deterministically
  ignoreUndefined: true       // Remove undefined values
});

const result = canonical.stringify(data);
```

#### `URDNA2015Canonicalizer`

```javascript
import { URDNA2015Canonicalizer } from '@kgen/core';

const canonicalizer = new URDNA2015Canonicalizer();
const canonicalRdf = await canonicalizer.canonicalize(rdfGraph);
```

#### `DeterministicTarPacker`

```javascript
import { DeterministicTarPacker } from '@kgen/core';

const packer = new DeterministicTarPacker({
  normalizeTimestamps: true,   // Set consistent timestamps
  sortEntries: true,          // Sort entries by path
  excludeSystemFiles: true    // Skip .DS_Store, .git, etc.
});

const tarBuffer = await packer.pack(sourcePath);
```

#### `MetadataNormalizer`

```javascript
import { MetadataNormalizer } from '@kgen/core';

const normalizer = new MetadataNormalizer({
  excludeFields: ['timestamp', 'hostname'],
  sortKeys: true,
  normalizeValues: true
});

const normalized = normalizer.normalize(metadata);
```

#### `CanonicalValidator`

```javascript
import { CanonicalValidator } from '@kgen/core';

const validator = new CanonicalValidator();

// Validate that content is canonical
const isCanonical = await validator.validateJSON(jsonString);
const rdfValidation = await validator.validateRDF(rdfGraph);
const tarValidation = await validator.validateTar(tarBuffer);
```

## Port System

Ports provide interfaces to external systems while maintaining deterministic behavior.

### Creating Integrated Ports

```javascript
import { createIntegratedPorts } from '@kgen/core';

const ports = await createIntegratedPorts({
  enableSigning: true,
  enableGit: true,
  enablePacking: true,
  signOptions: {
    algorithm: 'ed25519'
  },
  gitOptions: {
    repositoryPath: './my-repo'
  }
});

// Create signed attestation
const attestation = await ports.createSignedAttestation(
  content,
  privateKey,
  { commitMessage: 'Attestation created' }
);

// Create signed archive
const archive = await ports.createSignedArchive(
  './source-dir',
  privateKey,
  { compression: 'gzip' }
);

// Complete ByteStar compliance workflow
const bundle = await ports.createByteStarCompliantBundle(
  './source-dir',
  privateKey,
  { signatureScheme: 'ed25519' }
);
```

## Error Handling

KGEN uses structured error handling with specific error types:

```javascript
import {
  KGenError,
  ValidationError,
  StorageError,
  RDFError,
  TemplateError
} from '@kgen/core';

try {
  await kgen.generateArtifact('template', context);
} catch (error) {
  if (error instanceof ValidationError) {
    console.error('Validation failed:', error.details);
  } else if (error instanceof StorageError) {
    console.error('Storage operation failed:', error.operation);
  } else if (error instanceof RDFError) {
    console.error('RDF processing failed:', error.query);
  }
}
```

## Performance Optimization

### Caching Configuration

```javascript
const kgen = await makeKgen({
  cache: {
    maxSize: 5000,              // Maximum cached items
    ttl: 3600000,              // 1 hour TTL
    enableDiskCache: true,      // Persistent disk cache
    cacheDirectory: './.kgen/cache'
  }
});
```

### Concurrency Control

```javascript
const cas = await createImmutableCAS({
  maxConcurrentOps: 20,       // Higher concurrency
  enableConcurrencyControl: true,
  concurrencyOptions: {
    maxRetries: 3,
    retryDelay: 1000,
    timeoutMs: 30000
  }
});
```

### Streaming Operations

```javascript
// Stream large files
const stream = await cas.retrieveStream('large-file-key');
stream.pipe(outputStream);

// Stream batch operations
const batchStream = cas.storeBatchStream(entries);
batchStream.on('progress', (completed, total) => {
  console.log(`Progress: ${completed}/${total}`);
});
```

## Examples

### Complete Workflow Example

```javascript
import { makeKgen } from '@kgen/core';
import { createEngine } from '@kgen/templates';

async function generateAPIService() {
  // Initialize KGEN
  const kgen = await makeKgen({
    cache: { maxSize: 1000 },
    logging: { level: 'info' }
  });

  try {
    // Load knowledge graph
    const graph = await kgen.loadGraph('./models/api-model.ttl');

    // Validate against SHACL shapes
    const validation = await kgen.validateGraph(
      './models/api-model.ttl',
      './shapes/api-shapes.ttl'
    );

    if (!validation.conforms) {
      throw new Error(`Validation failed: ${validation.text}`);
    }

    // Generate API service
    const result = await kgen.generateArtifact('api-service', {
      graph,
      serviceName: 'UserAPI',
      version: '1.0.0'
    }, {
      shapes: './shapes/api-shapes.ttl',
      cache: true
    });

    console.log(`Generated service with hash: ${result.hash}`);

    return result;
  } finally {
    await kgen.shutdown();
  }
}
```

### Testing Example

```javascript
import { makeKgenForTesting } from '@kgen/core';

describe('KGEN Artifact Generation', () => {
  let kgen;

  beforeEach(async () => {
    kgen = makeKgenForTesting({
      clock: createDeterministicClock(1640995200000),
      rng: createDeterministicRNG(12345)
    });

    // Add test data
    kgen.container.resolve('fileSystem').addFile(
      './test-model.ttl',
      '@prefix ex: <http://example.org/> . ex:test ex:property "value" .'
    );
  });

  afterEach(async () => {
    await kgen.shutdown();
  });

  it('should generate deterministic artifacts', async () => {
    const result1 = await kgen.generateArtifact('test-template', { name: 'test' });
    const result2 = await kgen.generateArtifact('test-template', { name: 'test' });

    expect(result1.hash).toBe(result2.hash);
    expect(result1.content).toBe(result2.content);
  });
});
```

## TypeScript Support

Full TypeScript definitions are provided:

```typescript
import { makeKgen, KGenInstance, CASInstance, GraphOperations } from '@kgen/core';

const kgen: KGenInstance = await makeKgen();
const cas: CASInstance = kgen.cas;
const graph: GraphOperations = kgen.graph;
```

## Changelog

### v1.0.0
- Initial stable release
- Complete CAS system with immutable storage
- RDF graph operations with SPARQL support
- Deterministic canonical layer
- Integrated port system for external operations
- Comprehensive dependency injection system
- Full TypeScript support

---

For more detailed information, see:
- [Port System Documentation](./ports-api.md)
- [Template Engine Documentation](./templates-api.md)
- [CLI Reference](./cli-api.md)
- [Performance Guide](./performance-guide.md)