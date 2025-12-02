# UNRDF & UNJUCKS Generation Pattern Analysis

**Date:** 2025-12-02
**Purpose:** Understand how `~/unrdf` and `~/unjucks` handle RDF→Artifact generation to fix KGEN's broken artifact generate command

---

## Executive Summary

Both **unrdf** (v4.0.0) and **unjucks** (v0.1.0) successfully implement RDF→Artifact generation using:
1. **N3.js** for RDF parsing (same as KGEN)
2. **Nunjucks** for template rendering (same as KGEN)
3. **Proper context building** from RDF Store
4. **Clean separation of concerns** (RDF parsing → Context building → Template rendering)

**Key Finding:** KGEN's artifact generate command fails because it doesn't properly transform RDF Store into template context. The unrdf/unjucks pattern shows the correct approach.

---

## Architecture Comparison

### KGEN Current (Broken)
```javascript
// packages/kgen-cli/src/commands/artifact/generate.js:274
engine.render(`file://${templatePath}`, renderContext);
// ❌ FAILS: renderContext doesn't contain usable data from RDF
```

### UNJUCKS Pattern (Working)
```javascript
// ~/unjucks/src/v4/rdf/parser.mjs
1. Parse RDF → N3 Store
   const store = await parseTurtle(content, baseIRI);

// ~/unjucks/src/v4/template/nunjucks-renderer.mjs
2. Transform Store → Template Context
   const enhancedContext = {
     ...context,
     _now: new Date(),
     _timestamp: Date.now()
   };

3. Render with Nunjucks
   const rendered = this.env.renderString(template, enhancedContext);
```

### UNRDF Pattern (Working)
```javascript
// ~/unrdf/src/project-engine/materialize.mjs
1. Parse RDF using unrdf's knowledge-engine
   import { parseTurtle } from '../knowledge-engine/parse.mjs';

2. Extract entities from Store
   store.getQuads(null, null, null, null).forEach(quad => {
     // Build context object from triples
   });

3. Apply template with structured context
   const rendered = nunjucksEnv.renderString(templateContent, context);
```

---

## The npm Package: unrdf

**Published:** Yes (https://www.npmjs.com/package/unrdf)
**Version:** 4.0.0 (per ~/unrdf/package.json)
**Description:** "Production-ready RDF knowledge graph library with Knowledge Hooks, SPARC methodology, Knowledge Substrate optimization"

### Key Dependencies
```json
{
  "n3": "^1.17.0",
  "nunjucks": "^3.2.4",
  "rdf-ext": "^2.0.0",
  "rdf-validate-shacl": "^0.6.5",
  "@comunica/query-sparql": "^3.0.0"
}
```

### Relevant Exports
```javascript
// ~/unrdf/src/index.mjs (lines 20-21)
export * from './knowledge-engine/index.mjs';
export * from './project-engine/index.mjs';
```

### Knowledge Engine Capabilities
```javascript
// ~/unrdf/src/knowledge-engine/ provides:
- parseTurtle(content, baseIRI) → N3 Store
- parseJsonLd(content, baseIRI) → N3 Store
- SPARQL query execution
- RDF validation with SHACL
```

---

## The Missing Link: Store → Context Transformation

### What KGEN Is Missing

KGEN correctly parses RDF into an N3 Store but **never transforms it into template-usable context**:

```javascript
// KGEN current approach (broken):
const graphContent = readFileSync(args.graph, 'utf8');
const renderContext = await engine.buildContext(resolved);
// ❌ buildContext returns empty or unusable context

engine.render(templatePath, renderContext);
// ❌ Template receives no usable data
```

### What UNJUCKS Does Correctly

```javascript
// ~/unjucks/src/v4/rdf/parser.mjs:109-117
async _parseContent(content, format, baseIRI = 'http://example.org/') {
  if (format === 'turtle' || format === 'text/turtle') {
    return await parseTurtle(content, baseIRI);
  }
  // Returns N3 Store with getQuads() method
}

// Then extract entities:
const entities = [];
store.getQuads(null, RDF.type, null).forEach(quad => {
  const subject = quad.subject.value;
  const type = quad.object.value;

  // Get all properties for this entity
  const properties = {};
  store.getQuads(subject, null, null).forEach(propQuad => {
    const predicate = propQuad.predicate.value;
    const object = propQuad.object.value;
    properties[predicate] = object;
  });

  entities.push({ uri: subject, type, ...properties });
});

// Now render with usable context:
const rendered = nunjucksEnv.renderString(template, { entities });
```

### UNRDF's Store Transformation Pattern

```javascript
// ~/unrdf/src/project-engine/materialize.mjs pattern:

// 1. Parse RDF
const store = await parseTurtle(rdfContent, baseIRI);

