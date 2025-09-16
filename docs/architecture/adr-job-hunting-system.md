# Architecture Decision Records (ADRs)
**Job Hunting System Architecture Decisions**

## ADR-001: Browser Automation Technology Selection

**Status**: Accepted
**Date**: 2024-09-15
**Decision Makers**: System Architecture Team

### Context
The job hunting system requires reliable extraction of job posting data from various platforms (LinkedIn, Indeed, Glassdoor) that heavily use JavaScript and modern SPA frameworks. We need a browser automation solution that can:

- Handle dynamic content loading
- Execute JavaScript reliably
- Bypass basic anti-bot measures
- Capture accurate screenshots
- Support cross-browser testing
- Provide robust error handling

### Options Considered

1. **Playwright**
   - Pros: Cross-browser support, modern API, built-in waits, trace viewer
   - Cons: Newer ecosystem, slightly larger footprint

2. **Puppeteer**
   - Pros: Mature, Chrome DevTools Protocol, good performance
   - Cons: Chrome-only, manual error handling required

3. **Selenium**
   - Pros: Cross-browser, mature ecosystem, extensive documentation
   - Cons: Slower, WebDriver overhead, complex setup

4. **Cheerio (server-side parsing)**
   - Pros: Very fast, no browser overhead
   - Cons: No JavaScript execution, can't handle SPAs

### Decision
**Selected: Playwright**

### Rationale

1. **Accuracy Requirements**: Job boards use complex SPAs that require JavaScript execution
2. **Cross-Browser Testing**: Need to verify extraction works across different browsers
3. **Modern API**: Better waiting mechanisms and retry logic than Selenium
4. **Debugging Tools**: Trace viewer essential for troubleshooting failed extractions
5. **Network Interception**: Ability to monitor and modify requests for rate limiting

### Implementation Details
```typescript
const browserConfig = {
  headless: false,        // Enable for debugging and CAPTCHA handling
  slowMo: 100,           // Human-like interaction speed
  timeout: 30000,        // Handle slow-loading job boards
  retries: 3,            // Built-in retry mechanism
  trace: true            // Essential for debugging
}
```

### Consequences
- ✅ **Positive**: Higher extraction accuracy, better debugging, cross-browser validation
- ❌ **Negative**: Slightly higher resource usage than Puppeteer
- 🔄 **Neutral**: Newer ecosystem requires more careful dependency management

---

## ADR-002: PDF Resume Processing Strategy

**Status**: Accepted
**Date**: 2024-09-15
**Decision Makers**: Data Processing Team

### Context
Resume analysis requires processing diverse PDF formats:
- Text-based PDFs (standard)
- Scanned document PDFs (image-based)
- Complex layout PDFs (multi-column, tables, graphics)
- Corrupted or non-standard PDFs

No single technology handles all cases reliably.

### Options Considered

1. **Pure Text Extraction (pdf-parse)**
   - Pros: Fast, lightweight, good for standard PDFs
   - Cons: Fails on scanned documents, loses layout information

2. **OCR-Only Approach (Tesseract)**
   - Pros: Handles scanned documents, universal compatibility
   - Cons: Slower, may introduce errors, loses semantic structure

3. **Cloud Vision APIs (Google/AWS)**
   - Pros: High accuracy, handles complex layouts
   - Cons: Privacy concerns, cost, network dependency

4. **Hybrid Multi-Layer Approach**
   - Pros: Best accuracy across all document types
   - Cons: Complex pipeline, higher resource usage

### Decision
**Selected: Multi-Layer Hybrid Approach**

### Processing Pipeline
```typescript
interface PDFProcessingPipeline {
  layer1: 'pdf-parse'              // Fast text extraction
  layer2: 'pdf2pic + tesseract'    // OCR for scanned documents
  layer3: 'vision-models'          // Layout understanding
  fallback: 'apache-tika'          // Complex/corrupted documents
  validation: 'cross-reference'    // Compare results across layers
}
```

