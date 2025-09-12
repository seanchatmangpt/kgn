# ADR-0001: KGEN v1 Architecture Decisions

## Status
**Accepted** - 2024-01-01

## Context
KGEN v1 requires foundational architecture decisions to implement the DfLLSS methodology effectively. Key decisions involve technology stack, package structure, ontology design, and integration patterns.

## Decision Drivers
- **Deterministic Generation**: Must produce identical outputs from identical inputs
- **Semantic Validation**: Formal constraint checking with ontologies
- **Developer Experience**: Intuitive CLI and programmatic APIs
- **Extensibility**: Plugin architecture for custom domains
- **Performance**: Sub-second generation for simple templates
- **Maintenance**: Clear separation of concerns, testable components

## Decisions

### 1. TypeScript-First Development
**Decision**: Implement all packages in TypeScript with strict type checking
**Rationale**: 
- Compile-time error detection
- Enhanced IDE support
- Self-documenting APIs
- Better refactoring safety

### 2. pnpm Monorepo Architecture
**Decision**: Use pnpm workspaces with shared dependency catalog
**Rationale**:
- Efficient dependency sharing
- Workspace-aware tooling
- Fast installs and builds
- Deterministic dependency resolution

### 3. Handlebars Template Engine
**Decision**: Primary template engine with plugin support for others
**Rationale**:
- Mature and stable
- Logic-less templates promote separation
- Rich helper ecosystem
- Good performance characteristics

### 4. RDF/OWL for Ontologies
**Decision**: W3C standard RDF/OWL with SHACL constraints
**Rationale**:
- Industry standard for semantic web
- Rich tooling ecosystem
- Formal semantics
- Extensible vocabulary design

### 5. Commander.js for CLI
**Decision**: Use Commander.js with inquirer for interactive prompts
**Rationale**:
- Mature CLI framework
- Subcommand support
- Help generation
- Wide adoption in Node.js ecosystem

### 6. Vitest for Testing
**Decision**: Vitest as primary testing framework
**Rationale**:
- Fast execution with native ESM support
- Rich assertion library
- Built-in coverage reporting
- TypeScript support out of the box

### 7. SHA-256 for Attestation
**Decision**: SHA-256 hashing for cryptographic attestation
**Rationale**:
- Cryptographically secure
- Wide adoption and trust
- Reasonable performance
- Future-proof (quantum-resistant alternatives can be added)

### 8. JSON-LD for Attestation Format
**Decision**: JSON-LD format for .attest.json files
**Rationale**:
- Semantic web compatibility
- Human and machine readable
- Standard vocabulary support
- Easy to validate and process

## Implementation Details

### Package Structure
```
packages/
├── kgen-core/         # Core generation engine
├── kgen-cli/          # Command-line interface  
├── kgen-rules/        # Validation rules
└── kgen-templates/    # Template management
```

### Ontology Organization
```
ontologies/
├── cli.ttl            # CLI domain model
├── attest.ttl         # Attestation model
└── shacl/            # Constraint shapes
```

### Configuration Approach
- **Root Config**: kgen.config.js with defaults
- **Package Config**: Individual package.json files
- **Runtime Config**: Environment variable overrides
- **User Config**: ~/.kgenrc for user preferences

### API Design Principles
1. **Consistent**: Same patterns across packages
2. **Composable**: Small, focused functions
3. **Predictable**: No surprising side effects
4. **Typed**: Full TypeScript coverage
5. **Documented**: JSDoc for all public APIs

### Error Handling Strategy
```typescript
// Structured error types
class KgenError extends Error {
  code: string;
  details?: unknown;
  cause?: Error;
}

// Domain-specific errors
class OntologyError extends KgenError {}
class TemplateError extends KgenError {}
class ValidationError extends KgenError {}
```

### Plugin Architecture
```typescript
interface KgenPlugin {
  name: string;
  version: string;
  init(context: PluginContext): Promise<void>;
  
  // Optional hooks
  beforeGenerate?(context: GenerationContext): Promise<void>;
  afterGenerate?(result: GenerationResult): Promise<void>;
  validateTemplate?(template: Template): Promise<ValidationResult>;
}
```

## Consequences

### Positive
- **Type Safety**: Compile-time error detection reduces runtime issues
- **Performance**: pnpm and Vitest provide fast development cycles
- **Standards Compliance**: RDF/OWL ensures semantic web compatibility
- **Extensibility**: Plugin architecture supports domain-specific needs
- **Maintainability**: Clear package boundaries reduce coupling

### Negative
- **Learning Curve**: Ontology concepts may be unfamiliar to some developers
- **Complexity**: Multiple moving parts increase system complexity
- **Dependencies**: Reliance on external packages for core functionality
- **Size**: TypeScript compilation adds build complexity

### Mitigation Strategies
- **Documentation**: Comprehensive guides and examples
- **Templates**: Pre-built templates for common use cases
- **Testing**: Extensive test coverage for reliability
- **Monitoring**: CI/CD pipelines catch issues early

## Alternatives Considered

### Template Engines
- **Mustache**: Too limited for complex generation
- **Liquid**: Good but less ecosystem support
- **EJS**: Too much logic in templates

### Testing Frameworks  
- **Jest**: Slower with ESM, more configuration needed
- **Mocha**: Requires more setup and configuration
- **Node Test Runner**: Too new, limited ecosystem

### CLI Frameworks
- **Yargs**: More complex API, less TypeScript friendly
- **Oclif**: Overkill for our needs
- **Custom**: Too much implementation effort

### Build Tools
- **Webpack**: Too complex for library building  
- **Rollup**: Good but pnpm workspace support is better
- **esbuild**: Fast but less mature ecosystem

## References
- [DfLLSS Methodology](../architecture/dfllss-methodology.md)
- [KGEN v1 Charter](../KGEN-v1-Charter.md)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [pnpm Workspaces](https://pnpm.io/workspaces)
- [RDF/OWL Specifications](https://www.w3.org/TR/owl2-overview/)
- [SHACL Specification](https://www.w3.org/TR/shacl/)

---
**Author**: DfLLSS Project Team  
**Reviewed**: Architecture Committee  
**Next Review**: 2024-04-01