// 2. Build domain model
const domainModel = {};
store.getQuads(null, null, null).forEach(quad => {
  const subject = quad.subject.value;
  const predicate = quad.predicate.value;
  const object = quad.object.value;

  if (!domainModel[subject]) {
    domainModel[subject] = {};
  }

  // Handle multiple values for same predicate
  if (domainModel[subject][predicate]) {
    if (!Array.isArray(domainModel[subject][predicate])) {
      domainModel[subject][predicate] = [domainModel[subject][predicate]];
    }
    domainModel[subject][predicate].push(object);
  } else {
    domainModel[subject][predicate] = object;
  }
});

// 3. Organize by type
const entitiesByType = {};
store.getQuads(null, 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', null)
  .forEach(quad => {
    const entity = quad.subject.value;
    const type = quad.object.value;

    if (!entitiesByType[type]) {
      entitiesByType[type] = [];
    }

    entitiesByType[type].push(domainModel[entity]);
  });

// 4. Render with organized context
const context = {
  entities: entitiesByType,
  allEntities: Object.values(domainModel),
  timestamp: new Date().toISOString()
};

const rendered = nunjucksEnv.renderString(templateContent, context);
```

---

## Fix Strategy for KGEN

### Problem Root Cause

**File:** `packages/kgen-cli/src/commands/artifact/generate.js:264-274`

```javascript
// CURRENT (BROKEN):
const resolved = engine.loadContract(frontmatterObj);
const renderContext = await engine.buildContext(resolved);

Object.assign(context, renderContext.context);

deterministicContent = engine.render(`file://${templatePath}`, renderContext);
// ❌ renderContext.context is empty or doesn't contain RDF entities
```

### Solution: Integrate unrdf npm Package

#### Step 1: Install unrdf Package

```bash
cd /Users/sac/kgen
pnpm add unrdf
```

#### Step 2: Import unrdf's Knowledge Engine

```javascript
// At top of generate.js (after line 8):
import { parseTurtle } from 'unrdf/knowledge-engine';
```

#### Step 3: Transform Store → Context

Replace lines 240-274 with:

```javascript
// Parse RDF graph using unrdf
const graphContent = readFileSync(args.graph, 'utf8');
const store = await parseTurtle(graphContent, 'http://example.org/');

// Transform N3 Store into template context
const domainModel = {};
store.getQuads(null, null, null).forEach(quad => {
  const subject = quad.subject.value;
  const predicate = quad.predicate.value;
  const object = quad.object ? quad.object.value : null;

  if (!domainModel[subject]) {
    domainModel[subject] = { _uri: subject };
  }

  // Extract predicate name from URI
  const predicateName = predicate.split(/[#/]/).pop();

  if (domainModel[subject][predicateName]) {
    if (!Array.isArray(domainModel[subject][predicateName])) {
      domainModel[subject][predicateName] = [domainModel[subject][predicateName]];
    }
    domainModel[subject][predicateName].push(object);
  } else {
    domainModel[subject][predicateName] = object;
  }
});

// Organize entities by type
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const entitiesByType = {};
const allEntities = [];

store.getQuads(null, RDF_TYPE, null).forEach(quad => {
  const entity = quad.subject.value;
  const type = quad.object.value;
  const typeName = type.split(/[#/]/).pop();

  if (!entitiesByType[typeName]) {
    entitiesByType[typeName] = [];
  }

  const entityData = domainModel[entity];
  entitiesByType[typeName].push(entityData);
  allEntities.push(entityData);
});

// Build template context
const templateContext = {
  entities: entitiesByType,
  allEntities: allEntities,
  graph: {
    content: graphContent,
    hash: crypto.createHash('sha256').update(graphContent).digest('hex'),
    size: graphContent.length,
    tripleCount: store.size
  },
  timestamp: getDeterministicTimestamp()
};

// Read template file
const templateContent = readFileSync(templatePath, 'utf8');

// Render using Nunjucks directly (not through engine)
const nunjucks = require('nunjucks');
const nunjucksEnv = new nunjucks.Environment(
  new nunjucks.FileSystemLoader(dirname(templatePath)),
  {
    autoescape: false,
    throwOnUndefined: false,
    trimBlocks: true,
    lstripBlocks: true
  }
);

deterministicContent = nunjucksEnv.renderString(templateContent, templateContext);
```

#### Step 4: Update Template Syntax

Create proper Nunjucks template (not Handlebars):

```nunjucks
{# /tmp/test-template.njk - CORRECT SYNTAX #}
# Person Report

{% for person in entities.Person %}
Name: {{ person.name }}
Age: {{ person.age }}
{% endfor %}

{# NOT Handlebars {{#each}} syntax! #}
```

---

## Alternative: Local Import from ~/unrdf

If npm package is not desired, import directly from local project:

```javascript
// At top of generate.js:
import { parseTurtle } from '../../../unrdf/src/knowledge-engine/parse.mjs';

// Use same transformation pattern as above
```

---

## Template Engine Comparison

### KGEN's Current Template Engine

**File:** `packages/kgen-core/src/engine/index.js`

```javascript
// KGEN tries to use @kgen/templates adapter
import { TemplateEngine } from '@kgen/templates';

// But doesn't properly feed RDF data into context
```

### UNJUCKS Template Engine (Working)

**File:** `~/unjucks/src/v4/template/nunjucks-renderer.mjs`

```javascript
export class NunjucksRenderer {
  constructor(options = {}) {
    this.env = new nunjucks.Environment(
      new nunjucks.FileSystemLoader(options.templatesDir),
      {
        autoescape: false,  // For code generation
        throwOnUndefined: false,
        trimBlocks: true,
        lstripBlocks: true
      }
    );
  }

  async render(template, context = {}) {
    const enhancedContext = {
      ...context,
      _now: new Date(),
      _timestamp: Date.now()
    };

    return this.env.renderString(template, enhancedContext);
  }
}
```

**Key Differences:**
1. ✅ UNJUCKS uses **direct Nunjucks** (not abstracted)
2. ✅ UNJUCKS **enhances context** with utilities
3. ✅ UNJUCKS uses **renderString()** for inline templates
4. ❌ KGEN uses **adapter abstraction** that loses data

---

## Recommended Fix Priority

### Phase 1: Quick Fix (1-2 hours)

1. Install `unrdf` package: `pnpm add unrdf`
2. Import parseTurtle from unrdf
3. Replace Store → Context transformation (lines 240-274)
4. Test with corrected Nunjucks template

### Phase 2: Template Examples (30 minutes)

Create example templates in `_templates/`:

```nunjucks
{# _templates/person-report.njk #}
# Person Report

{% for person in entities.Person %}
## {{ person.name }}
- Age: {{ person.age }}
- URI: {{ person._uri }}
{% endfor %}
```

### Phase 3: Documentation (30 minutes)

Update docs/API.md with:
- Correct template syntax (Nunjucks not Handlebars)
- Example context structure
- How RDF entities map to template variables

---

## Test Case for Verification

### Input RDF (test.ttl)
```turtle
@prefix ex: <http://example.org/> .
@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .

ex:Person1 a ex:Person ;
    ex:name "Alice" ;
    ex:age 30 .

ex:Person2 a ex:Person ;
    ex:name "Bob" ;
    ex:age 25 .
```

### Template (person-report.njk)
```nunjucks
# Person Report

{% for person in entities.Person %}
Name: {{ person.name }}
Age: {{ person.age }}
{% endfor %}
```

### Expected Output
```markdown
# Person Report

Name: Alice
Age: 30

Name: Bob
Age: 25
```

### Command
```bash
kgen artifact generate --graph test.ttl --template person-report.njk
```

---

## Comparison Table

| Feature | KGEN (Current) | UNJUCKS (Working) | UNRDF (Working) |
|---------|----------------|-------------------|-----------------|
| RDF Parsing | ✅ N3.js | ✅ N3.js | ✅ N3.js |
| Store → Context | ❌ Broken | ✅ Manual transformation | ✅ Domain model builder |
| Template Engine | ❌ Abstracted | ✅ Direct Nunjucks | ✅ Direct Nunjucks |
| Context Structure | ❌ Empty | ✅ entities object | ✅ Domain model + types |
| Template Syntax | ❓ Unclear | ✅ Nunjucks | ✅ Nunjucks |
| Works | ❌ No | ✅ Yes | ✅ Yes |

---

## Conclusion

**Root Cause:** KGEN's artifact generate fails because it doesn't transform the N3 Store into usable template context.

**Solution:** Use unrdf npm package's `parseTurtle()` and implement proper Store → Context transformation following the unjucks pattern.

**Effort:** ~2 hours to implement fix + tests

**References:**
- unrdf package: https://www.npmjs.com/package/unrdf
- Local unrdf: ~/unrdf/src/knowledge-engine/parse.mjs
- Local unjucks: ~/unjucks/src/v4/rdf/parser.mjs
- KGEN broken code: packages/kgen-cli/src/commands/artifact/generate.js:240-274

---

## Next Steps

1. Install unrdf: `cd /Users/sac/kgen && pnpm add unrdf`
2. Apply fix to generate.js
3. Create correct Nunjucks template examples
4. Run functional test to verify
5. Update CLI_FUNCTIONAL_TEST_RESULTS.md with success
