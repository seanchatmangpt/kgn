Feature: KGEN CLI Artifact Generation
  As a KGEN developer
  I want to generate artifacts from knowledge graphs
  So that I can create deterministic, verifiable outputs

  Background:
    Given I have a KGEN project initialized
    And I have sample ontology files
    And I have template files configured

  Scenario: Generate code artifacts from ontology
    Given I have an ontology file "cli-ontology.ttl" with CLI commands defined
    And I have templates in "templates/cli/"
    When I run "kgen artifact generate --graph cli-ontology.ttl --template-dir templates/cli/ --output-dir generated/"
    Then the command should exit with code 0
    And the output should contain "Generated 5 artifacts"
    And the directory "generated/" should contain generated files
    And all generated files should be deterministic
    And all generated files should pass validation

  Scenario: Generate with specific output format
    Given I have an ontology file "api-ontology.ttl"
    When I run "kgen artifact generate --graph api-ontology.ttl --format typescript --output-dir dist/"
    Then the command should exit with code 0
    And the directory "dist/" should contain TypeScript files
    And all TypeScript files should compile successfully

  Scenario: Generate with custom variables
    Given I have an ontology file "config-ontology.ttl"
    When I run "kgen artifact generate --graph config-ontology.ttl --var author='KGEN Team' --var version='1.0.0'"
    Then the command should exit with code 0
    And the generated files should contain the custom variables
    And the metadata should include generation timestamp

  Scenario: Generate and verify determinism
    Given I have an ontology file "test-ontology.ttl"
    When I run "kgen artifact generate --graph test-ontology.ttl --output-dir first/" 
    And I run "kgen artifact generate --graph test-ontology.ttl --output-dir second/"
    Then both output directories should have identical contents
    And the checksums should match exactly

  Scenario: Handle generation errors gracefully
    Given I have an invalid ontology file "broken-ontology.ttl"
    When I run "kgen artifact generate --graph broken-ontology.ttl"
    Then the command should exit with code 1
    And the output should contain error details
    And no partial artifacts should be created