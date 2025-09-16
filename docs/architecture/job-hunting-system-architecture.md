# Job Hunting System Architecture
**Robust Data Extraction & Provenance Tracking System**

## Executive Summary

This document outlines the architecture for a robust job hunting system that prioritizes data accuracy, complete provenance tracking, and real information extraction over speed. The system integrates with the KGEN ecosystem to provide semantic data modeling, validation, and comprehensive tracking capabilities.

## Architecture Overview

### Core Principles
1. **Accuracy over Speed**: No fake data, only real extracted information
2. **Complete Provenance**: Every piece of data must be traceable to its source
3. **SHACL Validation**: All data validated against semantic constraints before storage
4. **Real Browser Automation**: Proper JavaScript execution and interaction
5. **Vision Model Integration**: Accurate image preprocessing and analysis
6. **PDF Intelligence**: Real document parsing with content extraction

### System Context (C4 Level 1)

```
┌─────────────────────────────────────────────────────────────────┐
│                    Job Hunting System                          │
├─────────────────────────────────────────────────────────────────┤
│  External Systems:                                              │
│  • LinkedIn/Indeed/Glassdoor (Job Boards)                      │
│  • Vision APIs (Claude/GPT-4V/Local Models)                    │
│  • PDF Processing Services                                      │
│  • Email/Calendar Systems                                       │
│  • ATS Systems                                                  │
│                                                                 │
│  Users:                                                         │
│  • Job Seekers                                                  │
│  • Career Coaches                                               │
│  • HR Analytics Teams                                           │
└─────────────────────────────────────────────────────────────────┘
```

## Container Architecture (C4 Level 2)

### Core Containers

#### 1. Data Extraction Engine
**Technology**: Node.js + Puppeteer/Playwright
**Purpose**: Real browser automation and data extraction

```typescript
interface ExtractionEngine {
  extractJobData(url: string): Promise<JobPosting>
  extractResumeData(pdf: Buffer): Promise<ResumeData>
  captureJobScreenshot(url: string): Promise<ScreenshotData>
  validateExtractionQuality(data: any): Promise<QualityScore>
}
```

#### 2. Vision Processing Service
**Technology**: Python + OpenCV + Vision APIs
**Purpose**: Image preprocessing and intelligent document analysis

```typescript
interface VisionService {
  preprocessImage(image: Buffer): Promise<ProcessedImage>
  extractJobDetails(screenshot: ProcessedImage): Promise<JobDetails>
  parseDocumentStructure(pdf: ProcessedImage[]): Promise<DocumentStructure>
  validateExtraction(original: Buffer, extracted: any): Promise<ConfidenceScore>
}
```

#### 3. Semantic Validation Engine
**Technology**: KGEN Core + SHACL + N3.js
**Purpose**: Data validation and semantic modeling

```typescript
interface ValidationEngine {
  validateJobPosting(data: JobPosting): Promise<ValidationResult>
  validateResume(data: ResumeData): Promise<ValidationResult>
  enforceDataQuality(rdf: string): Promise<QualityReport>
  generateProvenance(extraction: ExtractionEvent): Promise<ProvenanceGraph>
}
```

#### 4. Provenance Tracking System
**Technology**: RDF + PROV-O + Git-based versioning
**Purpose**: Complete audit trail and data lineage

```typescript
interface ProvenanceTracker {
  trackExtractionEvent(event: ExtractionEvent): Promise<void>
  linkDataSources(sources: DataSource[]): Promise<ProvenanceChain>
  auditDataQuality(dataId: string): Promise<QualityAudit>
  generateReport(timeRange: TimeRange): Promise<ProvenanceReport>
}
```

## Component Architecture (C4 Level 3)

### Data Extraction Engine Components

#### Browser Automation Module
```typescript
class BrowserAutomation {
  private browser: Browser
  private page: Page

  async navigateToJob(url: string): Promise<void>
  async waitForJobContent(): Promise<void>
  async extractJobData(): Promise<RawJobData>
  async captureScreenshot(): Promise<Buffer>
  async interactWithElements(): Promise<InteractionResult>
}
```

#### Data Extraction Pipeline
```typescript
class ExtractionPipeline {
  async extractWithRetry(url: string): Promise<JobData>
  async validateExtraction(data: JobData): Promise<boolean>
  async enrichWithMetadata(data: JobData): Promise<EnrichedJobData>
  async calculateConfidence(data: JobData): Promise<number>
}
```

### Vision Processing Components

#### Image Preprocessing
```typescript
class ImagePreprocessor {
  async enhanceScreenshot(image: Buffer): Promise<Buffer>
  async detectJobCards(image: Buffer): Promise<Rectangle[]>
  async extractTextRegions(image: Buffer): Promise<TextRegion[]>
  async optimizeForOCR(image: Buffer): Promise<Buffer>
}
```

