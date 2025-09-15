# KGEN Core Utilities Library - 80/20 Implementation Guide

**Generated**: 2025-09-14
**Hive Mind Consensus**: Complete
**Priority**: CRITICAL for V1 completion

## 🎯 Executive Summary

Based on hive mind analysis of all KGEN commands, these are the essential utilities and libraries required for V1 functionality. The 80/20 principle reveals that fixing these 5 core areas will unblock 80% of KGEN's functionality.

## 📦 CRITICAL NPM DEPENDENCIES (Install These First)

### 1. RDF Processing Stack
```json
{
  "n3": "^1.26.0",              // Core RDF parsing and manipulation
  "rdf-validate-shacl": "^0.5.6", // SHACL validation engine
  "jsonld": "^8.3.2",           // JSON-LD support
  "rdflib": "^2.2.34",          // Additional RDF utilities
  "sparqljs": "^3.7.4"          // SPARQL query parsing
}
```

### 2. Template Engine Stack
```json
{
  "nunjucks": "^3.2.4",         // Template engine
  "gray-matter": "^4.0.3",      // Frontmatter parsing
  "yaml": "^2.8.1",             // YAML processing
  "handlebars": "^4.7.8"        // Alternative template engine
}
```

### 3. Cryptographic Stack
```json
{
  "blake3": "^2.1.8",           // Real BLAKE3 hashing
  "@noble/hashes": "^2.0.0",    // Additional crypto utilities
  "jose": "^4.15.0",            // JWT/JWE for attestations
  "merkletreejs": "^0.4.0"      // Merkle tree generation
}
```

### 4. AI Integration Stack
```json
{
  "ollama": "^0.5.11",          // Ollama API client
  "openai": "^4.78.1",          // OpenAI API client
  "langchain": "^0.3.7",        // LLM abstraction layer
  "zod": "^3.24.0"              // Schema validation for AI responses
}
```

### 5. Data Processing Stack
```json
{
  "csv-parse": "^5.6.0",        // CSV parsing
  "xlsx": "^0.18.5",            // Excel file processing
  "pdf-parse": "^1.1.1",        // PDF text extraction
  "archiver": "^6.0.0",         // Archive creation
  "jszip": "^3.10.0"            // ZIP file handling
}
```

## 🛠️ REQUIRED UTILITY MODULES

### /packages/kgen-core/src/utils/

#### rdf-utils.js
```javascript
export const RdfUtils = {
  // Load and parse RDF from various formats
  async loadGraph(source, format = 'turtle'),

  // Normalize RDF for deterministic processing
  normalizeGraph(graph),

  // Execute SPARQL queries on graph
  executeQuery(graph, sparql),

  // Serialize graph to specified format
  serializeGraph(graph, format = 'turtle'),

  // Extract specific patterns from graph
  extractClasses(graph),
  extractProperties(graph),
  extractRelations(graph),
  extractLabels(graph)
}
```

#### hash-utils.js
```javascript
export const HashUtils = {
  // Generate BLAKE3 hash (NOT SHA256!)
  computeBlake3(content),

  // Stream-based hashing for large files
  computeBlake3Stream(stream),

  // Verify content integrity
  verifyHash(content, expectedHash),

  // Format digest with algorithm prefix
  formatDigest(hash, algorithm = 'blake3-256'),

  // Generate deterministic UUIDs
  generateUuid(seed)
}
```

#### validation-utils.js
```javascript
export const ValidationUtils = {
  // Load SHACL shapes from file
  async loadShapes(shapesPath),

  // Validate RDF against SHACL shapes
  async validateShapes(graph, shapes),

  // Format validation report
  formatReport(validationResult),

  // Extract specific violations
  getViolations(report, severity = 'all')
}
```

### /packages/kgen-templates/src/utils/

#### template-engine.js
```javascript
export const TemplateEngine = {
  // Initialize template engine with config
  initialize(config),

  // Load and compile template
  async loadTemplate(templatePath),

  // Render template with context
  render(template, context, options),

  // Ensure deterministic output
  renderDeterministic(template, context),

  // Discover available templates
  discoverTemplates(searchPaths)
}
```

#### template-context.js
```javascript
export const TemplateContext = {
  // Build context from RDF graph
  buildFromGraph(graph),

  // Extract template variables
  extractVariables(template),

  // Map RDF data to template variables
  mapRdfToVariables(rdfData, mapping),

  // Normalize context for determinism
  normalizeContext(context)
}
```

### /packages/kgen-cli/src/utils/

#### ai-provider.js
```javascript
export const AIProvider = {
  // Create AI client (Ollama or OpenAI)
  createClient(config),

  // Generate structured output
  async generateStructured(prompt, schema),

  // Extract data with AI assistance
  async extractData(source, instructions),

  // Set deterministic parameters
  configureDeterministic(temperature = 0, seed = 42)
}
```

