# KGEN AI Ingestion Integration Analysis
**Status:** Working Document - AI Integration Needs Analysis
**Date:** 2025-09-14
**Focus:** Replace Mock AI with Real Implementation

## 1. Current Mock Analysis

### 🔍 Mock Implementation Locations

#### Primary Mock: `transpileToTurtle()` (Lines 403-447)
**Current Behavior:**
- Uses hardcoded `openai('gpt-4-turbo')` instead of configured provider
- Ignores the `ai-providers.js` configuration completely
- Has proper structure with `ai` library and Zod schemas
- **CRITICAL FLAW:** Hardcoded to OpenAI, breaking local-first design

**Expected Workflow:**
```
CSV/JSON Data → AI NLP Processing → SPARQL Generation → RDF Triples
```

**What Mock Pretends:**
- Converts structured JSON to Turtle RDF using AI
- Uses mapping queries as guidance
- Generates deterministic output (temperature: 0)
- Returns structured triples with prefixes

#### Secondary Mock: `validateWithSHACL()` (Lines 452-459)
**Current Behavior:**
```javascript
return {
  conforms: true,  // Always passes validation
  results: []
};
```

#### Tertiary Mock: `generateSPARQLMapping()` (Lines 711-728)
**Current Behavior:**
```javascript
return `
PREFIX ex: <http://example.org/>
CONSTRUCT {
  ?subject rdf:type ex:Entity .
  ?subject ex:hasValue ?value .
}
WHERE {
  BIND(URI(CONCAT("http://example.org/entity/", ?id)) AS ?subject)
}
`;
```

#### Quaternary Mock: `precomputeAnswers()` (Lines 505-527)
**Current Behavior:**
- Returns hardcoded `count: 42, aggregates: {}`
- Should execute SPARQL queries against generated RDF

## 2. AI Integration Architecture (NO CODE)

### 🏗️ Provider Abstraction Layer Design

#### Multi-Provider Strategy
1. **Primary:** Ollama (local, deterministic, private)
2. **Fallback:** OpenAI (cloud, when Ollama unavailable)
3. **Future:** Anthropic, Azure OpenAI, local transformers

#### Provider Interface
```
AIProvider {
  - isAvailable() → boolean
  - generateObject(prompt, schema, options) → structured_output
  - generateText(prompt, options) → string
  - getCapabilities() → { context_window, supports_structured }
}
```

#### Configuration Hierarchy
1. Environment variables (`KGEN_AI_PROVIDER`, `OLLAMA_MODEL`)
2. `ai-providers.js` config file
3. Runtime parameter overrides
4. Automatic fallback detection

### 🧠 Prompt Engineering Strategy

#### Data Extraction Prompts
```
[Context: Data Type Detection]
"Analyze this data structure and identify:
- Field types (string, number, date, boolean)
- Relationships and hierarchies
- Semantic meaning of fields
- Data quality issues"

[Context: Schema Mapping]
"Map source fields to ontology classes:
- Source: {field_analysis}
- Target: {ontology_classes}
- Generate confidence scores
- Identify ambiguous mappings"
```

#### SPARQL Generation Prompts
```
[Context: CONSTRUCT Query Generation]
"Generate SPARQL CONSTRUCT query:
- Source schema: {json_schema}
- Target ontology: {turtle_classes}
- Mapping rules: {field_mappings}
- Ensure deterministic URIs
- Include all source fields"
```

#### Validation Prompts
```
[Context: SHACL Validation]
"Validate RDF against SHACL shapes:
- Input RDF: {turtle_graph}
- SHACL shapes: {validation_shapes}
- Report violations with paths
- Suggest fixes for common issues"
```

### 📊 Model Selection Criteria

#### Task-Specific Models
1. **Data Extraction:** Qwen3-Coder:30b (structured data understanding)
2. **SPARQL Generation:** CodeLlama:34b (code generation excellence)
3. **Schema Mapping:** Claude-3.5-Sonnet (reasoning about relationships)
4. **Validation:** Mixtral:8x7b (rule-based reasoning)

#### Selection Algorithm
```
if (task == "data_extraction" && ollama_available):
    return qwen3_coder_30b
elif (task == "sparql_generation"):
    return codellama_34b if local else gpt-4-turbo
elif (complex_reasoning_required):
    return claude_3_5_sonnet
else:
    return default_model
```

