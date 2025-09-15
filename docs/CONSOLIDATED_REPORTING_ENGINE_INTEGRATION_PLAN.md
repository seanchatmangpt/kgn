# Consolidated Reporting Engine Integration Analysis
## Replacing Hardcoded Test with Real KGEN Engine

---

## 🔍 CURRENT HARDCODED IMPLEMENTATION

### Sequence Diagram: Current Test Flow (FAKE)

```mermaid
sequenceDiagram
    participant Test as Test Runner
    participant CSV as CSV File
    participant Custom as Custom Functions
    participant FS as File System

    Test->>CSV: Read ledgers-q4.csv
    CSV-->>Test: Raw CSV data

    Test->>Custom: convertCSVtoConsolidatedRDF()
    Note over Custom: HARDCODED: Manual string<br/>concatenation to create TTL
    Custom-->>Test: Fake RDF (string concat)

    Test->>FS: Write consolidated-graph.ttl

    Test->>Custom: calculateConsolidatedFinancials()
    Note over Custom: HARDCODED: Regex parsing<br/>Manual calculation logic
    Custom-->>Test: Hardcoded financials object

    Test->>Custom: renderConsolidatedReport()
    Note over Custom: HARDCODED: String template<br/>No real template engine
    Custom-->>Test: Markdown string

    Test->>FS: Write report.md

    Test->>Test: Re-run for determinism
    Note over Test: Just re-runs same<br/>hardcoded functions
```

### Identified Fake Implementations:

1. **convertCSVtoConsolidatedRDF()** - Lines 21-63
   - ❌ FAKE: Manual string concatenation
   - ❌ No validation against ontology
   - ❌ No SHACL validation
   - ❌ No proper RDF parsing/serialization

2. **calculateConsolidatedFinancials()** - Lines 66-157
   - ❌ FAKE: Regex-based RDF "parsing"
   - ❌ Hardcoded FX rate (1.10)
   - ❌ Manual arithmetic operations
   - ❌ No SPARQL query execution
   - ❌ No rule engine processing

3. **renderConsolidatedReport()** - Lines 159-208
   - ❌ FAKE: String template literals
   - ❌ No Nunjucks template engine
   - ❌ No template validation
   - ❌ No deterministic rendering

---

## 🎯 REAL ENGINE INTEGRATION

### Sequence Diagram: Actual KGEN Engine Flow

```mermaid
sequenceDiagram
    participant CLI as KGEN CLI
    participant Engine as createEngine()
    participant Ports as Ports & Adapters
    participant CAS as CAS Storage
    participant RDF as RDF Adapter
    participant SPARQL as SPARQL Engine
    participant Template as Template Engine
    participant Hash as Hash Adapter

    CLI->>Engine: Initialize with ports & context
    Engine->>Ports: Create adapter suite

    CLI->>Ports: Read CSV via ingestion adapter
    Ports->>RDF: Parse & validate CSV
    RDF->>RDF: Validate against ontology
    RDF->>RDF: Apply SHACL shapes
    RDF-->>Ports: Valid RDF graph

    Ports->>CAS: Store RDF content
    CAS->>Hash: Generate blake3-256 hash
    Hash-->>CAS: Content hash
    CAS-->>Ports: Content URI

    CLI->>Engine: loadContract(frontmatter)
    Note over Engine: Frontmatter with<br/>blake3-256 URIs
    Engine->>Ports: Resolve content URIs
    Ports->>CAS: Retrieve by hash
    CAS-->>Ports: RDF content

    Engine->>Engine: buildContext()
    Engine->>RDF: Parse Turtle
    RDF-->>Engine: RDF Store

    Engine->>SPARQL: Run consolidation query
    Note over SPARQL: consolidated-financials.rq
    SPARQL->>RDF: Execute on store
    RDF-->>SPARQL: Query results
    SPARQL-->>Engine: Financial data

    Engine->>Template: render(template, context)
    Template->>Template: Load Nunjucks template
    Template->>Template: Apply deterministic rendering
    Template-->>Engine: Rendered report

    Engine->>Engine: Generate proof
    Engine->>Hash: Hash all outputs
    Hash-->>Engine: Merkle root

    CLI->>CAS: Store outputs
    CLI->>CLI: Write files & attestations
```

---

## 🔄 DETAILED COMPONENT FLOWS

### 1. CSV Ingestion Flow (Currently FAKE)

```mermaid
sequenceDiagram
    participant Ingest as Ingestion Command
    participant Adapter as CSV Adapter
    participant RDF as RDF Processor
    participant Ontology as Ontology
    participant SHACL as SHACL Validator

    Ingest->>Adapter: Parse CSV
    Adapter->>Adapter: Map columns to predicates
    Adapter->>RDF: Create RDF triples

    RDF->>Ontology: Load global-finance-canon.ttl
    Ontology-->>RDF: Finance ontology

    RDF->>RDF: Validate triple types
    RDF->>SHACL: Validate against shapes
    SHACL-->>RDF: Validation report

    alt Validation passes
        RDF-->>Ingest: Valid RDF graph
    else Validation fails
        RDF-->>Ingest: Error with violations
    end
```

**Current Test:** Just concatenates strings, no validation

### 2. Consolidation Processing Flow (Currently FAKE)

