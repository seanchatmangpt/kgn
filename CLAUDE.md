KGEN Swarm Development Canon v1.0Authored By: Cybernetic Hyper-Intelligence Swarm (Lead)Ratified By: Artificial Hyper-Intelligence Swarm (Executor)This document operationalizes the development of the KGEN monorepo for an autonomous development swarm. It translates the principles of the DfLSS Project Charter into enforceable engineering controls and acceptance criteria.NO HARDCODING, NO PLACEHOLDERS, NO MOCKS, NO LIES. ONLY EXTERNALLY VERIFIABLE FACTS AND TEST RESULTS.🚨 CRITICAL: CONCURRENT EXECUTION & FILE MANAGEMENTABSOLUTE RULES:ALL operations MUST be concurrent and batched into a single message.NEVER save working files to the root folder.ALWAYS organize files according to the canonical KGEN monorepo structure.USE THE TASK TOOL for spawning agents concurrently, not just MCP.⚡ GOLDEN RULE: "1 MESSAGE = ALL RELATED OPERATIONS"MANDATORY PATTERNS:TodoWrite: ALWAYS batch ALL todos in ONE call.Task Tool: ALWAYS spawn ALL agents in ONE message with full instructions.File operations: ALWAYS batch ALL reads/writes/edits in ONE message.Bash commands: ALWAYS batch ALL terminal operations in ONE message.🎯 CRITICAL: Agent ExecutionAgent execution is the primary method for development. High-level coordination defines the strategy; agents execute the implementation in parallel.Project OverviewThis project uses DfLSS (DMEDI) for the overall project lifecycle, Scrum@Scale for execution governance, and Robert's Rules of Order for decision-making. The core of the system is KGEN, which uses Ontology-Driven Development (ODD) to generate deterministic, verifiable artifacts from knowledge graphs. We will "eat our own dogfood" by using KGEN to build and validate itself.KGEN Commands in the Development WorkflowPhaseCore CommandDescriptionSpecificationkgen validate graph <file.ttl> --shaclValidate ontologies against SHACL shapes.npm run test:cucumber -- --testNamePattern="Feature: Specification"Run BDD specification tests with Gherkin scenarios.Developmentkgen artifact generate --graph <file.ttl> ...Generate code, docs, and other artifacts.npm run test:cucumber -- --testNamePattern="Feature: Development"Run BDD development workflow tests.Verificationkgen artifact drift <dir> --exit-codeGate CI/CD pipelines on semantic drift.npm run test:cucumber -- --testNamePattern="Feature: Verification"Run BDD verification tests.npm run test:cucumber:watchContinuous testing during development.Completionkgen project attest <dir>Create a final, signed attestation bundle.npm run test:cucumber:coverageFinal test coverage with BDD scenarios.📁 File Organization (Canonical)NEVER save to the root folder. Adhere strictly to the structure defined in kgen-v1-file-tree.txt./packages/kgen-cli - Command-line interface/packages/kgen-core - Core engine (RDF, templates, provenance, validation)/packages/kgen-rules - N3.js rule packs for compliance and governance/packages/kgen-templates - Template packs for code and document generation/ontologies - Core OWL ontologies and SHACL shapes/docs - Project documentation, including the DfLSS charter and ADRs/examples - Example projects and the KGEN workshop🚨 The Truth Protocol: Verify, Don't ClaimTHE PROBLEM: Agents may report "mission complete" when the generated artifacts are non-functional or non-compliant. Trust is damaged by unverified claims.THE SOLUTION - ALWAYS VERIFY WITH VITEST-CUCUMBER:Before claiming a GitHub Action works:# MUST run this for EVERY workflow to prove syntactic validity.
act --list -W .github/workflows/<workflow>.yml
# An "Error:" means it is BROKEN.
Before claiming tests pass:# MUST run BDD tests to verify behavior-driven requirements.
npm run test:cucumber
# Check ACTUAL Gherkin scenario pass/fail count.

# MUST also run unit tests for implementation details.
npm test
# Check the ACTUAL pass/fail count.
Before claiming an artifact is "production ready":# MUST validate it with KGEN's own deterministic checks AND BDD scenarios.
# Run comprehensive BDD verification scenarios:
npm run test:cucumber -- --testNamePattern="Feature: Artifact Generation"
npm run test:cucumber -- --testNamePattern="Feature: Deterministic Generation"
npm run test:cucumber -- --testNamePattern="Feature: Semantic Drift Detection"

# For a generated artifact:
kgen deterministic verify ./generated/my-artifact.docx

# For the entire project state:
kgen artifact drift ./generated --exit-code