### Rationale

1. **Accuracy First**: System must handle all resume types accurately
2. **Fallback Strategy**: Multiple extraction methods provide resilience
3. **Performance Optimization**: Start with fastest method, escalate as needed
4. **Quality Validation**: Cross-reference results to detect extraction errors

### Implementation Strategy
```typescript
async processResume(pdfBuffer: Buffer): Promise<ResumeData> {
  const results = await Promise.allSettled([
    this.extractText(pdfBuffer),        // pdf-parse
    this.extractViaOCR(pdfBuffer),      // OCR pipeline
    this.extractViaVision(pdfBuffer)    // Vision models
  ])

  // Merge results with confidence scoring
  return this.mergeWithConfidence(results)
}
```

### Consequences
- ✅ **Positive**: Handles all resume types, high accuracy, resilient to edge cases
- ❌ **Negative**: Complex pipeline, higher resource usage, longer processing time
- 🔄 **Neutral**: Requires sophisticated result merging logic

---

## ADR-003: Vision Model Integration Strategy

**Status**: Accepted
**Date**: 2024-09-15
**Decision Makers**: AI/ML Team

### Context
Document analysis requires vision models for:
- Complex PDF layouts understanding
- Job posting screenshot analysis
- Logo/company identification
- Data extraction validation

Key considerations:
- Data privacy (resume content is sensitive)
- Cost optimization
- Accuracy requirements
- Integration complexity

### Options Considered

1. **Cloud-Only Approach (GPT-4V, Claude Vision)**
   - Pros: Highest accuracy, no local infrastructure
   - Cons: Privacy concerns, cost, network dependency

2. **Local-Only Approach (Ollama, LLaVA)**
   - Pros: Privacy protection, no external costs
   - Cons: Lower accuracy, requires GPU resources

3. **Hybrid Local-First Strategy**
   - Pros: Balance of privacy, cost, and accuracy
   - Cons: Complex routing logic, dual infrastructure

### Decision
**Selected: Hybrid Local-First Strategy**

### Implementation Architecture
```typescript
class VisionModelRouter {
  async analyzeDocument(image: Buffer, context: DocumentContext): Promise<Analysis> {
    // Classification to determine complexity
    const complexity = await this.assessComplexity(image)

    if (complexity.isSimple && context.sensitivityLevel === 'high') {
      // Use local model for simple, sensitive documents
      return await this.localModel.analyze(image)
    }

    if (complexity.isComplex) {
      // Use cloud model for complex analysis
      return await this.cloudModel.analyze(image)
    }

    // Try local first, fallback to cloud
    try {
      const localResult = await this.localModel.analyze(image)
      if (localResult.confidence > 0.8) return localResult
    } catch (error) {
      console.warn('Local model failed, using cloud fallback')
    }

    return await this.cloudModel.analyze(image)
  }
}
```

### Rationale

1. **Privacy Protection**: Keep sensitive resume data local when possible
2. **Cost Optimization**: Use free local models for simple cases
3. **Accuracy Maximization**: Route complex cases to best cloud models
4. **Resilience**: Fallback mechanisms prevent single points of failure

### Model Selection
- **Local**: Ollama with LLaVA 1.6 (13B parameters)
- **Cloud Primary**: Claude 3 Vision (better reasoning)
- **Cloud Secondary**: GPT-4 Vision (general purpose)
- **Specialized**: Google Vision API (OCR tasks)

### Consequences
- ✅ **Positive**: Privacy protection, cost optimization, high accuracy
- ❌ **Negative**: Complex routing logic, dual infrastructure requirements
- 🔄 **Neutral**: Requires careful monitoring of model performance and costs

---

## ADR-004: Data Validation and Quality Framework

**Status**: Accepted
**Date**: 2024-09-15
**Decision Makers**: Data Quality Team

