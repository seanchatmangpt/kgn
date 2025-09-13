# Determinism Lint Rules for KGEN Templates

## Overview
This document defines comprehensive lint rules to enforce deterministic behavior in KGEN template systems. All templating must produce identical output given identical input across different systems, times, and environments.

## Critical Determinism Requirements

### 1. Temporal Nondeterminism (CRITICAL)

**Banned Patterns:**
- `new Date()` - Use `getDeterministicTimestamp()`
- `Date.now()` - Use `getDeterministicTimestamp()`
- `Math.random()` - Use deterministic pseudo-random with fixed seed
- `crypto.randomBytes()` - Use seeded deterministic generators
- `uuidv4()` - Use deterministic UUID generation with content hashing
- Any timestamp generation based on system time

**Approved Alternatives:**
```javascript
// ❌ BANNED
const timestamp = new Date().toISOString();
const id = Math.random().toString(36);

// ✅ APPROVED
const timestamp = getDeterministicTimestamp(); // From metadata or config
const id = generateDeterministicId(inputData); // Hash-based
```

### 2. Environment Dependencies (CRITICAL)

**Banned Patterns:**
- `process.env.*` (except in config files)
- `os.hostname()`
- `process.platform` (in templates)
- `process.version` (in templates)
- `Intl.DateTimeFormat()` with system locale
- Network calls (`fetch`, `axios`, `http`)

**Approved Alternatives:**
```javascript
// ❌ BANNED
const env = process.env.NODE_ENV;
const hostname = os.hostname();

// ✅ APPROVED
const env = config.environment; // From deterministic config
const hostname = metadata.targetHost; // From input parameters
```

### 3. Unstable Data Structures (HIGH)

**Banned Patterns:**
- `Object.keys()` without sorting
- `Object.values()` without key sorting
- `Object.entries()` without key sorting
- `for...in` loops without sorted keys
- `Set` iteration without deterministic ordering
- `Map` iteration without deterministic ordering

**Approved Alternatives:**
```javascript
// ❌ BANNED
for (const key in obj) { /* ... */ }
Object.keys(obj).forEach(key => { /* ... */ });

// ✅ APPROVED
Object.keys(obj).sort().forEach(key => { /* ... */ });
for (const key of Object.keys(obj).sort()) { /* ... */ }
```

### 4. Nondeterministic I/O (HIGH)

**Banned Patterns:**
- `fs.readdir()` without sorting results
- Glob patterns without deterministic ordering
- Dynamic `require()` or `import()` based on runtime conditions
- File system traversal without consistent ordering

**Approved Alternatives:**
```javascript
// ❌ BANNED
const files = await fs.readdir(dir);
const modules = await import(`./plugins/${pluginName}.js`);

// ✅ APPROVED
const files = (await fs.readdir(dir)).sort();
const modules = await importDeterministic(pluginName, allowedPlugins);
```

### 5. Floating Point Operations (MEDIUM)

**Banned Patterns:**
- Arithmetic operations that may differ between systems
- Platform-specific floating point behavior
- Division operations without rounding controls

**Approved Alternatives:**
```javascript
// ❌ POTENTIALLY NONDETERMINISTIC
const result = a / b;
const percentage = (value * 100) / total;

// ✅ DETERMINISTIC
const result = Math.round((a / b) * 1e10) / 1e10; // Fixed precision
const percentage = Math.round((value * 100 / total) * 100) / 100;
```

## ESLint Configuration Rules

### Core Determinism Rules
```javascript
{
  "rules": {
    // Temporal nondeterminism
    "no-new-date": "error",
    "no-date-now": "error",
    "no-math-random": "error",
    "no-crypto-random": "error",
    "no-uuid-v4": "error",

    // Environment dependencies
    "no-process-env-in-templates": "error",
    "no-system-info": "error",
    "no-intl-system-locale": "error",
    "no-network-calls": "error",

    // Data structure determinism
    "require-object-key-sort": "error",
    "no-for-in-unsorted": "error",
    "require-set-deterministic-iteration": "error",
    "require-map-deterministic-iteration": "error",

    // I/O determinism
    "require-readdir-sort": "error",
    "no-dynamic-imports": "error",
    "require-glob-deterministic": "error",

    // Platform differences
    "no-platform-specific-math": "warn",
    "require-float-precision": "warn"
  }
}
```

### Custom Rule Definitions

#### no-new-date
```javascript
// Detects: new Date(), new Date(someVar)
// Allows: new Date("2025-01-01") with literal strings only
```

#### require-object-key-sort
```javascript
// Requires: Object.keys(obj).sort().forEach(...)
// Detects: Object.keys(obj).forEach(...)
```

#### no-process-env-in-templates
```javascript
// Banned in: **/templates/**, **/filters/**, **/generators/**
// Allowed in: **/config/**, **/build/**
```

## Template-Specific Rules