#### cli-utils.js
```javascript
export const CLIUtils = {
  // Parse and validate command arguments
  parseArguments(args, schema),

  // Load configuration from multiple sources
  async loadConfig(configPaths),

  // Format output for terminal
  formatOutput(data, format),

  // Handle errors gracefully
  handleError(error, context)
}
```

#### file-utils.js
```javascript
export const FileUtils = {
  // Read file with proper encoding
  async readFile(path, options),

  // Write file atomically
  async writeFile(path, content, options),

  // Discover files by pattern
  async glob(pattern, options),

  // Ensure directory exists
  async ensureDir(path)
}
```

## 🔧 INTEGRATION POINTS

### Template Engine → RDF Processing
```javascript
// Connection point in artifact-generate.js
const graph = await RdfUtils.loadGraph(graphPath);
const context = TemplateContext.buildFromGraph(graph);
const template = await TemplateEngine.loadTemplate(templatePath);
const output = TemplateEngine.renderDeterministic(template, context);
```

### AI Provider → Data Ingestion
```javascript
// Connection point in ingest-run.js
const client = AIProvider.createClient(config);
const data = await FileUtils.readFile(sourcePath);
const structured = await client.generateStructured(data, schema);
const rdf = DataTransformer.toRDF(structured);
```

### BLAKE3 → Content Addressing
```javascript
// Connection point in determinism-create.js
const content = await FileUtils.readFile(artifactPath);
const hash = HashUtils.computeBlake3(content);
const proof = ProofGenerator.createProof(hash, metadata);
```

### SHACL → Validation
```javascript
// Connection point in validate-graph.js
const graph = await RdfUtils.loadGraph(graphPath);
const shapes = await ValidationUtils.loadShapes(shapesPath);
const report = await ValidationUtils.validateShapes(graph, shapes);
```

## 📊 DEPENDENCY PRIORITY MATRIX

| Priority | Package | Commands Affected | Impact |
|----------|---------|------------------|--------|
| P0 | n3 | ALL RDF commands | 90% |
| P0 | nunjucks | artifact generate, templates | 40% |
| P0 | blake3 | determinism, git-anchor | 30% |
| P0 | rdf-validate-shacl | validate, all validation | 25% |
| P0 | ollama | ingest, AI features | 20% |
| P1 | csv-parse | ingest, data import | 15% |
| P1 | gray-matter | templates, frontmatter | 10% |
| P1 | merkletreejs | proofs, attestations | 10% |
| P2 | archiver | document, export | 5% |
| P2 | pdf-parse | document, ingestion | 5% |

## 🚀 IMPLEMENTATION SEQUENCE

### Phase 1: Core Libraries (Day 1)
1. Install n3 and RDF stack
2. Install nunjucks and template stack
3. Create basic utility modules
4. Test RDF loading and parsing

### Phase 2: Integration (Day 2-3)
1. Connect RDF to template engine
2. Implement template context building
3. Add SHACL validation
4. Test artifact generation

### Phase 3: Advanced Features (Day 4-5)
1. Replace fake BLAKE3
2. Integrate AI providers
3. Add data transformation utilities
4. Test full pipeline

### Phase 4: Polish (Day 6)
1. Error handling improvements
2. Performance optimization
3. Documentation updates
4. Final testing

## ⚠️ CRITICAL WARNINGS

### DO NOT USE
- ❌ SHA256 for BLAKE3 (current fake implementation)
- ❌ Hardcoded mock responses for AI
- ❌ Bypassed SHACL validation
- ❌ Random ordering in template output

### MUST IMPLEMENT
- ✅ Real BLAKE3 hashing library
- ✅ Actual AI API calls (Ollama/OpenAI)
- ✅ Real SHACL constraint checking
- ✅ Deterministic sorting before rendering

## 📋 VERIFICATION CHECKLIST

### Library Integration
- [ ] n3 parses RDF correctly
- [ ] nunjucks renders templates
- [ ] blake3 generates correct hashes
- [ ] SHACL validates constraints
- [ ] Ollama responds to API calls

### Utility Functions
- [ ] RDF extraction works
- [ ] Template context builds correctly
- [ ] Hash verification passes
- [ ] Validation reports violations
- [ ] AI generates structured output

### End-to-End
- [ ] Graph → Template → Artifact works
- [ ] CSV → AI → RDF works
- [ ] Artifact → Hash → Proof works
- [ ] Graph → SHACL → Report works

## 🎯 SUCCESS METRICS

When these utilities are properly implemented:
1. `kgen artifact generate` will create real code from RDF
2. `kgen ingest run` will transform data using AI
3. `kgen determinism create` will use real BLAKE3
4. `kgen validate graph` will check real constraints
5. Test failures will drop from 348 to <50

---

**REMEMBER**: These utilities are the foundation. Without them, KGEN is just a beautiful CLI that does nothing. With them, KGEN becomes a powerful knowledge-driven development platform.