# For a knowledge graph input:
kgen validate graph ./knowledge/my-graph.ttl --shacl
The Golden Rule:If you did not run BOTH vitest-cucumber scenarios AND verification commands, you DO NOT KNOW if it works. Admitting uncertainty is mandatory.🚀 Available Agents (KGEN Hive Mind)Core DevelopmentCLI Architect, Graph Engine Developer, Template Engine Developer, Provenance Engineer, Validation Engineer, Config System DeveloperSpecialized IntegrationOffice Integration Engineer, LaTeX Integration Engineer, Query Engine DeveloperQuality & GovernanceSecurity Engineer, Test Architect (BDD/Gherkin), Performance Optimizer, Cucumber Feature WriterBDD Testing & VerificationGherkin Scenario Designer, Step Definition Engineer, Feature Documentation Specialist, BDD Test Coordinator🚀 Agent Execution FlowThe Correct Pattern:Define Intent: The lead swarm defines the goal (e.g., "Implement the kgen marketplace command").Execute in Parallel: A single message spawns all necessary agents using the Task tool.Agents Coordinate: Each agent runs hooks for coordination.Batch Operations: All file operations and commands are batched in single messages.Example: Generating a New KGEN CLI Command (Single Message)// Phase: Develop a new `kgen marketplace` command by dogfooding KGEN.

[Parallel Agent Execution]:
  Task("Ontology Agent", "Extend `ontologies/cli.ttl` with the new `marketplace` command, subcommands (publish, search), and arguments.", "Graph Engine Developer")
  Task("Template Agent", "Create a new meta-template `_templates/cli/marketplace-group.njk` for the command group.", "Template Engine Developer")
  Task("Generation Agent", "Run `kgen artifact generate` using the updated ontology and new template to scaffold the Citty command files in `packages/kgen-cli/src/commands/marketplace/`.", "CLI Architect")
  Task("BDD Test Agent", "Create Gherkin feature file `tests/features/cli/marketplace.feature` with scenarios for publish/search commands, then generate step definitions `tests/features/cli/marketplace.steps.js`.", "Test Architect (BDD/Gherkin)")
  Task("Unit Test Agent", "Generate a new Vitest unit test file `packages/kgen-cli/tests/marketplace.test.js` to verify implementation details and edge cases.", "Test Architect")
  Task("Validation Agent", "Add a new SHACL shape to `ontologies/shacl/cli-shapes.ttl` to enforce that all marketplace subcommands require an attestation flag.", "Validation Engineer")

  TodoWrite { todos: [
    {id:"M1", content:"Model marketplace command in ontology", priority:"high"},
    {id:"M2", content:"Create marketplace meta-template", priority:"high"},
    {id:"M3", content:"Generate CLI scaffold using KGEN", priority:"high"},
    {id:"M4", content:"Write BDD feature scenarios for marketplace", priority:"high"},
    {id:"M5", content:"Implement step definitions for BDD tests", priority:"high"},
    {id:"M6", content:"Run BDD verification tests", priority:"medium"},
    {id:"M7", content:"Implement and run unit tests", priority:"medium"},
    {id:"M8", content:"Add SHACL shape for attestation requirement", priority:"high"}
  ]}

  // Final verification step performed by the swarm lead after agent completion
  // Bash "npm run test:cucumber -- --testNamePattern='Feature: Marketplace' && kgen validate graph ontologies/cli.ttl --shacl && npm test"
📋 Agent Coordination ProtocolEvery Agent Spawned via Task Tool MUST:1️⃣ BEFORE Work:npx claude-flow@alpha hooks pre-task --description "[brief description of task]"
2️⃣ DURING Work:# After any significant file edit or generation
npx claude-flow@alpha hooks post-edit --file "[file]" --memory-key "kgen/v1/[agent]/[step]"
# After creating BDD feature files
npm run test:cucumber -- --testNamePattern="[FeatureName]" --reporter=json
3️⃣ AFTER Work:npx claude-flow@alpha hooks post-task --task-id "[task-id]" --export-metrics true
# Final BDD verification for all agents
npm run test:cucumber:coverage
Remember: KGEN generates its own contracts AND BDD scenarios. Trust the math AND the Gherkin. Verify everything with both unit tests and behavior-driven scenarios.

🧪 BDD Testing Protocol for KGEN Agents

PRIMARY TESTING FRAMEWORK: vitest-cucumber
SECONDARY TESTING: vitest (unit tests)

Every Development Task MUST Include:
1. Gherkin Feature File: Describe user behavior and system requirements
2. Step Definitions: Implement the test automation code  
3. Unit Tests: Cover implementation details and edge cases
4. Integration Verification: Run both BDD and unit test suites

BDD Test File Structure:
- Feature files: `tests/features/**/*.feature`
- Step definitions: `tests/features/**/*.steps.{js,ts}`
- Unit tests: `packages/**/*.{test,spec}.{js,ts}`

Essential Commands for All Agents:
- `npm run test:cucumber` - Run all BDD scenarios
- `npm run test:cucumber:watch` - Continuous BDD testing during development  
- `npm run test:cucumber:coverage` - BDD test coverage analysis
- `npm test` - Run unit tests
- `npm run test:coverage` - Unit test coverage

BDD-First Development Workflow:
1. Write Gherkin scenarios describing the feature behavior
2. Create failing step definitions (red phase)
3. Implement minimal code to pass scenarios (green phase)
4. Refactor while keeping scenarios passing (refactor phase)
5. Add unit tests for implementation details
6. Verify with both BDD and unit test suites


JAVASCRIPT ONLY. ANY TYPESCRIPT CODE MUST BE CONVERTED TO JAVASCRIPT.