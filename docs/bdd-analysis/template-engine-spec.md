# KGEN Template Engine - Complete Specification

**Based on BDD Analysis and Implementation Review**
**Date:** 2025-09-13
**Author:** Code Quality Analyzer
**Source:** Comprehensive analysis of 17+ BDD feature files and implementation code

## Executive Summary

The KGEN template engine is a deterministic, attestation-ready code generation system built on Nunjucks with extensive customizations for reproducible builds. It implements a 4-stage pipeline (Plan → Render → Post → Attest) with 47+ custom filters, SHACL validation integration, and content-addressed storage (CAS) support.

## Core Architecture

### 1. Template Engine Pipeline

```
Input → PLAN → RENDER → POST → ATTEST → Output
```

**PLAN Stage:**
- Template parsing and validation
- Frontmatter extraction (YAML)
- Include dependency resolution
- Context preparation
- Static path validation

**RENDER Stage:**
- Nunjucks-based template rendering
- Filter application
- Variable substitution
- Macro expansion
- Template inheritance processing

**POST Stage:**
- Whitespace normalization
- Line ending consistency (LF)
- Trailing space removal
- Output format validation

**ATTEST Stage:**
- Content hash generation (SHA256)
- Cryptographic attestation
- Provenance tracking
- CAS storage integration

### 2. Deterministic Rendering System

#### Core Requirements:
- **100% identical output** across multiple executions
- **Static build time:** Fixed at `2024-01-01T00:00:00.000Z`
- **Blocked operations:** `Math.random()`, `Date.now()`, `crypto.randomUUID()`
- **Normalized whitespace:** LF line endings, trimmed trailing spaces
- **Stable iteration:** Sorted object keys, deterministic array processing

#### Implementation Features:
```javascript
// Deterministic context creation
const deterministicContext = {
  ...context,
  __deterministic: {
    buildTime: '2024-01-01T00:00:00.000Z',
    renderTime: '2024-01-01T00:00:00.000Z',
    hash: sha256(JSON.stringify(context)),
    mode: 'deterministic'
  }
};
```

## Template Features

### 1. Template Inheritance System

**Supported Features:**
- `{% extends "base.njk" %}` - Template inheritance
- `{% block blockname %}...{% endblock %}` - Block definition/override
- `{{ super() }}` - Parent block content inclusion
- Multi-level inheritance (max depth: 5)
- Circular inheritance detection

**Example:**
```html
<!-- base.njk -->
<!DOCTYPE html>
<html>
<head>
  <title>{% block title %}Default{% endblock %}</title>
</head>
<body>
  {% block content %}{% endblock %}
</body>
</html>

<!-- child.njk -->
{% extends "base.njk" %}
{% block title %}My Page{% endblock %}
{% block content %}<h1>Welcome</h1>{% endblock %}
```

### 2. Template Includes System

**Security Features:**
- **Static path validation only** - No dynamic includes
- **Whitelist-based includes** - Approved directories only
- **Depth limiting** - Maximum include depth: 5
- **Glob pattern rejection** - `*.njk` patterns blocked
- **Variable interpolation blocked** - `{{ templatePath }}` rejected

**Example:**
```html
<!-- Static includes (allowed) -->
{% include "components/header.njk" %}
{% include "../shared/footer.njk" %}

<!-- Dynamic includes (blocked) -->
{% include templateName + ".njk" %}  <!-- ERROR -->
{% include "components/*.njk" %}      <!-- ERROR -->
```

### 3. Template Macros System

**Features:**
- Parameter defaults
- Recursion prevention (max depth: 5)
- Context variable access
- Deterministic parameter resolution
- Macro caching and compilation

**Example:**
```html
{% macro button(text, type="button", class="btn") %}
  <button type="{{ type }}" class="{{ class }}">{{ text }}</button>
{% endmacro %}

{{ button("Click Me", "submit", "btn-primary") }}
<!-- Output: <button type="submit" class="btn-primary">Click Me</button> -->
```

### 4. Frontmatter Processing

**YAML Frontmatter Support:**
```yaml
---
title: "{{ projectName }} Configuration"
version: "{{ version }}"
defaults:
  environment: production
  debug: false
variables:
  apiUrl: "https://api.{{ domain }}"
---
<!-- Template content follows -->
```