### Context
The system must ensure extracted data accuracy through validation:
- Schema validation for data structure
- Semantic validation for business rules
- Quality scoring for extraction confidence
- Provenance tracking for audit trails

Current challenges:
- Job boards use inconsistent data formats
- Extraction errors can propagate through the system
- No standardized quality metrics
- Limited audit capabilities

### Options Considered

1. **Single Validation Layer (Zod only)**
   - Pros: Simple implementation, TypeScript integration
   - Cons: Limited semantic validation, no RDF support

2. **Traditional Schema Validation (JSON Schema)**
   - Pros: Standard format, good tooling
   - Cons: No semantic reasoning, limited expressiveness

3. **SHACL-Based Semantic Validation**
   - Pros: Rich constraint language, RDF integration
   - Cons: Complex setup, learning curve

4. **Multi-Layer Validation Stack**
   - Pros: Comprehensive validation, flexibility
   - Cons: Complex architecture, multiple validation engines

### Decision
**Selected: Multi-Layer Validation Stack**

### Validation Architecture
```typescript
interface ValidationStack {
  // Layer 1: Runtime type validation
  runtime: {
    engine: 'zod',
    purpose: 'TypeScript integration, basic type safety',
    performance: 'high'
  },

  // Layer 2: Semantic constraint validation
  semantic: {
    engine: 'shacl + rdf-validate-shacl',
    purpose: 'Business rules, data quality constraints',
    performance: 'medium'
  },

  // Layer 3: Cross-reference validation
  crossRef: {
    engine: 'custom-validators',
    purpose: 'Data consistency, duplicate detection',
    performance: 'low'
  },

  // Layer 4: Quality scoring
  quality: {
    engine: 'confidence-calculator',
    purpose: 'Extraction confidence, data completeness',
    performance: 'medium'
  }
}
```

### SHACL Constraint Examples
```turtle
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix job: <https://jobhunt.me/ontology#> .

job:JobPostingShape a sh:NodeShape ;
    sh:targetClass job:JobPosting ;
    sh:property [
        sh:path job:company ;
        sh:datatype xsd:string ;
        sh:minLength 1 ;
        sh:maxLength 200 ;
        sh:pattern "^[\\p{L}\\p{N}\\s\\&\\.\\'\\-]+$" ;
    ] ;
    sh:property [
        sh:path job:extractedAt ;
        sh:datatype xsd:dateTime ;
        sh:lessThan job:validatedAt ;
    ] ;
    sh:property [
        sh:path job:confidenceScore ;
        sh:datatype xsd:decimal ;
        sh:minInclusive 0.0 ;
        sh:maxInclusive 1.0 ;
    ] .
```

### Rationale

1. **Comprehensive Coverage**: Multiple validation layers catch different error types
2. **Semantic Richness**: SHACL enables complex business rule validation
3. **Performance Optimization**: Fast runtime validation with deeper semantic checks
4. **Audit Trail**: Complete validation history for compliance and debugging

### Implementation Flow
```typescript
async validateExtraction(data: ExtractedData): Promise<ValidationResult> {
  // Fast runtime validation first
  const runtimeResult = await this.zodValidator.validate(data)
  if (!runtimeResult.valid) return runtimeResult

  // Convert to RDF for semantic validation
  const rdfData = await this.convertToRDF(data)
  const shaclResult = await this.shaclValidator.validate(rdfData)

  // Calculate quality metrics
  const qualityScore = await this.calculateQuality(data, shaclResult)

  return {
    valid: shaclResult.conforms,
    confidence: qualityScore.confidence,
    issues: shaclResult.violations,
    metadata: { validatedAt: new Date(), validator: 'multi-layer-v1' }
  }
}
```

### Consequences
- ✅ **Positive**: Comprehensive validation, semantic reasoning, audit trail
- ❌ **Negative**: Complex architecture, multiple dependencies, performance overhead
- 🔄 **Neutral**: Requires careful performance tuning and monitoring

---

## ADR-005: Provenance Tracking and Audit Architecture

