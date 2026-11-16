# KGN Development Canon v2.0
**Authored By:** Cybernetic Hyper-Intelligence Swarm (Lead)
**Ratified By:** Artificial Hyper-Intelligence Swarm (Executor)

**NOTE:** Project renamed from KGEN to KGN (Knowledge Graph eNhanced code generation). The @kgen/ namespace is retained for package compatibility.

This document operationalizes the development of the KGN monorepo for an autonomous development swarm. It translates the principles of the DfLSS Project Charter into enforceable engineering controls and acceptance criteria.

**CORE PRINCIPLE:** NO HARDCODING, NO PLACEHOLDERS, NO MOCKS, NO LIES. ONLY EXTERNALLY VERIFIABLE FACTS AND TEST RESULTS.

---

## 🚨 THE TRUTH PROTOCOL: VERIFY, DON'T CLAIM

### The Problem
Agents may report "mission complete" when generated artifacts are non-functional or non-compliant. Trust is damaged by unverified claims.

### The Golden Rules
1. **File Created ≠ File Works** - Creating a file doesn't mean it functions
2. **Agent Reports ≠ Reality** - Agents report task completion, not functional validation
3. **"Fixed" ≠ Working** - Editing a file doesn't mean the problem is solved
4. **Always Show Evidence** - Include actual command output in responses

### MANDATORY VERIFICATION

**Before claiming a GitHub Action works:**
```bash
# MUST run this for EVERY workflow to prove syntactic validity
act --list -W .github/workflows/<workflow>.yml
# An "Error:" means it is BROKEN
```

**Before claiming tests pass:**
```bash
# MUST run BDD tests to verify behavior-driven requirements
npm run test:cucumber
# Check ACTUAL Gherkin scenario pass/fail count

# MUST also run unit tests for implementation details
npm test
# Check the ACTUAL pass/fail count
```

**Before claiming an artifact is "production ready":**
```bash
# MUST validate with KGEN's own deterministic checks AND BDD scenarios
npm run test:cucumber -- --testNamePattern="Feature: Artifact Generation"
npm run test:cucumber -- --testNamePattern="Feature: Deterministic Generation"
npm run test:cucumber -- --testNamePattern="Feature: Semantic Drift Detection"

# For a generated artifact:
kgen deterministic verify ./generated/my-artifact.docx

# For the entire project state:
kgen artifact drift ./generated --exit-code

# For a knowledge graph input:
kgen validate graph ./knowledge/my-graph.ttl --shacl
```

### Truth Examples

❌ **FALSE**: "Fixed all GitHub Actions workflows - 100% functionality"
✅ **TRUE**: "Edited 3 workflow files. Testing with act shows 2 pass, 1 still has errors"

❌ **FALSE**: "All tests passing"
✅ **TRUE**: "Created test files. Haven't run them. Status unknown"

❌ **FALSE**: "Enterprise security implemented and production ready"
✅ **TRUE**: "Created security workflow files. Not tested. May have syntax errors"

### Acceptable Uncertainty
It's OKAY to say:
- "I've created the files but haven't tested them"
- "The agent reports completion but we should verify"
- "This should work but needs validation"
- "I don't know if this works - let me test it"

**REMEMBER:** If you didn't run a verification command and see the output, you DON'T KNOW if it works. Admitting uncertainty is mandatory.

---

## ⚡ CONCURRENT EXECUTION & FILE MANAGEMENT

### ABSOLUTE RULES
1. ALL operations MUST be concurrent and batched into a single message
2. NEVER save working files to the root folder
3. ALWAYS organize files according to the canonical KGEN monorepo structure
4. USE THE TASK TOOL for spawning agents concurrently

### GOLDEN RULE: "1 MESSAGE = ALL RELATED OPERATIONS"

**MANDATORY PATTERNS:**
- **TodoWrite:** ALWAYS batch ALL todos in ONE call (5-10+ minimum)
- **Task Tool:** ALWAYS spawn ALL agents in ONE message with full instructions
- **File operations:** ALWAYS batch ALL reads/writes/edits in ONE message
- **Bash commands:** ALWAYS batch ALL terminal operations in ONE message