**Features:**
- Variable inheritance from frontmatter
- Nested object access
- Template variable substitution in frontmatter
- Deterministic processing

## Filter System (47+ Filters)

### 1. Text Processing Filters

| Filter | Input | Output | Description |
|--------|-------|--------|-------------|
| `upper` | `"hello world"` | `"HELLO WORLD"` | Convert to uppercase |
| `lower` | `"HELLO WORLD"` | `"hello world"` | Convert to lowercase |
| `capitalize` | `"hello world"` | `"Hello World"` | Capitalize words |
| `camelCase` | `"hello-world"` | `"helloWorld"` | Convert to camelCase |
| `snakeCase` | `"HelloWorld"` | `"hello_world"` | Convert to snake_case |
| `kebabCase` | `"HelloWorld"` | `"hello-world"` | Convert to kebab-case |
| `pascalCase` | `"hello-world"` | `"HelloWorld"` | Convert to PascalCase |
| `truncate` | `"Hello World"`, 5 | `"Hello..."` | Truncate with ellipsis |
| `reverse` | `"hello"` | `"olleh"` | Reverse string |
| `trim` | `" hello world "` | `"hello world"` | Remove whitespace |

### 2. Array Manipulation Filters

| Filter | Input | Output | Description |
|--------|-------|--------|-------------|
| `join` | `["a","b","c"]`, `"|"` | `"a|b|c"` | Join array elements |
| `sort` | `[3,1,2]` | `[1,2,3]` | Sort array |
| `unique` | `[1,2,2,3]` | `[1,2,3]` | Remove duplicates |
| `first` | `[1,2,3]` | `1` | Get first element |
| `last` | `[1,2,3]` | `3` | Get last element |
| `length` | `[1,2,3]` | `3` | Get array length |
| `reverse` | `[1,2,3]` | `[3,2,1]` | Reverse array |
| `slice` | `[1,2,3,4]`, 1, 3 | `[2,3]` | Extract slice |
| `map` | `[1,2,3]`, `"x => x*2"` | `[2,4,6]` | Transform elements |
| `filter` | `[1,2,3,4]`, `"x => x>2"` | `[3,4]` | Filter elements |

### 3. Data Handling Filters

| Filter | Input | Output | Description |
|--------|-------|--------|-------------|
| `jsonify` | `{"a":1}` | `'{"a":1}'` | Convert to JSON string |
| `default` | `null`, `"fallback"` | `"fallback"` | Provide default value |
| `number` | `"123.45"` | `123.45` | Convert to number |
| `round` | `123.456`, 2 | `123.46` | Round to decimals |
| `floor` | `123.456` | `123` | Round down |
| `ceil` | `123.456` | `124` | Round up |
| `abs` | `-123` | `123` | Absolute value |

### 4. Encoding and Security Filters

| Filter | Input | Output | Description |
|--------|-------|--------|-------------|
| `escape` | `<script>` | `&lt;script&gt;` | HTML escape |
| `unescape` | `&lt;div&gt;` | `<div>` | HTML unescape |
| `urlencode` | `"hello world"` | `"hello%20world"` | URL encode |
| `urldecode` | `"hello%20world"` | `"hello world"` | URL decode |
| `base64encode` | `"hello"` | `"aGVsbG8="` | Base64 encode |
| `base64decode` | `"aGVsbG8="` | `"hello"` | Base64 decode |

### 5. Date/Time Filters (Deterministic)

| Filter | Input | Output | Description |
|--------|-------|--------|-------------|
| `formatDate` | Date, `"YYYY-MM-DD"` | `"2024-01-01"` | Format date (static in deterministic mode) |
| `formatTime` | Date, `"HH:mm:ss"` | `"00:00:00"` | Format time (static in deterministic mode) |
| `timestamp` | - | `"2024-01-01T00:00:00.000Z"` | Static timestamp |

### 6. Deterministic Filters

| Filter | Input | Output | Description |
|--------|-------|--------|-------------|
| `hash` | `"content"` | SHA256 hash | Content hash |
| `shortHash` | `"content"`, 8 | 8-char hash | Truncated hash |
| `comment` | `"text"`, `"//"` | `"// text"` | Add code comments |