**Status**: Accepted
**Date**: 2024-09-15
**Decision Makers**: Compliance Team

### Context
Complete provenance tracking is required for:
- Data lineage and audit trails
- Quality assessment and debugging
- Compliance with data regulations
- Trust and transparency

Key requirements:
- Track every data transformation
- Link extracted data to original sources
- Record validation and quality metrics
- Support temporal queries

### Options Considered

1. **Simple Logging Approach**
   - Pros: Easy implementation, familiar tooling
   - Cons: Limited querying, no semantic relationships

2. **Database Audit Tables**
   - Pros: SQL familiarity, transaction support
   - Cons: Complex schema, limited provenance semantics

3. **PROV-O RDF Standard**
   - Pros: Standardized provenance model, semantic queries
   - Cons: RDF complexity, learning curve

4. **Git-Based Versioning**
   - Pros: Familiar model, diff capabilities
   - Cons: Not designed for data provenance

### Decision
**Selected: PROV-O RDF Standard with Git-Style Versioning**

### Provenance Model
```turtle
@prefix prov: <http://www.w3.org/ns/prov#> .
@prefix job: <https://jobhunt.me/ontology#> .

# Extraction Activity
job:extraction-20240915-001 a prov:Activity, job:DataExtraction ;
    prov:startedAtTime "2024-09-15T16:30:00Z"^^xsd:dateTime ;
    prov:endedAtTime "2024-09-15T16:31:30Z"^^xsd:dateTime ;
    prov:wasAssociatedWith job:playwright-agent ;
    prov:used job:linkedin-page-67890 ;
    job:extractionMethod "playwright-dom" ;
    job:confidenceScore 0.95 ;
    job:validationsPassed 12 ;
    job:validationsFailed 0 .

# Source Entity (Job Board Page)
job:linkedin-page-67890 a prov:Entity, job:WebPage ;
    job:url <https://linkedin.com/jobs/view/67890> ;
    job:capturedAt "2024-09-15T16:30:15Z"^^xsd:dateTime ;
    job:pageHash "sha256-abc123..." ;
    job:browserVersion "Chrome/118.0.0.0" ;
    prov:wasAttributedTo job:linkedin-platform .

# Generated Job Data
job:job-posting-67890 a prov:Entity, job:JobPosting ;
    prov:wasGeneratedBy job:extraction-20240915-001 ;
    prov:wasDerivedFrom job:linkedin-page-67890 ;
    job:company "Anthropic" ;
    job:role "Senior Software Engineer" ;
    job:dataQualityScore 0.92 ;
    job:validatedAt "2024-09-15T16:32:00Z"^^xsd:dateTime .

# Validation Activity
job:validation-20240915-001 a prov:Activity, job:SHACLValidation ;
    prov:used job:job-posting-67890 ;
    prov:used job:JobPostingShape ;
    job:validationResult job:CONFORMS ;
    job:violationCount 0 ;
    prov:wasAssociatedWith job:shacl-validator .
```

### Git-Style Data Versioning
```typescript
interface DataCommit {
  id: string              // Unique commit hash
  parentId?: string       // Previous version
  timestamp: Date         // Commit time
  author: string          // System/user responsible
  message: string         // Change description
  dataHash: string        // Content hash
  metadata: {
    extractionId: string
    validationScore: number
    changeType: 'create' | 'update' | 'delete'
  }
}

class ProvenanceTracker {
  async commitData(data: any, context: CommitContext): Promise<DataCommit> {
    const commit = {
      id: await this.generateCommitHash(data, context),
      parentId: context.previousVersion,
      timestamp: new Date(),
      author: context.agent || 'system',
      message: context.changeDescription,
      dataHash: await this.hashData(data),
      metadata: context.metadata
    }

    // Store in both RDF graph and commit log
    await Promise.all([
      this.storeRDFProvenance(commit, data),
      this.storeCommitLog(commit)
    ])

    return commit
  }
}
```

