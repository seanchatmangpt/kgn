# KGEN Project Initialization Workflow

## Current Implementation Review

### Command Location
- **File**: `packages/kgen-cli/src/commands/init.js`
- **Status**: ✅ WORKING - Command executes successfully and creates expected structure
- **Framework**: Uses `citty` for command definition
- **Output**: JSON-formatted responses for machine-first CLI

### What Init Actually Creates

#### Directory Structure
```
project-root/
├── _templates/           # Template storage directory
│   └── base.njk         # Basic Nunjucks template
├── generated/           # Output directory for generated artifacts
├── knowledge/           # RDF/TTL knowledge graphs
├── rules/               # N3.js rule packs for compliance
├── .kgen/              # Hidden KGEN state directory
│   ├── state/          # Project state storage
│   └── cache/          # Content-addressed cache
└── kgen.config.js      # Project configuration file
```

#### Generated Configuration (`kgen.config.js`)
```javascript
export default {
  directories: {
    out: './generated',           // Artifact output directory
    state: './.kgen/state',       // Project state storage
    cache: './.kgen/cache',       // Content-addressed cache
    templates: '_templates',      // Template directory
    rules: './rules',             // N3 rule storage
    knowledge: './knowledge'      // RDF knowledge graphs
  },
  generate: {
    defaultTemplate: 'base',           // Default template name
    attestByDefault: true,             // Create attestation files
    enableContentAddressing: true     // Enable CAS features
  },
  drift: {
    onDrift: 'fail',              // Action on semantic drift
    exitCode: 3,                  // Exit code for drift detection
    tolerance: 0.95               // Drift tolerance threshold
  },
  impact: {
    maxBlastRadius: 5,                      // Maximum change impact
    includeInverseRelationships: true      // Include inverse relations
  }
};
```

#### Basic Template (`_templates/base.njk`)
```yaml
---
title: Basic Template
description: Basic KGEN template
---
# Generated from Knowledge Graph

Graph: {{ graph.path }}
Hash: {{ graph.hash }}
Timestamp: {{ timestamp }}
```

### Current Command Interface

```bash
kgen init [directory] [options]

Arguments:
  directory          Project directory (default: current)

Options:
  --template         Project template (default: 'basic')
  --format, -f       Output format (json) (default: 'json')
```

### JSON Output Structure
```json
{
  "success": true,
  "operation": "init",
  "data": {
    "directory": ".",
    "template": "basic",
    "created": {
      "directories": ["_templates", "generated", "knowledge", "rules", ".kgen/state", ".kgen/cache"],
      "config": "kgen.config.js",
      "template": "_templates/base.njk"
    },
    "timestamp": "2025-09-14T22:00:18.360Z"
  },
  "metadata": {
    "timestamp": "2025-09-14T22:00:18.361Z"
  }
}
```

## Initialization Workflow