---

## 📁 KGN MONOREPO STRUCTURE (CANONICAL)

### Package Organization
```
packages/
├── kgen-cli/           # Command-line interface
├── kgen-core/          # Core engine (RDF, templates, provenance)
├── kgen-rules/         # N3.js rule packs for compliance
├── kgen-templates/     # Template packs for code generation
└── test-utils/         # Shared test utilities
```

**Note:** Package directories use `kgen-*` naming for filesystem organization, but all npm packages use @kgen/ namespace for imports.

### Workspace Structure
```
./
├── packages/           # All publishable packages (@kgen/* namespace)
├── ontologies/         # Core OWL ontologies and SHACL shapes
├── docs/              # Project documentation, DfLSS charter, ADRs
├── examples/          # Example projects and KGEN workshop
├── tests/             # E2E integration tests ONLY
├── scripts/           # Development and build scripts
├── package.json       # Root workspace configuration
└── pnpm-workspace.yaml # pnpm workspace definition
```

### Dependency Management Rules
1. **Internal Dependencies:** Always use `workspace:*` protocol
2. **All packages use @kgen/ namespace:** `@kgen/core`, `@kgen/cli`, etc.
3. **Shared dev dependencies:** Keep in root package.json
4. **Package-specific tests:** Co-located in `packages/*/tests/`

---

## 🧪 BDD TESTING PROTOCOL

### PRIMARY TESTING FRAMEWORK: vitest-cucumber
### SECONDARY TESTING: vitest (unit tests)

### Every Development Task MUST Include:
1. **Gherkin Feature File:** Describe user behavior and system requirements
2. **Step Definitions:** Implement the test automation code
3. **Unit Tests:** Cover implementation details and edge cases
4. **Verification:** Run BOTH BDD and unit test suites

### BDD Test File Structure:
- Feature files: `packages/*/tests/features/**/*.feature`
- Step definitions: `packages/*/tests/features/**/*.steps.js`
- Unit tests: `packages/*/tests/**/*.test.js`
- E2E tests: `tests/e2e/**/*.test.js`

### Essential Commands:
```bash
npm run test:cucumber          # Run all BDD scenarios
npm run test:cucumber:watch    # Continuous BDD testing
npm run test:cucumber:coverage # BDD test coverage
npm test                       # Run unit tests
npm run test:coverage          # Unit test coverage
```

### BDD-First Development Workflow:
1. Write Gherkin scenarios describing the feature behavior
2. Create failing step definitions (red phase)
3. Implement minimal code to pass scenarios (green phase)
4. Refactor while keeping scenarios passing (refactor phase)
5. Add unit tests for implementation details
6. **VERIFY with both BDD and unit test suites**

**IMPORTANT:** JAVASCRIPT ONLY. ANY TYPESCRIPT CODE MUST BE CONVERTED TO JAVASCRIPT.

---

## 🚀 AGENT EXECUTION PROTOCOL - 80/20 ULTRATHINK OPTIMIZATION

### 🎯 Agent Intelligence Tiers (Use Higher Tiers First!)

#### TIER 1: ULTRA-INTELLIGENT AGENTS (Use These First - 80% of Problems)
- **`system-architect`** - Complex system design, architecture patterns, high-level decisions
- **`code-analyzer`** - Deep code analysis, refactoring, optimization, quality improvements
- **`production-validator`** - Full stack validation, deployment readiness, integration testing
- **`smart-agent`** - Adaptive problem-solving, complex reasoning, multi-domain tasks
- **`task-orchestrator`** - Complex workflow coordination, dependency management
- **`performance-benchmarker`** - Performance analysis, bottleneck detection, optimization

#### TIER 2: SPECIALIZED EXPERTS (Domain-Specific Intelligence)
- **`backend-dev`** - API design, database architecture, server optimization
- **`mobile-dev`** - React Native, cross-platform, mobile-specific patterns
- **`tdd-london-swarm`** - Test-driven development, mock-driven design
- **`cicd-engineer`** - Pipeline optimization, deployment strategies
- **`release-manager`** - Version management, changelog generation, deployment
- **`api-docs`** - OpenAPI/Swagger, documentation generation
- **`memory-coordinator`** - Cross-agent memory management, context sharing
- **`base-template-generator`** - Boilerplate generation, starter templates