### 7. Blocked Filters (Deterministic Mode)

These filters throw errors in deterministic mode:
- `now()` - Use `timestamp` instead
- `random()` - Use `hash` for consistent randomness
- `uuid()` - Use `hash` for consistent IDs

### 8. RDF/SPARQL Filters

| Filter | Input | Description |
|--------|-------|-------------|
| `localName` | `"http://example.org/Person"` | Extract local name: `"Person"` |
| `namespace` | `"http://example.org/Person"` | Extract namespace |
| `sparql` | SPARQL query string | Execute query (mocked in tests) |

## SHACL Validation Integration

### 1. Template-Shape Co-location

**File Structure:**
```
templates/
├── user-profile.njk
├── user-profile.shape.ttl    ← Co-located SHACL shape
├── project-report.njk
└── project-report.shape.ttl
```

**Features:**
- Automatic template-shape pair discovery
- Orphaned template/shape detection
- Coverage reporting
- Batch validation

### 2. SHACL Constraint Validation

**Example Shape:**
```turtle
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:PersonShape a sh:NodeShape ;
    sh:targetClass ex:Person ;
    sh:property [
        sh:path ex:name ;
        sh:datatype xsd:string ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
        sh:pattern "^[A-Za-z][A-Za-z0-9]*$" ;
    ] ;
    sh:property [
        sh:path ex:age ;
        sh:datatype xsd:integer ;
        sh:minCount 0 ;
        sh:minInclusive 0 ;
    ] .
```

**Validation Features:**
- Real-time template output validation
- Complex SPARQL-based constraints
- Custom validation functions (SHACL-JS)
- Detailed violation reports
- Performance optimization for large datasets

### 3. Integrated Validation Directives

```html
{% validate shape="ex:PersonShape" %}
{% for person in people %}
ex:{{ person.id }} a ex:Person ;
    ex:name "{{ person.name }}" ;
    ex:age {{ person.age }} .
{% endfor %}
{% endvalidate %}
```

## Content-Addressed Storage (CAS) Integration

### 1. Attestation and Storage

**Features:**
- Content hash generation (SHA256)
- Cryptographic attestation
- Provenance tracking
- Batch processing support
- Deduplication
- Garbage collection

**Attestation Structure:**
```json
{
  "contentHash": "sha256:abc123...",
  "attestation": {
    "timestamp": "2024-01-01T00:00:00.000Z",
    "templateMetadata": {...},
    "renderingContext": {...},
    "provenanceGraph": [...]
  },
  "cryptographicProof": "..."
}
```

### 2. Performance Requirements

- **Batch processing:** >50 templates/second
- **Query performance:** <100ms per SPARQL query
- **Memory usage:** <500MB for large datasets
- **Validation:** <30 seconds for 10,000+ triples

## Advanced Features

### 1. Multi-Format Output Generation

**Supported Formats:**
- **JavaScript/TypeScript:** React components, Node.js modules
- **LaTeX:** Research papers with mathematical notation
- **Office Documents:** DOCX with structured content
- **Markdown:** Documentation with tables
- **CSV:** Data export with configurable delimiters

### 2. Error Handling and Debugging

**Error Types:**
- Template syntax errors with line numbers
- Missing variable detection
- Include path validation errors
- SHACL constraint violations
- Determinism validation failures

**Debug Features:**
- Template dependency tracking
- Performance metrics collection
- Reproducibility verification
- Cross-platform consistency checks

### 3. Testing and Validation

**BDD Test Coverage:**
- **Golden file testing** - Byte-identical output verification
- **Mock-driven testing** - London School TDD approach
- **Determinism verification** - Multi-iteration consistency
- **Cross-platform testing** - Linux/macOS/Windows compatibility
- **Performance benchmarking** - Load testing with large datasets

## Implementation Architecture

### 1. Core Classes

```javascript
// Main engine
class KGenTemplateEngine {
  constructor(options) { /* Pipeline setup */ }
  async render(template, context) { /* 4-stage pipeline */ }
}

// Deterministic renderer
class DeterministicRenderer {
  constructor(options) { /* Deterministic configuration */ }
  async render(nunjucksEnv, template, context) { /* Deterministic rendering */ }
  verifyDeterminism(template, context, iterations) { /* Reproducibility check */ }
}

// Filter registry
class KGenFilters {
  static createCustomFilters(options) { /* 47+ filters */ }
  static registerFilters(env, options) { /* Nunjucks integration */ }
}
```

