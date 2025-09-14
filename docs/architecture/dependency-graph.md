# KGEN Hexagonal Architecture - Dependency Graph

## Zero Coupling Architecture

This document defines the dependency structure that ensures zero coupling between the functional core and external libraries, enabling perfect London BDD testing.

## Dependency Layers

```
┌─────────────────────────────────────────────────────────┐
│                    SHELL LAYER                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │ CLI Shell   │  │ HTTP Shell  │  │ Event Shell │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│         │                │                │             │
└─────────┼────────────────┼────────────────┼─────────────┘
          │                │                │
┌─────────┼────────────────┼────────────────┼─────────────┐
│         ▼                ▼                ▼             │
│                 ADAPTER LAYER                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │ RdfAdapter  │  │ShaclAdapter │  │GitAdapter   │     │
│  │ (n3 only)   │  │(shacl only) │  │(git only)   │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│         │                │                │             │
└─────────┼────────────────┼────────────────┼─────────────┘
          │                │                │
┌─────────┼────────────────┼────────────────┼─────────────┐
│         ▼                ▼                ▼             │
│                  PORT LAYER                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │   RdfPort   │  │  ShaclPort  │  │   GitPort   │     │
│  │(interfaces) │  │(interfaces) │  │(interfaces) │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│         │                │                │             │
└─────────┼────────────────┼────────────────┼─────────────┘
          │                │                │
┌─────────┼────────────────┼────────────────┼─────────────┐
│         ▼                ▼                ▼             │
│               FUNCTIONAL CORE                           │
│  ┌─────────────────────────────────────────────────────┐│
│  │           NO EXTERNAL DEPENDENCIES                  ││
│  │                                                     ││
│  │  • Pure Functions Only                              ││
│  │  • Immutable Data Structures                        ││
│  │  • Domain Models                                    ││
│  │  • Business Logic                                   ││
│  │  • Pipeline Engine                                  ││
│  └─────────────────────────────────────────────────────┘│
└───────────────────────────────────────────────────────────┘
```

## Dependency Rules

### ❌ FORBIDDEN DEPENDENCIES

**Functional Core MUST NOT depend on:**
- Any external libraries (n3, shacl-js, etc.)
- Node.js built-in modules (except `crypto` for hashing)
- File system operations
- Network operations
- Any I/O operations
- Adapters or shells

**Ports MUST NOT:**
- Contain implementations
- Import external libraries
- Perform I/O operations

### ✅ ALLOWED DEPENDENCIES

**Functional Core CAN depend on:**
- Native JavaScript objects and methods
- `crypto` module for deterministic hashing
- Other functional core modules
- Domain models

**Adapters CAN depend on:**
- One specific external library only
- The port interface they implement
- Node.js built-ins for I/O

**Shells CAN depend on:**
- CLI frameworks (citty, c12)
- HTTP frameworks (fastify)
- Event emitters
- Adapter instances
- Dependency injection container

## Detailed Dependency Map

### Core Dependencies (Zero External)

```javascript
// ✅ ALLOWED - Pure functional core
packages/kgen-core/src/
├── domain/
│   ├── KnowledgeGraph.js     // No external deps
│   ├── Template.js           // No external deps
│   └── Artifact.js          // No external deps
├── transforms/
│   ├── GraphTransforms.js   // crypto only
│   ├── TemplateTransforms.js // crypto only
│   └── ArtifactTransforms.js // crypto only
├── pipeline/
│   └── DeterministicPipeline.js // crypto only
└── ports/
    └── interfaces.js        // No implementations
```

### Adapter Dependencies (Single Library Each)

```javascript
// ✅ ALLOWED - Thin adapter wrappers
packages/kgen-adapters/src/
├── RdfAdapter.js           // n3 ONLY
├── ShaclAdapter.js         // shacl-js ONLY
├── SparqlAdapter.js        // sparqljs ONLY
├── CasAdapter.js           // fs-extra ONLY
├── GitAdapter.js           // simple-git ONLY
├── PackAdapter.js          // tar ONLY
└── SigningAdapter.js       // crypto ONLY
```

### Shell Dependencies (Framework Libraries)

```javascript
// ✅ ALLOWED - Orchestration and I/O
packages/kgen-cli/src/
├── commands/               // citty, c12
├── utils/                  // consola
└── index.js               // citty

packages/kgen-server/src/   // (future)
├── routes/                 // fastify
├── middleware/             // fastify
└── server.js              // fastify

packages/kgen-events/src/   // (future)
├── handlers/              // eventemitter3
└── bus.js                 // eventemitter3
```

## Package.json Dependencies

### @kgen/core
```json
{
  "dependencies": {
    // NO EXTERNAL DEPENDENCIES
  },
  "devDependencies": {
    "vitest": "^1.2.0",
    "@amiceli/vitest-cucumber": "^4.1.1"
  }
}
```

