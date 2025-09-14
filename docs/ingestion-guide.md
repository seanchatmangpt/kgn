# KGEN Universal Data Ingestion Guide

## Overview

The KGEN ingestion system provides a **zero-touch, autonomic pipeline** for transforming enterprise data into canonical Turtle RDF knowledge graphs. It replaces manual ETL processes with deterministic, Git-anchored transformations that create immutable audit trails.

## Core Principles

1. **No Human in the Loop**: Fully autonomic operation in production
2. **Determinism or It Fails**: Byte-identical outputs for same inputs
3. **Turtle as Universal IR**: All data converts to canonical Turtle RDF
4. **Validate by Canon, Quarantine the Rest**: SHACL validation with REJECT.KPACK quarantine
5. **Pre-computation over Runtime**: Answer slices computed at build time

## Quick Start

```bash
# 1. Create an ingestion manifest
cat > sales-ingest.json << EOF
{
  "apiVersion": "kpack/ingest-v1",
  "name": "sales-ingestion",
  "version": "1.0.0",
  "mapping": {
    "ontology": "./sales-ontology.ttl",
    "query": "CONSTRUCT { ?s a ex:Sale } WHERE { ... }"
  },
  "validation": {
    "shapes": "./sales-shapes.shacl.ttl"
  },
  "pipeline": {
    "stages": [
      { "name": "adapt", "type": "adapt" },
      { "name": "transpile", "type": "transpile" },
      { "name": "validate", "type": "validate" }
    ]
  }
}
EOF

# 2. Run ingestion
kgen ingest run sales-ingest.json --source ./data/sales.xlsx

# 3. Check results
ls ./INGESTED/
```

## Commands

### `kgen ingest run <manifest>`

Execute a full ingestion pipeline defined by a manifest.

```bash
kgen ingest run sales-ingest.json \
  --source ./data/sales.xlsx \
  --output ./INGESTED \
  --deterministic \
  --anchor
```

**Options:**
- `--source`: Input data file (overrides manifest default)
- `--output`: Output directory for KPacks (default: `./INGESTED`)
- `--deterministic`: Enable deterministic mode (default: true)
- `--anchor`: Anchor results in Git (default: true)
- `--json`: Output JSON results

### `kgen ingest map`

Generate SPARQL mappings using AI to bridge source data to target ontology.

```bash
kgen ingest map \
  --source ./data/customers.csv \
  --ontology ./ontologies/customer.ttl \
  --output mapping.rq \
  --model claude-3-5-sonnet-20241022 \
  --temperature 0
```

**Options:**
- `--source`: Source data file to analyze
- `--ontology`: Target ontology in Turtle format
- `--output`: Output SPARQL CONSTRUCT query file
- `--model`: AI model for mapping generation
- `--temperature`: LLM temperature (0 for deterministic)

### `kgen ingest validate`

Dry-run validation to check if data would pass or be quarantined.

```bash
kgen ingest validate \
  --source ./data/products.json \
  --manifest product-ingest.json \
  --verbose
```

**Options:**
- `--source`: Source data file to validate
- `--manifest`: Ingestion manifest with validation rules
- `--verbose`: Show detailed validation report
- `--json`: Output JSON validation report

## Ingestion Manifest Schema

The ingestion manifest (`*.ingest.json`) defines the entire pipeline:

```json
{
  "apiVersion": "kpack/ingest-v1",
  "name": "pipeline-name",
  "version": "1.0.0",
  "description": "Pipeline description",

  "adapters": {
    "excel": {
      "sheets": ["Sheet1", "Sheet2"],
      "namedRanges": ["DataRange"]
    },
    "csv": {
      "delimiter": ",",
      "encoding": "utf8",
      "headers": true
    }
  },

  "mapping": {
    "ontology": "./ontology.ttl",
    "model": "claude-3-5-sonnet-20241022",
    "temperature": 0,
    "query": "SPARQL CONSTRUCT query..."
  },

  "validation": {
    "shapes": "./shapes.shacl.ttl",
    "severity": "Violation",
    "quarantine": true
  },

  "precompute": {
    "queries": [
      {
        "name": "monthly-totals",
        "query": "SELECT ?month (SUM(?amount) AS ?total) ...",
        "output": "json"
      }
    ]
  },

  "pipeline": {
    "stages": [...],
    "errorHandling": "quarantine",
    "deterministic": true,
    "gitAnchor": true
  },

  "output": {
    "directory": "./INGESTED",
    "format": "kpack",
    "compress": false
  }
}
```

