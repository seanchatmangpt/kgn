Feature: KGEN Core Functionality Validation
  As a developer using KGEN,
  I need to verify that all core capabilities work correctly,
  So that I can generate deterministic, verifiable artifacts from knowledge graphs.

  Background:
    Given a clean KGEN project directory named "test-project"
    And the directory contains a "kgen.config.js" file
    And the directory contains a knowledge graph file at "knowledge/project-data.ttl"

  Scenario: Basic project validation
    When I run the KGEN command "validate graph knowledge/project-data.ttl --shacl"
    Then the command must exit with code 0

  Scenario: Deterministic artifact generation
    Given the template "_templates/code/component.njk" exists
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component" and capture the output file path
    And I record the SHA256 hash of the generated artifact
    And I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template code/component" a second time
    And I record the SHA256 hash of the second generated artifact
    Then the first hash must be identical to the second hash

  Scenario Outline: Multi-format artifact generation
    Given the template "<TemplatePath>" exists
    When I run the KGEN command "artifact generate --graph knowledge/project-data.ttl --template <TemplateName>"
    Then an artifact with the extension "<Extension>" must be generated
    And the generated artifact file must not be empty

    Examples:
      | TemplateName    | TemplatePath                      | Extension |
      | code/component  | _templates/code/component.njk     | .js       |
      | docs/readme     | _templates/docs/readme.njk        | .md       |
      | config/deployment | _templates/config/deployment.njk | .yml      |