### @kgen/adapters
```json
{
  "dependencies": {
    "@kgen/core": "workspace:*",
    "n3": "^1.17.2",           // RdfAdapter only
    "shacl-js": "^1.0.0",      // ShaclAdapter only
    "sparqljs": "^3.0.0",      // SparqlAdapter only
    "simple-git": "^3.0.0",    // GitAdapter only
    "fs-extra": "^11.2.0",     // CasAdapter only
    "tar": "^6.0.0"            // PackAdapter only
  }
}
```

### @kgen/cli
```json
{
  "dependencies": {
    "@kgen/core": "workspace:*",
    "@kgen/adapters": "workspace:*",
    "citty": "^0.1.5",         // CLI framework
    "c12": "^1.4.2",          // Config loading
    "consola": "^3.2.3"       // Logging
  }
}
```

## Dependency Injection Pattern

### Container Configuration
```javascript
// packages/kgen-cli/src/container.js
import { createContainer } from './di/container.js'
import { RdfAdapter } from '@kgen/adapters/RdfAdapter.js'
import { ShaclAdapter } from '@kgen/adapters/ShaclAdapter.js'
import { createPipeline } from '@kgen/core/pipeline/index.js'

export function createCliContainer() {
  const container = createContainer()

  // Register adapters (implement ports)
  container.register('rdfPort', () => new RdfAdapter())
  container.register('shaclPort', () => new ShaclAdapter())
  container.register('casPort', () => new CasAdapter())

  // Register pipeline (uses ports via DI)
  container.register('pipeline', (c) => createPipeline({
    rdf: c.resolve('rdfPort'),
    shacl: c.resolve('shaclPort'),
    cas: c.resolve('casPort')
  }))

  return container
}
```

### Command Implementation
```javascript
// packages/kgen-cli/src/commands/generate.js
export async function generateCommand(args, container) {
  // Resolve pipeline (gets adapters via DI)
  const pipeline = container.resolve('pipeline')

  // Execute pure business logic
  const result = await pipeline.execute(args.input)

  return result
}
```

## London BDD Testing Strategy

### Mock All Adapters
```javascript
// tests/features/generation.steps.js
import { createPortMock } from '@kgen/core/ports/interfaces.js'
import { createPipeline } from '@kgen/core/pipeline/index.js'

describe('Knowledge Graph Generation', () => {
  let mockPorts
  let pipeline

  beforeEach(() => {
    // Mock all ports for London BDD
    mockPorts = {
      rdf: createPortMock(RdfPort),
      shacl: createPortMock(ShaclPort),
      cas: createPortMock(CasPort),
      git: createPortMock(GitPort),
      pack: createPortMock(PackPort),
      signing: createPortMock(SigningPort)
    }

    // Create pipeline with mocked dependencies
    pipeline = createPipeline(mockPorts)
  })

  it('should generate deterministic artifacts', async () => {
    // Arrange - Set up mock expectations
    mockPorts.rdf.loadGraph.mockResolvedValue({
      data: mockKnowledgeGraph,
      meta: {},
      proof: {}
    })

    // Act - Execute business logic
    const result = await pipeline.execute(testInput)

    // Assert - Verify behavior
    expect(result.data.package).toBeDefined()
    expect(mockPorts.rdf.loadGraph).toHaveBeenCalledOnce()
  })
})
```

### Integration Testing
```javascript
// tests/integration/real-adapters.test.js
import { RdfAdapter } from '@kgen/adapters/RdfAdapter.js'
import { createPipeline } from '@kgen/core/pipeline/index.js'

describe('Pipeline Integration', () => {
  it('should work with real N3 library', async () => {
    // Use real adapter for integration test
    const realPorts = {
      rdf: new RdfAdapter(),
      // ... other real adapters
    }

    const pipeline = createPipeline(realPorts)
    const result = await pipeline.execute(realInput)

    expect(result.proof.integrity).toBeDefined()
  })
})
```

## Verification Checklist

### Architecture Compliance
- [ ] Functional core has zero external dependencies
- [ ] Each adapter depends on exactly one external library
- [ ] Ports contain only interface definitions
- [ ] No circular dependencies between packages
- [ ] All I/O operations are in adapters or shells

### London BDD Compliance
- [ ] All ports can be mocked using createPortMock()
- [ ] Business logic is testable without external libraries
- [ ] Integration tests use real adapters
- [ ] Unit tests use mocked adapters only

### Performance Verification
- [ ] Core package loads in <100ms (no heavy deps)
- [ ] Adapter loading is lazy (only when used)
- [ ] Memory usage <64MB for functional core
- [ ] Dependency graph has no cycles

## Migration Path

### Phase 1: Extract Functional Core
1. Move all business logic to @kgen/core with zero deps
2. Create port interfaces
3. Ensure all functions are pure

### Phase 2: Create Adapters
1. Wrap existing library usage in thin adapters
2. One adapter per external dependency
3. Implement all port interfaces

### Phase 3: Refactor CLI
1. Use dependency injection for adapter instances
2. Shell layer only orchestrates and handles I/O
3. No business logic in CLI commands

### Phase 4: London BDD Tests
1. Mock all ports in BDD scenarios
2. Test business logic without external deps
3. Separate integration tests for real adapters

This dependency structure ensures perfect isolation, deterministic testing, and zero coupling while maintaining all existing functionality.