## Supported Formats

### Input Formats
- **Excel**: `.xlsx`, `.xls` - Reads sheets, tables, named ranges
- **CSV**: `.csv` - Auto-detects delimiters, handles various encodings
- **JSON**: `.json`, `.jsonl` - Structured and streaming JSON
- **Word**: `.docx` - Extracts tables only
- **PDF**: `.pdf` - Best-effort table extraction

### Output Formats
- **Turtle RDF**: Universal intermediate representation
- **KPack**: Deterministic knowledge packages
- **Answer Slices**: Pre-computed query results

## Pipeline Stages

### 1. Source Adaptation
Reads source files using format-specific adapters and normalizes to canonical JSON.

```javascript
// Excel → Canonical JSON
{
  type: "excel",
  source: "sales.xlsx",
  metadata: { sheets: ["Sales"], ... },
  data: { Sales: { rows: [...] } }
}
```

### 2. LLM Transpilation
Uses Vercel AI SDK with temperature=0 for deterministic conversion to Turtle RDF.

```turtle
@prefix ex: <http://example.org/> .
ex:sale-001 a ex:Sale ;
  ex:customer ex:cust-123 ;
  ex:amount "1299.99"^^xsd:decimal ;
  ex:date "2024-01-15"^^xsd:date .
```

### 3. SHACL Validation
Validates Turtle graph against SHACL shapes. Failures create REJECT.KPACK.

```turtle
# SHACL Shape Example
ex:SaleShape a sh:NodeShape ;
  sh:targetClass ex:Sale ;
  sh:property [
    sh:path ex:amount ;
    sh:minInclusive 0 ;
    sh:datatype xsd:decimal
  ] .
```

### 4. Pre-computation
Executes SPARQL queries to create answer slices at build time.

```sparql
# Pre-compute monthly revenue
SELECT ?month (SUM(?amount) AS ?revenue)
WHERE {
  ?sale ex:date ?date ;
        ex:amount ?amount .
  BIND(MONTH(?date) AS ?month)
}
GROUP BY ?month
```

### 5. Determinism Proof
Creates cryptographic proof of reproducibility with merkle roots.

```json
{
  "apiVersion": "kpack/determinism-v1",
  "inputs": ["hash-of-source"],
  "outputs": ["hash-of-kpack"],
  "environment": { "node": "v20.0.0", ... }
}
```

### 6. Git Anchoring
Attaches proofs to Git commits using git-notes for immutable audit trail.

```bash
# Anchored automatically
git notes --ref=kgen/ingestion show HEAD
```

## Quarantine System (REJECT.KPACK)

Failed validations create quarantine packages for offline analysis:

```
QUARANTINE/
└── reject-1234567890/
    ├── reject.kpack.json    # Rejection manifest
    ├── source.json          # Original source data
    ├── attempted.ttl        # Failed Turtle graph
    └── validation-report.json # SHACL violations
```

## Autonomic Operation

### Cron/Scheduler Integration

```bash
# /etc/cron.d/kgen-ingestion
0 * * * * /usr/local/bin/kgen ingest run /config/hourly-ingest.json
```

### CI/CD Pipeline

```yaml
# .github/workflows/ingest.yml
on:
  push:
    paths:
      - 'data/**'
jobs:
  ingest:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: npm install -g @kgen/cli
      - run: kgen ingest run production.ingest.json
      - run: git push origin refs/notes/kgen/ingestion
```

### Event-Driven (File Drop)

```javascript
// File watcher example
fs.watch('./dropzone', (event, filename) => {
  if (event === 'rename' && filename.endsWith('.xlsx')) {
    exec(`kgen ingest run manifest.json --source ./dropzone/${filename}`);
  }
});
```

