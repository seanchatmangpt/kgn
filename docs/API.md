# KGEN API Reference

Complete API documentation for KGEN (Knowledge Graph Engine) v1.0.

## Table of Contents

- [CLI Commands](#cli-commands)
- [Core Engine API](#core-engine-api)
- [Template Engine API](#template-engine-api)
- [RDF Processing API](#rdf-processing-api)
- [Validation API](#validation-api)
- [Storage API](#storage-api)
- [Configuration API](#configuration-api)

## CLI Commands

### Global Options

All KGEN commands support these global options:

```bash
--config, -c <path>     Configuration file path (default: kgen.config.js)
--verbose, -v           Enable verbose output
--quiet, -q             Suppress non-error output
--dry-run               Preview changes without executing
--help, -h              Show help information
--version               Show version information
```

### Core Commands

#### `kgen init`

Initialize a new KGEN project with configuration and directory structure.

```bash
kgen init [directory] [options]
```

**Options:**
- `--template, -t <name>` - Template type (academic, api, compliance)
- `--git` - Initialize git repository
- `--force` - Overwrite existing files

**Example:**
```bash
kgen init my-project --template academic --git
```

#### `kgen generate`

Generate artifacts from RDF data and templates.

```bash
kgen generate <template> [options]
```

**Options:**
- `--data, -d <path>` - RDF data file path
- `--output, -o <path>` - Output directory
- `--format, -f <format>` - Output format (pdf, html, json, tex)
- `--variables <json>` - Additional template variables

**Example:**
```bash
kgen generate charter.njk --data project.ttl --output dist/ --format pdf
```

#### `kgen validate`

Validate RDF data against SHACL shapes.

```bash
kgen validate <data> [options]
```

**Options:**
- `--shapes, -s <path>` - SHACL shapes file
- `--format, -f <format>` - Output format (json, text, table)
- `--strict` - Fail on warnings

**Example:**
```bash
kgen validate project.ttl --shapes shapes.ttl --format table
```

#### `kgen query`

Execute SPARQL queries against RDF data.

```bash
kgen query <query> [options]
```

**Options:**
- `--data, -d <path>` - RDF data file
- `--format, -f <format>` - Output format (json, csv, table)
- `--output, -o <path>` - Save results to file

**Example:**
```bash
kgen query "SELECT ?s ?p ?o WHERE { ?s ?p ?o }" --data project.ttl
```

### Template Management

#### `kgen template list`

List available templates.

```bash
kgen template list [options]
```

**Options:**
- `--category, -c <name>` - Filter by category
- `--format, -f <format>` - Output format (table, json)

#### `kgen template show`

Show template details and variables.

```bash
kgen template show <name> [options]
```

**Options:**
- `--variables` - Show template variables
- `--example` - Show usage example

#### `kgen template validate`

Validate template syntax and dependencies.

```bash
kgen template validate <path> [options]
```

### Cache Management

#### `kgen cache status`

Show cache statistics and usage.

```bash
kgen cache status [options]
```

#### `kgen cache clean`

Clean cache contents.

```bash
kgen cache clean [options]
```

**Options:**
- `--all` - Clean all cache
- `--old` - Clean old entries only
- `--force` - Skip confirmation

### Drift Detection

#### `kgen drift check`

Check for drift in generated artifacts.

```bash
kgen drift check [path] [options]
```

**Options:**
- `--baseline, -b <path>` - Baseline directory
- `--report, -r <format>` - Report format (json, html)

#### `kgen drift baseline`

Create new drift baseline.

```bash
kgen drift baseline <path> [options]
```

### Configuration

#### `kgen config show`

Display current configuration.

```bash
kgen config show [options]
```

#### `kgen config set`

Set configuration value.

```bash
kgen config set <key> <value> [options]
```

**Options:**
- `--global` - Set global configuration
- `--local` - Set local project configuration

#### `kgen config get`

Get configuration value.

```bash
kgen config get <key> [options]
```

### Provenance

#### `kgen provenance show`

Show provenance information for generated artifacts.

```bash
kgen provenance show <file> [options]
```

#### `kgen provenance verify`

Verify artifact provenance and integrity.

```bash
kgen provenance verify <file> [options]
```

### Development Tools

#### `kgen dev serve`

Start development server with file watching.

```bash
kgen dev serve [options]
```

**Options:**
- `--port, -p <number>` - Server port (default: 3000)
- `--watch` - Enable file watching

#### `kgen dev test`

Run template tests and validation.

```bash
kgen dev test [pattern] [options]
```

## Core Engine API

### KGENEngine Class

Main engine class for programmatic usage.

```typescript
import { KGENEngine } from '@kgen/core';

class KGENEngine {
  constructor(config?: KGENConfig);
  
  // Generate artifacts from RDF and templates
  async generate(options: GenerateOptions): Promise<GenerateResult>;
  
  // Validate RDF data against SHACL shapes
  async validate(data: string, shapes: string): Promise<ValidationResult>;
  
  // Execute SPARQL queries
  async query(sparql: string, data: string): Promise<QueryResult>;
  
  // Load and parse RDF data
  async loadRDF(path: string): Promise<RDFGraph>;
  
  // Render template with context
  async renderTemplate(template: string, context: object): Promise<string>;
}
```

### GenerateOptions Interface

```typescript
interface GenerateOptions {
  /** RDF data file path or content */
  data: string;
  
  /** Template file path or content */
  template: string;
  
  /** Output format */
  format?: 'html' | 'pdf' | 'json' | 'tex';
  
  /** Additional template variables */
  variables?: Record<string, any>;
  
  /** Validation shapes */
  shapes?: string;
  
  /** Enable caching */
  cache?: boolean;
  
  /** Output directory */
  outputDir?: string;
}
```

### GenerateResult Interface

```typescript
interface GenerateResult {
  /** Generated content */
  content: string;
  
  /** Content hash for caching */
  hash: string;
  
  /** Generation metadata */
  metadata: {
    timestamp: Date;
    duration: number;
    template: string;
    dataHash: string;
    variables: Record<string, any>;
  };
  
  /** Validation results */
  validation?: ValidationResult;
  
  /** Provenance information */
  provenance: ProvenanceRecord;
}
```

## Template Engine API

### TemplateEngine Class

Template processing and rendering engine.

```typescript
import { TemplateEngine } from '@kgen/core';

class TemplateEngine {
  constructor(config?: TemplateConfig);
  
  // Render template with context data
  async render(template: string, context: object): Promise<string>;
  
  // Load template from file
  async loadTemplate(path: string): Promise<Template>;
  
  // Validate template syntax
  async validateTemplate(template: string): Promise<ValidationResult>;
  
  // Get template variables
  async getVariables(template: string): Promise<string[]>;
  
  // Register custom filter
  registerFilter(name: string, filter: FilterFunction): void;
  
  // Register custom extension
  registerExtension(name: string, extension: Extension): void;
}
```

### Custom Filters

KGEN provides custom Nunjucks filters for RDF processing:

#### RDF Filters

```typescript
// Convert RDF literal to typed value
{{ value | rdfLiteral }}

// Format RDF URI as human-readable label
{{ uri | rdfLabel }}

// Extract namespace prefix from URI
{{ uri | rdfPrefix }}

// Format RDF date literal
{{ date | rdfDate('YYYY-MM-DD') }}

// Convert RDF boolean literal
{{ bool | rdfBoolean }}
```

#### Content Filters

```typescript
// Generate content hash
{{ content | sha256 }}

// Normalize whitespace
{{ text | normalize }}

// Convert to title case
{{ text | titleCase }}

// Format as table
{{ data | table }}

// Generate UUID from content
{{ content | uuid }}
```

#### Compliance Filters

```typescript
// Redact sensitive information
{{ text | redact('email') }}

// Apply HIPAA safe formatting
{{ data | hipaaFilter }}

// Generate audit trail
{{ event | auditLog }}
```

## RDF Processing API

### RDFProcessor Class

RDF data parsing, querying, and manipulation.

```typescript
import { RDFProcessor } from '@kgen/core';

class RDFProcessor {
  constructor(config?: RDFConfig);
  
  // Parse RDF data from various formats
  async parse(content: string, format: RDFFormat): Promise<RDFGraph>;
  
  // Serialize RDF graph to format
  async serialize(graph: RDFGraph, format: RDFFormat): Promise<string>;
  
  // Execute SPARQL SELECT query
  async select(query: string, graph: RDFGraph): Promise<SelectResult[]>;
  
  // Execute SPARQL CONSTRUCT query
  async construct(query: string, graph: RDFGraph): Promise<RDFGraph>;
  
  // Execute SPARQL ASK query
  async ask(query: string, graph: RDFGraph): Promise<boolean>;
  
  // Canonicalize RDF for deterministic processing
  async canonicalize(graph: RDFGraph): Promise<string>;
  
  // Extract template context from RDF
  async extractContext(graph: RDFGraph, template: string): Promise<object>;
}
```

### RDFFormat Type

```typescript
type RDFFormat = 
  | 'turtle'
  | 'n3'
  | 'nt'
  | 'nquads'
  | 'trig'
  | 'jsonld'
  | 'rdfxml';
```

### SPARQL Query Examples

#### Basic Queries

```sparql
# Select all triples
SELECT ?subject ?predicate ?object 
WHERE { 
  ?subject ?predicate ?object 
}

# Get project information
SELECT ?title ?description ?startDate
WHERE {
  ?project a ex:Project ;
           ex:title ?title ;
           ex:description ?description ;
           ex:startDate ?startDate .
}

# Count stakeholders by role
SELECT ?role (COUNT(?person) as ?count)
WHERE {
  ?person a ex:Person ;
          ex:role ?role .
}
GROUP BY ?role
```

#### Complex Queries

```sparql
# Project milestones with dependencies
CONSTRUCT {
  ?milestone ex:dependsOn ?dependency ;
             ex:criticalPath ?critical .
} WHERE {
  ?milestone a ex:Milestone .
  
  OPTIONAL {
    ?milestone ex:dependsOn ?dependency .
  }
  
  BIND(EXISTS {
    ?milestone ex:criticalPath true
  } as ?critical)
}
```

## Validation API

### SHACLValidator Class

SHACL-based RDF validation engine.

```typescript
import { SHACLValidator } from '@kgen/core';

class SHACLValidator {
  constructor(config?: SHACLConfig);
  
  // Validate RDF graph against SHACL shapes
  async validate(data: RDFGraph, shapes: RDFGraph): Promise<ValidationReport>;
  
  // Load SHACL shapes from file
  async loadShapes(path: string): Promise<RDFGraph>;
  
  // Validate and return detailed report
  async validateDetailed(
    data: RDFGraph, 
    shapes: RDFGraph
  ): Promise<DetailedValidationReport>;
  
  // Check if validation conforms
  async conforms(data: RDFGraph, shapes: RDFGraph): Promise<boolean>;
  
  // Get validation results as JSON
  async getResults(data: RDFGraph, shapes: RDFGraph): Promise<ValidationResult[]>;
}
```

### ValidationReport Interface

```typescript
interface ValidationReport {
  /** Whether validation conforms */
  conforms: boolean;
  
  /** Individual validation results */
  results: ValidationResult[];
  
  /** Summary statistics */
  summary: {
    total: number;
    violations: number;
    warnings: number;
    info: number;
  };
  
  /** Validation metadata */
  metadata: {
    timestamp: Date;
    duration: number;
    shapesHash: string;
    dataHash: string;
  };
}
```

### ValidationResult Interface

```typescript
interface ValidationResult {
  /** Result type */
  type: 'violation' | 'warning' | 'info';
  
  /** SHACL severity */
  severity: string;
  
  /** Focus node that violated constraint */
  focusNode: string;
  
  /** Property path (if applicable) */
  path?: string;
  
  /** Constraint that was violated */
  constraint: string;
  
  /** Human-readable message */
  message: string;
  
  /** Value that caused violation */
  value?: any;
  
  /** Source location in data */
  sourceConstraint: string;
}
```

### Example SHACL Shapes

#### Project Validation Shape

```turtle
@prefix ex: <http://example.org/> .
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:ProjectShape
  a sh:NodeShape ;
  sh:targetClass ex:Project ;
  sh:property [
    sh:path ex:title ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:minLength 5 ;
    sh:message "Project must have exactly one title (minimum 5 characters)" ;
  ] ;
  sh:property [
    sh:path ex:startDate ;
    sh:datatype xsd:date ;
    sh:maxCount 1 ;
    sh:message "Project can have at most one start date" ;
  ] ;
  sh:property [
    sh:path ex:endDate ;
    sh:datatype xsd:date ;
    sh:maxCount 1 ;
    sh:message "Project can have at most one end date" ;
  ] ;
  sh:sparql [
    sh:select """
      SELECT $this ?endDate ?startDate {
        $this ex:startDate ?startDate ;
              ex:endDate ?endDate .
        FILTER(?endDate <= ?startDate)
      }
    """ ;
    sh:message "Project end date must be after start date" ;
  ] .
```

## Storage API

### ContentAddressedStorage Class

Content-addressed storage with cryptographic integrity.

```typescript
import { ContentAddressedStorage } from '@kgen/core';

class ContentAddressedStorage {
  constructor(config?: CASConfig);
  
  // Store content and return hash
  async store(content: string | Buffer, metadata?: object): Promise<string>;
  
  // Retrieve content by hash
  async retrieve(hash: string): Promise<string>;
  
  // Check if content exists
  async exists(hash: string): Promise<boolean>;
  
  // Delete content by hash
  async delete(hash: string): Promise<boolean>;
  
  // List all stored hashes
  async list(): Promise<string[]>;
  
  // Get storage statistics
  async getStats(): Promise<StorageStats>;
  
  // Run garbage collection
  async gc(rootRefs: string[]): Promise<GCResult>;
  
  // Verify content integrity
  async verify(hash: string): Promise<boolean>;
}
```

### StorageStats Interface

```typescript
interface StorageStats {
  /** Total number of objects */
  objectCount: number;
  
  /** Total storage size in bytes */
  totalSize: number;
  
  /** Average object size */
  averageSize: number;
  
  /** Cache hit rate */
  hitRate: number;
  
  /** Deduplication ratio */
  deduplicationRatio: number;
  
  /** Storage efficiency */
  efficiency: number;
}
```

## Configuration API

### KGENConfig Interface

Complete configuration options for KGEN.

```typescript
interface KGENConfig {
  /** Template directories */
  templateDirs: string[];
  
  /** RDF data directories */
  dataDirs: string[];
  
  /** SHACL shapes directories */
  shapesDirs: string[];
  
  /** Output directory */
  outputDir: string;
  
  /** Cache configuration */
  cache: CacheConfig;
  
  /** Validation configuration */
  validation: ValidationConfig;
  
  /** Template engine configuration */
  templates: TemplateConfig;
  
  /** RDF processing configuration */
  rdf: RDFConfig;
  
  /** Security configuration */
  security: SecurityConfig;
  
  /** Compliance configuration */
  compliance: ComplianceConfig;
  
  /** Logging configuration */
  logging: LoggingConfig;
}
```

### CacheConfig Interface

```typescript
interface CacheConfig {
  /** Enable caching */
  enabled: boolean;
  
  /** Cache directory */
  directory: string;
  
  /** Maximum cache size in bytes */
  maxSize: number;
  
  /** Cache TTL in seconds */
  ttl: number;
  
  /** Compression enabled */
  compression: boolean;
  
  /** Cleanup interval in seconds */
  cleanupInterval: number;
}
```

### SecurityConfig Interface

```typescript
interface SecurityConfig {
  /** Enable template sandboxing */
  sandboxing: boolean;
  
  /** Allowed template functions */
  allowedFunctions: string[];
  
  /** Content encryption enabled */
  encryption: boolean;
  
  /** Hash algorithm */
  hashAlgorithm: 'sha256' | 'sha512';
  
  /** Signature verification */
  signatureVerification: boolean;
}
```

## Error Handling

### KGENError Classes

```typescript
// Base error class
class KGENError extends Error {
  constructor(message: string, code?: string);
  code?: string;
}

// Validation errors
class ValidationError extends KGENError {
  results: ValidationResult[];
}

// Template errors
class TemplateError extends KGENError {
  template: string;
  line?: number;
  column?: number;
}

// RDF parsing errors
class RDFError extends KGENError {
  format: RDFFormat;
  position?: number;
}

// Storage errors
class StorageError extends KGENError {
  hash?: string;
  operation: string;
}

// Configuration errors
class ConfigError extends KGENError {
  key: string;
  value: any;
}
```

### Error Examples

```typescript
try {
  const result = await kgen.generate({
    data: 'invalid-rdf-data',
    template: 'charter.njk'
  });
} catch (error) {
  if (error instanceof ValidationError) {
    console.error('Validation failed:', error.results);
  } else if (error instanceof TemplateError) {
    console.error(`Template error in ${error.template}:${error.line}`);
  } else if (error instanceof RDFError) {
    console.error(`RDF parsing error: ${error.message}`);
  } else {
    console.error('Unexpected error:', error);
  }
}
```

## Integration Examples

### Express.js Integration

```typescript
import express from 'express';
import { KGENEngine } from '@kgen/core';

const app = express();
const kgen = new KGENEngine();

app.post('/generate', async (req, res) => {
  try {
    const result = await kgen.generate({
      data: req.body.data,
      template: req.body.template,
      format: req.body.format || 'html'
    });
    
    res.json({
      success: true,
      content: result.content,
      hash: result.hash,
      metadata: result.metadata
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message,
      type: error.constructor.name
    });
  }
});
```

### GitHub Actions Integration

```yaml
name: Generate Documentation
on:
  push:
    paths: ['rdf/**', 'templates/**']

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - run: npm install -g @kgen/cli
      
      - name: Generate artifacts
        run: |
          kgen generate charter.njk --data project.ttl --format pdf
          kgen drift check --baseline main
      
      - name: Upload artifacts
        uses: actions/upload-artifact@v3
        with:
          name: generated-docs
          path: dist/
```

### Docker Usage

```dockerfile
FROM node:18-alpine
RUN npm install -g @kgen/cli

WORKDIR /workspace
COPY package*.json ./
RUN npm install

COPY . .

CMD ["kgen", "generate", "charter.njk", "--data", "project.ttl"]
```

## Performance Considerations

### Optimization Guidelines

1. **Use Caching**: Enable content-addressed caching for repeated operations
2. **Stream Large RDF**: Use streaming parser for large RDF datasets
3. **Template Compilation**: Pre-compile templates for production use
4. **SPARQL Optimization**: Use efficient SPARQL queries with proper indexing
5. **Memory Management**: Configure appropriate cache limits

### Performance Metrics

- **CLI Response Time**: Target <100ms for basic operations
- **Memory Usage**: Target <150MB peak memory usage
- **RDF Processing**: Handle 100K+ triples efficiently
- **Template Rendering**: Support concurrent template rendering
- **Cache Hit Rate**: Achieve >80% cache hit rate in typical usage

### Monitoring

```typescript
import { KGENEngine, PerformanceMonitor } from '@kgen/core';

const monitor = new PerformanceMonitor();
const kgen = new KGENEngine({ monitor });

// Monitor performance metrics
monitor.on('operation', (metrics) => {
  console.log(`${metrics.operation}: ${metrics.duration}ms`);
});

monitor.on('memory', (usage) => {
  console.log(`Memory: ${usage.heapUsed}MB / ${usage.heapTotal}MB`);
});
```

## Support and Resources

- **Documentation**: [https://kgen.dev/docs](https://kgen.dev/docs)
- **Examples**: [https://github.com/kgen/examples](https://github.com/kgen/examples)
- **Issues**: [https://github.com/kgen/kgen/issues](https://github.com/kgen/kgen/issues)
- **Community**: [https://discord.gg/kgen](https://discord.gg/kgen)

For additional help, run `kgen --help` or `kgen <command> --help` for command-specific information.