### 2. Package Structure

```
@kgen/templates/
├── src/
│   ├── core/
│   │   ├── kgen-engine.js      # Main template engine
│   │   ├── renderer.js         # Core rendering logic
│   │   └── parser.js           # Template parsing
│   ├── filters/
│   │   ├── index.js            # Filter registry
│   │   ├── text.js             # Text processing filters
│   │   ├── array.js            # Array manipulation
│   │   ├── data.js             # Data handling
│   │   └── rdf.js              # RDF/SPARQL filters
│   ├── renderer/
│   │   └── deterministic.js    # Deterministic rendering
│   └── templates/              # Template assets
├── tests/
│   ├── features/               # BDD feature files
│   └── bdd/                    # BDD test implementations
└── package.json
```

## Usage Examples

### 1. Basic Template Rendering

```javascript
import { createKGenEngine } from '@kgen/templates';

const engine = createKGenEngine({
  deterministicMode: true,
  staticBuildTime: '2024-01-01T00:00:00.000Z'
});

const template = `
---
title: "{{ projectName }} API"
version: "{{ version }}"
---
export const {{ projectName|camelCase }}Api = {
  title: "{{ title }}",
  version: "{{ version }}",
  endpoints: [
  {% for endpoint in endpoints %}
    {
      path: "{{ endpoint.path }}",
      method: "{{ endpoint.method|upper }}"
    }{{ "," if not loop.last }}
  {% endfor %}
  ]
};
`;

const context = {
  projectName: 'UserService',
  version: '1.0.0',
  endpoints: [
    { path: '/users', method: 'get' },
    { path: '/users', method: 'post' }
  ]
};

const result = await engine.render(template, context);
```

### 2. Template with Inheritance

```javascript
// base.njk
const baseTemplate = `
<!DOCTYPE html>
<html>
<head>
  <title>{% block title %}Default{% endblock %}</title>
</head>
<body>
  {% include "components/header.njk" %}
  {% block content %}{% endblock %}
  {% include "components/footer.njk" %}
</body>
</html>
`;

// page.njk
const pageTemplate = `
{% extends "base.njk" %}
{% block title %}{{ pageTitle }}{% endblock %}
{% block content %}
  <h1>{{ heading }}</h1>
  <p>{{ content }}</p>
{% endblock %}
`;
```

### 3. SHACL-Validated Template

```javascript
const template = `
{% validate shape="ex:PersonShape" %}
@prefix ex: <http://example.org/> .

{% for person in people %}
ex:person{{ person.id }} a ex:Person ;
    ex:name "{{ person.name|required }}" ;
    ex:email "{{ person.email|required }}" ;
    ex:age {{ person.age|number }} .
{% endfor %}
{% endvalidate %}
`;

const context = {
  people: [
    { id: 1, name: 'Alice', email: 'alice@example.com', age: 30 },
    { id: 2, name: 'Bob', email: 'bob@example.com', age: 25 }
  ]
};
```

## Quality Assurance

### 1. Code Quality Metrics

- **Test Coverage:** >90% with BDD scenarios
- **Performance:** <1ms per filter, <100ms per template
- **Memory Efficiency:** Stable usage under load
- **Determinism:** 100% reproducible output
- **Security:** Input validation and XSS prevention

### 2. Compliance and Standards

- **BDD Testing:** Gherkin scenarios with vitest-cucumber
- **SHACL Compliance:** W3C SHACL specification support
- **RDF Standards:** Turtle, N-Triples, JSON-LD support
- **Security:** Content validation and sanitization
- **Performance:** Benchmarked against requirements

## Conclusion

The KGEN template engine provides a comprehensive, deterministic, and attestation-ready solution for code generation. With 47+ custom filters, SHACL validation integration, CAS storage support, and extensive BDD test coverage, it ensures reproducible and verifiable template rendering across all environments.

The system's architecture supports complex template hierarchies, secure include systems, and advanced features like RDF/SPARQL integration while maintaining 100% deterministic output for CI/CD and reproducible builds.