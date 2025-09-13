@cli @commands
Feature: KGEN CLI Commands
  As a KGEN user,
  I want to use the command-line interface to manage knowledge graphs and artifacts,
  So that I can integrate KGEN into my development workflows.

  Background:
    Given I have KGEN CLI installed
    And I am in a valid KGEN project directory

  @help @documentation
  Scenario: Display help information
    When I run "kgen --help"
    Then I should see the main command usage
    And I should see all available subcommands listed

  @config @setup
  Scenario: Initialize new KGEN project
    Given I am in an empty directory "test-project"
    When I run "kgen init"
    Then a "kgen.config.js" file should be created
    And the config should contain default template paths
    And the config should contain default output directories

  @artifact @generation
  Scenario Outline: Artifact generation commands
    Given a valid knowledge graph at "<GraphPath>"
    And a template at "<TemplatePath>"
    When I run "kgen artifact generate --graph <GraphPath> --template <TemplateName>"
    Then an artifact should be generated
    And the generation should complete successfully

    Examples:
      | GraphPath               | TemplatePath                    | TemplateName    |
      | "knowledge/data.ttl"    | "_templates/code/class.njk"     | "code/class"    |
      | "knowledge/api.ttl"     | "_templates/docs/readme.njk"    | "docs/readme"   |
      | "knowledge/config.ttl"  | "_templates/config/env.njk"     | "config/env"    |

  @validation @graph
  Scenario: Graph validation commands
    Given a knowledge graph file "knowledge/invalid.ttl"
    And SHACL shapes at "shapes/constraints.ttl"
    When I run "kgen validate graph knowledge/invalid.ttl --shacl"
    Then the validation should report any constraint violations
    And the output should be in JSON format

  @drift @detection
  Scenario: Drift detection commands
    Given previously generated artifacts in "generated/"
    And a modified knowledge graph
    When I run "kgen artifact drift generated/ --exit-code"
    Then the command should detect semantic changes
    And exit with appropriate status code

  @cache @management
  Scenario Outline: Cache management commands
    When I run "kgen cache <Command>"
    Then the cache operation should complete successfully

    Examples:
      | Command |
      | "show"  |
      | "stats" |
      | "gc"    |

  @graph @operations
  Scenario Outline: Graph operations
    Given a knowledge graph "knowledge/test.ttl"
    When I run "kgen graph <Operation> knowledge/test.ttl"
    Then the graph operation should complete successfully
    And provide meaningful output

    Examples:
      | Operation |
      | "hash"    |
      | "diff"    |

  @error @handling
  Scenario: Error handling for invalid commands
    When I run "kgen invalid-command"
    Then I should see an error message
    And the CLI should suggest valid alternatives
    And exit with non-zero status code

  @verbose @logging
  Scenario: Verbose output mode
    Given a valid KGEN operation
    When I run the command with "--verbose" flag
    Then I should see detailed logging information
    And intermediate processing steps should be displayed