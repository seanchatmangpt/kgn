# ADR-003: Deterministic Rendering Architecture

## Status

Accepted

## Context

KGEN must provide deterministic artifact generation to support:
- Reproducible builds across different environments and time periods
- Drift detection between expected and actual generated outputs
- Compliance requirements for auditable and repeatable processes
- Content-addressed caching based on input determinism
- Version control integration with predictable diff outputs

Non-deterministic generation leads to:
- False positives in drift detection
- Cache invalidation on every run
- Compliance audit failures
- Developer confusion with spurious git diffs

## Decision

We implement a **deterministic rendering architecture** where identical inputs always produce byte-identical outputs, regardless of:
- Generation timestamp
- Host environment (OS, Node.js version, CPU architecture)
- Process execution order
- Random number generation
- File system iteration order

### Core Requirements

1. **Input Normalization**: All RDF data canonicalized before template processing
2. **Template Determinism**: Nunjucks templates must not introduce non-deterministic elements  
3. **Content-Addressed Caching**: Cache keys derived from normalized input hashes
4. **Drift Detection**: Compare generated outputs against canonical expected results
5. **Provenance Separation**: Metadata stored separately from deterministic content

## Implementation Strategy

### 1. RDF Canonicalization

RDF graphs canonicalized using RDF Dataset Canonicalization Algorithm:

```javascript
import { canonicalize } from 'rdf-canonicalize';

async function normalizeRDF(turtleContent) {
    // Parse Turtle to RDF dataset
    const dataset = await rdf.parse(turtleContent, 'text/turtle');
    
    // Apply canonicalization algorithm
    const canonical = await canonicalize(dataset);
    
    // Return deterministic N-Quads representation
    return canonical.toString();
}
```

### 2. Template Constraints

Nunjucks templates must follow deterministic rendering rules:

#### ❌ Prohibited Elements
```jinja2
{# Non-deterministic - changes every generation #}
Generated on {{ moment().format() }}

{# Non-deterministic - depends on file system order #}
{% for file in listFiles('/data') %}

{# Non-deterministic - depends on object property order #}
{% for key in object.keys() %}
```

#### ✅ Required Patterns
```jinja2
{# Deterministic - sorts ensure consistent order #}
{% for item in items | sort('name') %}

{# Deterministic - explicit ordering #}
{% set sortedKeys = object | keys | sort %}
{% for key in sortedKeys %}

{# Deterministic - stable UUIDs from content #}
{% set nodeId = content | sha256 | slice(0, 8) %}
```

### 3. Content-Addressed Caching

Cache keys computed from normalized inputs:

```javascript
function computeCacheKey(rdfData, template, config) {
    const dataHash = sha256(canonicalizeRDF(rdfData));
    const templateHash = sha256(template);
    const configHash = sha256(JSON.stringify(config, Object.keys(config).sort()));
    
    return sha256(`${dataHash}:${templateHash}:${configHash}`);
}
```

### 4. Drift Detection Pipeline

```javascript
async function detectDrift(generatedOutput, expectedPath) {
    const expected = await fs.readFile(expectedPath, 'utf8');
    const normalized = normalizeContent(generatedOutput);
    
    if (normalized !== expected) {
        return {
            hasDrift: true,
            diff: computeDiff(expected, normalized),
            confidence: calculateConfidence(expected, normalized)
        };
    }
    
    return { hasDrift: false };
}
```

### 5. Provenance Separation

Deterministic content separated from temporal metadata:

```
output/
├── project.tex              # Deterministic content only
├── project.tex.attest.json  # Provenance metadata
└── .kgen/
    └── cache/
        └── a1b2c3.../       # Content-addressed cache
            ├── content      # Cached deterministic output  
            └── metadata     # Cached provenance data
```

## Normalization Procedures

### RDF Data Normalization
1. **Parse to canonical form** - Use RDF Dataset Canonicalization Algorithm
2. **Sort triples** - Deterministic subject/predicate/object ordering
3. **Normalize literals** - Consistent whitespace and formatting
4. **Stable blank nodes** - Deterministic blank node identifiers

### Template Context Normalization  
1. **Sort object keys** - Ensure consistent property iteration
2. **Sort arrays** - Apply explicit sorting criteria where order matters
3. **Normalize strings** - Consistent whitespace and line endings
4. **Remove undefined** - Filter out undefined/null values consistently