### Rationale

1. **Standards Compliance**: PROV-O is W3C standard for provenance
2. **Semantic Queries**: SPARQL enables complex provenance analysis
3. **Version Control**: Git-style model familiar to developers
4. **Audit Trail**: Complete lineage from source to final data

### Provenance Queries
```sparql
# Find all data extracted from a specific URL
SELECT ?data ?extractionTime ?confidence WHERE {
  ?extraction a job:DataExtraction ;
              prov:used ?source ;
              prov:generated ?data ;
              prov:startedAtTime ?extractionTime ;
              job:confidenceScore ?confidence .

  ?source job:url <https://linkedin.com/jobs/view/67890> .
}

# Find data quality issues over time
SELECT ?day (AVG(?score) as ?avgQuality) WHERE {
  ?data prov:wasGeneratedBy ?extraction ;
        job:dataQualityScore ?score .

  ?extraction prov:startedAtTime ?time .
  BIND(xsd:date(?time) as ?day)
}
GROUP BY ?day
ORDER BY ?day
```

### Consequences
- ✅ **Positive**: Complete audit trail, standards compliance, rich querying
- ❌ **Negative**: RDF complexity, storage overhead, query performance
- 🔄 **Neutral**: Requires RDF expertise and careful performance optimization

---

## ADR-006: Storage Architecture for Hybrid Data

**Status**: Accepted
**Date**: 2024-09-15
**Decision Makers**: Infrastructure Team

### Context
The system handles diverse data types requiring different storage strategies:
- Structured data (job postings, user profiles)
- Semi-structured data (resumes, application documents)
- Unstructured data (screenshots, PDFs)
- Semantic data (RDF graphs, ontologies)
- Temporal data (provenance, audit logs)

### Options Considered

1. **Single Database Approach (PostgreSQL)**
   - Pros: Simplified operations, ACID guarantees
   - Cons: Suboptimal for RDF/graph queries

2. **NoSQL Only (MongoDB)**
   - Pros: Flexible schema, good for documents
   - Cons: No ACID, limited relational capabilities

3. **Graph Database Only (Neo4j)**
   - Pros: Excellent for relationships, fast graph queries
   - Cons: Limited for transactional data

4. **Hybrid Multi-Store Architecture**
   - Pros: Optimal storage for each data type
   - Cons: Operational complexity, data consistency challenges

### Decision
**Selected: Hybrid Multi-Store Architecture**

### Storage Strategy
```typescript
interface StorageArchitecture {
  // Primary transactional data
  relational: {
    engine: 'postgresql-14+',
    data: ['users', 'applications', 'job_postings', 'analytics'],
    features: ['ACID', 'JSON columns', 'full-text search'],
    justification: 'Strong consistency for business transactions'
  },

  // Semantic data and provenance
  graph: {
    engine: 'apache-jena-fuseki',
    data: ['rdf_graphs', 'ontologies', 'provenance', 'validation_results'],
    features: ['SPARQL', 'reasoning', 'graph algorithms'],
    justification: 'Native RDF support and semantic queries'
  },

  // Caching and session data
  cache: {
    engine: 'redis-7+',
    data: ['sessions', 'rate_limits', 'extraction_cache', 'job_queue'],
    features: ['pub/sub', 'persistence', 'clustering'],
    justification: 'High-performance temporary data'
  },

  // Full-text search
  search: {
    engine: 'elasticsearch-8+',
    data: ['job_descriptions', 'resume_content', 'company_profiles'],
    features: ['NLP analysis', 'similarity search', 'faceted search'],
    justification: 'Advanced text search and matching'
  },

  // File storage
  files: {
    engine: 's3-compatible',
    data: ['screenshots', 'pdfs', 'generated_documents', 'backups'],
    features: ['versioning', 'encryption', 'CDN integration'],
    justification: 'Scalable file storage with lifecycle management'
  }
}
```

