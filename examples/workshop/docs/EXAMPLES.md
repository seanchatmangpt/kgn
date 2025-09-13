# KGEN Workshop Examples Documentation

## Overview

The KGEN Workshop Examples package (`@kgen/workshop-examples`) provides comprehensive learning materials and practical demonstrations of KGEN's knowledge graph code generation capabilities. This package is now a first-class workspace member with full integration to other KGEN packages.

## Package Structure

```
examples/workshop/
├── package.json           # Workspace package configuration
├── index.js              # Main entry point and exports
├── bootstrap/            # Self-hosting demonstration
├── _templates/           # Template examples
├── knowledge/            # RDF knowledge base
├── rules/               # N3 rules and validation
├── tutorials/           # Step-by-step guides
├── validation/          # Validation and testing
├── scripts/             # Example runner scripts
├── utils/               # Workspace utilities
└── docs/                # Documentation
```

## Installation & Setup

### As Part of KGEN Monorepo

```bash
# Install all workspace dependencies
pnpm install

# Build workspace packages
pnpm build

# Run workshop examples
pnpm --filter @kgen/workshop-examples run examples:all
```

### Standalone Usage

```bash
# Navigate to workshop
cd examples/workshop

# Install dependencies
npm install

# Run examples
npm run examples:all
```

## Available Scripts

### Core Scripts

| Script | Description |
|--------|-------------|
| `npm run bootstrap` | Run self-hosting bootstrap demonstration |
| `npm run validate` | Validate workshop integrity and templates |
| `npm run test` | Run comprehensive workshop tests |
| `npm run examples:all` | Execute all examples and demonstrations |

### Example Scripts

| Script | Description |
|--------|-------------|
| `npm run examples:nextjs` | Generate Next.js application examples |
| `npm run examples:api` | Generate REST API service examples |
| `npm run examples:office` | Generate Office document examples |

### Tutorial Scripts

| Script | Description |
|--------|-------------|
| `npm start` | Begin with Tutorial 01: Getting Started |
| `npm run tutorials:start` | Display getting started tutorial |
| `npm run tutorials:deterministic` | Display deterministic generation tutorial |
| `npm run tutorials:drift` | Display drift detection tutorial |

### Testing Scripts

| Script | Description |
|--------|-------------|
| `npm run test:templates` | Validate template files |
| `npm run test:template-output` | Test template output generation |
| `npm run test:self-hosting` | Run self-hosting validation tests |

## Workspace Integration

### Package Dependencies

The workshop examples package depends on other workspace packages:

```json
{
  "dependencies": {
    "@kgen/cli": "workspace:*",
    "@kgen/core": "workspace:*",
    "@kgen/rules": "workspace:*",
    "@kgen/templates": "workspace:*",
    "@kgen/test-utils": "workspace:*"
  }
}
```

### Programmatic Usage

```javascript
// Import the workshop examples
import { WorkshopExamples, runBootstrap, validateWorkshop } from '@kgen/workshop-examples';

// Create workshop instance
const workshop = new WorkshopExamples();

// Get workshop information
const info = workshop.getInfo();
console.log(info.availableExamples);

// Run bootstrap demonstration
const bootstrapResult = await runBootstrap();

// Validate workshop
const validationResult = await validateWorkshop();

// Get tutorial content
const tutorial = workshop.getTutorial('01-getting-started');
```

### Workspace-Aware Processing

The workshop includes workspace-aware utilities that automatically detect and use available KGEN packages:

```javascript
import { createProcessors, getWorkspaceStatus } from '@kgen/workshop-examples/utils/workspace.js';

// Check what packages are available
const status = getWorkspaceStatus();
console.log(status.allAvailable); // true if all packages available

// Create processors that use workspace packages or fallbacks
const processors = createProcessors();
const result = await processors.rdf.validateRDF(rdfContent, shapesContent);
```

## Learning Path

### 1. Beginner (30-60 minutes)

Start here if you're new to KGEN:

```bash
# Begin tutorial sequence
npm start

# Run the bootstrap example
npm run bootstrap

# Validate your environment
npm run validate
```

### 2. Intermediate (1-2 hours)

Dive deeper into KGEN capabilities:

```bash
# Run all examples
npm run examples:all

# Explore template generation
npm run examples:nextjs
npm run examples:api

# Study the self-hosting system
npm run test:self-hosting
```

### 3. Advanced (2-4 hours)

Master KGEN development:

```bash
# Run comprehensive tests
npm test

# Study workspace integration
node scripts/run-examples.js

# Explore RDF knowledge modeling
cat knowledge/sample.ttl
```

## Key Examples

### Self-Hosting Bootstrap

Demonstrates KGEN's ability to generate its own documentation:

```bash
npm run bootstrap
```

This example:
- Reads RDF project data from `rdf/workshop.ttl`
- Validates against SHACL shapes
- Generates LaTeX charter, HTML workshop materials, and API docs
- Validates generated outputs
- Creates comprehensive report

### Template Generation

Shows how to create and process templates:

```bash
# Next.js application templates
npm run examples:nextjs

# REST API service templates
npm run examples:api

# Office document templates
npm run examples:office
```

### Knowledge Graph Processing

Explore RDF and SHACL integration:

- `knowledge/sample.ttl` - Sample RDF data
- `knowledge/shapes.ttl` - SHACL validation shapes
- `rules/validation.n3` - N3 validation rules
- `rules/governance.n3` - Governance rules

## Template Examples

### Next.js Application

Location: `_templates/nextjs-app/`

Templates:
- `page.tsx.njk` - React page component
- `layout.tsx.njk` - Layout component

Usage:
```bash
kgen generate page --pageName="Dashboard" --title="Analytics Dashboard"
```

### REST API Service

Location: `_templates/api-service/`

Templates:
- `route.ts.njk` - Express route handler

Usage:
```bash
kgen generate api --resourceName="users" --methods="GET,POST,PUT,DELETE"
```

### Office Reports

Location: `_templates/office-report/`

Templates:
- `report.docx.njk` - Word document template

Usage:
```bash
kgen generate report --type="quarterly" --format="docx"
```

## Testing and Validation

The workshop includes comprehensive testing:

### Template Validation
- Checks frontmatter structure
- Validates Nunjucks syntax
- Ensures template variables are used

### Knowledge Validation
- Validates RDF/Turtle syntax
- Checks SHACL shape compliance
- Verifies ontology usage

### Rules Validation
- Validates N3 rule syntax
- Checks rule structure
- Verifies logical consistency

### Output Validation
- Tests generated artifacts
- Verifies file integrity
- Checks content accuracy

## Troubleshooting

### Common Issues

**Workspace packages not found:**
```bash
# Install workspace dependencies
pnpm install

# Build packages
pnpm build
```

**Template rendering errors:**
```bash
# Validate templates
npm run test:templates

# Check template syntax
npm run validate
```

**RDF validation failures:**
```bash
# Check RDF syntax
cat knowledge/sample.ttl

# Validate against shapes
npm run test
```

### Debug Mode

Run examples with detailed logging:

```bash
DEBUG=kgen:* npm run examples:all
```

## Contributing

### Adding New Examples

1. Create template in `_templates/your-example/`
2. Add test cases in `test-*.js` files
3. Update documentation
4. Add to package.json scripts

### Adding New Tutorials

1. Create `tutorials/XX-your-tutorial.md`
2. Follow existing tutorial format
3. Add practical exercises
4. Update learning path documentation

## Support

- **Documentation**: [KGEN Docs](../../../docs/)
- **Workshop Issues**: Create issue with `workshop:` prefix
- **Community**: [GitHub Discussions](https://github.com/dfllss/kgen/discussions)

---

*This workshop demonstrates KGEN's self-hosting capabilities - the documentation and examples are generated using KGEN itself.*