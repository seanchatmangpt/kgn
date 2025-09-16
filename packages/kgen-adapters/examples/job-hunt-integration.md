# Job Hunt Integration - Complete Pipeline

This demonstrates the full screenshot → vision → Turtle → output pipeline for job hunting automation.

## Architecture

```
Browser Screenshot → Vision Model → Zod Schema → RDF Triples → Templates → Outputs
     (pixels)        (extraction)    (freeze)     (store)      (render)   (apply)
```

## 1. Screenshot Capture with Context

When you're browsing LinkedIn/Indeed/company sites, the system captures:

```javascript
// What gets captured
{
  screenshot: "base64-encoded-png",
  url: "https://linkedin.com/jobs/view/3847592",
  title: "Senior Software Engineer at TechCorp",
  timestamp: "2025-09-15T20:15:00Z",
  windowId: "window-123",
  tabId: "tab-456"
}
```

## 2. Vision Model Extraction

The screenshot + context goes to Ollama's vision model:

```javascript
const { text } = await generateText({
  model: ollama('llava'),
  messages: [{
    role: 'user',
    content: [
      { type: 'text', text: 'Extract job details from this screenshot' },
      { type: 'image', image: screenshotBase64 }
    ]
  }]
});
```

## 3. Freeze into Schema

The LLM output is immediately frozen into a Zod schema:

```javascript
const JobSchema = z.object({
  company: z.string(),
  role: z.string(),
  location: z.string().optional(),
  salary: z.string().optional(),
  remote: z.boolean(),
  requirements: z.array(z.string())
});

const frozenJob = JobSchema.parse(JSON.parse(text));
```

## 4. Store as RDF Triples

Everything becomes Turtle triples with full provenance:

```turtle
@prefix : <https://jobhunt.me/> .

:job-3847592 a :JobPosting ;
    :company "TechCorp" ;
    :role "Senior Software Engineer" ;
    :location "San Francisco, CA" ;
    :salary "$180K-$250K" ;
    :remote true ;
    :sourceUrl <https://linkedin.com/jobs/view/3847592> ;
    :capturedAt "2025-09-15T20:15:00Z"^^xsd:dateTime ;
    :derivedFrom :screenshot-abc123 .

:screenshot-abc123 a :Screenshot ;
    :hash "sha256-7d865e959b2466918c9863afca942d0fb89d7c9ac0c99bafc3749504ded97730" ;
    :pageUrl <https://linkedin.com/jobs/view/3847592> ;
    :capturedAt "2025-09-15T20:15:00Z"^^xsd:dateTime .

:application-001 a :JobApplication ;
    :appliesTo :job-3847592 ;
    :status "viewed" ;
    :lastAction "2025-09-15T20:15:00Z"^^xsd:dateTime .
```

## 5. Track Everything

The system tracks the entire job hunt process:

```turtle
# Browsing history
:visit-001 a :PageVisit ;
    :pageUrl <https://linkedin.com/jobs/search?keywords=software> ;
    :visitedAt "2025-09-15T20:10:00Z"^^xsd:dateTime ;
    :dwellTime "PT5M"^^xsd:duration ;
    :ledTo :job-3847592 .

# Application tracking
:application-001
    :status "applied" ;
    :submittedAt "2025-09-15T20:45:00Z"^^xsd:dateTime ;
    :hasResume :resume-v3 ;
    :hasCoverLetter :cover-letter-techcorp .

# Portal submissions
:submission-001 a :PortalSubmission ;
    :portal "LinkedIn" ;
    :submissionId "LI-8475920" ;
    :application :application-001 ;
    :portalStatus "Under Review" .
```

## 6. Generate Outputs

From this single source of truth, generate everything:

### Resume (Tailored)
```markdown
# John Smith
Senior Software Engineer

## Experience
- Previous role aligned with TechCorp requirements...
- Emphasized skills matching job posting...
```

### Cover Letter
```markdown
Dear TechCorp Hiring Team,

[Generated specifically for role :job-3847592]
```

### Application Tracker
```markdown
# Applications This Week

## Applied (3)
- TechCorp - Senior SWE - $180-250K - Applied 09/15
- StartupCo - Staff Engineer - $200K+ - Applied 09/14
- BigCo - Principal Engineer - $300K+ - Applied 09/13

## Interviewing (2)
- MidCo - Senior SWE - $170K - Phone screen 09/18
- SmallCo - Lead Engineer - $160K - Onsite 09/20
```

## 7. SPARQL Queries for Intelligence

Query your job hunt graph:

```sparql
# Find all remote jobs paying >$200K
SELECT ?company ?role ?salary
WHERE {
  ?job a :JobPosting ;
       :company ?company ;
       :role ?role ;
       :salary ?salary ;
       :remote true .
  FILTER(CONTAINS(?salary, "200"))
}

# Show application funnel
SELECT ?status (COUNT(?app) AS ?count)
WHERE {
  ?app a :JobApplication ;
       :status ?status .
}
GROUP BY ?status

# Find companies I've applied to multiple times
SELECT ?company (COUNT(?app) AS ?applications)
WHERE {
  ?app a :JobApplication ;
       :appliesTo ?job .
  ?job :company ?company .
}
GROUP BY ?company
HAVING (COUNT(?app) > 1)
```

## CLI Usage

```bash
# Capture current page
job-hunt capture

# View a posting (captures screenshot + extracts data)
job-hunt capture --vision

# Generate application materials
job-hunt apply job-3847592

# View tracking dashboard
job-hunt track

# Export to Excel for analysis
job-hunt export --format xlsx

# Query the knowledge graph
job-hunt query "SELECT * WHERE { ?job :remote true }"
```

## Why This Architecture Matters

1. **Nothing is Lost**: Every page view, screenshot, application is captured
2. **Provenance**: You can prove what you saw and when (screenshots are hashed)
3. **Deterministic**: Resumes/letters are generated from frozen data, not LLM whims
4. **Queryable**: SPARQL lets you analyze patterns in your job hunt
5. **Portable**: Export to any format (Excel, PDF, LinkedIn, etc.)

## The Key Insight

Traditional job hunting tools focus on the "clean" parts (resume builders, job boards). This system captures the **messy operational reality**:

- Which jobs you actually looked at (not just saved)
- How long you spent on each posting
- What version of your resume you sent where
- Which portals accepted/rejected your application
- The exact screenshot that led to each application

This is what "Turtle as universal substrate" means - **everything** becomes queryable RDF triples, not just the convenient parts.