@core @migration @deterministic
Feature: KGEN Core Functionality Migration and Validation
  As a member of the KGEN Swarm,
  I need to verify that all critical capabilities from the 'unjucks' prototype are correctly implemented in KGEN v1,
  So that we can ensure a production-ready, deterministic, and verifiable artifact engine.

  Background:
    Given a clean KGEN project directory named "kgen-v1-test"
    And the directory contains a "kgen.config.js" file
    And the directory contains a knowledge graph file at "knowledge/project-data.ttl"
    And the directory contains a SHACL rules file at "rules/project-gates.ttl"
    And the directory contains a templates folder at "_templates/"

  @deterministic @artifacts
  Scenario: Deterministic Artifact Generation
    Given the template "_templates/code/component.njk" exists
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component" and capture the output file path
    And I record the SHA256 hash of the generated artifact
    And I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component" a second time
    And I record the SHA256 hash of the second generated artifact
    Then the first hash must be identical to the second hash

  @provenance @attestation
  Scenario: Provenance Attestation
    Given the template "_templates/config/deployment.njk" exists
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template config/deployment --attest"
    Then an attestation file with a ".attest.json" extension must be created alongside the artifact
    And the attestation file must be valid JSON
    And the attestation JSON must contain a "generation.graphHash" matching the hash of "knowledge/project-data.ttl"
    And the attestation JSON must contain a "artifact.hash" matching the hash of the generated artifact

  @drift @cicd @semantic
  Scenario: Semantic Drift Detection in CI/CD
    Given a set of artifacts has been generated from "knowledge/project-data.ttl"
    And a project lockfile exists
    When I make a semantic change to the "knowledge/project-data.ttl" file
    And I run the KGEN command "artifact drift ./generated --exit-code"
    Then the command must exit with code 3

  @validation @shacl @gates
  Scenario: SHACL-Only Validation Gate
    Given the SHACL file "rules/project-gates.ttl" defines a constraint that requires a "dct:title" for all projects
    And the knowledge graph "knowledge/project-data.ttl" is missing the "dct:title" property for a project
    When I run the KGEN command "validate graph knowledge/project-data.ttl --shacl"
    Then the command must fail
    And the JSON output must report a SHACL validation error

  @multi-format @office @latex
  Scenario Outline: Multi-Format Artifact Generation (Office & LaTeX)
    Given the template "<TemplatePath>" exists
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template <TemplateName>"
    Then an artifact with the extension "<Extension>" must be generated
    And the generated artifact file must not be empty

    Examples:
      | TemplateName              | TemplatePath                            | Extension |
      | "office/report"           | "_templates/office/report.docx.njk"     | ".docx"   |
      | "office/presentation"     | "_templates/office/presentation.pptx.njk"| ".pptx"   |
      | "office/spreadsheet"      | "_templates/office/spreadsheet.xlsx.njk"| ".xlsx"   |
      | "latex/report"            | "_templates/latex/report.tex.njk"       | ".tex"    |

  @frontmatter @injection @workflow
  Scenario: Frontmatter Workflow - Injection
    Given the template "_templates/code/injector.njk" contains frontmatter with "inject: true" and "after: // INJECT_POINT"
    And a target file "src/index.js" exists with the content "// INJECT_POINT"
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/injector"
    Then the file "src/index.js" must be modified
    And its content must contain the rendered template output after the "// INJECT_POINT" marker

  @frontmatter @conditional @skip
  Scenario: Frontmatter Workflow - Conditional Skip
    Given the template "_templates/code/conditional.njk" contains frontmatter with "skipIf: 'isProduction == true'"
    And the generation context includes the variable "isProduction" set to true
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/conditional"
    Then no new artifact file should be created