#### Vision Model Interface
```typescript
class VisionModelInterface {
  async analyzeJobPosting(image: Buffer): Promise<JobAnalysis>
  async extractStructuredData(image: Buffer): Promise<StructuredData>
  async validateExtraction(original: Buffer, extracted: any): Promise<boolean>
  async generateConfidenceScore(extraction: any): Promise<number>
}
```

## Data Flow Architecture

### Primary Data Flows

#### 1. Job Extraction Flow
```mermaid
graph TD
    A[Job URL] --> B[Browser Automation]
    B --> C[Page Load & Wait]
    C --> D[DOM Extraction]
    C --> E[Screenshot Capture]
    D --> F[Structure Analysis]
    E --> G[Vision Processing]
    F --> H[Data Merge]
    G --> H
    H --> I[SHACL Validation]
    I --> J[Provenance Tracking]
    J --> K[RDF Storage]
```

#### 2. Resume Analysis Flow
```mermaid
graph TD
    A[PDF Resume] --> B[PDF Parser]
    B --> C[Text Extraction]
    B --> D[Image Extraction]
    C --> E[Structure Analysis]
    D --> F[Vision Analysis]
    E --> G[Skills Extraction]
    F --> G
    G --> H[Resume Graph]
    H --> I[SHACL Validation]
    I --> J[Provenance Link]
```

## Technology Stack & Architecture Decisions

### Browser Automation: Playwright vs Puppeteer

**Decision**: Playwright
**Rationale**:
- Better cross-browser support
- More robust waiting mechanisms
- Better handling of modern SPAs
- Built-in retry mechanisms
- Superior network interception

```typescript
// Playwright Implementation
class PlaywrightExtractor {
  async setupBrowser(): Promise<Browser> {
    return await chromium.launch({
      headless: false, // For debugging
      slowMo: 100,     // Simulate human behavior
      args: ['--no-sandbox', '--disable-web-security']
    })
  }

  async extractJobData(url: string): Promise<JobData> {
    const page = await this.browser.newPage()

    // Set realistic headers
    await page.setExtraHTTPHeaders({
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'
    })

    // Wait for specific job content
    await page.waitForSelector('[data-job-id]', { timeout: 30000 })

    // Extract with error handling
    return await page.evaluate(() => {
      // Real DOM extraction logic
      return this.extractJobDetails()
    })
  }
}
```

### PDF Processing: pdf2pic + Tesseract + Vision APIs

**Decision**: Multi-layered approach
**Rationale**:
- Text extraction for structured content
- OCR for scanned documents
- Vision models for complex layouts
- Fallback mechanisms for reliability

```typescript
class PDFProcessor {
  async processResume(pdfBuffer: Buffer): Promise<ResumeData> {
    // Layer 1: Direct text extraction
    const textData = await this.extractText(pdfBuffer)

    // Layer 2: OCR for images
    const images = await pdf2pic.fromBuffer(pdfBuffer)
    const ocrData = await this.performOCR(images)

    // Layer 3: Vision model analysis
    const visionData = await this.analyzeWithVision(images)

    // Merge and validate
    return this.mergeExtractions(textData, ocrData, visionData)
  }
}
```

### Vision Model Strategy: Hybrid Approach

**Decision**: Local + Cloud hybrid
**Rationale**:
- Local models for sensitive data (Ollama/LLaVA)
- Cloud models for complex analysis (GPT-4V)
- Fallback mechanisms for reliability
- Cost optimization

```typescript
class VisionAnalyzer {
  private localModel: OllamaVision
  private cloudModel: OpenAIVision

  async analyzeDocument(image: Buffer): Promise<DocumentAnalysis> {
    try {
      // Try local model first
      const localResult = await this.localModel.analyze(image)
      if (localResult.confidence > 0.8) {
        return localResult
      }
    } catch (error) {
      console.warn('Local model failed, using cloud fallback')
    }

    // Fallback to cloud model
    return await this.cloudModel.analyze(image)
  }
}
```

## SHACL Validation Architecture

### Job Posting Validation Shape

```turtle
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix job: <https://jobhunt.me/ontology#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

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
        sh:path job:role ;
        sh:datatype xsd:string ;
        sh:minLength 1 ;
        sh:maxLength 300 ;
    ] ;
    sh:property [
        sh:path job:extractedAt ;
        sh:datatype xsd:dateTime ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
    ] ;
    sh:property [
        sh:path job:sourceUrl ;
        sh:nodeKind sh:IRI ;
        sh:pattern "^https?://" ;
        sh:minCount 1 ;
    ] ;
    sh:property [
        sh:path job:confidenceScore ;
        sh:datatype xsd:decimal ;
        sh:minInclusive 0.0 ;
        sh:maxInclusive 1.0 ;
    ] .
```

