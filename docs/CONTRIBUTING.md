# Contributing to KGEN

Thank you for your interest in contributing to KGEN (Knowledge Graph Engine)! This document provides guidelines and information for contributors.

## Table of Contents

- [Getting Started](#getting-started)
- [Development Setup](#development-setup)  
- [Code Style](#code-style)
- [Testing Guidelines](#testing-guidelines)
- [Submitting Changes](#submitting-changes)
- [Documentation](#documentation)
- [Community Guidelines](#community-guidelines)

## Getting Started

KGEN is a deterministic artifact generation system that transforms RDF knowledge graphs into various output formats. Before contributing, please:

1. **Read the documentation** - Familiarize yourself with KGEN's architecture and goals
2. **Review open issues** - Check for existing issues that interest you
3. **Join the community** - Connect with other contributors on Discord
4. **Start small** - Begin with documentation improvements or small bug fixes

### Prerequisites

- Node.js 18.0.0 or higher
- npm 9.0.0 or higher  
- Git 2.25.0 or higher
- Basic understanding of RDF, SPARQL, and semantic web concepts
- Familiarity with TypeScript and template engines

## Development Setup

### 1. Fork and Clone

```bash
# Fork the repository on GitHub
git clone https://github.com/YOUR_USERNAME/kgen.git
cd kgen

# Add upstream remote
git remote add upstream https://github.com/kgen/kgen.git
```

### 2. Install Dependencies

```bash
# Install root dependencies
npm install

# Install workspace dependencies
npm run install:all

# Verify installation
npm run validate
```

### 3. Development Environment

```bash
# Create development configuration
cp config/kgen.config.example.js config/kgen.config.local.js

# Run development setup
npm run dev:setup

# Start development mode
npm run dev
```

### 4. Verify Setup

```bash
# Run all tests
npm test

# Check code style
npm run lint

# Build project
npm run build

# Test CLI locally
./bin/kgen.mjs --version
```

## Project Structure

```
kgen/
├── packages/
│   ├── kgen-cli/           # Command-line interface
│   ├── kgen-core/          # Core engine
│   ├── kgen-rules/         # Validation rule packs
│   └── kgen-templates/     # Template library
├── docs/                   # Documentation
├── examples/               # Example projects
├── tests/                  # Test suites
├── scripts/                # Build and utility scripts
└── config/                 # Configuration files
```

## Code Style

### TypeScript Guidelines

- Use strict TypeScript configuration
- Provide explicit types for all public APIs
- Use interfaces over type aliases for object shapes
- Document complex types with JSDoc comments

```typescript
// ✅ Good
interface GenerateOptions {
  /** RDF data file path or content */
  data: string;
  
  /** Template file path or content */
  template: string;
  
  /** Output format */
  format?: OutputFormat;
}

// ❌ Avoid
type GenerateOptions = {
  data: string;
  template: string;
  format?: string;
};
```

### Naming Conventions

- **Files**: kebab-case (`rdf-processor.ts`)
- **Classes**: PascalCase (`KGENEngine`)
- **Functions**: camelCase (`generateArtifact`)
- **Constants**: SCREAMING_SNAKE_CASE (`DEFAULT_TIMEOUT`)
- **Interfaces**: PascalCase with descriptive names (`ValidationResult`)

### Code Organization

```typescript
// File structure within modules
import statements
type definitions
interface definitions
constants
helper functions
main class/function
export statements
```

### Error Handling

- Use custom error classes that extend `KGENError`
- Provide meaningful error messages with context
- Include error codes for programmatic handling

```typescript
// ✅ Good
class ValidationError extends KGENError {
  constructor(results: ValidationResult[]) {
    const message = `Validation failed with ${results.length} violations`;
    super(message, 'VALIDATION_FAILED');
    this.results = results;
  }
}

// ❌ Avoid
throw new Error('validation failed');
```

### Async/Await

- Use async/await over Promises.then()
- Handle errors with try/catch blocks
- Use proper error propagation

```typescript
// ✅ Good
async function processRDF(data: string): Promise<RDFGraph> {
  try {
    const graph = await parser.parse(data);
    return await canonicalize(graph);
  } catch (error) {
    throw new RDFError(`Failed to process RDF: ${error.message}`);
  }
}
```

## Testing Guidelines

### Test Structure

We use a comprehensive testing approach:

- **Unit Tests**: Test individual functions and classes
- **Integration Tests**: Test component interactions
- **End-to-End Tests**: Test complete workflows
- **Performance Tests**: Validate performance requirements

### Writing Tests

```typescript
import { describe, test, expect } from 'vitest';
import { KGENEngine } from '../src/engine';

describe('KGENEngine', () => {
  describe('generate', () => {
    test('should generate artifacts from valid RDF and template', async () => {
      const engine = new KGENEngine();
      const result = await engine.generate({
        data: validRDFData,
        template: validTemplate
      });
      
      expect(result.content).toBeDefined();
      expect(result.hash).toMatch(/^[a-f0-9]{64}$/);
      expect(result.metadata.duration).toBeGreaterThan(0);
    });
    
    test('should throw ValidationError for invalid RDF', async () => {
      const engine = new KGENEngine();
      
      await expect(engine.generate({
        data: invalidRDFData,
        template: validTemplate
      })).rejects.toThrow(ValidationError);
    });
  });
});
```

### Test Data

- Use meaningful test data in `tests/fixtures/`
- Create reusable test utilities in `tests/helpers/`
- Mock external dependencies appropriately

```typescript
// tests/fixtures/sample-project.ttl
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:project a ex:Project ;
  ex:title "Sample Project" ;
  ex:description "A sample project for testing" ;
  ex:startDate "2024-01-01"^^xsd:date .
```

### Running Tests

```bash
# Run all tests
npm test

# Run specific test suite
npm test packages/kgen-core

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage

# Run performance tests
npm run test:performance
```

## Submitting Changes

### Commit Messages

Use conventional commit format:

```
type(scope): description

[optional body]

[optional footer]
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Test additions or modifications
- `chore`: Build process or auxiliary tool changes

**Examples:**
```
feat(cli): add drift detection command

Add 'kgen drift check' command to detect changes in generated
artifacts compared to baseline versions.

Closes #123
```

```
fix(core): handle empty RDF graphs gracefully

Previously, empty RDF graphs would cause template rendering
to fail. Now we provide meaningful error messages and handle
the edge case properly.

Fixes #456
```

### Pull Request Process

1. **Create Feature Branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make Changes**
   - Follow code style guidelines
   - Add/update tests
   - Update documentation

3. **Test Thoroughly**
   ```bash
   npm test
   npm run lint
   npm run build
   ```

4. **Commit Changes**
   ```bash
   git add .
   git commit -m "feat(scope): description"
   ```

5. **Push and Create PR**
   ```bash
   git push origin feature/your-feature-name
   # Create pull request on GitHub
   ```

### Pull Request Template

When creating a pull request, include:

- **Description**: What changes were made and why
- **Type**: Feature, bugfix, documentation, etc.
- **Testing**: How the changes were tested
- **Breaking Changes**: Any breaking changes and migration notes
- **Checklist**: Confirmation of guidelines followed

### Code Review Process

1. **Automated Checks**: All CI checks must pass
2. **Peer Review**: At least one maintainer review required
3. **Documentation Review**: Documentation updates reviewed
4. **Performance Impact**: Performance implications assessed
5. **Security Review**: Security implications reviewed for sensitive changes

## Documentation

### Documentation Standards

- Use clear, concise language
- Provide examples for all APIs
- Include common use cases and patterns
- Keep documentation up-to-date with code changes

### Documentation Types

#### API Documentation
- JSDoc comments for all public APIs
- TypeScript types serve as documentation
- Include usage examples

```typescript
/**
 * Generate artifacts from RDF data and templates.
 * 
 * @param options - Generation options
 * @returns Promise that resolves to generation result
 * 
 * @example
 * ```typescript
 * const result = await engine.generate({
 *   data: 'project.ttl',
 *   template: 'charter.njk',
 *   format: 'pdf'
 * });
 * ```
 */
async generate(options: GenerateOptions): Promise<GenerateResult>
```

#### User Documentation
- Step-by-step tutorials
- Command reference
- Configuration guides
- Troubleshooting sections

#### Architecture Documentation
- Decision records (ADRs)
- System architecture diagrams
- Integration patterns
- Performance considerations

### Building Documentation

```bash
# Generate API documentation
npm run docs:api

# Build user documentation
npm run docs:build

# Start documentation server
npm run docs:serve

# Deploy documentation
npm run docs:deploy
```

## Templates and Examples

### Contributing Templates

Templates should:
- Follow Nunjucks best practices
- Be deterministic (no random elements)
- Include comprehensive variable documentation
- Support multiple output formats where applicable

```nunjucks
{# Charter Template - charter.njk #}
{# Variables: project (object with title, description, stakeholders) #}
\documentclass{article}
\usepackage[utf8]{inputenc}

\title{ {{- project.title | escape -}} }
\author{ {{- project.stakeholders | map('name') | join(', ') | escape -}} }

\begin{document}
\maketitle

\section{Project Overview}
{{ project.description | escape }}

{% for milestone in project.milestones | sort('date') %}
\subsection{ {{- milestone.title | escape -}} }
Deadline: {{ milestone.date | date('MMMM D, YYYY') }}
{% endfor %}

\end{document}
```

### Contributing Examples

Examples should:
- Demonstrate specific use cases
- Include complete RDF data
- Provide expected outputs
- Document the generation process

```
examples/
├── basic-project/
│   ├── README.md           # Example documentation
│   ├── project.ttl         # Sample RDF data
│   ├── shapes.ttl          # Validation shapes
│   ├── charter.njk         # Template
│   ├── expected/           # Expected outputs
│   └── kgen.config.js      # Configuration
```

## Performance Considerations

### Guidelines

- **Caching**: Implement caching for expensive operations
- **Memory**: Avoid memory leaks, use streaming for large data
- **Async**: Use proper async patterns to avoid blocking
- **Benchmarking**: Include performance tests for critical paths

### Performance Tests

```typescript
import { performance } from 'perf_hooks';

test('RDF processing performance', async () => {
  const start = performance.now();
  
  const result = await processor.processLargeRDF(largeRDFData);
  
  const duration = performance.now() - start;
  expect(duration).toBeLessThan(1000); // Must complete in <1s
});
```

## Security Considerations

### Security Guidelines

- **Input Validation**: Validate all inputs thoroughly
- **Sandboxing**: Use VM2 for template execution
- **Sanitization**: Sanitize outputs to prevent injection
- **Dependencies**: Keep dependencies updated and secure

### Security Review Process

1. **Static Analysis**: Use security linting tools
2. **Dependency Scanning**: Check for vulnerable dependencies
3. **Manual Review**: Security team review for sensitive changes
4. **Penetration Testing**: Regular security assessments

## Release Process

### Version Management

We follow Semantic Versioning (SemVer):
- **Major** (x.0.0): Breaking changes
- **Minor** (0.x.0): New features, backwards compatible
- **Patch** (0.0.x): Bug fixes, backwards compatible

### Release Checklist

- [ ] All tests passing
- [ ] Documentation updated
- [ ] CHANGELOG.md updated
- [ ] Version bumped appropriately
- [ ] Security review completed
- [ ] Performance benchmarks validated

## Community Guidelines

### Code of Conduct

We are committed to providing a friendly, safe, and welcoming environment for all contributors. Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

### Communication Channels

- **GitHub Issues**: Bug reports and feature requests
- **GitHub Discussions**: General questions and community discussion
- **Discord**: Real-time chat and collaboration
- **Twitter**: Updates and announcements

### Recognition

Contributors are recognized in:
- CONTRIBUTORS.md file
- Release notes for significant contributions
- Annual contributor appreciation posts
- Special recognition for long-term contributors

## Getting Help

### Resources

- **Documentation**: [https://kgen.dev/docs](https://kgen.dev/docs)
- **API Reference**: [https://kgen.dev/api](https://kgen.dev/api)
- **Examples**: [https://github.com/kgen/examples](https://github.com/kgen/examples)
- **Tutorial Videos**: [https://youtube.com/@kgen](https://youtube.com/@kgen)

### Support Channels

1. **Documentation**: Check existing documentation first
2. **GitHub Issues**: Search existing issues
3. **GitHub Discussions**: Ask questions and get community help
4. **Discord**: Real-time help from maintainers and community
5. **Stack Overflow**: Tag questions with `kgen`

### Reporting Issues

When reporting issues:
- Use issue templates
- Provide minimal reproduction case
- Include environment information
- Describe expected vs actual behavior
- Add relevant logs and error messages

### Feature Requests

When requesting features:
- Check existing feature requests
- Describe the use case clearly
- Explain why the feature is valuable
- Consider implementation complexity
- Be open to alternative solutions

---

Thank you for contributing to KGEN! Your contributions help make deterministic artifact generation accessible to developers worldwide. 🚀