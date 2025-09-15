# KGEN CLI API Reference

The KGEN Command Line Interface provides powerful tools for knowledge graph processing, artifact generation, and template management. This documentation covers all CLI commands, interactive features, and automation capabilities.

## Table of Contents

- [Installation](#installation)
- [Global Options](#global-options)
- [Interactive Mode](#interactive-mode)
- [Artifact Commands](#artifact-commands)
- [Template Management](#template-management)
- [Graph Operations](#graph-operations)
- [Validation Commands](#validation-commands)
- [Cache Management](#cache-management)
- [Generator System](#generator-system)
- [Project Management](#project-management)
- [Configuration](#configuration)
- [Examples](#examples)
- [Automation](#automation)

## Installation

### NPM Installation

```bash
# Install globally for CLI access
npm install -g @kgen/cli

# Install locally in project
npm install @kgen/cli

# Verify installation
kgen --version
kgen --help
```

### Package Manager Installation

```bash
# Using pnpm
pnpm add -g @kgen/cli

# Using yarn
yarn global add @kgen/cli

# Using bun
bun add -g @kgen/cli
```

### Environment Setup

```bash
# Set up environment variables
export KGEN_CONFIG_PATH="./kgen.config.js"
export KGEN_CACHE_DIR="./.kgen/cache"
export KGEN_TEMPLATES_DIR="./templates"

# Enable debug mode
export DEBUG="kgen:*"

# Set default format
export KGEN_FORMAT="json"
```

## Global Options

All KGEN commands support these global options:

```bash
--config, -c <path>     Configuration file path (default: kgen.config.js)
--verbose, -v           Enable verbose output
--quiet, -q             Suppress non-error output
--dry-run               Preview changes without executing
--format, -f <format>   Output format (json, yaml, table, auto)
--no-color              Disable colored output
--help, -h              Show help information
--version               Show version information
```

### Configuration File

KGEN uses configuration files for default settings:

```javascript
// kgen.config.js
export default {
  templates: {
    defaultDir: './templates',
    deterministicMode: true,
    enableCache: true
  },
  artifacts: {
    outputDir: './generated',
    enableAttestation: true
  },
  graph: {
    defaultFormat: 'turtle',
    validateOnLoad: true
  },
  cli: {
    interactive: true,
    format: 'auto',
    colorOutput: true
  }
};
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `KGEN_CONFIG_PATH` | Configuration file path | `./kgen.config.js` |
| `KGEN_CACHE_DIR` | Cache directory | `./.kgen/cache` |
| `KGEN_TEMPLATES_DIR` | Templates directory | `./templates` |
| `KGEN_FORMAT` | Default output format | `auto` |
| `KGEN_VERBOSE` | Enable verbose logging | `false` |
| `DEBUG` | Debug namespaces | _(none)_ |

## Interactive Mode

KGEN provides rich interactive experiences for complex operations:

### Interactive Initialization

```bash
# Interactive project setup
kgen init --interactive

# Output:
? Project name: my-api-project
? Project type: (Use arrow keys)
❯ API Service
  Documentation Site
  Compliance Report
  Custom
? Enable Git integration? Yes
? Template language: TypeScript
? Include examples? Yes

✅ Project initialized successfully!
📁 Created: ./my-api-project/
📄 Generated: kgen.config.js
📚 Added: example templates
🔧 Configured: package.json
```

### Interactive Artifact Generation

```bash
# Interactive artifact generation
kgen artifact generate --interactive

# Output:
? Select knowledge graph:
❯ ./models/user-api.ttl (User Management API)
  ./models/payment-api.ttl (Payment Processing API)
  ./models/inventory.ttl (Inventory System)
  📁 Browse for file...

? Select template:
❯ api-service (Generate TypeScript API service)
  api-client (Generate API client SDK)
  documentation (Generate API documentation)
  tests (Generate test suites)
  📁 Browse templates...

? Output format:
❯ TypeScript
  JavaScript
  Python
  Java

? Enable features:
◉ Cryptographic attestation
◉ Content caching
◯ Git integration
◉ Validation

? Output directory: ./generated/user-api/

🚀 Generating artifact...
✅ Generated: UserAPIService.ts
🔐 Attestation: sha256:abc123...
📊 Size: 2.4 KB
⚡ Duration: 142ms
```

## Artifact Commands

Artifact commands handle the generation, validation, and management of code artifacts from knowledge graphs.

### `kgen artifact generate`

Generate artifacts from RDF knowledge graphs using templates.

```bash
# Basic usage
kgen artifact generate --graph ./model.ttl --template api-service

# With custom context
kgen artifact generate \
  --graph ./user-model.ttl \
  --template api-service \
  --context '{"serviceName": "UserAPI", "version": "2.0.0"}' \
  --output ./generated/

# Interactive mode
kgen artifact generate --interactive

# From configuration
kgen artifact generate --config ./generation-config.yaml
```

#### Options

| Option | Description | Example |
|--------|-------------|----------|
| `--graph, -g <path>` | RDF graph file path | `--graph ./api-model.ttl` |
| `--template, -t <name>` | Template identifier | `--template api-service` |
| `--context <json>` | Template context variables | `--context '{"name": "API"}'` |
| `--output, -o <path>` | Output directory | `--output ./generated/` |
| `--format <format>` | Output format | `--format typescript` |
| `--shapes <path>` | SHACL shapes for validation | `--shapes ./shapes.ttl` |
| `--enable-cache` | Enable content caching | `--enable-cache` |
| `--no-attestation` | Disable cryptographic attestation | `--no-attestation` |
| `--interactive, -i` | Interactive mode | `--interactive` |

#### Examples

```bash
# Generate TypeScript API service
kgen artifact generate \
  --graph ./models/user-api.ttl \
  --template api-service \
  --format typescript \
  --context '{"serviceName": "UserAPI", "version": "1.0.0"}' \
  --output ./src/services/

# Generate with validation
kgen artifact generate \
  --graph ./models/payment-api.ttl \
  --template api-service \
  --shapes ./shapes/api-shapes.ttl \
  --format typescript

# Generate documentation
kgen artifact generate \
  --graph ./models/complete-api.ttl \
  --template api-docs \
  --format markdown \
  --output ./docs/api/
```

### `kgen artifact explain`

Explain the provenance and generation details of an artifact.

```bash
# Explain artifact generation
kgen artifact explain ./generated/UserAPI.ts

# Output:
📄 Artifact: ./generated/UserAPI.ts
🏷️  Template: api-service (v1.2.0)
📊 Graph: ./models/user-api.ttl (142 triples)
🔐 Hash: sha256:abc123def456...
⏰ Generated: 2024-01-15T10:30:00.000Z
⚡ Duration: 245ms

📋 Context Variables:
  serviceName: "UserAPI"
  version: "1.0.0"
  endpoints: [5 items]
  authentication: "JWT"

🔍 Provenance Chain:
  1. Graph loaded: user-api.ttl
  2. Template resolved: api-service
  3. Context merged: 4 variables
  4. Rendered: 156 lines
  5. Post-processed: whitespace normalized
  6. Attested: ed25519 signature

✅ Verification: Valid
🔗 Attestation: ed25519:def789abc123...
```

#### Options

| Option | Description |
|--------|-------------|
| `--format <format>` | Output format (json, yaml, table) |
| `--show-content` | Include artifact content in output |
| `--verify` | Verify attestation signature |
| `--trace` | Show detailed generation trace |

### `kgen artifact drift`

Detect semantic drift between generated artifacts and their specifications.

```bash
# Check for drift in directory
kgen artifact drift ./generated/ --baseline ./baseline/

# Check specific artifact
kgen artifact drift ./UserAPI.ts --baseline ./UserAPI.baseline.ts

# Exit with code on drift
kgen artifact drift ./generated/ --exit-code

# Generate drift report
kgen artifact drift ./generated/ --report drift-report.html
```

#### Options

| Option | Description |
|--------|-------------|
| `--baseline, -b <path>` | Baseline directory or file |
| `--exit-code` | Exit with non-zero code if drift detected |
| `--report, -r <path>` | Generate HTML drift report |
| `--semantic-only` | Only check semantic changes |
| `--threshold <number>` | Drift threshold (0-1) |

### `kgen artifact validate`

Validate artifacts against their original templates and specifications.

```bash
# Validate single artifact
kgen artifact validate ./UserAPI.ts

# Validate directory
kgen artifact validate ./generated/ --recursive

# Validate with custom shapes
kgen artifact validate ./generated/ --shapes ./validation-shapes.ttl
```

## Template Management

Template management commands handle template discovery, validation, and lifecycle.

### `kgen template list`

List available templates with their metadata.

```bash
# List all templates
kgen template list

# Filter by category
kgen template list --category api

# Show detailed information
kgen template list --detailed

# Output:
📚 Available Templates:

🔧 API Templates:
  ├── api-service     Generate TypeScript API service classes
  ├── api-client      Generate API client SDKs
  ├── api-docs        Generate API documentation
  └── api-tests       Generate comprehensive test suites

📋 Documentation Templates:
  ├── user-guide      Generate user documentation
  ├── api-reference   Generate API reference docs
  └── changelog       Generate changelog from commits

🛡️  Compliance Templates:
  ├── audit-report    Generate compliance audit reports
  ├── security-scan   Generate security analysis
  └── privacy-policy  Generate privacy policy documents

Total: 9 templates
```

#### Options

| Option | Description |
|--------|-------------|
| `--category, -c <name>` | Filter by category (api, docs, compliance) |
| `--format <format>` | Output format (table, json, yaml) |
| `--detailed` | Show detailed template information |
| `--search <term>` | Search templates by name or description |

### `kgen template show`

Show detailed information about a specific template.

```bash
# Show template details
kgen template show api-service

# Output:
📄 Template: api-service
📝 Description: Generate TypeScript API service classes with full CRUD operations
🏷️  Category: api
📦 Version: 1.2.0
👤 Author: KGEN Team
📅 Updated: 2024-01-15

🔧 Supported Formats:
  ✅ TypeScript
  ✅ JavaScript
  ✅ Python
  ❌ Java

📋 Required Variables:
  • serviceName (string) - Name of the service class
  • entityName (string) - Entity name for CRUD operations
  • version (string) - Service version
  • endpoints (array) - API endpoint definitions

🎯 Optional Variables:
  • authentication (string) - Auth method (default: "none")
  • database (string) - Database type (default: "memory")
  • enableSwagger (boolean) - Generate Swagger docs (default: true)

💡 Example Usage:
  kgen artifact generate \
    --template api-service \
    --context '{
      "serviceName": "UserAPI",
      "entityName": "User",
      "version": "1.0.0",
      "endpoints": ["create", "read", "update", "delete"]
    }'

🔗 Dependencies:
  • @nestjs/common
  • @nestjs/typeorm
  • class-validator

📁 Files Generated:
  • {serviceName}.service.ts
  • {serviceName}.controller.ts
  • {serviceName}.module.ts
  • entities/{entityName}.entity.ts
  • dto/create-{entityName}.dto.ts
  • dto/update-{entityName}.dto.ts
```

#### Options

| Option | Description |
|--------|-------------|
| `--format <format>` | Output format (table, json, yaml) |
| `--show-content` | Show template source content |
| `--show-examples` | Show usage examples |
| `--validate` | Validate template syntax |

### `kgen template validate`

Validate template syntax and dependencies.

```bash
# Validate specific template
kgen template validate api-service

# Validate template file
kgen template validate ./custom-template.njk

# Validate all templates
kgen template validate --all

# Output:
🔍 Validating Template: api-service

✅ Syntax: Valid
✅ Variables: All declared
✅ Filters: All available
✅ Includes: All found
✅ Dependencies: All satisfied

📊 Complexity Score: 7/10
⚡ Estimated render time: ~150ms
💾 Memory usage: ~2MB

✅ Template validation passed
```

### `kgen template create`

Create a new template interactively.

```bash
# Create new template
kgen template create --interactive

# Create from existing file
kgen template create --from ./my-template.njk --name my-template

# Interactive flow:
? Template name: my-api-template
? Description: Custom API template for my project
? Category: api
? Supported formats: TypeScript, JavaScript
? Required variables: serviceName, endpoints
? Template content: (opens editor)

✅ Template created successfully!
📁 Saved to: ./templates/my-api-template.njk
📋 Metadata: ./templates/my-api-template.meta.json
```

## Graph Operations

Graph operations handle RDF knowledge graph loading, querying, and manipulation.

### `kgen graph load`

Load and parse RDF graphs in various formats.

```bash
# Load Turtle file
kgen graph load ./user-model.ttl

# Load with custom graph ID
kgen graph load ./api-model.ttl --id api-graph

# Load multiple formats
kgen graph load ./data.jsonld --format jsonld
kgen graph load ./data.rdf --format rdfxml

# Validate while loading
kgen graph load ./model.ttl --validate --shapes ./shapes.ttl

# Output:
📊 Loading Graph: ./user-model.ttl

✅ Parsed successfully
📈 Triples: 342
🏷️  Namespaces: 8
📁 Format: Turtle
🔐 Hash: sha256:def456abc789...
⚡ Load time: 45ms
💾 Size: 15.2 KB

🏷️  Detected Namespaces:
  • ex: http://example.org/
  • foaf: http://xmlns.com/foaf/0.1/
  • rdfs: http://www.w3.org/2000/01/rdf-schema#
  • owl: http://www.w3.org/2002/07/owl#

✅ Graph loaded as 'user-model'
```

### `kgen graph query`

Execute SPARQL queries against loaded graphs.

```bash
# Simple query
kgen graph query "SELECT ?s ?p ?o WHERE { ?s ?p ?o } LIMIT 10" --graph user-model

# Query from file
kgen graph query --file ./queries/get-users.sparql --graph user-model

# Interactive query mode
kgen graph query --interactive --graph user-model

# Export results
kgen graph query --file ./queries/export-data.sparql --format csv --output ./export.csv
```

#### Example Queries

```sparql
# Get all API endpoints
SELECT ?endpoint ?method ?path ?description
WHERE {
  ?endpoint a ex:APIEndpoint ;
            ex:httpMethod ?method ;
            ex:path ?path ;
            ex:description ?description .
}
ORDER BY ?path

# Get service dependencies
CONSTRUCT {
  ?service ex:dependsOn ?dependency .
}
WHERE {
  ?service a ex:Service ;
           ex:uses ?dependency .
  ?dependency a ex:Service .
}

# Check for circular dependencies
ASK {
  ?service ex:dependsOn+ ?service .
}
```

### `kgen graph validate`

Validate graphs against SHACL shape constraints.

```bash
# Validate with shapes
kgen graph validate ./api-model.ttl --shapes ./shapes/api-shapes.ttl

# Validate multiple graphs
kgen graph validate ./models/*.ttl --shapes ./shapes/ --recursive

# Generate validation report
kgen graph validate ./model.ttl --shapes ./shapes.ttl --report validation-report.html

# Output:
🔍 Validating Graph: ./api-model.ttl
🛡️  Using Shapes: ./shapes/api-shapes.ttl

✅ Conforms: true
📊 Results: 0 violations, 2 warnings

⚠️  Warnings:
  1. Missing optional property: ex:version on ex:Service
     Focus: ex:UserService
     Suggestion: Add version information

  2. Deprecated property used: ex:oldEndpoint
     Focus: ex:GetUsers
     Suggestion: Use ex:endpoint instead

✅ Validation completed
📄 Report saved: validation-report.html
```

### `kgen graph info`

Get detailed information about loaded graphs.

```bash
# Show graph information
kgen graph info user-model

# List all loaded graphs
kgen graph info --list

# Show statistics
kgen graph info user-model --stats
```

## Validation Commands

Validation commands ensure data quality and compliance.

### `kgen validate graph`

Validate RDF graphs against SHACL shapes.

```bash
# Basic validation
kgen validate graph ./model.ttl --shapes ./shapes.ttl

# Validation with custom severity
kgen validate graph ./model.ttl --shapes ./shapes.ttl --severity warning

# Batch validation
kgen validate graph ./models/*.ttl --shapes ./shapes/ --recursive
```

### `kgen validate artifacts`

Validate generated artifacts against specifications.

```bash
# Validate artifact directory
kgen validate artifacts ./generated/

# Validate with baseline
kgen validate artifacts ./generated/ --baseline ./expected/

# Validate specific patterns
kgen validate artifacts ./generated/ --pattern "**/*.ts"
```

### `kgen validate templates`

Validate template syntax and dependencies.

```bash
# Validate all templates
kgen validate templates

# Validate specific template
kgen validate templates api-service

# Validate template files
kgen validate templates ./custom-templates/
```

## Cache Management

Cache commands manage KGEN's content-addressed cache system.

### `kgen cache stats`

Show cache statistics and usage information.

```bash
# Show cache stats
kgen cache stats

# Output:
📊 Cache Statistics:

💾 Storage:
  • Total size: 47.3 MB
  • Objects: 1,247
  • Average size: 39.2 KB
  • Hit rate: 87.3%

📁 Directories:
  • Cache: ./.kgen/cache (47.3 MB)
  • Logs: ./.kgen/logs (2.1 MB)
  • Temp: ./.kgen/temp (0 bytes)

⚡ Performance:
  • Cache hits: 3,421
  • Cache misses: 498
  • Average lookup: 0.3ms
  • Average store: 2.1ms

🧹 Maintenance:
  • Last cleanup: 2 days ago
  • Expired entries: 23
  • Orphaned entries: 0
```

### `kgen cache show`

Show specific cache entries.

```bash
# Show cache entry
kgen cache show sha256:abc123...

# List cache entries
kgen cache show --list

# Search cache
kgen cache show --search "api-service"
```

### `kgen cache gc`

Run garbage collection on cache.

```bash
# Run garbage collection
kgen cache gc

# Aggressive cleanup
kgen cache gc --aggressive

# Clean by age
kgen cache gc --max-age 30d

# Preview cleanup
kgen cache gc --dry-run
```

## Generator System

The generator system provides higher-level code generation workflows.

### `kgen generators list`

List available code generators.

```bash
# List all generators
kgen generators list

# Filter by type
kgen generators list --type api

# Show detailed info
kgen generators list --detailed

# Output:
🏭 Available Generators:

🔧 API Generators:
  ├── nest-api        NestJS API with TypeORM
  ├── express-api     Express.js REST API
  ├── fastify-api     Fastify high-performance API
  └── graphql-api     GraphQL API with Apollo

🖥️  Frontend Generators:
  ├── react-app       React application with TypeScript
  ├── vue-app         Vue.js 3 application
  └── angular-app     Angular application

📚 Documentation Generators:
  ├── api-docs        OpenAPI/Swagger documentation
  ├── user-guide      User documentation site
  └── dev-docs        Developer documentation

Total: 9 generators
```

### `kgen generators execute`

Execute a specific generator.

```bash
# Execute generator interactively
kgen generators execute nest-api --interactive

# Execute with parameters
kgen generators execute nest-api \
  --param serviceName=UserAPI \
  --param database=postgresql \
  --param auth=jwt

# Execute from config
kgen generators execute nest-api --config ./generator-config.yaml

# Preview without executing
kgen generators execute nest-api --dry-run --interactive
```

### `kgen generators info`

Get detailed information about a generator.

```bash
# Show generator info
kgen generators info nest-api

# Output:
🏭 Generator: nest-api
📝 Description: Generate a complete NestJS API with TypeORM, authentication, and documentation
👤 Author: KGEN Team
📦 Version: 2.1.0
🏷️  Tags: api, nestjs, typescript, typeorm

🎯 Parameters:
  • serviceName (required) - Name of the API service
  • database (optional) - Database type (postgresql, mysql, sqlite)
  • auth (optional) - Authentication method (jwt, oauth, basic)
  • enableSwagger (optional) - Generate Swagger documentation
  • enableTesting (optional) - Include test setup

📁 Generated Structure:
  src/
  ├── app.module.ts
  ├── main.ts
  ├── auth/
  ├── users/
  │   ├── users.service.ts
  │   ├── users.controller.ts
  │   ├── users.module.ts
  │   └── entities/user.entity.ts
  ├── common/
  └── config/

  📄 Additional files:
  • package.json
  • tsconfig.json
  • .env.example
  • docker-compose.yml
  • README.md

🔗 Dependencies:
  • @nestjs/core
  • @nestjs/typeorm
  • typeorm
  • class-validator
  • passport-jwt

💡 Example:
  kgen generators execute nest-api \
    --param serviceName="UserAPI" \
    --param database="postgresql" \
    --param auth="jwt"
```

## Project Management

Project management commands handle KGEN project lifecycle.

### `kgen init`

Initialize a new KGEN project.

```bash
# Interactive initialization
kgen init --interactive

# Initialize with template
kgen init --template api-project

# Initialize in custom directory
kgen init ./my-project --name "My API Project"

# Initialize with Git
kgen init --git --interactive
```

### `kgen project info`

Show project information and status.

```bash
# Show project info
kgen project info

# Output:
📋 Project Information:

📝 Name: My API Project
📁 Directory: /Users/dev/my-api-project
📦 Version: 1.0.0
📄 Config: ./kgen.config.js

📊 Statistics:
  • Templates: 12
  • Generators: 5
  • Artifacts: 23
  • Knowledge graphs: 3

🔧 Configuration:
  • Deterministic mode: ✅ Enabled
  • Cache: ✅ Enabled (1.2 GB)
  • Attestation: ✅ Enabled
  • Git integration: ✅ Enabled

📚 Templates:
  • api-service (v1.2.0)
  • api-client (v1.1.0)
  • documentation (v2.0.0)
  • tests (v1.0.0)

🏭 Generators:
  • nest-api (v2.1.0)
  • express-api (v1.3.0)
  • react-client (v1.0.0)

✅ Project status: Healthy
```

### `kgen project lock`

Create project lockfile for reproducible builds.

```bash
# Create lockfile
kgen project lock

# Verify lockfile
kgen project lock --verify

# Update lockfile
kgen project lock --update
```

## Configuration

### `kgen config show`

Display current configuration.

```bash
# Show all configuration
kgen config show

# Show specific section
kgen config show templates

# Show in different format
kgen config show --format yaml
```

### `kgen config set`

Set configuration values.

```bash
# Set simple value
kgen config set templates.deterministicMode true

# Set object value
kgen config set templates.cache '{"maxSize": 1000, "ttl": 3600}'

# Set global configuration
kgen config set --global cli.format json
```

### `kgen config get`

Get configuration values.

```bash
# Get specific value
kgen config get templates.deterministicMode

# Get object value
kgen config get templates.cache

# Get with default
kgen config get nonexistent.key --default "default-value"
```

## Examples

### Complete API Development Workflow

```bash
# 1. Initialize new API project
kgen init --interactive
# ? Project name: user-management-api
# ? Project type: API Service
# ? Language: TypeScript
# ? Database: PostgreSQL
# ? Authentication: JWT

# 2. Create knowledge graph model
cat > ./models/user-api.ttl << 'EOF'
@prefix ex: <http://example.org/> .
@prefix api: <http://api.vocab.org/> .

ex:UserAPI a api:Service ;
  api:name "User Management API" ;
  api:version "1.0.0" ;
  api:hasEndpoint ex:CreateUser, ex:GetUser, ex:UpdateUser, ex:DeleteUser .

ex:CreateUser a api:Endpoint ;
  api:method "POST" ;
  api:path "/users" ;
  api:accepts ex:CreateUserRequest ;
  api:returns ex:User .

ex:GetUser a api:Endpoint ;
  api:method "GET" ;
  api:path "/users/{id}" ;
  api:returns ex:User .
EOF

# 3. Generate complete API service
kgen generators execute nest-api \
  --param serviceName="UserAPI" \
  --param database="postgresql" \
  --param auth="jwt" \
  --param enableSwagger=true

# 4. Generate API client
kgen artifact generate \
  --graph ./models/user-api.ttl \
  --template api-client \
  --format typescript \
  --output ./client/

# 5. Generate documentation
kgen artifact generate \
  --graph ./models/user-api.ttl \
  --template api-docs \
  --format markdown \
  --output ./docs/

# 6. Validate everything
kgen validate artifacts ./src/
kgen validate graph ./models/user-api.ttl --shapes ./shapes/api-shapes.ttl

# 7. Check for drift
kgen artifact drift ./src/ --exit-code

✅ Complete API project generated!
📁 Source: ./src/
📚 Client: ./client/
📄 Docs: ./docs/
🔐 All artifacts attested
```

### Batch Template Processing

```bash
# Create batch configuration
cat > batch-config.yaml << 'EOF'
batch:
  - template: api-service
    graph: ./models/user-api.ttl
    context:
      serviceName: UserAPI
      version: "1.0.0"
    output: ./src/users/

  - template: api-service
    graph: ./models/product-api.ttl
    context:
      serviceName: ProductAPI
      version: "1.0.0"
    output: ./src/products/

  - template: api-docs
    graph: ./models/complete-api.ttl
    output: ./docs/
EOF

# Process batch
kgen artifact generate --batch ./batch-config.yaml

# Monitor progress
kgen artifact generate --batch ./batch-config.yaml --progress

# Parallel processing
kgen artifact generate --batch ./batch-config.yaml --parallel 4
```

### CI/CD Integration

```bash
#!/bin/bash
# ci-generate.sh - CI/CD script for artifact generation

set -e

echo "🚀 Starting KGEN artifact generation..."

# Validate knowledge graphs
echo "📊 Validating knowledge graphs..."
kgen validate graph ./models/*.ttl --shapes ./shapes/

# Generate artifacts
echo "🏷️  Generating artifacts..."
kgen artifact generate --batch ./ci/generation-config.yaml

# Validate generated artifacts
echo "✅ Validating generated artifacts..."
kgen validate artifacts ./generated/

# Check for drift
echo "🔍 Checking for semantic drift..."
kgen artifact drift ./generated/ --baseline ./baseline/ --exit-code

# Generate attestation report
echo "🔐 Creating attestation report..."
kgen artifact explain ./generated/*.ts --format json > attestation-report.json

# Cache artifacts
echo "💾 Caching artifacts..."
kgen cache stats

echo "✅ KGEN generation completed successfully!"
```

## Automation

### Watch Mode

```bash
# Watch for changes and regenerate
kgen artifact generate --watch \
  --graph ./models/api.ttl \
  --template api-service \
  --output ./src/

# Watch multiple files
kgen artifact generate --watch \
  --config ./watch-config.yaml
```

### Hooks and Triggers

```bash
# Set up Git hooks
kgen config set hooks.pre-commit "kgen validate artifacts ./src/"
kgen config set hooks.post-merge "kgen artifact generate --batch ./config.yaml"

# File system triggers
kgen config set triggers.file-change "./models/*.ttl" "kgen artifact generate --auto"
```

### API Server Mode

```bash
# Start KGEN API server
kgen serve --port 3000 --enable-ui

# Server with authentication
kgen serve --port 3000 --auth-key $API_KEY

# Development server with hot reload
kgen serve --dev --watch ./templates/
```

---

For more information:
- [Core API Documentation](./core-api.md)
- [Template Engine Documentation](./template-engine-api.md)
- [Port System Documentation](./ports-api.md)
- [Performance Guide](./performance-guide.md)
- [Migration Guide](./migration-guide.md)