### Nunjucks/Jinja Filters
```javascript
// ❌ BANNED FILTERS
{{ timestamp() }}           // Current time
{{ random() }}             // Random values
{{ env('NODE_ENV') }}      // Environment variables
{{ hostname() }}           // System info

// ✅ APPROVED FILTERS
{{ metadata.timestamp }}   // From input
{{ deterministicId(data) }} // Hash-based
{{ config.environment }}   // From config
{{ targetHost }}           // From parameters
```

### Template Includes and Loops
```javascript
// ❌ NONDETERMINISTIC
{% for key in data %}      // Object key order undefined
{% include dynamic_template %}  // Runtime template selection

// ✅ DETERMINISTIC
{% for key in data|dictsort %}  // Sorted keys
{% include 'specific-template.njk' %}  // Static template
```

## File Organization Requirements

### Prohibited File Locations
- **Root folder saves**: Never save templates, configs, or working files to project root
- **Dynamic file paths**: Paths must be deterministic and reproducible
- **System-dependent paths**: No hardcoded system paths

### Required File Structure
```
packages/kgen-templates/
├── src/
│   ├── filters/           # Deterministic filters only
│   ├── generators/        # Template generators
│   └── utils/            # Utility functions
├── tests/
│   ├── determinism/      # Determinism test suites
│   └── golden-files/     # Expected outputs
└── docs/                 # Documentation
```

## Testing Requirements

### Golden File Testing
```javascript
// All templates must have golden file tests
describe('Template Determinism', () => {
  it('produces identical output across runs', async () => {
    const input = getFixedTestData();

    const output1 = await renderTemplate('template.njk', input);
    const output2 = await renderTemplate('template.njk', input);
    const output3 = await renderTemplate('template.njk', input);

    expect(output1).toBe(output2);
    expect(output2).toBe(output3);
  });
});
```

### Cross-Platform Testing
```javascript
// Templates must produce identical output across:
// - Different operating systems (Linux, macOS, Windows)
// - Different Node.js versions
// - Different time zones
// - Different system locales
```

## Approved Deterministic Patterns

### Deterministic ID Generation
```javascript
import { createHash } from 'crypto';

function generateDeterministicId(data) {
  const hash = createHash('sha256');
  hash.update(JSON.stringify(data, Object.keys(data).sort()));
  return hash.digest('hex').substring(0, 8);
}
```

### Deterministic Timestamps
```javascript
function getDeterministicTimestamp(context) {
  // Use build time, config time, or input metadata
  return context.metadata?.buildTime ||
         context.config?.fixedTimestamp ||
         '2025-01-01T00:00:00.000Z';
}
```

### Deterministic Object Processing
```javascript
function processObjectDeterministically(obj) {
  return Object.keys(obj)
    .sort()
    .reduce((acc, key) => {
      acc[key] = processValue(obj[key]);
      return acc;
    }, {});
}
```

## Migration Guide

### From Nondeterministic to Deterministic

1. **Replace timestamps:**
   ```javascript
   // Before
   timestamp: new Date().toISOString()

   // After
   timestamp: context.metadata.buildTime
   ```

2. **Replace random generation:**
   ```javascript
   // Before
   id: Math.random().toString(36)

   // After
   id: generateDeterministicId(inputData)
   ```

3. **Sort object iterations:**
   ```javascript
   // Before
   for (const key in config) { ... }

   // After
   for (const key of Object.keys(config).sort()) { ... }
   ```

4. **Use fixed environments:**
   ```javascript
   // Before
   environment: process.env.NODE_ENV

   // After
   environment: context.config.targetEnvironment
   ```

## Enforcement Strategy

### CI/CD Integration
- All templates must pass determinism linting
- Golden file tests must pass on multiple platforms
- Cross-platform output comparison required

### Development Workflow
- Pre-commit hooks run determinism linters
- IDE plugins warn about nondeterministic patterns
- Code review checklists include determinism verification

### Monitoring and Alerts
- Template drift detection compares outputs over time
- Automated alerts for nondeterministic pattern introduction
- Regular audits of template determinism compliance

## Exceptions and Special Cases

### Allowed Nondeterminism (Rare)
- **Debug modes only**: Diagnostic information in development
- **User-facing features**: UI timestamps that don't affect generation
- **Explicitly optional**: Features marked as nondeterministic in config

### Documentation Requirements for Exceptions
```javascript
// NONDETERMINISTIC: This function uses system time for user display only
// Does not affect template generation or output determinism
function displayCurrentTime() {
  return new Date().toLocaleString(); // Only for UI
}
```

## Validation Commands

### Lint All Templates
```bash
npm run lint:determinism
npm run test:golden-files
npm run test:cross-platform
```

### Audit Existing Code
```bash
npm run audit:nondeterminism
npm run validate:template-determinism
npm run check:temporal-dependencies
```

This lint rule system ensures that KGEN templates produce identical, reproducible outputs across all systems and environments, eliminating sources of nondeterminism that could compromise build reproducibility and content authenticity.