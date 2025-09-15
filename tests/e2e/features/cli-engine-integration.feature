Feature: CLI Engine Integration
  As a developer using KGEN
  I want the CLI to use the new engine.mjs for artifact generation
  So that I get deterministic, canonical output through the ports & adapters architecture

  Background:
    Given I have a clean test environment
    And I have initialized a KGEN project with the new engine
    And I have created test knowledge graphs and templates

  Scenario: CLI uses new engine for artifact generation
    Given I have a valid knowledge graph "test-model.ttl"
    And I have a template file "test-template.njk"
    When I run "kgen artifact generate --graph test-model.ttl --template test-template.njk --output generated"
    Then the command should succeed
    And the output should contain engine-generated content
    And an attestation file should be created
    And the content should be deterministic

  Scenario: Engine processes knowledge graphs through CLI
    Given I have a knowledge graph with entities and relationships
    And I have a template that uses entities from the graph
    When I generate artifacts using the CLI
    Then the engine should build canonical context
    And the template should render with entity data
    And the output should include slices and merkle hashes

  Scenario: CLI integrates with ports & adapters architecture
    Given I have initialized the CAS storage
    And I have valid frontmatter configuration
    When I run artifact generation through CLI
    Then the engine should use the correct ports (cas, git, hash, sign, rdf, canon, tpl, registry, uri)
    And the deterministic context should include seed, timezone, and toolchain
    And the output should be canonically formatted

  Scenario: Error handling through engine integration
    Given I have an invalid knowledge graph
    When I try to generate artifacts using the CLI
    Then the engine should fail gracefully
    And the CLI should show proper error messages
    And the JSON output should include error details

  Scenario: Interactive CLI with engine integration
    Given I am in interactive mode
    When I run "kgen artifact generate" without arguments
    Then the CLI should prompt for required inputs
    And after providing inputs, the engine should process normally
    And the output should be identical to non-interactive mode

  Scenario: Complete CLI-to-engine-to-output workflow
    Given I have a complete KGEN project setup
    When I run the full workflow through CLI
    Then the engine should load contracts correctly
    Then the engine should build canonical context
    Then the engine should render templates deterministically
    Then the engine should generate proofs and attestations
    And all files should be created with proper hashes