# KGEN Quick Start Guide

## 5-Minute Setup

### Install KGEN
```bash
npm install -g @kgen/cli
```

### Your First Generation

1. **Create a data model** (model.ttl):
```turtle
@prefix app: <http://myapp.com/> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

app:User a rdfs:Class ;
    rdfs:label "User" ;
    rdfs:comment "Application user entity" .

app:username a rdfs:Property ;
    rdfs:domain app:User ;
    rdfs:range xsd:string ;
    rdfs:comment "User's login name" .

app:email a rdfs:Property ;
    rdfs:domain app:User ;
    rdfs:range xsd:string ;
    rdfs:comment "User's email address" .
```

2. **Generate code**:
```bash
# Generate JavaScript class
kgen artifact generate --graph model.ttl --template js-class

# Generate Python class
kgen artifact generate --graph model.ttl --template python-class

# Generate SQL schema
kgen artifact generate --graph model.ttl --template sql-schema
```

3. **Track changes**:
```bash
# Save current state
kgen artifact drift ./generated --save-baseline baseline.json

# Later, check for manual edits
kgen artifact drift ./generated --baseline baseline.json
```

## Common Patterns

### Generate API from Model
```bash
# REST API endpoints
kgen artifact generate --graph api.ttl --template express-routes

# GraphQL schema
kgen artifact generate --graph api.ttl --template graphql-schema

# OpenAPI specification
kgen artifact generate --graph api.ttl --template openapi-spec
```

### Generate Documentation
```bash
# Technical report
kgen document generate --graph system.ttl --template latex-report

# Business document
kgen document generate --graph data.ttl --template word-report
```

### Validate Your Data
```bash
# Check RDF syntax and structure
kgen validate graph model.ttl

# Validate against SHACL rules
kgen validate graph model.ttl --shacl shapes.ttl
```

## Project Structure

```
my-project/
├── kgen.config.js       # Configuration
├── models/              # RDF data models
│   ├── domain.ttl      # Domain model
│   └── api.ttl         # API definitions
├── templates/           # Custom templates
│   └── my-template.njk # Your templates
├── generated/           # Generated code
│   ├── src/            # Source files
│   └── docs/           # Documentation
└── .kgen/              # Cache and metadata
    └── cache/          # Content-addressed storage
```

## Tips for Success

### 1. Start Small
Begin with one entity, generate code, then expand your model.

### 2. Use Existing Templates
Check available templates first:
```bash
kgen generators list
kgen document list
```

### 3. Version Everything
```bash
git add models/*.ttl
git add templates/*.njk
git commit -m "Data models and templates"
```

### 4. Automate Validation
Add to package.json:
```json
{
  "scripts": {
    "generate": "kgen artifact generate --graph models/domain.ttl",
    "validate": "kgen artifact drift ./generated --exit-code"
  }
}
```

### 5. Create Custom Templates
```njk
// templates/my-class.njk
class {{ className }} {
  constructor() {
    {% for prop in properties %}
    this.{{ prop.name }} = null;
    {% endfor %}
  }
}
```

## Troubleshooting

### "File not found"
- Use absolute paths or run from project root
- Check file extensions (.ttl, .njk)

### "Invalid RDF"
- Validate syntax: `kgen validate graph file.ttl`
- Check namespace declarations (@prefix)

### "Drift detected"
- Expected behavior if you edited generated files
- Update baseline: `--save-baseline baseline.json`

### "Template not found"
- List templates: `kgen generators list`
- Check templates directory in kgen.config.js

## Next Steps

- Read full documentation: [KGEN-V1-FINAL.md](./KGEN-V1-FINAL.md)
- Explore examples: [examples/](../examples/)
- Create custom templates: [templates/README.md](../templates/README.md)
- Join community: https://github.com/yourorg/kgen/discussions