### 1. Pre-Initialization Checks
- ✅ Directory existence validation
- ✅ Overwrite protection (only creates if files don't exist)
- ✅ Recursive directory creation

### 2. Directory Scaffolding
The init command creates a canonical KGEN project structure:

| Directory | Purpose | Created Files |
|-----------|---------|---------------|
| `_templates/` | Template storage | `base.njk` (basic template) |
| `generated/` | Artifact output | (empty) |
| `knowledge/` | RDF knowledge graphs | (empty) |
| `rules/` | N3.js validation rules | (empty) |
| `.kgen/state/` | Project state | (empty) |
| `.kgen/cache/` | Content-addressed cache | (empty) |

### 3. Configuration Generation
- **File**: `kgen.config.js` (ES module format)
- **Content**: Default configuration with production-ready settings
- **Features**:
  - Directory mapping
  - Generation defaults (attestation enabled)
  - Drift detection configuration
  - Impact analysis settings

### 4. Template Installation
- **Basic Template**: `_templates/base.njk`
- **Variables**: `{{ graph.path }}`, `{{ graph.hash }}`, `{{ timestamp }}`
- **Metadata**: YAML frontmatter with title and description

### 5. Post-Init State
- **Ready for**: `kgen artifact generate`
- **Dependencies**: Project is self-contained
- **Next Steps**: Add knowledge graphs, create templates

## Customization Points

### Template Selection During Init
**Current**: Only `basic` template supported
**Enhancement Needed**: Multiple template packs

```bash
# Future enhancement
kgen init --template=nextjs         # Next.js project template
kgen init --template=enterprise     # Enterprise governance template
kgen init --template=workshop       # Workshop/tutorial template
```

### Ontology Import Options
**Current**: Empty knowledge directory
**Enhancement Needed**: Ontology seeding

```bash
# Future enhancement
kgen init --with-ontologies=core,cli    # Import core ontologies
kgen init --import-schema=schema.ttl    # Import existing schema
```

### AI Provider Configuration
**Current**: No AI provider setup
**Enhancement Needed**: Provider configuration

```bash
# Future enhancement
kgen init --ai-provider=anthropic    # Configure Claude
kgen init --ai-provider=openai      # Configure GPT
```

### Custom Directory Layout
**Current**: Fixed directory structure
**Enhancement Needed**: Configurable layout

```bash
# Future enhancement
kgen init --layout=monorepo         # Monorepo structure
kgen init --layout=microservice     # Microservice structure
```

## Post-Init Verification

### Essential Files Checklist
- [ ] `kgen.config.js` exists and is valid ES module
- [ ] `_templates/base.njk` exists with valid Nunjucks syntax
- [ ] All 6 directories created (4 visible + 2 hidden)
- [ ] `.kgen/state/` and `.kgen/cache/` are empty but accessible

### Verification Commands
```bash
# Check project structure
ls -la                              # Verify visible directories
ls -la .kgen/                      # Verify hidden directories

# Validate configuration
node -c kgen.config.js             # Check syntax

# Test basic generation
kgen artifact generate --help      # Verify CLI works
```

### Common Initialization Issues

#### 1. Permission Errors
```bash
# Symptom: Cannot create .kgen directories
# Solution: Check directory write permissions
chmod 755 .
```

#### 2. Configuration Syntax Errors
```bash
# Symptom: Invalid kgen.config.js
# Solution: Validate with Node.js
node -c kgen.config.js
```

#### 3. Template Path Issues
```bash
# Symptom: Cannot find base template
# Solution: Verify template exists
cat _templates/base.njk
```

## 80/20 Enhancement Opportunities

### Essential Scaffolding (80% Value)

#### 1. Template Pack Installation
```bash
kgen init --pack=standard          # Core templates
kgen init --pack=enterprise        # Governance templates
kgen init --pack=workshop          # Learning templates
```

#### 2. Ontology Seeding
```bash
kgen init --ontologies=core         # Core KGEN ontologies
kgen init --import=schema.ttl       # Import existing schema
```

#### 3. Example Knowledge Graphs
```bash
kgen init --examples               # Include sample TTL files
kgen init --tutorial               # Include tutorial data
```

### Quick Start Templates (20% Effort, 80% Impact)

#### 1. Next.js Project Template
- **Structure**: Next.js app structure
- **Templates**: Page, component, API route templates
- **Knowledge**: React/Next.js ontology
- **Rules**: Component validation rules

#### 2. Enterprise Governance Template
- **Structure**: Compliance-ready layout
- **Templates**: Documentation, security, audit templates
- **Knowledge**: Governance ontology
- **Rules**: Compliance validation rules

#### 3. API Service Template
- **Structure**: Microservice layout
- **Templates**: REST endpoint, OpenAPI spec templates
- **Knowledge**: API ontology
- **Rules**: API design rules

### Minimal Viable Project Enhancement

#### Current Init Output (5 commands)
```bash
kgen init                          # Create basic structure
# User must manually add knowledge graphs
# User must manually create templates
# User must manually add validation rules
```

#### Enhanced Init Output (1 command)
```bash
kgen init --template=quickstart    # Everything ready to generate
kgen artifact generate             # Immediate generation capability
```

## Implementation Priority

### High Priority (Immediate)
1. ✅ **Working init command** - COMPLETED
2. **Template pack system** - Add multiple template options
3. **Ontology seeding** - Include core ontologies

### Medium Priority (Next Sprint)
1. **AI provider setup** - Configuration during init
2. **Custom layouts** - Flexible directory structures
3. **Validation integration** - Test project setup post-init

### Low Priority (Future)
1. **Interactive mode** - Guided project setup
2. **Git integration** - Auto-initialize git repo
3. **CI/CD templates** - Include GitHub Actions

## Testing Strategy

### Unit Tests Required
- [ ] Directory creation logic
- [ ] Configuration file generation
- [ ] Template installation
- [ ] Error handling and recovery

### Integration Tests Required
- [ ] Full init workflow
- [ ] Post-init generation capability
- [ ] Cross-package compatibility
- [ ] Template pack installation

### BDD Scenarios Required
```gherkin
Feature: Project Initialization
  Scenario: Basic project setup
    Given I have an empty directory
    When I run "kgen init"
    Then the project structure should be created
    And the configuration should be valid
    And I should be able to generate artifacts

  Scenario: Template pack installation
    Given I want a Next.js project
    When I run "kgen init --template=nextjs"
    Then Next.js templates should be installed
    And the ontology should include React concepts
```

---

**Status**: Working implementation with enhancement opportunities identified
**Next Steps**: Implement template pack system and ontology seeding
**Verification**: ✅ Init command creates functional KGEN project structure