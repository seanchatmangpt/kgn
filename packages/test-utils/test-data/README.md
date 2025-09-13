# KGEN Test Data

This directory contains sample data files for testing KGEN functionality.

## Files

### Knowledge Graphs (TTL Files)

- **`sample-project.ttl`** - Complete sample project with components, modules, and interfaces
- **`sample-shacl.ttl`** - SHACL shapes for validating project structures

### Templates

- **`sample-templates/component.njk`** - Advanced component template demonstrating:
  - Interface implementation
  - Dependency injection
  - Property handling
  - Method generation
  - Comprehensive metadata

## Usage in Tests

These files are used by the cucumber step definitions to:

1. **Test deterministic generation** - Same inputs should produce identical outputs
2. **Validate SHACL constraints** - Knowledge graphs must conform to shapes
3. **Test drift detection** - Changes to graphs should be detected
4. **Verify provenance** - Generated artifacts should have attestation trails
5. **Test frontmatter workflows** - Templates with special directives

## Test Scenarios Covered

### Basic Generation
- Component generation from knowledge graph
- Template processing with Nunjucks
- File output handling

### Advanced Features
- Interface implementation
- Dependency resolution
- Property and method handling
- Metadata generation

### Validation
- SHACL shape compliance
- Semantic versioning patterns
- Naming convention enforcement
- Circular dependency detection

### Quality Assurance
- Deterministic output verification
- Hash-based drift detection
- Provenance chain validation
- Attestation file generation

## Extension

To add new test scenarios:

1. Create additional TTL files with different patterns
2. Add corresponding SHACL shapes for validation
3. Create specialized templates for edge cases
4. Update step definitions to use new test data