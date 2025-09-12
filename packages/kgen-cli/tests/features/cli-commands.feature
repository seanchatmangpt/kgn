Feature: KGEN CLI Commands
  As a developer
  I want to use KGEN CLI commands
  So that I can generate deterministic artifacts from knowledge graphs

  Background:
    Given the KGEN CLI is installed
    And I am in a project directory

  Scenario: Display help information
    When I run "kgen --help"
    Then I should see the CLI help text
    And the help should contain available commands

  Scenario: Validate a knowledge graph
    Given I have a valid RDF file "test.ttl"
    When I run "kgen validate graph test.ttl"
    Then the command should succeed
    And I should see validation results

  Scenario: Generate artifacts from ontology
    Given I have a valid ontology file "ontology.ttl"
    And I have a template configuration
    When I run "kgen artifact generate --graph ontology.ttl"
    Then artifacts should be generated
    And the artifacts should be deterministic

  Scenario: Check for semantic drift
    Given I have generated artifacts in a directory
    When I run "kgen artifact drift ./generated --exit-code"
    Then the drift check should complete
    And I should get an appropriate exit code