### ⚡ Error Handling and Fallback Strategies

#### Graceful Degradation
1. **Ollama Unavailable:** Auto-fallback to OpenAI
2. **Model Not Found:** Download popular alternatives
3. **Context Window Exceeded:** Chunk processing with overlap
4. **Generation Failure:** Retry with simplified prompts
5. **Invalid Output:** Schema validation and re-generation

#### Error Recovery Patterns
```
try_local_ollama()
  → fallback_to_openai()
    → fallback_to_simple_rules()
      → manual_intervention_required()
```

## 3. Implementation Plan

### 🎯 Phase 1: Ollama Integration (Week 1)

#### Step 1.1: Provider Detection and Setup
- Detect Ollama availability (`http://localhost:11434/api/tags`)
- Auto-pull required models if missing
- Health check and model validation
- Fallback detection logic

#### Step 1.2: Replace transpileToTurtle() Mock
- Use configured provider instead of hardcoded OpenAI
- Implement proper model selection from `ai-providers.js`
- Add streaming response handling for large datasets
- Context window management (chunk processing)

#### Step 1.3: Structured Output Integration
- Replace Zod schema with provider-specific structured output
- Handle Ollama's JSON mode vs OpenAI's function calling
- Validation and retry logic for malformed outputs
- Deterministic seeding for reproducible results

### 🔄 Phase 2: Advanced AI Pipeline (Week 2)

#### Step 2.1: Smart Field Mapping
- Analyze CSV/JSON structure with AI
- Generate confidence-scored field mappings
- Interactive mapping confirmation for low-confidence fields
- Learning from user corrections

#### Step 2.2: SPARQL Generation Enhancement
- Replace hardcoded SPARQL templates with AI generation
- Context-aware CONSTRUCT query building
- Ontology-guided generation with class hierarchies
- URI generation patterns and namespace management

#### Step 2.3: Validation Integration
- Real SHACL validation with `rdf-validate-shacl`
- AI-powered violation explanation
- Suggested fixes for common validation failures
- Iterative refinement of generated RDF

### 🚀 Phase 3: Production Optimization (Week 3)

#### Step 3.1: Performance Optimization
- Parallel processing of large datasets
- Caching of expensive AI operations
- Incremental processing for updated data
- Background model warming

#### Step 3.2: Quality Assurance
- Confidence scoring for all AI operations
- Human review queues for low-confidence results
- Automated testing with golden datasets
- Regression detection for model updates

## 4. Prompt Templates

### 📋 Data Extraction Template
```markdown
# Data Structure Analysis

## Task
Analyze the following data structure and extract semantic information:

## Source Data
```json
{source_data_sample}
```

## Required Analysis
1. **Field Types**: Classify each field (string, number, date, etc.)
2. **Relationships**: Identify foreign keys and hierarchical structures
3. **Semantic Meaning**: Infer business domain concepts
4. **Data Quality**: Flag missing values, inconsistencies
5. **Schema Confidence**: Rate certainty of analysis (0-1)

## Output Format
Return JSON with field analysis, relationships, and confidence scores.
```

### 🗺️ Schema Mapping Template
```markdown
# Ontology Mapping Generation

## Task
Map source data fields to target ontology classes and properties.

## Source Schema
{field_analysis_json}

## Target Ontology
```turtle
{ontology_classes_and_properties}
```

## Mapping Rules
- Prefer exact semantic matches over syntactic similarity
- Generate confidence scores for each mapping
- Flag ambiguous mappings requiring human review
- Preserve all source information

## Output Format
Return mapping configuration with confidence scores and alternatives.
```

### ⚙️ SPARQL Generation Template
```markdown
# SPARQL CONSTRUCT Query Generation

## Task
Generate SPARQL CONSTRUCT query to transform source data into target RDF.

## Source Data Schema
{source_schema}

## Target Ontology
{ontology_turtle}

## Field Mappings
{confirmed_mappings}

## Requirements
- Deterministic URI generation (use content-based hashes)
- Include ALL source fields (avoid data loss)
- Follow ontology constraints and patterns
- Generate valid Turtle output

## Output Format
Return complete SPARQL CONSTRUCT query with prefixes.
```