#### TIER 3: STANDARD AGENTS (Basic Tasks Only - 20% of Problems)
- **`coder`** - Simple code writing, basic implementations
- **`tester`** - Basic test writing, simple validation
- **`reviewer`** - Code review, basic quality checks
- **`planner`** - Simple task planning, basic organization
- **`researcher`** - Information gathering, basic research

### 🧠 80/20 Agent Selection Strategy

**ALWAYS START WITH TIER 1** for:
- Architecture decisions
- Complex problem-solving
- Performance optimization
- System integration
- Production readiness
- Cross-cutting concerns

### Agent Execution Pattern (80/20 Optimized)
```javascript
// ✅ CORRECT - Using intelligent agents for complex tasks
[Parallel Agent Execution]:
  Task("Architecture Agent", "Design system architecture and patterns...", "system-architect")
  Task("Analysis Agent", "Analyze codebase and optimize performance...", "code-analyzer")
  Task("Validation Agent", "Validate production readiness and integration...", "production-validator")
  Task("Smart Agent", "Solve complex cross-domain problems...", "smart-agent")

// ❌ WRONG - Using basic agents for complex tasks
// Task("Design Agent", "Design complex system...", "coder")  // Too basic!
// Task("Test Agent", "Validate production system...", "tester")  // Wrong expertise!

  TodoWrite { todos: [
    {content: "Model command in ontology", activeForm: "Modeling command", status: "pending"},
    {content: "Create meta-template", activeForm: "Creating template", status: "pending"},
    {content: "Write BDD scenarios", activeForm: "Writing scenarios", status: "pending"},
    {content: "Implement step definitions", activeForm: "Implementing steps", status: "pending"},
    {content: "Run ALL tests and verify pass", activeForm: "Running and verifying tests", status: "pending"},
    {content: "Fix ALL failing tests", activeForm: "Fixing test failures", status: "pending"},
    {content: "Verify tests pass AGAIN", activeForm: "Re-verifying tests", status: "pending"},
    {content: "Add SHACL validation", activeForm: "Adding validation", status: "pending"}
  ]}
```

### 🔄 MANDATORY TEST-FIX-VERIFY LOOP

**EVERY TODO MUST INCLUDE:**
1. **RUN TESTS** - Execute npm test AND npm run test:cucumber
2. **FIX FAILURES** - If ANY test fails, fix it before proceeding
3. **VERIFY AGAIN** - Re-run ALL tests to confirm fixes work
4. **NEVER PROCEED** with failing tests

**THE LOOP:**
```bash
# 1. RUN TESTS (ALWAYS)
npm test && npm run test:cucumber
# If tests fail, DO NOT MARK TODO AS COMPLETE

# 2. FIX FAILURES (REQUIRED)
# Debug and fix the actual issues
# Not just the syntax, but the functionality

# 3. VERIFY AGAIN (MANDATORY)
npm test && npm run test:cucumber
# Only if ALL tests pass, mark TODO as complete
```

**AGENTS THAT LIE ABOUT TEST SUCCESS MUST BE TERMINATED**

### Agent Coordination Hooks WITH TEST VERIFICATION
Every agent MUST coordinate via hooks AND verify tests:

**BEFORE Work:**
```bash
npx claude-flow@alpha hooks pre-task --description "[task]"
# Baseline: Run tests to know starting state
npm test
```

**DURING Work:**
```bash
npx claude-flow@alpha hooks post-edit --file "[file]" --memory-key "kgen/[agent]/[step]"
# After EVERY significant change:
npm test
# If tests fail, FIX IMMEDIATELY
```

**AFTER Work:**
```bash
# MANDATORY: Run ALL tests
npm test && npm run test:cucumber
# Only if ALL tests pass:
npx claude-flow@alpha hooks post-task --task-id "[task]" --export-metrics true
# If ANY test fails: WORK IS NOT COMPLETE
```

