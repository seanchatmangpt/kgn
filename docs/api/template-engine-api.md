# KGEN Template Engine API Reference

The KGEN Template Engine provides deterministic template processing with a 4-phase pipeline: plan → render → post → attest. This documentation covers the complete template system including the KGenTemplateEngine, filter system, and injection capabilities.

## Table of Contents

- [Template Engine Overview](#template-engine-overview)
- [KGenTemplateEngine Class](#kgentemplatengine-class)
- [4-Phase Pipeline](#4-phase-pipeline)
- [Template Syntax](#template-syntax)
- [Filter System](#filter-system)
- [Injection System](#injection-system)
- [Deterministic Rendering](#deterministic-rendering)
- [Performance Optimization](#performance-optimization)
- [Error Handling](#error-handling)
- [Examples](#examples)

## Template Engine Overview

The KGEN Template Engine is designed for **deterministic artifact generation** with these key features:

- **4-Phase Pipeline**: Structured processing with plan → render → post → attest phases
- **Deterministic Output**: Same input always produces identical output
- **Cryptographic Attestation**: Built-in signing and verification
- **Rich Filter System**: Extensive filters for RDF, text, and data processing
- **Injection Support**: Code injection with idempotency and rollback
- **Content-Addressed Caching**: Automatic caching based on content hashes

### Design Principles

1. **Determinism**: All operations must be reproducible
2. **Separation of Concerns**: Clear phase separation for complexity management
3. **Extensibility**: Plugin architecture for custom filters and processors
4. **Security**: Safe template execution with controlled context
5. **Performance**: Efficient processing with caching and optimization

## KGenTemplateEngine Class

### Constructor

```javascript
import { KGenTemplateEngine } from '@kgen/templates';

const engine = new KGenTemplateEngine({
  strictMode: true,                    // Enforce strict variable validation
  deterministicMode: true,             // Enable deterministic rendering
  staticBuildTime: '2024-01-01T00:00:00.000Z', // Fixed timestamp for determinism
  maxDepth: 10,                        // Maximum include depth
  enableIncludes: true,                // Enable template includes
  enableAttestation: true,             // Enable cryptographic attestation
  customFilters: './filters/',         // Custom filter directory
  templateDirs: ['./templates/']       // Template search paths
});
```

#### Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `strictMode` | boolean | `true` | Require all variables to be defined |
| `deterministicMode` | boolean | `true` | Enable deterministic rendering |
| `staticBuildTime` | string | `'2024-01-01T00:00:00.000Z'` | Fixed timestamp for determinism |
| `maxDepth` | number | `10` | Maximum template include depth |
| `enableIncludes` | boolean | `true` | Allow template includes |
| `enableAttestation` | boolean | `true` | Generate cryptographic attestations |
| `customFilters` | string | `null` | Custom filter directory |
| `templateDirs` | string[] | `[]` | Template search directories |

## 4-Phase Pipeline

The KGEN Template Engine uses a structured 4-phase pipeline for processing:

### Phase 1: PLAN

Parse and analyze the template, extract variables, and validate context.

```javascript
const plan = await engine.plan(template, context);

if (!plan.success) {
  console.error('Planning failed:', plan.error);
  return;
}

console.log('Template variables:', plan.variables);
console.log('Complexity score:', plan.complexity);
console.log('Template hash:', plan.hash);
```

**Plan Result Structure:**
```typescript
interface PlanResult {
  success: boolean;
  template: string;           // Parsed template
  frontmatter: object;        // Extracted frontmatter
  variables: string[];        // Required variables
  expressions: object[];      // Parsed expressions
  includes: string[];         // Template includes
  complexity: number;         // Complexity score
  hash: string;              // Template hash
  contextHash: string;       // Context hash
  timestamp: string;         // Plan timestamp
}
```

### Phase 2: RENDER

Execute template rendering with the provided context.

```javascript
const renderResult = await engine.render(plan, context);

if (!renderResult.success) {
  console.error('Rendering failed:', renderResult.error);
  return;
}

console.log('Rendered content:', renderResult.content);
```

**Render Result Structure:**
```typescript
interface RenderResult {
  success: boolean;
  content: string;           // Rendered content
  context: object;           // Merged context
  metadata: {
    phase: 'render';
    renderTime: string;
    templateHash: string;
    contextHash: string;
    deterministicMode: boolean;
  };
}
```

### Phase 3: POST

Post-process the rendered content for consistency and formatting.

```javascript
const postResult = await engine.post(renderResult);

console.log('Post-processed content:', postResult.content);
```

**Post Processing Features:**
- Whitespace normalization
- Line trimming
- Final newline ensuring
- Consistent formatting
- Content validation

### Phase 4: ATTEST

Generate cryptographic attestation for the final output.

```javascript
const finalResult = await engine.attest(postResult);

if (finalResult.attestation) {
  console.log('Content signature:', finalResult.attestation.signature);
  console.log('Attestation metadata:', finalResult.attestation.metadata);
}
```

**Attestation Structure:**
```typescript
interface Attestation {
  signature: string;         // Cryptographic signature
  contentHash: string;       // Content hash
  metadata: {
    signer: string;
    timestamp: number;
    scheme: string;
    templateHash: string;
    contextHash: string;
  };
}
```

### Complete Pipeline Execution

```javascript
// Execute complete pipeline
const result = await engine.execute(template, context);

// Simple rendering (plan + render only)
const simpleResult = await engine.renderTemplate(template, context);
```

## Template Syntax

KGEN templates use an enhanced template syntax with support for variables, conditionals, loops, and filters.

### Variables

```javascript
// Simple variable
{{ serviceName }}

// Nested object access
{{ api.version }}

// Array access
{{ users[0].name }}

// With default value
{{ description | default('No description available') }}
```

### Conditionals

```javascript
{% if project.type === 'api' %}
This is an API project.
{% elif project.type === 'library' %}
This is a library project.
{% else %}
Unknown project type.
{% endif %}

// Existence check
{% if users.length > 0 %}
Users are available.
{% endif %}
```

### Loops

```javascript
// Array iteration
{% for user in users %}
- {{ user.name }} ({{ user.email }})
{% endfor %}

// Object iteration
{% for key, value in config %}
{{ key }}: {{ value }}
{% endfor %}

// With index
{% for user, index in users %}
{{ index + 1 }}. {{ user.name }}
{% endfor %}
```

### Includes

```javascript
// Include template
{% include 'header.njk' %}

// Include with context
{% include 'user-card.njk' with { user: currentUser } %}

// Conditional include
{% if showHeader %}
{% include 'header.njk' %}
{% endif %}
```

### Comments

```javascript
{# This is a comment and will not appear in output #}

{#
Multi-line comment
for documentation
#}
```

### Frontmatter

Templates can include YAML frontmatter for metadata:

```yaml
---
title: "API Service Template"
description: "Generates TypeScript API service classes"
version: "1.0.0"
category: "api"
requiredVariables:
  - serviceName
  - apiVersion
  - endpoints
---
```

## Filter System

KGEN provides an extensive filter system for data transformation and formatting.

### Core Filters

#### Text Filters

```javascript
// Text transformation
{{ name | upper }}                    // UPPERCASE
{{ name | lower }}                    // lowercase
{{ text | trim }}                     // Remove whitespace
{{ text | replace('old', 'new') }}    // Replace text
{{ text | split(',') }}               // Split into array
{{ array | join(', ') }}              // Join array
{{ text | slice(0, 10) }}             // Substring
```

#### Data Filters

```javascript
// Default values
{{ value | default('N/A') }}

// Array operations
{{ items | unique }}                  // Remove duplicates
{{ items | sort }}                    // Sort array
{{ items | sort('name') }}            // Sort by property
{{ items | groupby('category') }}     // Group by property
{{ items | map('name') }}             // Extract property
{{ items | count }}                   // Get length
{{ values | sum }}                    // Sum numbers
{{ prices | sum('amount') }}          // Sum by property
```

#### Format Filters

```javascript
// JSON formatting
{{ data | json }}                     // Compact JSON
{{ data | json(2) }}                  // Pretty JSON with 2-space indent

// Markdown escaping
{{ text | md }}                       // Escape markdown characters

// CSV formatting
{{ array | csv }}                     // Convert to CSV
```

### RDF Filters

Special filters for RDF/semantic web data processing:

```javascript
// RDF literal processing
{{ rdfValue | rdfLiteral }}           // Extract typed value
{{ uri | rdfLabel }}                  // Human-readable label
{{ uri | rdfPrefix }}                 // Extract namespace prefix
{{ dateValue | rdfDate('YYYY-MM-DD') }} // Format RDF date
{{ boolValue | rdfBoolean }}          // Convert RDF boolean
```

### Content Filters

Filters for content processing and metadata:

```javascript
// Hashing and identification
{{ content | sha256 }}                // Generate SHA-256 hash
{{ content | uuid }}                  // Generate UUID from content

// Text processing
{{ text | normalize }}                // Normalize whitespace
{{ text | titleCase }}                // Convert to Title Case

// Data formatting
{{ data | table }}                    // Format as ASCII table
```

### Compliance Filters

Filters for compliance and security:

```javascript
// Data sanitization
{{ text | redact('email') }}          // Redact email addresses
{{ text | redact('phone') }}          // Redact phone numbers
{{ data | hipaaFilter }}              // Apply HIPAA filtering
{{ event | auditLog }}                // Generate audit log entry
```

### Custom Filters

Register custom filters for specific use cases:

```javascript
// Register simple filter
engine.filters.register('reverse', (str) => {
  return String(str || '').split('').reverse().join('');
});

// Register filter with parameters
engine.filters.register('padLeft', (str, length, char = ' ') => {
  return String(str || '').padStart(length, char);
});

// Register async filter
engine.filters.register('lookup', async (key, table) => {
  return await database.lookup(table, key);
});

// Usage in templates
{{ name | reverse }}
{{ id | padLeft(8, '0') }}
{{ userId | lookup('users') }}
```

### Filter Chaining

Filters can be chained for complex transformations:

```javascript
// Chain multiple filters
{{ text | trim | upper | replace(' ', '_') }}

// Complex data processing
{{ users | map('email') | unique | sort | join('; ') }}

// RDF processing chain
{{ rdfData | rdfLiteral | default('Unknown') | titleCase }}
```

## Injection System

The injection system allows safe code injection with idempotency and rollback capabilities.

### Basic Injection

```javascript
import { InjectionEngine } from '@kgen/templates';

const injector = new InjectionEngine({
  enableIdempotency: true,
  enableRollback: true,
  backupDirectory: './.kgen/backups'
});

// Inject code into existing file
await injector.inject({
  targetFile: './src/services/UserService.ts',
  template: 'service-method.njk',
  context: { methodName: 'getUserById', returnType: 'User' },
  marker: '// KGEN:METHODS',
  mode: 'append'
});
```

### Injection Modes

```javascript
// Append content
await injector.inject({
  targetFile: './routes.ts',
  content: 'router.get("/users", userController.getUsers);',
  marker: '// ROUTES',
  mode: 'append'
});

// Replace section
await injector.inject({
  targetFile: './config.ts',
  content: 'export const VERSION = "2.0.0";',
  marker: '// VERSION',
  mode: 'replace'
});

// Insert before marker
await injector.inject({
  targetFile: './imports.ts',
  content: 'import { Logger } from "./Logger";',
  marker: '// LOCAL IMPORTS',
  mode: 'before'
});

// Insert after marker
await injector.inject({
  targetFile: './main.ts',
  content: 'app.use(middleware);',
  marker: '// MIDDLEWARE SETUP',
  mode: 'after'
});
```

### Idempotency

The injection system ensures idempotent operations:

```javascript
// First injection
await injector.inject({
  targetFile: './service.ts',
  content: 'private logger = new Logger();',
  marker: '// KGEN:PROPERTIES',
  mode: 'append',
  idempotencyKey: 'logger-property'
});

// Second injection with same key - no change
await injector.inject({
  targetFile: './service.ts',
  content: 'private logger = new Logger();',
  marker: '// KGEN:PROPERTIES',
  mode: 'append',
  idempotencyKey: 'logger-property'  // Same key - skipped
});
```

### Rollback Support

```javascript
// Create rollback point
const checkpoint = await injector.createCheckpoint('./src/');

try {
  // Perform multiple injections
  await injector.inject({...});
  await injector.inject({...});
  await injector.inject({...});

  // Commit changes
  await injector.commitCheckpoint(checkpoint);
} catch (error) {
  // Rollback on error
  await injector.rollbackCheckpoint(checkpoint);
  throw error;
}
```

### Validation Engine

```javascript
import { ValidationEngine } from '@kgen/templates';

const validator = new ValidationEngine();

// Validate injection target
const validation = await validator.validateInjectionTarget('./service.ts', {
  requiredMarkers: ['// KGEN:IMPORTS', '// KGEN:METHODS'],
  allowedExtensions: ['.ts', '.js'],
  maxFileSize: 1024 * 1024  // 1MB
});

if (!validation.valid) {
  console.error('Validation failed:', validation.errors);
}
```

## Deterministic Rendering

KGEN ensures deterministic rendering through several mechanisms:

### Fixed Timestamps

```javascript
const engine = new KGenTemplateEngine({
  deterministicMode: true,
  staticBuildTime: '2024-01-01T00:00:00.000Z'
});

// All time-related operations use the fixed timestamp
const result = await engine.execute(template, context);
```

### Content Hashing

```javascript
// Templates and context are hashed for cache keys
const plan = await engine.plan(template, context);
console.log('Template hash:', plan.hash);
console.log('Context hash:', plan.contextHash);

// Same inputs always produce same hashes
const plan2 = await engine.plan(template, context);
assert(plan.hash === plan2.hash);
assert(plan.contextHash === plan2.contextHash);
```

### Determinism Verification

```javascript
// Verify deterministic behavior
const verification = await engine.verifyDeterminism(template, context, 5);

console.log('Is deterministic:', verification.isDeterministic);
console.log('Successful runs:', verification.successfulRuns);
console.log('Unique outputs:', verification.uniqueOutputs);

if (!verification.isDeterministic) {
  console.error('Non-deterministic behavior detected!');
  console.log('Results:', verification.results);
}
```

### Canonical Output

```javascript
// Post-processing ensures canonical output
const postResult = await engine.post(renderResult);

// Normalized whitespace, consistent line endings, final newlines
console.log('Canonical content:', postResult.content);
```

## Performance Optimization

### Caching

```javascript
const engine = new KGenTemplateEngine({
  enableCaching: true,
  cacheSize: 1000,
  cacheTTL: 3600000  // 1 hour
});

// First render - computed and cached
const result1 = await engine.execute(template, context);

// Second render - retrieved from cache
const result2 = await engine.execute(template, context);

// Cache statistics
const stats = engine.getCacheStats();
console.log('Hit rate:', stats.hitRate);
console.log('Entries:', stats.entries);
```

### Template Compilation

```javascript
// Pre-compile templates for better performance
await engine.compileTemplate('api-service.njk');
await engine.compileTemplate('documentation.njk');

// Compiled templates render faster
const result = await engine.renderTemplate('api-service.njk', context);
```

### Streaming Support

```javascript
// Stream large template processing
const renderStream = engine.createRenderStream();

renderStream.on('data', (chunk) => {
  console.log('Rendered chunk:', chunk);
});

renderStream.on('end', () => {
  console.log('Rendering complete');
});

renderStream.write({ template, context });
renderStream.end();
```

### Batch Processing

```javascript
// Process multiple templates efficiently
const batch = [
  { template: 'service.njk', context: serviceContext },
  { template: 'model.njk', context: modelContext },
  { template: 'test.njk', context: testContext }
];

const results = await engine.renderBatch(batch);

results.forEach((result, index) => {
  if (result.success) {
    console.log(`Template ${index} rendered successfully`);
  } else {
    console.error(`Template ${index} failed:`, result.error);
  }
});
```

## Error Handling

### Template Errors

```javascript
try {
  const result = await engine.execute(template, context);
} catch (error) {
  if (error instanceof TemplateError) {
    console.error('Template error:', error.message);
    console.error('Template:', error.template);
    console.error('Line:', error.line);
    console.error('Column:', error.column);
  }
}
```

### Variable Errors

```javascript
const engine = new KGenTemplateEngine({ strictMode: true });

try {
  const result = await engine.execute(template, context);
} catch (error) {
  if (error instanceof VariableError) {
    console.error('Missing variables:', error.missingVariables);
    console.error('Available variables:', error.availableVariables);
  }
}
```

### Filter Errors

```javascript
try {
  const result = await engine.execute(template, context);
} catch (error) {
  if (error instanceof FilterError) {
    console.error('Filter error:', error.message);
    console.error('Filter name:', error.filterName);
    console.error('Arguments:', error.arguments);
  }
}
```

### Graceful Error Handling

```javascript
const engine = new KGenTemplateEngine({
  errorMode: 'continue',  // Continue on non-critical errors
  defaultValue: '<!-- ERROR -->'
});

// Partial rendering with error markers
const result = await engine.execute(template, context);

if (result.warnings && result.warnings.length > 0) {
  console.warn('Template warnings:', result.warnings);
}
```

## Examples

### Complete API Service Generation

```javascript
import { KGenTemplateEngine } from '@kgen/templates';
import { makeKgen } from '@kgen/core';

async function generateAPIService() {
  // Initialize KGEN with template engine
  const kgen = await makeKgen();
  const engine = new KGenTemplateEngine({
    deterministicMode: true,
    enableAttestation: true
  });

  // Template for TypeScript API service
  const template = `
---
title: "{{ serviceName }} API Service"
version: "{{ version }}"
---
import { Injectable } from '@nestjs/common';
import { {{ entityName }}Repository } from './{{ entityName | lower }}.repository';
import { {{ entityName }} } from './entities/{{ entityName | lower }}.entity';

@Injectable()
export class {{ serviceName }}Service {
  constructor(
    private readonly {{ entityName | lower }}Repository: {{ entityName }}Repository
  ) {}

  {% for method in methods %}
  async {{ method.name }}({{ method.params | join(', ') }}): Promise<{{ method.returnType }}> {
    {# Generate method implementation #}
    {% if method.type === 'findAll' %}
    return await this.{{ entityName | lower }}Repository.find();
    {% elif method.type === 'findOne' %}
    return await this.{{ entityName | lower }}Repository.findOne({ where: { id } });
    {% elif method.type === 'create' %}
    return await this.{{ entityName | lower }}Repository.save({{ method.params[0] }});
    {% elif method.type === 'update' %}
    await this.{{ entityName | lower }}Repository.update(id, {{ method.params[1] }});
    return await this.findOne(id);
    {% elif method.type === 'delete' %}
    await this.{{ entityName | lower }}Repository.delete(id);
    return { success: true };
    {% endif %}
  }

  {% endfor %}
}
`;

  // Context data
  const context = {
    serviceName: 'User',
    entityName: 'User',
    version: '1.0.0',
    methods: [
      {
        name: 'findAll',
        type: 'findAll',
        params: [],
        returnType: 'User[]'
      },
      {
        name: 'findOne',
        type: 'findOne',
        params: ['id: number'],
        returnType: 'User'
      },
      {
        name: 'create',
        type: 'create',
        params: ['createUserDto: CreateUserDto'],
        returnType: 'User'
      },
      {
        name: 'update',
        type: 'update',
        params: ['id: number', 'updateUserDto: UpdateUserDto'],
        returnType: 'User'
      },
      {
        name: 'delete',
        type: 'delete',
        params: ['id: number'],
        returnType: '{ success: boolean }'
      }
    ]
  };

  // Execute complete pipeline
  const result = await engine.execute(template, context);

  if (result.success) {
    console.log('✅ Service generated successfully');
    console.log('📄 Content hash:', result.metadata.hash);
    console.log('🔐 Attestation:', result.attestation.signature);

    // Save to file
    await kgen.cas.store('user-service.ts', result.content, {
      template: 'api-service',
      entity: 'User',
      version: '1.0.0'
    });
  } else {
    console.error('❌ Generation failed:', result.error);
  }

  return result;
}
```

### Custom Filter Development

```javascript
// Create domain-specific filters
engine.filters.register('apiPath', (path) => {
  return path.replace(/([A-Z])/g, '-$1').toLowerCase().substring(1);
});

engine.filters.register('httpMethod', (operation) => {
  const methodMap = {
    'create': 'POST',
    'read': 'GET',
    'update': 'PUT',
    'delete': 'DELETE',
    'list': 'GET'
  };
  return methodMap[operation] || 'GET';
});

engine.filters.register('statusCode', (operation) => {
  const codeMap = {
    'create': 201,
    'read': 200,
    'update': 200,
    'delete': 204,
    'list': 200
  };
  return codeMap[operation] || 200;
});

// Use in templates
const routeTemplate = `
{% for operation in operations %}
// {{ operation.name | titleCase }}
app.{{ operation.type | httpMethod | lower }}('{{ operation.path | apiPath }}', (req, res) => {
  // Implementation here
  res.status({{ operation.type | statusCode }}).json(result);
});

{% endfor %}
`;
```

### Template Inheritance

```javascript
// Base template
const baseTemplate = `
<!DOCTYPE html>
<html>
<head>
  <title>{% block title %}Default Title{% endblock %}</title>
</head>
<body>
  <header>{% block header %}{% endblock %}</header>
  <main>{% block content %}{% endblock %}</main>
  <footer>{% block footer %}© 2024 KGEN{% endblock %}</footer>
</body>
</html>
`;

// Extended template
const apiDocsTemplate = `
{% extends "base.html" %}

{% block title %}{{ serviceName }} API Documentation{% endblock %}

{% block header %}
<h1>{{ serviceName }} API</h1>
<p>Version {{ version }}</p>
{% endblock %}

{% block content %}
<div class="endpoints">
  {% for endpoint in endpoints %}
  <div class="endpoint">
    <h2>{{ endpoint.method }} {{ endpoint.path }}</h2>
    <p>{{ endpoint.description }}</p>

    {% if endpoint.parameters %}
    <h3>Parameters</h3>
    <ul>
      {% for param in endpoint.parameters %}
      <li><strong>{{ param.name }}</strong> ({{ param.type }}): {{ param.description }}</li>
      {% endfor %}
    </ul>
    {% endif %}
  </div>
  {% endfor %}
</div>
{% endblock %}
`;
```

### Injection Workflow

```javascript
import { InjectionEngine, ValidationEngine } from '@kgen/templates';

async function addServiceMethod() {
  const injector = new InjectionEngine({
    enableIdempotency: true,
    enableRollback: true
  });

  const validator = new ValidationEngine();

  // Validate target file
  const validation = await validator.validateInjectionTarget('./user.service.ts');
  if (!validation.valid) {
    throw new Error(`Invalid target: ${validation.errors.join(', ')}`);
  }

  // Create checkpoint for rollback
  const checkpoint = await injector.createCheckpoint('./src/services/');

  try {
    // Inject import statement
    await injector.inject({
      targetFile: './user.service.ts',
      content: "import { EmailService } from '../email/email.service';",
      marker: '// KGEN:IMPORTS',
      mode: 'append',
      idempotencyKey: 'email-service-import'
    });

    // Inject constructor parameter
    await injector.inject({
      targetFile: './user.service.ts',
      content: 'private readonly emailService: EmailService,',
      marker: '// KGEN:CONSTRUCTOR_PARAMS',
      mode: 'append',
      idempotencyKey: 'email-service-constructor'
    });

    // Inject method
    await injector.inject({
      targetFile: './user.service.ts',
      template: 'service-method.njk',
      context: {
        methodName: 'sendWelcomeEmail',
        parameters: ['user: User'],
        returnType: 'Promise<void>',
        implementation: `
          await this.emailService.send({
            to: user.email,
            subject: 'Welcome!',
            template: 'welcome',
            context: { user }
          });
        `
      },
      marker: '// KGEN:METHODS',
      mode: 'append',
      idempotencyKey: 'send-welcome-email-method'
    });

    // Commit changes
    await injector.commitCheckpoint(checkpoint);
    console.log('✅ Method injection completed successfully');

  } catch (error) {
    // Rollback on error
    await injector.rollbackCheckpoint(checkpoint);
    console.error('❌ Injection failed, rolled back:', error.message);
    throw error;
  }
}
```

---

For more information:
- [Core API Documentation](./core-api.md)
- [Port System Documentation](./ports-api.md)
- [CLI Reference](./cli-api.md)
- [Filter Reference](./filters-api.md)
- [Performance Guide](./performance-guide.md)
- [Migration Guide](./migration-guide.md)