### Resume Validation Shape

```turtle
job:ResumeShape a sh:NodeShape ;
    sh:targetClass job:Resume ;
    sh:property [
        sh:path job:candidateName ;
        sh:datatype xsd:string ;
        sh:minLength 2 ;
        sh:maxLength 100 ;
        sh:pattern "^[\\p{L}\\s\\.\\'\\-]+$" ;
    ] ;
    sh:property [
        sh:path job:hasSkill ;
        sh:class job:Skill ;
        sh:minCount 1 ;
    ] ;
    sh:property [
        sh:path job:hasExperience ;
        sh:class job:Experience ;
        sh:minCount 1 ;
    ] ;
    sh:property [
        sh:path job:parsedFrom ;
        sh:nodeKind sh:IRI ;
        sh:pattern "^file://" ;
    ] .
```

## Provenance Architecture

### PROV-O Integration

```turtle
@prefix prov: <http://www.w3.org/ns/prov#> .
@prefix job: <https://jobhunt.me/ontology#> .

# Extraction Activity
job:extraction-12345 a prov:Activity, job:DataExtraction ;
    prov:startedAtTime "2024-09-15T16:30:00Z"^^xsd:dateTime ;
    prov:endedAtTime "2024-09-15T16:31:30Z"^^xsd:dateTime ;
    prov:wasAssociatedWith job:browser-agent-chrome ;
    prov:used job:linkedin-page-67890 ;
    job:extractionMethod "playwright-dom" ;
    job:confidenceScore 0.95 .

# Source Entity
job:linkedin-page-67890 a prov:Entity, job:WebPage ;
    job:url <https://linkedin.com/jobs/view/67890> ;
    job:capturedAt "2024-09-15T16:30:15Z"^^xsd:dateTime ;
    job:pageHash "sha256-abc123..." ;
    prov:wasAttributedTo job:linkedin-platform .

# Generated Job Data
job:job-posting-67890 a prov:Entity, job:JobPosting ;
    prov:wasGeneratedBy job:extraction-12345 ;
    prov:wasDerivedFrom job:linkedin-page-67890 ;
    job:company "Anthropic" ;
    job:role "Senior Software Engineer" ;
    job:validatedAt "2024-09-15T16:32:00Z"^^xsd:dateTime .

# Validation Activity
job:validation-12345 a prov:Activity, job:SHACLValidation ;
    prov:used job:job-posting-67890 ;
    prov:used job:JobPostingShape ;
    job:validationResult job:CONFORMS ;
    job:violationCount 0 .
```

## Quality Assurance Architecture

### Multi-Layer Validation

```typescript
class QualityAssurance {
  async validateExtraction(data: JobData): Promise<QualityReport> {
    const report = new QualityReport()

    // Layer 1: Schema validation
    report.schemaValidation = await this.validateSchema(data)

    // Layer 2: SHACL constraint validation
    report.shaclValidation = await this.validateSHACL(data)

    // Layer 3: Business rule validation
    report.businessRules = await this.validateBusinessRules(data)

    // Layer 4: Data completeness check
    report.completeness = await this.checkCompleteness(data)

    // Layer 5: Cross-reference validation
    report.crossReference = await this.validateReferences(data)

    return report
  }

  async calculateQualityScore(report: QualityReport): Promise<number> {
    const weights = {
      schema: 0.3,
      shacl: 0.3,
      business: 0.2,
      completeness: 0.1,
      crossReference: 0.1
    }

    return Object.entries(weights).reduce((score, [key, weight]) => {
      return score + (report[key].score * weight)
    }, 0)
  }
}
```

## Error Handling & Resilience

### Circuit Breaker Pattern

```typescript
class ExtractionCircuitBreaker {
  private failureCount = 0
  private lastFailureTime = 0
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED'

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = 'HALF_OPEN'
      } else {
        throw new Error('Circuit breaker is OPEN')
      }
    }

    try {
      const result = await operation()
      this.onSuccess()
      return result
    } catch (error) {
      this.onFailure()
      throw error
    }
  }
}
```

### Retry Strategy

```typescript
class RetryStrategy {
  async retryWithBackoff<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3
  ): Promise<T> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation()
      } catch (error) {
        if (attempt === maxRetries) throw error

        const delay = Math.min(1000 * Math.pow(2, attempt), 10000)
        await this.sleep(delay + Math.random() * 1000)
      }
    }
  }
}
```

## Performance & Scalability

### Caching Strategy