### Output Normalization
1. **Line ending consistency** - Use LF (Unix) line endings
2. **Whitespace normalization** - Remove trailing whitespace
3. **Encoding consistency** - Use UTF-8 without BOM
4. **Timestamp removal** - Strip generation timestamps from content

## Testing Strategy

### Reproducibility Tests
```javascript
describe('Deterministic Generation', () => {
    test('identical inputs produce identical outputs', async () => {
        const run1 = await kgen.generate(input);
        const run2 = await kgen.generate(input);
        
        expect(run1.content).toBe(run2.content);
        expect(sha256(run1.content)).toBe(sha256(run2.content));
    });
    
    test('cross-platform consistency', async () => {
        // Test on different OS, Node.js versions, etc.
    });
    
    test('temporal consistency', async () => {
        // Test generation at different times
    });
});
```

### Drift Detection Tests
```javascript
describe('Drift Detection', () => {
    test('detects content changes', async () => {
        const original = await kgen.generate(input);
        const modified = await kgen.generate(modifiedInput);
        
        const drift = await detectDrift(modified, original);
        expect(drift.hasDrift).toBe(true);
    });
    
    test('ignores metadata changes', async () => {
        // Metadata changes should not trigger drift detection
    });
});
```

## Performance Considerations

### Canonicalization Cost
- RDF canonicalization: O(n log n) complexity
- Acceptable overhead for determinism benefits
- Cache canonical forms to avoid repeated computation

### Cache Efficiency
- Content-addressed caching achieves ~90% hit rate
- Cache size bounded by unique input combinations
- LRU eviction for long-running processes

## Compliance Benefits

### Regulatory Alignment
- **21 CFR Part 11**: Deterministic generation ensures record integrity
- **HIPAA**: Reproducible processes support audit requirements
- **SOX**: Consistent outputs enable financial record validation
- **GDPR**: Deterministic processing supports data lineage requirements

### Audit Trail
```json
{
  "generation_id": "g_2024_001_a1b2c3",
  "inputs": {
    "rdf_hash": "sha256:abc123...",
    "template_hash": "sha256:def456...",
    "config_hash": "sha256:789ghi..."
  },
  "outputs": {
    "content_hash": "sha256:jkl012...",
    "byte_length": 15432,
    "deterministic": true
  },
  "validation": {
    "drift_detected": false,
    "cache_hit": true,
    "reproducible": true
  }
}
```

## Consequences

### Positive
- **Reliable caching**: Content-addressed cache eliminates false invalidation
- **Effective drift detection**: Only real changes trigger alerts
- **Audit compliance**: Deterministic processes meet regulatory requirements
- **Developer confidence**: Predictable outputs reduce debugging overhead
- **CI/CD integration**: Stable generation enables automated testing

### Negative
- **Template restrictions**: Developers must avoid non-deterministic constructs
- **Performance overhead**: Canonicalization adds computational cost
- **Complexity**: Additional normalization and testing requirements
- **Tool limitations**: Some third-party tools may introduce non-determinism

### Risk Mitigation
- **Template validation**: Static analysis to detect non-deterministic patterns
- **Testing automation**: Comprehensive reproducibility test suite
- **Documentation**: Clear guidelines for deterministic template authoring
- **Monitoring**: Runtime detection of non-deterministic behavior

## Migration Strategy

### Phase 1: Assessment
- Audit existing templates for non-deterministic elements
- Measure current reproducibility baseline
- Identify high-risk non-deterministic dependencies

### Phase 2: Normalization
- Implement RDF canonicalization pipeline
- Update templates to follow deterministic patterns
- Add content-addressed caching layer

### Phase 3: Validation
- Deploy drift detection system
- Run comprehensive reproducibility tests
- Establish monitoring for non-deterministic behavior

### Phase 4: Optimization
- Optimize canonicalization performance
- Fine-tune cache hit rates
- Enhance development tooling

## References

- [RDF Dataset Canonicalization](https://www.w3.org/TR/rdf-canon/)
- [Reproducible Builds Project](https://reproducible-builds.org/)
- [Content-Addressed Storage](https://en.wikipedia.org/wiki/Content-addressable_storage)