### Data Distribution Logic
```typescript
class DataRouter {
  async storeJobPosting(jobData: JobPosting): Promise<void> {
    const jobId = jobData.id

    // Store structured data in PostgreSQL
    await this.postgresql.jobs.create(jobData)

    // Store RDF representation for semantic queries
    const rdfData = await this.convertToRDF(jobData)
    await this.jena.store(rdfData, `job:${jobId}`)

    // Index for search
    await this.elasticsearch.index('jobs', {
      id: jobId,
      title: jobData.title,
      description: jobData.description,
      company: jobData.company,
      requirements: jobData.requirements
    })

    // Cache frequently accessed data
    await this.redis.setex(`job:${jobId}`, 3600, JSON.stringify(jobData))
  }
}
```

### Consistency Strategy
```typescript
interface ConsistencyModel {
  // Strong consistency for critical operations
  transactions: {
    scope: ['user_applications', 'job_applications'],
    mechanism: 'postgresql-transactions',
    isolation: 'READ_COMMITTED'
  },

  // Eventual consistency for derived data
  replication: {
    scope: ['search_indexes', 'cache_updates', 'analytics'],
    mechanism: 'event-driven-sync',
    maxDelay: '5_seconds'
  },

  // Manual reconciliation for complex cases
  reconciliation: {
    scope: ['cross_store_relationships'],
    mechanism: 'periodic_sync_jobs',
    frequency: 'hourly'
  }
}
```

### Backup and Recovery
```typescript
interface BackupStrategy {
  postgresql: {
    method: 'continuous_archiving',
    frequency: 'real_time',
    retention: '30_days'
  },

  jena: {
    method: 'rdf_dumps',
    frequency: 'daily',
    retention: '90_days'
  },

  elasticsearch: {
    method: 'snapshot_repository',
    frequency: 'daily',
    retention: '14_days'
  },

  redis: {
    method: 'rdb_aof',
    frequency: 'hourly',
    retention: '7_days'
  },

  s3: {
    method: 'cross_region_replication',
    frequency: 'real_time',
    retention: '1_year'
  }
}
```

### Rationale

1. **Optimal Performance**: Each store optimized for its data type
2. **Scalability**: Independent scaling of different data stores
3. **Flexibility**: Can evolve each store independently
4. **Query Optimization**: Native query languages (SQL, SPARQL, KQL)

### Migration Strategy
```typescript
// Phase 1: Start with PostgreSQL + Redis
const phase1 = ['postgresql', 'redis']

// Phase 2: Add semantic layer
const phase2 = [...phase1, 'apache-jena']

// Phase 3: Add search capabilities
const phase3 = [...phase2, 'elasticsearch']

// Phase 4: Scale file storage
const phase4 = [...phase3, 's3-compatible']
```

### Consequences
- ✅ **Positive**: Optimal performance, scalability, flexibility
- ❌ **Negative**: Operational complexity, consistency challenges, multiple technologies
- 🔄 **Neutral**: Requires sophisticated orchestration and monitoring

---

## Summary of Architecture Decisions

| Decision | Technology | Rationale | Trade-offs |
|----------|------------|-----------|------------|
| **Browser Automation** | Playwright | Cross-browser, modern API, debugging tools | Slightly higher resource usage |
| **PDF Processing** | Multi-layer hybrid | Handle all document types accurately | Complex pipeline |
| **Vision Models** | Local-first + cloud fallback | Privacy + accuracy balance | Complex routing logic |
| **Data Validation** | Multi-layer (Zod + SHACL) | Comprehensive validation coverage | Performance overhead |
| **Provenance** | PROV-O + Git-style versioning | Standards compliance + familiarity | RDF complexity |
| **Storage** | Hybrid multi-store | Optimal for each data type | Operational complexity |

These decisions prioritize **accuracy and reliability** over simplicity, ensuring the job hunting system extracts and processes real data correctly while maintaining complete audit trails and semantic understanding.