```typescript
class ExtractionCache {
  private redis: RedisClient

  async getCachedJob(url: string): Promise<JobData | null> {
    const cacheKey = `job:${this.hashUrl(url)}`
    const cached = await this.redis.get(cacheKey)

    if (cached) {
      const data = JSON.parse(cached)
      // Check if cache is still valid (24 hours)
      if (Date.now() - data.cachedAt < 24 * 60 * 60 * 1000) {
        return data.jobData
      }
    }

    return null
  }

  async cacheJob(url: string, jobData: JobData): Promise<void> {
    const cacheKey = `job:${this.hashUrl(url)}`
    const cacheData = {
      jobData,
      cachedAt: Date.now(),
      url
    }

    await this.redis.setex(cacheKey, 24 * 60 * 60, JSON.stringify(cacheData))
  }
}
```

### Rate Limiting

```typescript
class RateLimiter {
  private windows = new Map<string, number[]>()

  async canMakeRequest(domain: string): Promise<boolean> {
    const now = Date.now()
    const windowSize = 60000 // 1 minute
    const maxRequests = this.getMaxRequests(domain)

    const requests = this.windows.get(domain) || []
    const validRequests = requests.filter(time => now - time < windowSize)

    if (validRequests.length >= maxRequests) {
      return false
    }

    validRequests.push(now)
    this.windows.set(domain, validRequests)
    return true
  }

  private getMaxRequests(domain: string): number {
    const limits = {
      'linkedin.com': 10,
      'indeed.com': 20,
      'glassdoor.com': 15
    }
    return limits[domain] || 5
  }
}
```

## Security Architecture

### Data Protection

```typescript
class SecurityManager {
  private encryptionKey: Buffer

  async encryptSensitiveData(data: any): Promise<string> {
    const cipher = crypto.createCipher('aes-256-gcm', this.encryptionKey)
    const encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex')
    return encrypted + cipher.final('hex')
  }

  async sanitizeExtractedData(data: JobData): Promise<JobData> {
    // Remove PII that might have been accidentally extracted
    const sanitized = { ...data }

    // Remove email patterns
    sanitized.description = this.removeEmails(sanitized.description)

    // Remove phone patterns
    sanitized.description = this.removePhones(sanitized.description)

    return sanitized
  }
}
```

## Deployment Architecture

### Container Strategy

```dockerfile
# Dockerfile for Extraction Service
FROM node:18-alpine

# Install browser dependencies
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    freetype-dev \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Set Puppeteer to use installed Chromium
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .

# Run as non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nextjs -u 1001
USER nextjs

EXPOSE 3000
CMD ["node", "src/index.js"]
```

### Kubernetes Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: job-extraction-service
spec:
  replicas: 3
  selector:
    matchLabels:
      app: job-extraction
  template:
    metadata:
      labels:
        app: job-extraction
    spec:
      containers:
      - name: extraction-service
        image: job-hunt/extraction:latest
        resources:
          requests:
            memory: "1Gi"
            cpu: "500m"
          limits:
            memory: "2Gi"
            cpu: "1000m"
        env:
        - name: REDIS_URL
          valueFrom:
            secretKeyRef:
              name: redis-secret
              key: url
        - name: ENCRYPTION_KEY
          valueFrom:
            secretKeyRef:
              name: encryption-secret
              key: key
```

## Monitoring & Observability

### Metrics Collection

```typescript
class MetricsCollector {
  private prometheus: PrometheusRegistry

  constructor() {
    this.extractionCounter = new Counter({
      name: 'job_extractions_total',
      help: 'Total number of job extractions',
      labelNames: ['platform', 'status', 'confidence_level']
    })

    this.extractionDuration = new Histogram({
      name: 'job_extraction_duration_seconds',
      help: 'Duration of job extractions',
      labelNames: ['platform', 'method'],
      buckets: [0.5, 1, 2, 5, 10, 30]
    })

    this.qualityScore = new Gauge({
      name: 'extraction_quality_score',
      help: 'Quality score of extractions',
      labelNames: ['platform', 'data_type']
    })
  }

  recordExtraction(platform: string, duration: number, quality: number) {
    this.extractionCounter.inc({ platform, status: 'success' })
    this.extractionDuration.observe({ platform }, duration)
    this.qualityScore.set({ platform }, quality)
  }
}
```

## Summary

This architecture provides:

1. **Robust Data Extraction**: Real browser automation with proper error handling
2. **Vision Model Integration**: Multi-layer image processing with fallbacks
3. **PDF Intelligence**: Comprehensive document parsing and analysis
4. **SHACL Validation**: Semantic constraint enforcement and data quality
5. **Complete Provenance**: Full audit trail using PROV-O standards
6. **Security**: Data protection and sanitization
7. **Scalability**: Caching, rate limiting, and container-based deployment
8. **Observability**: Comprehensive metrics and monitoring

The system prioritizes accuracy and real data extraction while maintaining the flexibility to integrate with the existing KGEN ecosystem for semantic modeling and knowledge graph generation.