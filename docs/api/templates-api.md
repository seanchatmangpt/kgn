# KGEN Template System API Reference

Complete reference for KGEN's enhanced template engine with deterministic rendering, template inheritance, and atomic injection system.

## Table of Contents

- [Overview](#overview)
- [Template Engine](#template-engine)
- [Enhanced Template Engine](#enhanced-template-engine)
- [Template Inheritance](#template-inheritance)
- [Injection System](#injection-system)
- [Deterministic Rendering](#deterministic-rendering)
- [Performance Features](#performance-features)
- [Examples](#examples)

## Overview

KGEN's template system is built on Nunjucks with significant enhancements:

- **Deterministic rendering** - Same input always produces identical output
- **Template inheritance** - Advanced template composition and reuse
- **Atomic injection** - Safe, rollback-capable template modifications
- **High performance** - 46x faster rendering with compilation caching
- **Rich filter library** - 100+ filters for data transformation
- **Frontmatter support** - YAML metadata extraction

### Core Components

| Component | Purpose |
|-----------|---------|
| `TemplateEngine` | Basic enhanced Nunjucks engine |
| `EnhancedTemplateEngine` | Full-featured engine with inheritance |
| `TemplateInheritanceEngine` | Specialized inheritance engine |
| `DeterministicRenderer` | Ensures reproducible output |
| `InjectionEngine` | Atomic template modification system |

## Template Engine

### Basic Template Engine

The foundation template engine with KGEN enhancements.

```javascript
import { TemplateEngine } from '@kgen/templates';

const engine = new TemplateEngine({
  searchPaths: ['./templates'],
  deterministicMode: true,
  enableCache: true,
  customFilters: {
    myFilter: (value) => `Custom: ${value}`
  }
});

// Render template
const result = await engine.render('template.njk', {
  name: 'KGEN',
  version: '1.0.0'
});
```

#### Constructor Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `searchPaths` | string[] | `['./']` | Template search directories |
| `deterministicMode` | boolean | `false` | Enable deterministic rendering |
| `enableCache` | boolean | `true` | Enable template compilation cache |
| `customFilters` | object | `{}` | Custom filter functions |
| `staticBuildTime` | string | - | Fixed timestamp for deterministic mode |
| `maxCacheSize` | number | `1000` | Maximum cached templates |
| `autoEscape` | boolean | `true` | Auto-escape HTML |
| `throwOnUndefined` | boolean | `false` | Throw on undefined variables |

### Methods

#### `render(templateName, context, options?)`

Render a template file.

```javascript
const result = await engine.render('api-service.njk', {
  serviceName: 'UserAPI',
  endpoints: [
    { method: 'GET', path: '/users' },
    { method: 'POST', path: '/users' }
  ]
});
```

**Parameters:**
- `templateName`: Template file path
- `context`: Template variables
- `options`: Render options (optional)

**Returns:** Promise<string>

#### `renderString(templateString, context, options?)`

Render a template string directly.

```javascript
const template = 'Hello {{ name }}!';
const result = await engine.renderString(template, { name: 'World' });
// Result: "Hello World!"
```

#### `compile(templateString, options?)`

Pre-compile a template for better performance.

```javascript
const compiled = await engine.compile('Hello {{ name }}!');
const result = compiled.render({ name: 'KGEN' });
```

#### `addFilter(name, filter)`

Add a custom filter.

```javascript
engine.addFilter('currency', (amount, currency = 'USD') => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency
  }).format(amount);
});

// Usage: {{ price | currency('EUR') }}
```

#### `setSearchPaths(paths)`

Update template search paths.

```javascript
engine.setSearchPaths(['./templates', './shared-templates']);
```

#### `clearCache()`

Clear compilation cache.

```javascript
engine.clearCache();
```

## Enhanced Template Engine

The enhanced engine includes all features plus template inheritance.

```javascript
import { EnhancedTemplateEngine } from '@kgen/templates';

const engine = new EnhancedTemplateEngine({
  enableInheritance: true,
  deterministicMode: true,
  enableCache: true,
  searchPaths: ['./templates', './base-templates']
});
```

### Additional Features

- **Template inheritance** with `{% extends %}` and `{% block %}`
- **Advanced imports** with `{% from %}` and `{% import %}`
- **Macro libraries** with reusable template components
- **Performance optimization** with pre-compilation
- **Streaming rendering** for large templates

### Inheritance Example

**base.njk:**
```nunjucks
<!DOCTYPE html>
<html>
<head>
  <title>{% block title %}Default Title{% endblock %}</title>
</head>
<body>
  <header>
    {% block header %}
      <h1>My Site</h1>
    {% endblock %}
  </header>

  <main>
    {% block content %}{% endblock %}
  </main>

  <footer>
    {% block footer %}
      <p>&copy; 2024</p>
    {% endblock %}
  </footer>
</body>
</html>
```

**page.njk:**
```nunjucks
{% extends "base.njk" %}

{% block title %}{{ pageTitle }}{% endblock %}

{% block content %}
<h2>{{ heading }}</h2>
<p>{{ content }}</p>
{% endblock %}
```

**Usage:**
```javascript
const result = await engine.render('page.njk', {
  pageTitle: 'Welcome',
  heading: 'Hello KGEN',
  content: 'This is generated content.'
});
```

## Template Inheritance

Specialized engine for complex template inheritance patterns.

```javascript
import { TemplateInheritanceEngine } from '@kgen/templates';

const inheritanceEngine = new TemplateInheritanceEngine({
  baseTemplatesPath: './base',
  componentsPath: './components',
  layoutsPath: './layouts'
});
```

### Advanced Inheritance Features

#### Nested Inheritance
```nunjucks
<!-- layouts/base.njk -->
{% block page %}
  {% block header %}{% endblock %}
  {% block content %}{% endblock %}
  {% block footer %}{% endblock %}
{% endblock %}

<!-- layouts/app.njk -->
{% extends "layouts/base.njk" %}
{% block header %}
  <nav>{% block nav %}{% endblock %}</nav>
{% endblock %}

<!-- pages/dashboard.njk -->
{% extends "layouts/app.njk" %}
{% block nav %}Dashboard Nav{% endblock %}
{% block content %}Dashboard Content{% endblock %}
```

#### Template Macros
```nunjucks
<!-- macros/forms.njk -->
{% macro input(name, type='text', placeholder='', required=false) %}
<input
  name="{{ name }}"
  type="{{ type }}"
  placeholder="{{ placeholder }}"
  {% if required %}required{% endif %}
>
{% endmacro %}

{% macro button(text, type='button', class='btn') %}
<button type="{{ type }}" class="{{ class }}">{{ text }}</button>
{% endmacro %}
```

**Usage:**
```nunjucks
{% from "macros/forms.njk" import input, button %}

<form>
  {{ input('email', 'email', 'Enter email', true) }}
  {{ input('password', 'password', 'Enter password', true) }}
  {{ button('Login', 'submit', 'btn btn-primary') }}
</form>
```

#### Component Includes
```nunjucks
<!-- components/user-card.njk -->
<div class="user-card">
  <img src="{{ user.avatar }}" alt="{{ user.name }}">
  <h3>{{ user.name }}</h3>
  <p>{{ user.role }}</p>
</div>

<!-- Usage -->
{% for user in users %}
  {% include "components/user-card.njk" %}
{% endfor %}
```

## Injection System

Atomic, rollback-capable template modification system for safe code injection.

### Basic Injection

```javascript
import { inject, initializeInjection } from '@kgen/templates';

// Initialize injection system
const injectionEngine = await initializeInjection({
  outputDir: './generated',
  enableRollback: true,
  atomicOperations: true
});

// Inject into template
const result = await inject({
  templatePath: './templates/api-service.njk',
  targetFile: './src/UserAPI.js',
  variables: {
    serviceName: 'UserAPI',
    endpoints: apiEndpoints
  },
  mode: 'MERGE',
  backupOriginal: true
});
```

### Injection Modes

| Mode | Description | Use Case |
|------|-------------|----------|
| `REPLACE` | Replace entire file | Complete regeneration |
| `MERGE` | Merge with existing content | Adding new methods/properties |
| `INSERT` | Insert at specific markers | Adding imports, middleware |
| `APPEND` | Append to end of file | Adding new functions |
| `PREPEND` | Prepend to beginning | Adding headers, imports |

### Injection Configuration

```javascript
const config = {
  // Core options
  templatePath: './templates/component.njk',
  targetFile: './src/components/MyComponent.jsx',
  variables: { componentName: 'MyComponent' },

  // Injection mode
  mode: 'MERGE',

  // Safety options
  backupOriginal: true,
  enableRollback: true,

  // Markers for targeted injection
  markers: {
    start: '// KGEN:START',
    end: '// KGEN:END',
    imports: '// KGEN:IMPORTS'
  },

  // Validation
  validateSyntax: true,
  validateTypes: true,

  // Conflict resolution
  conflictResolution: 'PROMPT', // ASK, OVERWRITE, SKIP

  // Post-processing
  formatCode: true,
  lintCode: true
};

const result = await inject(config);
```

### Batch Injection

```javascript
import { batchInject } from '@kgen/templates';

const injections = [
  {
    templatePath: './templates/component.njk',
    targetFile: './src/UserList.jsx',
    variables: { componentName: 'UserList' }
  },
  {
    templatePath: './templates/service.njk',
    targetFile: './src/UserService.js',
    variables: { serviceName: 'UserService' }
  }
];

const results = await batchInject(injections, {
  parallel: true,
  maxConcurrency: 4,
  stopOnError: false
});
```

### Rollback Operations

```javascript
import { undo, getOperationHistory } from '@kgen/templates';

// Get operation history
const history = await getOperationHistory();
console.log('Recent operations:', history.slice(-5));

// Rollback last operation
await undo();

// Rollback specific operation
await undo('operation-id-12345');

// Rollback to specific timestamp
await undo({ timestamp: '2024-01-15T10:30:00Z' });
```

### Injection Validation

```javascript
import { validateInjectionConfig, dryRun } from '@kgen/templates';

// Validate configuration
const validation = await validateInjectionConfig({
  templatePath: './template.njk',
  targetFile: './target.js',
  variables: { name: 'test' }
});

if (!validation.valid) {
  console.error('Validation errors:', validation.errors);
}

// Dry run (preview without changes)
const preview = await dryRun({
  templatePath: './template.njk',
  targetFile: './target.js',
  variables: { name: 'test' }
});

console.log('Would create:', preview.changes);
```

## Deterministic Rendering

Ensures identical output for identical inputs across all environments.

### Enabling Deterministic Mode

```javascript
import { DeterministicRenderer } from '@kgen/templates';

const renderer = new DeterministicRenderer({
  staticBuildTime: '2024-01-01T00:00:00.000Z',
  deterministicRandom: true,
  normalizeWhitespace: true,
  sortObjectKeys: true
});

// All renders will be identical
const result1 = await renderer.render(template, context);
const result2 = await renderer.render(template, context);
console.log(result1 === result2); // true
```

### Deterministic Features

#### Fixed Timestamps
```nunjucks
<!-- Template -->
Generated on: {{ timestamp }}
Build time: {{ now | formatDate('YYYY-MM-DD') }}

<!-- Deterministic output -->
Generated on: 2024-01-01T00:00:00.000Z
Build time: 2024-01-01
```

#### Consistent Hashing
```nunjucks
<!-- Template -->
Content hash: {{ content | hash }}
Short ID: {{ content | shortHash(8) }}

<!-- Deterministic output -->
Content hash: a591a6d40bf420404a011733cfb7b190d62c65bf0bcda32b57b277d9ad9f146e
Short ID: a591a6d4
```

#### Sorted Collections
```nunjucks
<!-- Template -->
{% for key in data | keys | sort %}
{{ key }}: {{ data[key] }}
{% endfor %}

<!-- Always same order regardless of input object key order -->
```

### Blocked Operations

In deterministic mode, these operations throw errors:

```nunjucks
<!-- These will throw errors -->
{{ now }}          <!-- Use timestamp instead -->
{{ random }}       <!-- Use hash-based generation -->
{{ uuid() }}       <!-- Use content-based IDs -->
```

## Performance Features

KGEN achieves 46x performance improvement through several optimizations.

### Template Compilation Cache

```javascript
import { EnhancedTemplateEngine } from '@kgen/templates';

const engine = new EnhancedTemplateEngine({
  enableCache: true,
  maxCacheSize: 10000,

  // Performance options
  precompileTemplates: true,
  enableJITFilters: true,
  memoryPooling: true
});

// First render compiles and caches
await engine.render('template.njk', context); // ~100ms

// Subsequent renders use cache
await engine.render('template.njk', context); // ~2ms (50x faster)
```

### Streaming Rendering

For large templates or datasets:

```javascript
import { createRenderStream } from '@kgen/templates';

const stream = createRenderStream('large-template.njk', {
  chunkSize: 8192,
  backpressure: true
});

stream.write({ users: largeUserArray });
stream.pipe(process.stdout);
```

### Worker Thread Rendering

For CPU-intensive templates:

```javascript
import { renderInWorker } from '@kgen/templates';

const result = await renderInWorker('complex-template.njk', {
  data: massiveDataset,
  workerOptions: {
    maxWorkers: 4,
    timeout: 30000
  }
});
```

### Performance Monitoring

```javascript
// Get engine performance stats
const stats = engine.getPerformanceStats();
console.log({
  cacheHitRate: stats.cache.hitRate,
  avgRenderTime: stats.rendering.averageTime,
  memoryUsage: stats.memory.usage,
  compiledTemplates: stats.cache.size
});
```

## Examples

### Complete API Service Template

**templates/api-service.njk:**
```nunjucks
{% set className = serviceName | pascalCase %}
{% set routerName = serviceName | camelCase + 'Router' %}

// {{ serviceName }} Service
// Generated on {{ timestamp | formatDate('YYYY-MM-DD') }}

const express = require('express');
const router = express.Router();

class {{ className }} {
  constructor(database) {
    this.db = database;
  }

  {% for endpoint in endpoints | sortBy('path') %}
  async {{ endpoint.method | lower }}{{ endpoint.path | replace('/', '') | pascalCase }}(req, res) {
    try {
      {% if endpoint.method == 'GET' %}
      const results = await this.db.{{ endpoint.entity | lower }}.findMany({
        where: req.query
      });
      {% elif endpoint.method == 'POST' %}
      const result = await this.db.{{ endpoint.entity | lower }}.create({
        data: req.body
      });
      {% elif endpoint.method == 'PUT' %}
      const result = await this.db.{{ endpoint.entity | lower }}.update({
        where: { id: req.params.id },
        data: req.body
      });
      {% elif endpoint.method == 'DELETE' %}
      await this.db.{{ endpoint.entity | lower }}.delete({
        where: { id: req.params.id }
      });
      {% endif %}

      res.json({% if endpoint.method == 'DELETE' %}{ success: true }{% else %}result{% if endpoint.method == 'GET' %}s{% endif %}{% endif %});
    } catch (error) {
      console.error('{{ endpoint.method }} {{ endpoint.path }} error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
  {% endfor %}
}

// Routes
const {{ routerName }} = new {{ className }}(database);

{% for endpoint in endpoints | sortBy('path') %}
router.{{ endpoint.method | lower }}('{{ endpoint.path }}', {{ routerName }}.{{ endpoint.method | lower }}{{ endpoint.path | replace('/', '') | pascalCase }}.bind({{ routerName }}));
{% endfor %}

module.exports = router;
```

**Usage:**
```javascript
const result = await engine.render('api-service.njk', {
  serviceName: 'UserAPI',
  endpoints: [
    { method: 'GET', path: '/users', entity: 'User' },
    { method: 'POST', path: '/users', entity: 'User' },
    { method: 'PUT', path: '/users/:id', entity: 'User' },
    { method: 'DELETE', path: '/users/:id', entity: 'User' }
  ]
});
```

### React Component Generator

**templates/react-component.njk:**
```nunjucks
{% set componentName = name | pascalCase %}
{% set fileName = name | kebabCase %}

import React{% if hooks %}, { {{ hooks | join(', ') }} }{% endif %} from 'react';
{% if typescript %}
import { {{ componentName }}Props } from './{{ fileName }}.types';
{% endif %}
{% if styled %}
import { {{ componentName }}Container } from './{{ fileName }}.styles';
{% endif %}

{% if typescript %}
const {{ componentName }}: React.FC<{{ componentName }}Props> = ({
{% else %}
const {{ componentName }} = ({
{% endif %}
  {% for prop in props | sortBy('name') %}
  {{ prop.name }}{% if prop.defaultValue %} = {{ prop.defaultValue }}{% endif %}{{ "," if not loop.last }}
  {% endfor %}
{% if typescript %}
}) => {
{% else %}
}) => {
{% endif %}
  {% if hooks %}
  {% for hook in hooks %}
  {% if hook == 'useState' %}
  const [state, setState] = useState(initialState);
  {% elif hook == 'useEffect' %}
  useEffect(() => {
    // Effect logic here
  }, []);
  {% endif %}
  {% endfor %}
  {% endif %}

  return (
    {% if styled %}
    <{{ componentName }}Container>
    {% else %}
    <div className="{{ fileName }}">
    {% endif %}
      <h2>{{ displayName | default(componentName) }}</h2>
      {% for prop in props | filterBy('type', 'string') %}
      <p>{{'{'}}{{ prop.name }}{{'}'}}</p>
      {% endfor %}
    {% if styled %}
    </{{ componentName }}Container>
    {% else %}
    </div>
    {% endif %}
  );
};

export default {{ componentName }};
```

### Configuration File Generator

**templates/config.njk:**
```nunjucks
{% set envVars = environment | upper %}

# {{ projectName | upper }} Configuration
# Environment: {{ environment | upper }}
# Generated: {{ timestamp | formatDate('YYYY-MM-DD HH:mm:ss') }}

[application]
name = {{ projectName }}
version = {{ version }}
environment = {{ environment }}
debug = {{ debug | default(false) | toString | lower }}

[server]
host = {{ server.host | default('localhost') }}
port = {{ server.port | default(3000) }}
timeout = {{ server.timeout | default(30000) }}

{% if database %}
[database]
{% for key, value in database | entries | sortBy('0') %}
{{ key }} = {{ value }}
{% endfor %}
{% endif %}

[security]
jwt_secret = ${JWT_SECRET}
{% if cors %}
cors_origins = {{ cors.origins | join(',') }}
cors_methods = {{ cors.methods | join(',') }}
{% endif %}

[logging]
level = {{ logging.level | default('info') }}
format = {{ logging.format | default('combined') }}
{% if logging.file %}
file = {{ logging.file }}
{% endif %}

# Feature flags
[features]
{% for feature, enabled in features | entries | sortBy('0') %}
{{ feature | snakeCase }} = {{ enabled | toString | lower }}
{% endfor %}

# API endpoints
[api]
{% for service, config in services | entries | sortBy('0') %}
{{ service | snakeCase }}_url = {{ config.url }}
{{ service | snakeCase }}_timeout = {{ config.timeout | default(5000) }}
{% if config.apiKey %}
{{ service | snakeCase }}_key = ${{'{'}}{{ service | upper }}_API_KEY}
{% endif %}
{% endfor %}
```

### Advanced Inheritance Example

**layouts/docs.njk:**
```nunjucks
{% extends "base.njk" %}

{% block title %}{{ title }} - {{ siteName }}{% endblock %}

{% block head %}
  {{ super() }}
  <link rel="stylesheet" href="/css/docs.css">
  <link rel="stylesheet" href="/css/highlight.css">
{% endblock %}

{% block content %}
<div class="docs-layout">
  <nav class="docs-sidebar">
    {% block sidebar %}
    <ul class="docs-nav">
      {% for section in navigation %}
      <li>
        <a href="{{ section.url }}">{{ section.title }}</a>
        {% if section.children %}
        <ul>
          {% for child in section.children %}
          <li><a href="{{ child.url }}">{{ child.title }}</a></li>
          {% endfor %}
        </ul>
        {% endif %}
      </li>
      {% endfor %}
    </ul>
    {% endblock %}
  </nav>

  <main class="docs-content">
    {% block article %}
    <article>
      <header>
        <h1>{{ title }}</h1>
        {% if description %}
        <p class="lead">{{ description }}</p>
        {% endif %}
      </header>

      {% block body %}{% endblock %}
    </article>
    {% endblock %}
  </main>
</div>
{% endblock %}
```

**Usage:**
```nunjucks
{% extends "layouts/docs.njk" %}

{% block body %}
<section>
  <h2>Getting Started</h2>
  <p>Welcome to our documentation.</p>
</section>
{% endblock %}
```

### Template with Injection Markers

**templates/service-with-injection.njk:**
```nunjucks
// {{ serviceName }} Service
// KGEN:START Generated content - do not modify manually

const express = require('express');
// KGEN:IMPORTS
const router = express.Router();

class {{ serviceName | pascalCase }}Service {
  constructor() {
    // KGEN:CONSTRUCTOR
  }

  // KGEN:METHODS
  {% for method in methods %}
  {{ method.name }}() {
    // Method implementation
  }
  {% endfor %}
  // KGEN:METHODS:END
}

// KGEN:ROUTES
{% for route in routes %}
router.{{ route.method }}('{{ route.path }}', service.{{ route.handler }});
{% endfor %}
// KGEN:ROUTES:END

module.exports = {{ serviceName | pascalCase }}Service;
// KGEN:END
```

This allows for safe injection of new methods, imports, and routes without overwriting the entire file.

---

For more information:
- [Filter System Reference](./filters-api.md)
- [Core API Documentation](./core-api.md)
- [CLI Reference](./cli-api.md)
- [Migration Guide](./migration-guide.md)