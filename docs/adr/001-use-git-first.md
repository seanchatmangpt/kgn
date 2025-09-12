# ADR-001: Use Git-First Approach

## Status

Accepted

## Context

KGEN requires a version control strategy that supports:
- Deterministic artifact generation with provenance tracking
- Distributed collaboration on knowledge graphs and templates
- Immutable audit trails for compliance and governance
- Content-addressed storage for reproducible builds

## Decision

We adopt a git-first approach where:

1. **All RDF data is version controlled** - Knowledge graphs, SHACL shapes, and ontologies are stored as Turtle (.ttl) files in git
2. **Templates are git-tracked** - Nunjucks templates with frontmatter are versioned alongside data
3. **Generated artifacts include git provenance** - Every generated file includes git commit hash, timestamp, and author
4. **Content-addressed storage uses git objects** - Leverage git's SHA-1 content addressing for cache keys
5. **Drift detection via git diff** - Compare generated artifacts against git-tracked expectations

## Rationale

### Benefits
- **Provenance by default**: Git provides built-in authorship, timestamps, and change history
- **Distributed by design**: Teams can work on knowledge graphs using standard git workflows
- **Immutable history**: Git's content addressing ensures reproducible builds from any commit
- **Tool ecosystem**: Leverages existing git tooling for diffs, merges, and CI/CD integration
- **Auditable**: Complete audit trail for compliance requirements (HIPAA, SOX, etc.)

### Alternatives Considered

1. **Database-first approach**: Would require additional tooling for versioning and distribution
2. **File system only**: No built-in versioning or collaboration support  
3. **Specialized RDF stores**: Complex deployment and limited tool ecosystem

## Consequences

### Positive
- Familiar developer workflow using git commands
- Built-in backup and distribution via git remotes
- Automatic provenance tracking without additional infrastructure
- Simple deployment - just clone the repository
- Integration with existing CI/CD pipelines

### Negative  
- Large binary files (PDFs, images) not ideal for git
- Git repository size growth with generated artifacts
- Learning curve for non-developers working with RDF in text files

## Implementation

### Repository Structure
```
project/
├── rdf/                    # RDF data and ontologies (.ttl files)
├── templates/              # Nunjucks templates (.njk files)  
├── generated/              # Generated artifacts (gitignored)
└── .kgen/                  # KGEN configuration and cache
    ├── provenance/         # Provenance records (.attest.json)
    └── cache/              # Content-addressed cache
```

### Provenance Integration
Every generated artifact includes:
```yaml
---
generated_by: kgen v1.0.0
git_commit: abc123def456
git_author: user@example.com
git_timestamp: 2024-01-15T10:30:00Z
source_files:
  - rdf/project.ttl
  - templates/charter.njk
---
```

### Content-Addressed Caching
Cache keys derived from git object hashes:
- Input data hash: `git hash-object rdf/project.ttl`
- Template hash: `git hash-object templates/charter.njk`  
- Combined key: `SHA1(data_hash + template_hash + config_hash)`

## Compliance

This decision supports:
- **HIPAA**: Immutable audit trails with digital signatures
- **SOX**: Complete change tracking and approval workflows
- **GDPR**: Data lineage and processing provenance
- **21 CFR Part 11**: Electronic signature and record integrity