## Best Practices

### 1. Manifest Version Control
Keep ingestion manifests in Git alongside ontologies and shapes.

```
project/
├── manifests/
│   ├── sales.ingest.json
│   └── customer.ingest.json
├── ontologies/
│   └── domain.ttl
└── shapes/
    └── validation.shacl.ttl
```

### 2. Deterministic LLM Settings
Always use `temperature: 0` for reproducible transpilation.

```json
"mapping": {
  "model": "claude-3-5-sonnet-20241022",
  "temperature": 0,
  "maxRetries": 3
}
```

### 3. Progressive Validation
Start with lenient shapes, gradually tighten constraints.

```turtle
# Phase 1: Basic structure
ex:SaleShape sh:property [
  sh:path ex:amount ;
  sh:datatype xsd:decimal
] .

# Phase 2: Business rules
ex:SaleShape sh:property [
  sh:path ex:amount ;
  sh:minInclusive 10.00 ;
  sh:maxInclusive 1000000.00
] .
```

### 4. Pre-computation Strategy
Identify expensive queries and pre-compute at ingestion time.

```json
"precompute": {
  "queries": [
    { "name": "daily-totals", "cache": true },
    { "name": "customer-lifetime-value", "cache": true },
    { "name": "product-performance", "cache": true }
  ]
}
```

## Monitoring & KPIs

### Success Metrics

```javascript
// Track ingestion metrics
const metrics = {
  acceptanceRate: accepted / (accepted + quarantined),
  timeToTruth: endTime - startTime,
  determinismDelta: hash1 === hash2 ? 0 : 1,
  humanHoursRemoved: automatedCount * avgManualTime
};
```

### Health Checks

```bash
# Verify pipeline health
kgen ingest validate --manifest prod.json --source sample.xlsx

# Check determinism
kgen determinism verify --proof ./DETERMINISM/latest.json

# Audit Git anchors
git notes --ref=kgen/ingestion list | wc -l
```

## Troubleshooting

### Common Issues

**1. LLM Transpilation Failures**
- Check API keys are set
- Verify model availability
- Review prompt/query syntax

**2. SHACL Validation Rejections**
- Examine REJECT.KPACK contents
- Adjust shapes or source data
- Consider phased validation

**3. Non-Deterministic Outputs**
- Ensure `temperature: 0`
- Check environment variables
- Verify file sorting order

**4. Git Anchor Failures**
- Confirm Git repository exists
- Check write permissions
- Verify git-notes support

## Security Considerations

1. **API Key Management**: Never commit API keys. Use environment variables.
2. **Input Validation**: Sanitize file paths and limit file sizes.
3. **Quarantine Access**: Restrict access to QUARANTINE directory.
4. **Audit Logging**: Enable comprehensive logging for compliance.

## Performance Optimization

1. **Parallel Processing**: Use batch adapters for large datasets
2. **Caching**: Enable pre-computation caching
3. **Incremental Ingestion**: Process only changed records
4. **Resource Limits**: Set memory/CPU limits for LLM calls

## Integration Examples

### With KGEN Marketplace

```bash
# Publish ingested knowledge
kgen marketplace publish ./INGESTED/sales-kpack \
  --category "business-intelligence" \
  --tags "sales,revenue,analytics"
```

### With ByteStar Ecosystem

```javascript
// ByteStar consumption
const kpack = await loadKPack('./INGESTED/sales-kpack');
const answers = kpack.getPrecomputedAnswers();
const proof = kpack.getDeterminismProof();
```

## Summary

The KGEN ingestion system transforms messy enterprise data into verified, deterministic knowledge graphs with zero human intervention. By combining:

- **Autonomic operation** (no humans in the loop)
- **Deterministic processing** (byte-identical outputs)
- **SHACL validation** (canonical compliance)
- **Pre-computation** (build-time > runtime)
- **Git anchoring** (immutable audit trails)

It delivers the "fiber-optic speed" of pre-computed knowledge, replacing the "Pony Express" of manual ETL with cryptographically proven, Git-anchored truth.