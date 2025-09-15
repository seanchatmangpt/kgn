# Mini-Engine Features Documentation

## Overview
The Mini-Engine is a deterministic RDF-based financial report generator that transforms CSV transaction data into professional consolidated financial reports through a semantic pipeline.

## Core Features

### 1. CSV to RDF Pipeline
- **Automatic Triple Generation**: Converts CSV rows into semantic RDF triples
- **Multi-Entity Support**: Handles multiple legal entities in a single dataset
- **Multi-Currency Processing**: Supports USD and EUR with automatic FX conversion
- **Intercompany Tracking**: Identifies and tracks intercompany transactions for elimination

### 2. Semantic Data Validation
- **SHACL Shape Validation**: Ensures data conforms to defined shapes before processing
- **Ontology-Driven**: Uses OWL ontologies to define financial concepts and relationships
- **Type Safety**: Validates transaction types, account types, and data integrity
- **Constraint Checking**: Enforces business rules (e.g., debt covenants)

### 3. SPARQL Aggregation Engine
- **Complex Financial Calculations**:
  - Revenue consolidation with intercompany eliminations
  - COGS consolidation with elimination adjustments
  - EBITDA calculation with proper add-backs
  - Multi-currency aggregation with FX conversion
- **Time-Based Analysis**: Extracts reporting periods from transaction dates
- **Dynamic Grouping**: Groups by entity, account type, and time period

### 4. Template-Driven Reporting
- **Nunjucks Templating**: Powerful template engine with filters and logic
- **Frontmatter Configuration**: All settings in YAML frontmatter
- **Multiple Output Formats**: Console, file, or programmatic string
- **Professional Formatting**: Clean financial statement presentation

### 5. CLI Integration
- **Single Command Execution**: `mini-engine <template.md>`
- **Zero Configuration**: Everything specified in template frontmatter
- **Citty-Powered**: Modern CLI framework with clean interface
- **Flexible Output**: Stdout by default, file output optional

## Data Flow Architecture

```
CSV Data → RDF Triples → SHACL Validation → SPARQL Aggregation → Template Rendering → Report
```

### Step 1: CSV Input
```csv
date,entity,account,description,amount,currency,intercompany
2025-10-01,ParentCo,SalesRevenue,October sales,425000,USD,false
2025-10-15,SubsidiaryA,IntercoRevenue,Services to Parent,50000,USD,true
```

### Step 2: RDF Triple Generation
```turtle
:transaction-1 a :Transaction ;
    :date "2025-10-01"^^xsd:date ;
    :entity :ParentCo ;
    :account :SalesRevenue ;
    :amount 425000 ;
    :currency "USD" ;
    :intercompany false .
```

### Step 3: SHACL Validation
```turtle
:TransactionShape a sh:NodeShape ;
    sh:targetClass :Transaction ;
    sh:property [
        sh:path :amount ;
        sh:datatype xsd:decimal ;
        sh:minInclusive 0
    ] .
```

### Step 4: SPARQL Aggregation
```sparql
SELECT
  (MIN(?date) AS ?periodStart)
  (MAX(?date) AS ?periodEnd)
  (SUM(?revenue) AS ?grossExternalRevenue)
  (SUM(?intercoRev) AS ?intercoRevenueUSD)
  (?grossExternalRevenue - ?intercoRevenueUSD AS ?consolidatedRevenue)
WHERE {
  ?tx a :Transaction ;
      :date ?date ;
      :amount ?amount .
  # Complex aggregation logic...
}
```

### Step 5: Template Rendering
```markdown
---
dataPath: ../data/transactions.csv
outputPath: ../output/report.md
---

# Financial Report

**Revenue:** ${{ row.consolidatedRevenue | round | int }}
**EBITDA:** ${{ row.ebitda | round | int }}
```

## Key Capabilities

### Financial Intelligence
- **Consolidation Logic**: Automatic elimination of intercompany transactions
- **EBITDA Calculation**: Proper add-backs for interest, tax, D&A
- **Margin Analysis**: Automatic calculation of gross, operating, and EBITDA margins
- **Covenant Monitoring**: Checks debt covenants (EBITDA thresholds)
- **FX Conversion**: Handles multi-currency with configurable rates

### Data Processing
- **48 Transaction Demo**: Handles realistic quarter of financial data
- **4 Entity Consolidation**: ParentCo + 3 subsidiaries (US & EU)
- **8 Account Types**: Revenue, COGS, OPEX, Interest, Tax, D&A
- **2 Currencies**: USD primary, EUR converted at 1.10 rate
- **Intercompany Eliminations**: Automatic detection and removal

