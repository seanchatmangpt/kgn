# Job Hunt CLI V2 - Complete Demo

This demo shows the complete screenshot → vision → RDF → output pipeline using Ollama models.

## Architecture Overview

```
Screenshot Capture → Vision Model (qwen2.5vl) → Zod Schema → RDF Triples → Text Generation (gpt-oss)
     (browser)         (extraction)             (freeze)      (store)         (documents)
```

## Models Used

- **Vision**: `ollama run qwen2.5vl` - Extracts structured job data from screenshots
- **Text**: `ollama run gpt-oss` - Generates resumes and cover letters

## Key Features

### 1. Screenshot Capture with Context
- Captures browser screenshot
- Extracts URL, title, timestamp
- Generates SHA256 hash for provenance

### 2. Vision Model Extraction
- Sends screenshot to qwen2.5vl model
- Extracts: company, role, location, salary, requirements
- Freezes output with Zod schema (no hallucination)

### 3. RDF Triple Storage
- Everything becomes queryable RDF triples
- Full provenance tracking with PROV ontology
- Content-addressable storage

### 4. Document Generation
- Tailored resumes using gpt-oss
- Personalized cover letters
- All generated from frozen, validated data

## Example RDF Output

```turtle
@prefix : <https://jobhunt.me/> .
@prefix prov: <http://www.w3.org/ns/prov#> .

# Screenshot with hash
:screenshot-abc123 a :Screenshot, prov:Entity ;
    :hash "sha256-7d865e959b2466918c9863afca942d0fb89d7c9ac0c99bafc3749504ded97730" ;
    :pageUrl <https://linkedin.com/jobs/view/3847592> ;
    :capturedAt "2025-01-15T10:00:00Z"^^xsd:dateTime .

# Job extracted from screenshot
:job-3847592 a :JobPosting, prov:Entity ;
    :company "TechCorp" ;
    :role "Senior Software Engineer" ;
    :location "San Francisco, CA" ;
    :salary "$180K-$250K" ;
    :remote true ;
    prov:wasDerivedFrom :screenshot-abc123 ;
    prov:wasGeneratedBy :extraction-3847592 .

# Extraction activity with model
:extraction-3847592 a :DataExtraction, prov:Activity ;
    prov:used :screenshot-abc123 ;
    :extractedBy :qwen2.5vl ;
    :confidence 0.95 .

# Application tracking
:application-001 a :JobApplication ;
    :appliesTo :job-3847592 ;
    :status "viewed" ;
    :hasResume :resume-v3 ;
    :hasCoverLetter :cover-letter-techcorp .
```

## Why This Architecture?

1. **Deterministic**: Zod schemas freeze LLM output before processing
2. **Provenance**: Can prove what you saw and when (screenshot hash)
3. **Queryable**: SPARQL queries over your entire job hunt
4. **Portable**: Export to any format from RDF source of truth
5. **No Hallucination**: Templates render frozen, validated data

## Running the Demo

```bash
# 1. Install Ollama models
ollama run qwen2.5vl
ollama run gpt-oss

# 2. Install dependencies
pnpm install ai ollama-ai-provider-v2 zod

# 3. Run demo
node demo.js

# 4. Check output
ls -la ./job-hunt-output/
```

## Test Suite

The test suite (`tests/job-hunt-cli-v2.test.js`) covers:
- Vision model integration with qwen2.5vl
- Text generation with gpt-oss
- RDF triple generation
- Provenance tracking
- Full pipeline integration

Run tests: `npm test -- tests/job-hunt-cli-v2.test.js`

## Key Insight

This system captures the **messy operational reality** of job hunting:
- Every page you viewed (not just bookmarked)
- Time spent on each posting
- Screenshots as proof of what you saw
- Which version of resume went where
- Complete application history

Everything becomes queryable RDF triples, enabling questions like:
- "Show all remote jobs paying >$200K I viewed this week"
- "Which companies have I applied to multiple times?"
- "What was the exact job description I saw?" (via screenshot hash)

This is semantic web applied to real operational problems.