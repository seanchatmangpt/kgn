KGEN Swarm Development Canon v1.0Authored By: Cybernetic Hyper-Intelligence Swarm (Lead)Ratified By: Artificial Hyper-Intelligence Swarm (Executor)This document operationalizes the development of the KGEN monorepo for an autonomous development swarm. It translates the principles of the DfLSS Project Charter into enforceable engineering controls and acceptance criteria.NO HARDCODING, NO PLACEHOLDERS, NO MOCKS, NO LIES. ONLY EXTERNALLY VERIFIABLE FACTS AND TEST RESULTS.🚨 CRITICAL: CONCURRENT EXECUTION & FILE MANAGEMENTABSOLUTE RULES:ALL operations MUST be concurrent and batched into a single message.NEVER save working files to the root folder.ALWAYS organize files according to the canonical KGEN monorepo structure.USE THE TASK TOOL for spawning agents concurrently, not just MCP.⚡ GOLDEN RULE: "1 MESSAGE = ALL RELATED OPERATIONS"MANDATORY PATTERNS:TodoWrite: ALWAYS batch ALL todos in ONE call.Task Tool: ALWAYS spawn ALL agents in ONE message with full instructions.File operations: ALWAYS batch ALL reads/writes/edits in ONE message.Bash commands: ALWAYS batch ALL terminal operations in ONE message.🎯 CRITICAL: Agent ExecutionAgent execution is the primary method for development. High-level coordination defines the strategy; agents execute the implementation in parallel.Project OverviewThis project uses DfLSS (DMEDI) for the overall project lifecycle, Scrum@Scale for execution governance, and Robert's Rules of Order for decision-making. The core of the system is KGEN, which uses Ontology-Driven Development (ODD) to generate deterministic, verifiable artifacts from knowledge graphs. We will "eat our own dogfood" by using KGEN to build and validate itself.KGEN Commands in the Development WorkflowPhaseCore CommandDescriptionSpecificationkgen validate graph <file.ttl> --shaclValidate ontologies against SHACL shapes.Developmentkgen artifact generate --graph <file.ttl> ...Generate code, docs, and other artifacts.Verificationkgen artifact drift <dir> --exit-codeGate CI/CD pipelines on semantic drift.Completionkgen project attest <dir>Create a final, signed attestation bundle.📁 File Organization (Canonical)NEVER save to the root folder. Adhere strictly to the structure defined in kgen-v1-file-tree.txt./packages/kgen-cli - Command-line interface/packages/kgen-core - Core engine (RDF, templates, provenance, validation)/packages/kgen-rules - N3.js rule packs for compliance and governance/packages/kgen-templates - Template packs for code and document generation/ontologies - Core OWL ontologies and SHACL shapes/docs - Project documentation, including the DfLSS charter and ADRs/examples - Example projects and the KGEN workshop🚨 The Truth Protocol: Verify, Don't ClaimTHE PROBLEM: Agents may report "mission complete" when the generated artifacts are non-functional or non-compliant. Trust is damaged by unverified claims.THE SOLUTION - ALWAYS VERIFY:Before claiming a GitHub Action works:# MUST run this for EVERY workflow to prove syntactic validity.
act --list -W .github/workflows/<workflow>.yml
# An "Error:" means it is BROKEN.
Before claiming tests pass:# MUST actually run the tests and show the output.
npm test
# Check the ACTUAL pass/fail count.
Before claiming an artifact is "production ready":# MUST validate it with KGEN's own deterministic checks.
# For a generated artifact:
kgen deterministic verify ./generated/my-artifact.docx

# For the entire project state:
kgen artifact drift ./generated --exit-code

# For a knowledge graph input:
kgen validate graph ./knowledge/my-graph.ttl --shacl
The Golden Rule:If you did not run a verification command and see the output, you DO NOT KNOW if it works. Admitting uncertainty is mandatory.🚀 Available Agents (KGEN Hive Mind)Core DevelopmentCLI Architect, Graph Engine Developer, Template Engine Developer, Provenance Engineer, Validation Engineer, Config System DeveloperSpecialized IntegrationOffice Integration Engineer, LaTeX Integration Engineer, Query Engine DeveloperQuality & GovernanceSecurity Engineer, Test Architect, Performance Optimizer🚀 Agent Execution FlowThe Correct Pattern:Define Intent: The lead swarm defines the goal (e.g., "Implement the kgen marketplace command").Execute in Parallel: A single message spawns all necessary agents using the Task tool.Agents Coordinate: Each agent runs hooks for coordination.Batch Operations: All file operations and commands are batched in single messages.Example: Generating a New KGEN CLI Command (Single Message)// Phase: Develop a new `kgen marketplace` command by dogfooding KGEN.

[Parallel Agent Execution]:
  Task("Ontology Agent", "Extend `ontologies/cli.ttl` with the new `marketplace` command, subcommands (publish, search), and arguments.", "Graph Engine Developer")
  Task("Template Agent", "Create a new meta-template `_templates/cli/marketplace-group.njk` for the command group.", "Template Engine Developer")
  Task("Generation Agent", "Run `kgen artifact generate` using the updated ontology and new template to scaffold the Citty command files in `packages/kgen-cli/src/commands/marketplace/`.", "CLI Architect")
  Task("Test Agent", "Generate a new Vitest test file `packages/kgen-cli/tests/marketplace.test.js` to verify the new command's arguments and output schema.", "Test Architect")
  Task("Validation Agent", "Add a new SHACL shape to `ontologies/shacl/cli-shapes.ttl` to enforce that all marketplace subcommands require an attestation flag.", "Validation Engineer")

  TodoWrite { todos: [
    {id:"M1", content:"Model marketplace command in ontology", priority:"high"},
    {id:"M2", content:"Create marketplace meta-template", priority:"high"},
    {id:"M3", content:"Generate CLI scaffold using KGEN", priority:"high"},
    {id:"M4", content:"Implement and run verification tests", priority:"medium"},
    {id:"M5", content:"Add SHACL shape for attestation requirement", priority:"high"}
  ]}

  // Final verification step performed by the swarm lead after agent completion
  // Bash "kgen validate graph ontologies/cli.ttl --shacl && npm test"
📋 Agent Coordination ProtocolEvery Agent Spawned via Task Tool MUST:1️⃣ BEFORE Work:npx claude-flow@alpha hooks pre-task --description "[brief description of task]"
2️⃣ DURING Work:# After any significant file edit or generation
npx claude-flow@alpha hooks post-edit --file "[file]" --memory-key "kgen/v1/[agent]/[step]"
3️⃣ AFTER Work:npx claude-flow@alpha hooks post-task --task-id "[task-id]" --export-metrics true
Remember: KGEN generates its own contracts. Trust the math, not the claims. Verify everything.