### ✅ Validation Template
```markdown
# RDF Validation and Fixing

## Task
Validate generated RDF against SHACL shapes and suggest fixes.

## Generated RDF
```turtle
{generated_turtle}
```

## SHACL Shapes
```turtle
{validation_shapes}
```

## Analysis Required
1. **Conformance Check**: Does RDF satisfy all SHACL constraints?
2. **Violation Details**: Specific paths and constraint failures
3. **Fix Suggestions**: Concrete steps to resolve violations
4. **Quality Score**: Overall data quality assessment (0-1)

## Output Format
Return validation report with specific fixes and updated RDF if needed.
```

## 5. 80/20 Quick Win Strategy

### 🎯 20% Effort → 80% Value

#### Week 1 Priority: CSV → JSON → Basic RDF
1. **Replace hardcoded OpenAI** with Ollama provider selection
2. **Simple field mapping** using heuristics + AI confirmation
3. **Template-based SPARQL** with AI field substitution
4. **Basic validation** with mock SHACL (real validation in Phase 2)

#### Quick Win Implementation Path
```javascript
// 1. Provider Selection (Day 1)
const model = await getAIModel({ provider: 'ollama', model: 'qwen3-coder:30b' });

// 2. Simple CSV→JSON AI Processing (Day 2-3)
const extraction = await model.generateObject({
  schema: DataExtractionSchema,
  prompt: buildExtractionPrompt(csvData)
});

// 3. Template SPARQL + AI Field Mapping (Day 4-5)
const mapping = await model.generateText({
  prompt: buildMappingPrompt(extraction, ontology),
  temperature: 0
});
```

#### Success Metrics (Week 1)
- ✅ Ollama integration working
- ✅ Basic CSV files processed to valid Turtle
- ✅ No hardcoded AI providers
- ✅ Deterministic output (same input → same output)
- ✅ 80% reduction in mock code

### 📈 Progressive Enhancement
- **Phase 2:** Add smart schema detection and SPARQL generation
- **Phase 3:** Add real SHACL validation and iterative refinement
- **Phase 4:** Add multi-file processing and relationship detection

## Implementation Success Criteria

### ✅ Phase 1 Complete When:
- [ ] No hardcoded OpenAI calls in transpileToTurtle()
- [ ] Ollama provider working with qwen3-coder:30b
- [ ] Automatic fallback to OpenAI when Ollama unavailable
- [ ] Same input produces same output (deterministic)
- [ ] CSV processing generates valid Turtle RDF
- [ ] BDD tests pass for AI integration scenarios

### ⚡ Critical Path:
1. Fix transpileToTurtle() provider selection (Day 1)
2. Test with real CSV → Turtle pipeline (Day 2)
3. Add proper error handling and fallbacks (Day 3)
4. Verify deterministic output (Day 4)
5. Integration testing with full pipeline (Day 5)

### 🚨 Blockers to Address:
- **Ollama model availability** - Auto-download if missing
- **Context window limits** - Implement chunking for large files
- **Structured output differences** - Handle Ollama vs OpenAI JSON modes
- **Deterministic generation** - Ensure seed consistency across providers

---

**Next Action:** Start with transpileToTurtle() provider fix - this is the core blocker preventing real AI integration.

## Required Utilities and Libraries (Added by Hive Mind)

### Essential NPM Packages (80/20 Priority)
```json
{
  "ollama": "^0.5.11",       // Ollama API client - CRITICAL
  "openai": "^4.78.1",       // OpenAI fallback - OPTIONAL
  "csv-parse": "^5.6.0",     // CSV parsing - CRITICAL
  "n3": "^1.26.0",           // RDF generation - CRITICAL
  "jsonld": "^8.3.2",        // JSON-LD support
  "zod": "^3.24.0"           // Schema validation
}
```

### Required Utility Functions
- **ai-provider.js** - Multi-provider abstraction for Ollama/OpenAI
- **data-transformer.js** - CSV/JSON to RDF transformation
- **ingestion-pipeline.js** - Pipeline orchestration and stages
- **deterministic-ai.js** - Temperature=0, seed=42 for consistency
- **schema-inference.js** - Auto-generate ontology from data

### Critical Integration Points
1. Replace hardcoded OpenAI mock with real Ollama integration
2. Use csv-parse for actual CSV processing (not mock data)
3. Implement structured output with JSON mode
4. Add deterministic AI settings for reproducibility
