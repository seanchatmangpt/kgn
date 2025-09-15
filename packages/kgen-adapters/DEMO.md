# KGEN Mini-Engine Demo

This demo showcases the KGEN pipeline for YCombinator, demonstrating how knowledge graphs can automatically generate validated business reports.

## Quick Start

```bash
# From the kgen-adapters package directory
node src/demo.js
```

## What This Demo Shows

🧠 **Knowledge Graph Pipeline:**
1. **Template** (`assets/template.md`) - Nunjucks template with YAML frontmatter
2. **Ontology** (`assets/ontology.ttl`) - Business domain model
3. **Facts** (`assets/facts.ttl`) - Real financial data
4. **Validation** (`assets/shapes.ttl`) - SHACL shapes ensure data quality
5. **Query** (`assets/query.sparql`) - SPARQL extracts insights
6. **Report** - Automatically generated consolidated financial report

## Key Features Demonstrated

✅ **Data Validation** - SHACL ensures data quality before processing
✅ **Semantic Querying** - SPARQL extracts structured insights
✅ **Template Rendering** - Nunjucks generates formatted reports
✅ **Error Handling** - Graceful failure with helpful diagnostics
✅ **Deterministic Output** - Same inputs always produce same results

## Sample Output

The demo generates a consolidated financial report showing:
- Individual entity performance (US, EU, APAC)
- Aggregated metrics (total revenue, expenses, profit)
- Calculated insights (profit margins)
- Professional formatting

## Architecture Highlights

- **Mini-Engine** (`src/mini-engine.mjs`) - Core KGEN pipeline
- **Production Ready** - Real RDF processing with N3, Comunica, SHACL
- **Modular Design** - Each component can be used independently
- **Standards Based** - Uses W3C standards (RDF, SPARQL, SHACL)

## For YCombinator

This demonstrates KGEN's core value proposition:
- **Automated Report Generation** from structured data
- **Quality Assurance** through semantic validation
- **Scalable Architecture** for enterprise use
- **Standards Compliance** for interoperability

Perfect for financial reporting, compliance documentation, and automated business intelligence.