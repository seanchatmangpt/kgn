# KGEN CLI API Reference

Complete command-line interface reference for KGEN v1.0.

## Overview

KGEN CLI follows a noun-verb pattern: `kgen <tool> <verb> [options]`

### Available Tools

| Tool | Description | Interactive |
|------|-------------|-------------|
| [**artifact**](#artifact-commands) | Generate, validate, and explain artifacts | ✅ |
| [**generators**](#generators-commands) | Discover, select, and execute code generators | ✅ |
| [**graph**](#graph-commands) | Process and analyze knowledge graphs | ❌ |
| [**validate**](#validate-commands) | Validate graphs, artifacts, and compliance | ❌ |
| [**cache**](#cache-commands) | Manage content-addressed storage | ❌ |
| [**template**](#template-commands) | Render templates with deterministic output | ❌ |
| [**project**](#project-commands) | Project lifecycle management | ❌ |
| [**init**](#init-command) | Initialize new KGEN project | ✅ |
| [**completion**](#completion-command) | Install shell completion support | ❌ |

### Global Options

All commands support these global options:

| Option | Description | Default |
|--------|-------------|---------|
| `--config, -c` | Path to kgen.config.js file | - |
| `--verbose, -v` | Enable verbose output for debugging | `false` |
| `--format, -f` | Output format (json\|yaml\|text\|auto) | `auto` |
| `--interactive, -i` | Force interactive mode on/off | - |
| `--help` | Show help for command | - |

## Quick Start

```bash
# Initialize new project
kgen init

# Generate artifacts interactively (prompts for missing arguments)
kgen artifact generate

# List available generators
kgen generators list

# Execute generator with variables
kgen generators execute api-service --variables-json '{"name":"UserAPI"}'

# Validate knowledge graph
kgen validate graph ./models/api-model.ttl --shapes ./shapes/api-shapes.ttl

# Check cache statistics
kgen cache stats
```

## Commands Reference

### Init Command

Initialize a new KGEN project with templates and configuration.

```bash
kgen init [directory] [options]
```

#### Arguments

| Argument | Description | Required |
|----------|-------------|----------|
| `directory` | Target directory for initialization | ❌ (default: `.`) |

#### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--template` | Project template (basic\|advanced\|enterprise) | `basic` |
| `--force` | Overwrite existing files | `false` |

#### Examples

```bash
# Initialize in current directory
kgen init

# Initialize with advanced template
kgen init ./my-project --template advanced

# Force overwrite existing files
kgen init --force
```

### Artifact Commands

Generate, validate, and explain artifacts from knowledge graphs.

#### `kgen artifact generate`

Generate code and documentation artifacts from RDF knowledge graphs.

```bash
kgen artifact generate [options]
```

##### Options

| Option | Description | Required | Default |
|--------|-------------|----------|---------|
| `--graph` | Path to RDF knowledge graph file | ✅ | - |
| `--template` | Template name or path | ✅ | - |
| `--output` | Output directory | ❌ | `./generated` |
| `--variables` | JSON string with template variables | ❌ | `{}` |
| `--variables-file` | Path to JSON variables file | ❌ | - |
| `--dry-run` | Preview without creating files | ❌ | `false` |
| `--force` | Overwrite existing files | ❌ | `false` |
| `--cache` | Enable template caching | ❌ | `true` |
| `--deterministic` | Enable deterministic mode | ❌ | `true` |
| `--parallel` | Enable parallel processing | ❌ | `false` |

##### Interactive Mode

When required options are missing, KGEN enters interactive mode with prompts:

```bash
$ kgen artifact generate
? Select knowledge graph file: (Use arrow keys)
  ❯ ./models/api-model.ttl
    ./models/data-model.ttl
    ./models/ui-model.ttl

? Select template: (Use arrow keys)
  ❯ api-service
    react-component
    documentation
```

##### Examples

```bash
# Basic generation
kgen artifact generate --graph ./api-model.ttl --template api-service

# With custom variables
kgen artifact generate \
  --graph ./api-model.ttl \
  --template api-service \
  --variables '{"serviceName":"UserAPI","version":"1.0.0"}'

# Using variables file
kgen artifact generate \
  --graph ./api-model.ttl \
  --template api-service \
  --variables-file ./config/api-vars.json

# Preview mode
kgen artifact generate \
  --graph ./api-model.ttl \
  --template api-service \
  --dry-run

# Interactive mode (prompts for missing arguments)
kgen artifact generate
```

#### `kgen artifact drift`

Check for drift between expected and actual artifacts.

```bash
kgen artifact drift --directory <path> [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--directory` | Directory containing artifacts | Required |
| `--baseline` | Baseline directory or commit | - |
| `--threshold` | Drift threshold percentage (0-100) | `5` |
| `--exit-code` | Exit with non-zero if drift detected | `false` |
| `--detailed` | Include detailed diff information | `false` |

##### Examples

```bash
# Check drift in generated directory
kgen artifact drift --directory ./generated

# With custom threshold
kgen artifact drift --directory ./generated --threshold 10

# Exit with error code if drift detected (useful for CI)
kgen artifact drift --directory ./generated --exit-code

# Detailed drift analysis
kgen artifact drift --directory ./generated --detailed
```

#### `kgen artifact explain`

Explain artifact provenance and generation details.

```bash
kgen artifact explain --artifact <path> [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--artifact` | Path to artifact to explain | Required |
| `--detailed` | Include detailed provenance | `false` |
| `--trace` | Include generation trace | `false` |

##### Examples

```bash
# Basic explanation
kgen artifact explain --artifact ./generated/UserAPI.js

# Detailed provenance
kgen artifact explain --artifact ./generated/UserAPI.js --detailed

# Full trace
kgen artifact explain --artifact ./generated/UserAPI.js --trace
```

### Generators Commands

Discover, select, and execute code generators with intelligent matching.

#### `kgen generators discover`

Scan templates directory to discover available generators.

```bash
kgen generators discover [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--templates-dir, -t` | Templates directory path | `./templates` |
| `--cached` | Use cached results if available | `true` |
| `--ontology, -o` | Filter by ontology dependency | - |
| `--capability, -c` | Filter by capability | - |
| `--max-complexity, -m` | Max complexity (low\|medium\|high) | - |
| `--verify-integrity` | Verify generator integrity | `false` |
| `--nested` | Include nested generators | `true` |

##### Examples

```bash
# Discover all generators
kgen generators discover

# Filter by capability
kgen generators discover --capability validation

# Filter by ontology
kgen generators discover --ontology "schema.org"

# Verify integrity during discovery
kgen generators discover --verify-integrity
```

#### `kgen generators list`

List generators with filtering, sorting, and pagination.

```bash
kgen generators list [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--detailed, -d` | Show detailed information | `false` |
| `--minimal` | Show only generator names | `false` |
| `--ontology, -o` | Filter by ontology dependency | - |
| `--capability, -c` | Filter by capability | - |
| `--search, -s` | Search by name or description | - |
| `--sort` | Sort by (name\|version\|modified\|size) | `name` |
| `--limit, -l` | Limit number of results | - |
| `--offset` | Skip number of results | `0` |

##### Examples

```bash
# List all generators
kgen generators list

# Detailed listing
kgen generators list --detailed

# Search generators
kgen generators list --search "API"

# Filter and sort
kgen generators list --capability "validation" --sort "version"

# Paginated results
kgen generators list --limit 10 --offset 20

# Minimal output (just names)
kgen generators list --minimal
```

#### `kgen generators select`

Select generator with intelligent matching and recommendations.

```bash
kgen generators select [generator] [options]
```

##### Arguments

| Argument | Description | Required |
|----------|-------------|----------|
| `generator` | Generator name or criteria | ❌ |

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--interactive, -i` | Interactive selection mode | `false` |
| `--ontology, -o` | Filter by ontology requirement | - |
| `--capability, -c` | Filter by capability requirement | - |
| `--context-aware` | Enable context-aware recommendations | `true` |
| `--auto-select-best` | Auto-select best match | `false` |
| `--max-complexity, -m` | Maximum complexity level | - |
| `--min-version` | Minimum version requirement | - |

##### Examples

```bash
# Select specific generator
kgen generators select api-service

# Interactive selection
kgen generators select --interactive

# Context-aware selection with requirements
kgen generators select \
  --capability "REST API" \
  --ontology "schema.org" \
  --context-aware

# Auto-select best match
kgen generators select "API service" --auto-select-best
```

#### `kgen generators execute`

Execute generator with variables and advanced options.

```bash
kgen generators execute <generator> [options]
```

##### Arguments

| Argument | Description | Required |
|----------|-------------|----------|
| `generator` | Generator name to execute | ✅ |

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--variables-file, -f` | JSON file with variables | - |
| `--variables-json, -j` | JSON string with variables | - |
| `--output-dir, -o` | Output directory | `.` |
| `--dry-run, -n` | Preview without creating files | `false` |
| `--force` | Overwrite existing files | `false` |
| `--atomic` | Use atomic operations with rollback | `true` |
| `--hooks` | Enable pre/post generation hooks | `false` |
| `--parallel, -p` | Enable parallel processing | `false` |
| `--store-cas` | Store in content-addressed storage | `false` |
| `--deterministic` | Enable deterministic mode | `true` |
| `--metrics` | Include performance metrics | `false` |

##### Dynamic Variables

You can also pass variables directly as command-line arguments:

```bash
kgen generators execute api-service \
  --serviceName "UserAPI" \
  --version "1.0.0" \
  --port 3000
```

##### Examples

```bash
# Execute with variables file
kgen generators execute api-service --variables-file ./vars.json

# Execute with inline JSON
kgen generators execute api-service \
  --variables-json '{"name":"UserAPI","port":3000}'

# Execute with direct variables
kgen generators execute api-service \
  --serviceName "UserAPI" \
  --version "1.0.0"

# Preview mode
kgen generators execute api-service \
  --variables-json '{"name":"TestAPI"}' \
  --dry-run

# Atomic execution with rollback
kgen generators execute api-service \
  --variables-file ./vars.json \
  --atomic \
  --output-dir ./generated

# Parallel execution with metrics
kgen generators execute complex-generator \
  --variables-file ./vars.json \
  --parallel \
  --metrics
```

#### `kgen generators help`

Get help and documentation for generators.

```bash
kgen generators help [generator] [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--interactive, -i` | Interactive help browser | `false` |
| `--search, -s` | Search help content | - |
| `--context-aware` | Show context-aware recommendations | `false` |
| `--focus` | Focus on aspect (variables\|templates\|examples\|ontologies\|capabilities) | - |
| `--examples` | Show detailed examples | `false` |
| `--lang` | Language for help content | `en` |
| `--export` | Export format (markdown\|html\|json) | - |
| `--output` | Output directory for exported docs | - |

### Graph Commands

Process and analyze RDF knowledge graphs.

#### `kgen graph hash`

Generate hash for knowledge graph content.

```bash
kgen graph hash <file> [options]
```

#### `kgen graph diff`

Compare two knowledge graphs and show differences.

```bash
kgen graph diff <graph1> <graph2> [options]
```

#### `kgen graph index`

Create searchable index of knowledge graph.

```bash
kgen graph index <graph> [options]
```

### Validate Commands

Validate graphs, artifacts, and compliance.

#### `kgen validate graph`

Validate RDF knowledge graph against SHACL shapes.

```bash
kgen validate graph <graph> [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--shapes` | Path to SHACL shapes file | - |
| `--format` | RDF format (turtle\|n3\|rdf\|jsonld) | `turtle` |
| `--strict` | Enable strict validation mode | `false` |
| `--detailed` | Include detailed validation report | `false` |

##### Examples

```bash
# Basic validation
kgen validate graph ./api-model.ttl

# With SHACL shapes
kgen validate graph ./api-model.ttl --shapes ./api-shapes.ttl

# Strict validation with detailed report
kgen validate graph ./api-model.ttl \
  --shapes ./api-shapes.ttl \
  --strict \
  --detailed
```

#### `kgen validate artifacts`

Validate generated artifacts against expectations.

```bash
kgen validate artifacts <directory> [options]
```

### Cache Commands

Manage content-addressed storage system.

#### `kgen cache stats`

Display cache statistics and performance metrics.

```bash
kgen cache stats [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--detailed` | Show detailed statistics | `false` |
| `--human-readable` | Format sizes in human-readable format | `true` |

##### Examples

```bash
# Basic stats
kgen cache stats

# Detailed statistics
kgen cache stats --detailed

# Raw bytes (not human-readable)
kgen cache stats --human-readable false
```

#### `kgen cache gc`

Run garbage collection on content-addressed storage.

```bash
kgen cache gc [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--max-age` | Maximum age in milliseconds | `86400000` (24h) |
| `--dry-run` | Show what would be deleted | `false` |
| `--force` | Force deletion without confirmation | `false` |

##### Examples

```bash
# Clean entries older than 24 hours
kgen cache gc

# Custom age (7 days)
kgen cache gc --max-age 604800000

# Preview what would be deleted
kgen cache gc --dry-run

# Force cleanup without confirmation
kgen cache gc --force
```

#### `kgen cache show`

Show specific cache entry details.

```bash
kgen cache show <key-or-hash> [options]
```

### Template Commands

Render templates with deterministic output.

#### `kgen template render`

Render Nunjucks template with KGEN's enhanced engine.

```bash
kgen template render <template> [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--variables` | JSON string with template variables | `{}` |
| `--variables-file` | Path to JSON variables file | - |
| `--output` | Output file path | - |
| `--deterministic` | Enable deterministic mode | `true` |
| `--filters` | Path to custom filters directory | - |
| `--inheritance` | Enable template inheritance | `true` |

##### Examples

```bash
# Render template to stdout
kgen template render ./template.njk --variables '{"name":"test"}'

# Render to file
kgen template render ./template.njk \
  --variables-file ./vars.json \
  --output ./result.txt

# With custom filters
kgen template render ./template.njk \
  --variables '{"name":"test"}' \
  --filters ./custom-filters/
```

#### `kgen template analyze`

Analyze template for determinism and variable usage.

```bash
kgen template analyze <template> [options]
```

#### `kgen template verify`

Verify template deterministic behavior.

```bash
kgen template verify <template> [options]
```

### Project Commands

Manage project lifecycle and configuration.

#### `kgen project lock`

Generate project lock file with dependency hashes.

```bash
kgen project lock [options]
```

### Completion Command

Install shell completion support for enhanced CLI experience.

#### `kgen completion install`

Install shell completions for KGEN CLI.

```bash
kgen completion install [options]
```

##### Options

| Option | Description | Default |
|--------|-------------|---------|
| `--shell` | Shell type (bash\|zsh) | `bash` |

##### Examples

```bash
# Install bash completion
kgen completion install --shell bash

# Install zsh completion
kgen completion install --shell zsh
```

## Output Formats

KGEN CLI supports multiple output formats for different use cases:

### JSON Format

Machine-readable output perfect for automation and scripting:

```bash
kgen artifact generate --graph api.ttl --template service --format json
```

```json
{
  "success": true,
  "operation": "artifact:generate",
  "data": {
    "artifacts": [
      {
        "path": "./generated/UserService.js",
        "hash": "sha256:abc123...",
        "size": 2048,
        "contentType": "application/javascript"
      }
    ]
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

### YAML Format

Human-readable structured output:

```bash
kgen cache stats --format yaml
```

```yaml
success: true
operation: cache:stats
data:
  totalEntries: 42
  totalSize: 1048576
  hitRate: 0.85
  lastGC: "2024-01-15T09:00:00Z"
```

### Text Format

Terminal-friendly output with colors and formatting:

```bash
kgen generators list --format text
```

```
✅ KGEN Generators List

📦 api-service v1.2.0
   Generate REST API service with OpenAPI documentation
   🏷️  Capabilities: REST API, OpenAPI, Validation
   🔗 Ontologies: schema.org, OpenAPI

📦 react-component v2.0.1
   Generate React components with TypeScript support
   🏷️  Capabilities: React, TypeScript, Storybook
   🔗 Ontologies: React, Component
```

### Auto Format

Automatically selects appropriate format based on context:
- **JSON**: When `--format json` or in non-interactive terminals
- **Text**: When in interactive terminals with TTY support
- **YAML**: When explicitly requested

## Error Handling

KGEN CLI provides structured error handling with actionable suggestions:

```json
{
  "success": false,
  "operation": "artifact:generate",
  "error": {
    "code": "TEMPLATE_NOT_FOUND",
    "message": "Template 'unknown-template' not found",
    "details": {
      "template": "unknown-template",
      "searchPaths": ["./templates", "~/.kgen/templates"],
      "suggestions": ["api-service", "react-component", "documentation"]
    }
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

## Configuration

### Global Configuration

Create `kgen.config.js` in your project root:

```javascript
export default {
  templates: {
    searchPaths: ['./templates', './custom-templates'],
    deterministicMode: true,
    cacheEnabled: true
  },
  generators: {
    defaultOutputDir: './generated',
    atomicOperations: true,
    enableMetrics: false
  },
  cache: {
    maxSize: 1000,
    maxAge: 86400000, // 24 hours
    enableDiskCache: true
  },
  cli: {
    interactive: true,
    format: 'auto',
    verbose: false
  }
};
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `KGEN_CONFIG` | Path to configuration file | `./kgen.config.js` |
| `KGEN_TEMPLATES_DIR` | Default templates directory | `./templates` |
| `KGEN_CACHE_DIR` | Cache directory | `./.kgen/cache` |
| `KGEN_FORMAT` | Default output format | `auto` |
| `KGEN_VERBOSE` | Enable verbose output | `false` |

## Exit Codes

KGEN CLI uses standard exit codes for automation and CI/CD:

| Code | Meaning |
|------|---------|
| `0` | Success |
| `1` | General error |
| `2` | Validation error |
| `3` | Template error |
| `4` | File system error |
| `5` | Network error |
| `6` | Configuration error |
| `10` | Drift detected (when using `--exit-code` flag) |

## Best Practices

### For Automation

1. **Use JSON format**: `--format json` for machine-readable output
2. **Check exit codes**: Always check the exit code in scripts
3. **Use absolute paths**: Avoid relative paths in automated environments
4. **Enable deterministic mode**: Ensure reproducible outputs

### For Development

1. **Use interactive mode**: Let KGEN prompt for missing arguments
2. **Enable verbose output**: Use `--verbose` for debugging
3. **Use dry-run mode**: Preview changes with `--dry-run`
4. **Install completions**: Use `kgen completion install` for better UX

### For CI/CD

1. **Use exit-code flags**: For drift detection and validation
2. **Cache templates**: Enable caching for faster builds
3. **Atomic operations**: Use `--atomic` for rollback capabilities
4. **Store artifacts**: Use `--store-cas` for content addressing

## Examples

### Complete Workflow Example

```bash
#!/bin/bash
set -e

# Initialize project
kgen init ./my-api-project --template advanced

cd my-api-project

# Generate API service
kgen artifact generate \
  --graph ./models/user-api.ttl \
  --template api-service \
  --variables-json '{
    "serviceName": "UserAPI",
    "version": "1.0.0",
    "port": 3000,
    "database": "postgresql"
  }' \
  --output ./src/generated \
  --deterministic

# Validate generated artifacts
kgen validate artifacts ./src/generated

# Check for drift (exit with error if detected)
kgen artifact drift --directory ./src/generated --exit-code

# Generate documentation
kgen generators execute documentation \
  --apiSpec "./src/generated/openapi.yaml" \
  --output ./docs \
  --format "markdown"

# Cache cleanup
kgen cache gc --max-age 604800000  # 7 days

echo "✅ API service generated successfully!"
```

---

For more information:
- [Core API Documentation](./core-api.md)
- [Template System Reference](./templates-api.md)
- [Port Interfaces Documentation](./ports-api.md)
- [Migration Guide](./migration-guide.md)