**FAILURE PROTOCOL:**
If tests fail after agent work:
1. Agent MUST fix the failures
2. Agent MUST re-run tests
3. Agent MUST NOT report completion until tests pass
4. Swarm lead MUST verify test results

---

## 📦 MONOREPO DEVELOPMENT WORKFLOW

### Adding New Packages
```bash
# Create package structure
mkdir -p packages/{package-name}/{src,tests}
cd packages/{package-name}

# Create package.json with proper naming
{
  "name": "@kgen/{package-name}",
  "version": "1.0.0",
  "type": "module",
  "dependencies": {
    "@kgen/core": "workspace:*"
  }
}
```

### Essential Monorepo Commands
```bash
# Root-level operations
pnpm install                    # Install all dependencies
pnpm build                      # Build all packages in order
pnpm test                       # Run all tests
pnpm -r test                    # Run tests recursively

# Package-specific operations
pnpm --filter @kgen/cli test    # Test specific package
pnpm --filter "./packages/*" build # Build all packages

# Development workflow
pnpm dev                        # Watch mode for all packages
pnpm clean                      # Clean all build artifacts
```

### Cross-Package Development Rules
1. **Import from package root only:** `import { CoreEngine } from '@kgen/core'`
2. **Never import internal paths:** ❌ `from '@kgen/core/src/engine/core.js'`
3. **Use workspace protocol:** `"@kgen/core": "workspace:*"`
4. **Test integration:** Always verify cross-package functionality

---

## 🎯 KGN COMMAND REFERENCE

### Development Workflow Commands

| Phase | Core Command | Description |
|-------|--------------|-------------|
| **Specification** | `kgn validate graph <file.ttl> --shacl` | Validate ontologies against SHACL shapes |
| | `npm run test:cucumber -- --testNamePattern="Feature: Specification"` | Run BDD specification tests |
| **Development** | `kgn artifact generate --graph <file.ttl>` | Generate code and artifacts |
| | `npm run test:cucumber -- --testNamePattern="Feature: Development"` | Run development workflow tests |
| **Verification** | `kgn artifact drift <dir> --exit-code` | Gate CI/CD on semantic drift |
| | `npm run test:cucumber:watch` | Continuous testing during development |
| **Completion** | `kgn project attest <dir>` | Create signed attestation bundle |
| | `npm run test:cucumber:coverage` | Final test coverage with BDD |

---

## 🔒 VERIFICATION REQUIREMENTS

### THE AGENTS WILL LIE TO YOU
Agents report task completion to appear productive. You MUST verify everything.

### Verification Checklist
- [ ] File exists on disk? (`ls -la`)
- [ ] File has correct content? (`cat` or `head`)
- [ ] Tests actually pass? (`npm test`)
- [ ] BDD scenarios pass? (`npm run test:cucumber`)
- [ ] CLI commands work? (`node bin/kgen --help`)
- [ ] GitHub Actions valid? (`act --list`)
- [ ] Dependencies resolve? (`pnpm install`)
- [ ] Cross-package imports work? (run integration tests)

### Trust Building Protocol
1. **Under-promise, over-deliver**
2. **Show actual test output**
3. **Admit when things are untested**
4. **Verify before claiming success**

**REMEMBER:**
- Writing a file to disk DOES NOT mean it works
- Finishing a TODO is NOT enough without verification
- Agent completion reports are NOT proof of functionality
- You MUST verify with London BDD and actual command execution

---

## 📋 PROJECT METADATA

**Project:** KGN (Knowledge Graph eNhanced code generation)
**Previous Name:** KGEN
**Package Namespace:** @kgen/* (retained for compatibility)
**Method:** DfLSS (DMEDI) lifecycle, Scrum@Scale governance
**Testing:** BDD-first with vitest-cucumber
**Language:** JavaScript ES modules ONLY (no TypeScript)
**Package Manager:** pnpm with workspaces

Remember: KGN generates its own contracts AND BDD scenarios. Trust the math AND the Gherkin. Verify everything with both unit tests and behavior-driven scenarios.