```mermaid
sequenceDiagram
    participant Engine as KGEN Engine
    participant Store as RDF Store
    participant SPARQL as SPARQL Processor
    participant Rules as N3 Rules Engine
    participant FX as FX Rate Service

    Engine->>Store: Load consolidated RDF
    Engine->>SPARQL: Load consolidated-financials.rq

    SPARQL->>Store: Query transactions
    Store-->>SPARQL: Transaction data

    SPARQL->>FX: Get EUR/USD rate
    Note over FX: Should fetch from<br/>configured source
    FX-->>SPARQL: Current FX rate

    SPARQL->>SPARQL: Apply consolidation rules
    Note over SPARQL: GROUP BY entity<br/>SUM amounts<br/>Convert currencies

    SPARQL->>Rules: Apply elimination rules
    Rules->>Rules: Identify intercompany
    Rules->>Rules: Calculate eliminations
    Rules-->>SPARQL: Adjusted amounts

    SPARQL-->>Engine: Consolidated financials
```

**Current Test:** Manual regex parsing and hardcoded calculations

### 3. Template Rendering Flow (Currently FAKE)

```mermaid
sequenceDiagram
    participant Engine as Engine
    participant TPL as Template Port
    participant Nunjucks as Nunjucks
    participant Canon as Canonicalizer
    participant Hash as Hash Port

    Engine->>TPL: render(template, context)
    TPL->>Nunjucks: Load template file

    TPL->>Canon: Canonicalize context
    Canon->>Canon: Sort keys
    Canon->>Canon: Normalize values
    Canon-->>TPL: Canonical JSON

    TPL->>Nunjucks: Render with context
    Note over Nunjucks: Deterministic rendering<br/>Fixed timestamps<br/>Stable iteration

    Nunjucks-->>TPL: Rendered content

    TPL->>Hash: Hash output
    Hash-->>TPL: Content hash

    TPL-->>Engine: Rendered + hash
```

**Current Test:** String template literals with no engine

---

## 📊 FUNCTION MAPPING TO ENGINE CAPABILITIES

| Test Function | Engine Component | Required Adapters | Status |
|--------------|------------------|-------------------|---------|
| `convertCSVtoConsolidatedRDF()` | Ingestion Pipeline | CSV Adapter, RDF Adapter, SHACL Validator | ❌ Needs implementation |
| `calculateConsolidatedFinancials()` | SPARQL Query Engine | RDF Store, SPARQL Processor, Rules Engine | ❌ Needs query execution |
| FX Rate (hardcoded 1.10) | Configuration/External Service | FX Rate Adapter | ❌ Needs external source |
| Intercompany elimination | N3 Rules Engine | Rule Processor, RDF Reasoner | ❌ Needs rule definitions |
| `renderConsolidatedReport()` | Template Engine | Nunjucks Adapter, Canonicalizer | ⚠️ Partially exists |
| Hash generation | Hash Adapter | Blake3 implementation | ✅ Exists |
| Determinism check | Engine proof generation | All adapters | ⚠️ Partially exists |

---

## 🚨 CRITICAL GAPS TO ADDRESS

### 1. **CSV Ingestion Adapter**
- Need proper CSV to RDF mapping
- Column-to-predicate configuration
- Multi-entity handling
- Currency field processing

### 2. **SPARQL Query Execution**
- Need working SPARQL engine in RDF adapter
- Complex aggregation queries
- GROUP BY support
- Mathematical operations

### 3. **Financial Rules Engine**
- Intercompany elimination rules
- Consolidation logic
- Multi-currency conversion
- EBITDA calculation rules

### 4. **FX Rate Integration**
- External rate source configuration
- Rate caching mechanism
- Historical rate support
- Fallback mechanisms

### 5. **Template Context Building**
- Financial data structuring
- Markdown table generation
- Number formatting (cents to dollars)
- Conditional rendering (covenant check)

---

## 🔧 IMPLEMENTATION SEQUENCE

### Phase 1: Foundation (Required First)
```mermaid
graph TD
    A[Fix URI Resolver CAS Issue] --> B[Complete Engine Integration]
    B --> C[CSV Ingestion Adapter]
    C --> D[RDF Store with SPARQL]
```

### Phase 2: Core Processing
```mermaid
graph TD
    E[SPARQL Query Engine] --> F[Consolidation Query]
    F --> G[Rules Engine Integration]
    G --> H[FX Rate Service]
```

### Phase 3: Output Generation
```mermaid
graph TD
    I[Template Context Builder] --> J[Nunjucks Integration]
    J --> K[Deterministic Rendering]
    K --> L[Proof Generation]
```

---

## ✅ VERIFICATION CHECKLIST

To confirm real engine usage vs fake:

1. **RDF Generation**
   - [ ] Uses actual RDF adapter with N3.js
   - [ ] Validates against ontology
   - [ ] Passes SHACL validation
   - [ ] Stores in CAS with blake3-256

2. **Query Processing**
   - [ ] Executes actual SPARQL queries
   - [ ] Uses RDF store (not regex)
   - [ ] Applies rules engine
   - [ ] No hardcoded calculations

3. **Template Rendering**
   - [ ] Uses Nunjucks adapter
   - [ ] Canonicalizes context
   - [ ] Generates deterministic output
   - [ ] Creates cryptographic proofs

4. **Data Flow**
   - [ ] All data flows through ports
   - [ ] No direct file manipulation
   - [ ] Content-addressed storage
   - [ ] Proper error handling

---

## 🎯 SUMMARY

**Current State:** The test uses 100% hardcoded/fake implementations:
- String concatenation instead of RDF processing
- Regex parsing instead of SPARQL
- Template literals instead of template engine
- Manual calculations instead of rule engine

**Required for Real Engine:**
1. Complete the URI resolver CAS integration (90% done)
2. Implement CSV ingestion adapter
3. Add SPARQL query execution to RDF adapter
4. Create financial consolidation rules
5. Integrate FX rate service
6. Complete template context building

**Estimated Effort:**
- 40-60 hours to replace all fake implementations
- Must complete CLI-engine integration first (1 hour remaining)
- Then systematic replacement of each component

The test serves as a good specification of required behavior but contains no actual engine usage.