### Report Generation
- **Executive Summary**: Key metrics at a glance
- **Income Statement**: Full P&L with consolidation adjustments
- **EBITDA Bridge**: Reconciliation from net income to EBITDA
- **KPI Dashboard**: Margins, coverage ratios, covenant status
- **Multiple Templates**: Simple, detailed, custom formats

## Configuration Options

### Template Frontmatter
```yaml
apiVersion: kgen.frontmatter/v1
kind: StaticPack
id: com.globalwidgets.report
version: "1.0.0"
description: "Q4 2025 Consolidated Report"

# Required
dataPath: ../data/transactions.csv      # CSV data source

# Optional (with defaults)
ontologyPath: ../assets/ontology.ttl    # Financial ontology
shapesPath: ../assets/shapes.ttl        # SHACL validation shapes
queryPath: ../assets/query.sparql       # SPARQL aggregation query
outputPath: ../output/report.md         # Output file (stdout if omitted)
baseIRI: https://kgen.dev/              # RDF namespace
```

## Usage Examples

### Basic Usage
```bash
# Run with template (outputs to stdout)
node src/mini-cli.js assets/template.md

# Run with output file (specified in frontmatter)
node src/mini-cli.js assets/template-with-output.md
```

### Programmatic Usage
```javascript
import { renderReport } from './mini-engine-csv.js';

const report = await renderReport({
  templateMd,
  dataTtls: [ontologyTtl],
  csvPaths: [csvPath],
  shapesTtl,
  sparql,
  baseIRI: 'https://kgen.dev/'
});
```

### Multiple Output Targets
```javascript
// Console output
console.log(report);

// File output
await writeFile('report.md', report);

// API response
res.json({ report });

// Email attachment
await sendEmail({ attachment: report });
```

## Advanced Features

### Custom Aggregations
Create custom SPARQL queries for specialized reporting:
- Segment analysis
- Product line profitability
- Geographic breakdowns
- Time series comparisons

### Template Customization
- **Nunjucks Filters**: round, int, format, custom filters
- **Conditional Logic**: if/else blocks for dynamic content
- **Loops**: Iterate over multiple periods or entities
- **Includes**: Reusable template components

### Extensibility
- **Custom CSV Mappings**: Add new transaction types
- **Additional Currencies**: Extend FX conversion logic
- **New Calculations**: Add financial metrics via SPARQL
- **Report Formats**: Create HTML, PDF, Excel outputs

## Performance Characteristics

### Scalability
- **Deterministic**: Same input always produces same output
- **Efficient**: N3.js store with in-memory processing
- **Streaming**: Can handle large CSV files
- **Parallel**: Multiple reports can run concurrently

### Validation
- **Pre-Processing**: SHACL validation before aggregation
- **Type Safety**: RDF typing ensures data integrity
- **Error Handling**: Clear error messages for debugging
- **Audit Trail**: Full RDF graph available for inspection

## Integration Points

### Input Sources
- **CSV Files**: Primary data source
- **RDF/Turtle**: Direct ontology and data input
- **Future**: Database connectors, API feeds

### Output Targets
- **Markdown**: Human-readable reports
- **JSON**: Structured data for APIs
- **Future**: HTML, PDF, Excel

### CI/CD Integration
```yaml
# GitHub Action example
- name: Generate Financial Report
  run: |
    npm install
    node src/mini-cli.js reports/quarterly.md

- name: Upload Report
  uses: actions/upload-artifact@v3
  with:
    name: financial-report
    path: output/report.md
```

## Security & Compliance

### Data Protection
- **No Hardcoded Secrets**: All config in frontmatter
- **Local Processing**: No external API calls
- **Deterministic**: Reproducible for audit

### Financial Compliance
- **GAAP Principles**: Proper consolidation and elimination
- **Covenant Monitoring**: Automatic debt covenant checks
- **Audit Trail**: Complete RDF graph for verification

## Future Enhancements

### Planned Features
1. **Multi-Period Comparison**: YoY, QoQ analysis
2. **Variance Analysis**: Budget vs actual
3. **Cash Flow Statement**: Operating, investing, financing
4. **Balance Sheet**: Assets, liabilities, equity
5. **Segment Reporting**: Business unit analysis

### Technical Roadmap
1. **GraphQL API**: Query interface for reports
2. **Real-time Updates**: WebSocket streaming
3. **Distributed Processing**: Multi-node aggregation
4. **ML Predictions**: Forecast integration
5. **Blockchain Attestation**: Cryptographic report signing

## Conclusion

The Mini-Engine provides a robust, semantic approach to financial reporting that combines:
- **Simplicity**: One command, one template
- **Power**: Full RDF/SPARQL capabilities
- **Flexibility**: Customizable at every layer
- **Reliability**: Deterministic and validated

Perfect for organizations needing automated, accurate, and auditable financial consolidation and reporting.