https://vitest-cucumber.miceli.click/get-started/presentation

Skip to content

vitest-cucumber

Search
⌘
K
github
Select theme
Auto
Presentation
Installation
Configuration
Browser mode
Setup
Gherkin
Scenario
Use Scenario Outline
Mapped examples
Background
Rule
Hooks
Predefine steps
Structure context
skip / only
Tags
Sequentially / Async
Step expressions
DocStrings
Date tables
Spoken language
Load feature from text
On this page
Overview
About vitest-cucumber
Example
Playground
Next steps
Presentation
About vitest-cucumber
vitest-cucumber is an opiniated tool to write acceptance tests following the Gherkin syntax, designed to be used specifically with Vitest.

This package was originally inspirated by jest-cucumber.

Example
A Gherkin Feature is written in a .feature file. Example:

example.feature
Feature: use vitest-cucumber with vitest
    Scenario: Run unit tests
        Given I have installed vitest-cucumber
        And   I have a feature like "example.feature"
        When  I run vitest-cucumber
        Then  My feature file is parsed
        And   I can test my scenarios

You can then use it with vitest-cucumber:

example-feature.spec.ts
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber'

const feature = await loadFeature('./example.feature')

describeFeature(feature, ({ Scenario }) => {
    Scenario('Run unit tests', ({ Given, When, Then, And }) => {
        Given('I have installed vitest-cucumber', () => {})
        And('I have a feature like "example.feature"', () => {})
        When('I run vitest-cucumber', () => {})
        Then('My feature file is parsed', () => {})
        And('I can test my scenarios', () => {})
    })
})

Playground
Do not take the word for it, try it out yourself in the following playground.


Next steps
If you are interested, you can install it here.

Next
Installation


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

  Scenario: Deterministic Artifact Generation
    Given the template "_templates/code/component.njk" exists
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component" and capture the output file path
    And I record the SHA256 hash of the generated artifact
    And I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component" a second time
    And I record the SHA256 hash of the second generated artifact
    Then the first hash must be identical to the second hash

  Scenario: Provenance Attestation
    Given the template "_templates/config/deployment.njk" exists
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template config/deployment --attest"
    Then an attestation file with a ".attest.json" extension must be created alongside the artifact
    And the attestation file must be valid JSON
    And the attestation JSON must contain a "generation.graphHash" matching the hash of "knowledge/project-data.ttl"
    And the attestation JSON must contain a "artifact.hash" matching the hash of the generated artifact

  Scenario: Semantic Drift Detection in CI/CD
    Given a set of artifacts has been generated from "knowledge/project-data.ttl"
    And a project lockfile exists
    When I make a semantic change to the "knowledge/project-data.ttl" file
    And I run the KGEN command "artifact drift ./generated --exit-code"
    Then the command must exit with code 3

  Scenario: SHACL-Only Validation Gate
    Given the SHACL file "rules/project-gates.ttl" defines a constraint that requires a "dct:title" for all projects
    And the knowledge graph "knowledge/project-data.ttl" is missing the "dct:title" property for a project
    When I run the KGEN command "validate graph knowledge/project-data.ttl --shacl"
    Then the command must fail
    And the JSON output must report a SHACL validation error

  Scenario Outline: Multi-Format Artifact Generation (Office & LaTeX)
    Given the template "<TemplatePath>" exists
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template <TemplateName>"
    Then an artifact with the extension "<Extension>" must be generated
    And the generated artifact file must not be empty

    Examples:
      | TemplateName              | TemplatePath                           | Extension |
      | "office/report"           | "_templates/office/report.docx.njk"    | ".docx"   |
      | "office/presentation"     | "_templates/office/presentation.pptx.njk"| ".pptx"   |
      | "office/spreadsheet"      | "_templates/office/spreadsheet.xlsx.njk"| ".xlsx"   |
      | "latex/report"            | "_templates/latex/report.tex.njk"      | ".tex"    |

  Scenario: Frontmatter Workflow - Injection
    Given the template "_templates/code/injector.njk" contains frontmatter with "inject: true" and "after: // INJECT_POINT"
    And a target file "src/index.js" exists with the content "// INJECT_POINT"
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/injector"
    Then the file "src/index.js" must be modified
    And its content must contain the rendered template output after the "// INJECT_POINT" marker

  Scenario: Frontmatter Workflow - Conditional Skip
    Given the template "_templates/code/conditional.njk" contains frontmatter with "skipIf: 'isProduction == true'"
    And the generation context includes the variable "isProduction" set to true
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/conditional"
    Then no new artifact file should be created
