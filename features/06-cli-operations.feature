Feature: CLI Operations and Commands
  As a KGEN user
  I want to use a command-line interface for all operations
  So that I can integrate KGEN into my development workflow

  Background:
    Given I have a KGEN CLI available

  @cli @help
  Scenario: Display help information
    When I run "kgen --help"
    Then the help information should be displayed
    And all available commands should be listed
    And command usage examples should be shown

  @cli @version
  Scenario: Display version information
    When I run "kgen --version"
    Then the KGEN version should be displayed
    And the version should match expected format

  @cli @init
  Scenario: Initialize KGEN project
    Given I have an empty directory
    When I run "kgen init"
    Then a kgen.config.js file should be created
    And default templates directory should be created
    And example RDF files should be created

  @cli @generate
  Scenario: Generate code from CLI
    Given I have a configured KGEN project
    When I run "kgen generate --template component --name Button"
    Then the generation process should execute
    And generated files should be created
    And success message should be displayed

  @cli @validate
  Scenario: Validate project from CLI
    Given I have a KGEN project with generated code
    When I run "kgen validate"
    Then all validation checks should run
    And validation results should be displayed
    And exit code should indicate success or failure

  @cli @list
  Scenario: List available templates
    Given I have templates in the project
    When I run "kgen list templates"
    Then all available templates should be listed
    And template descriptions should be shown

  @cli @query
  Scenario: Execute SPARQL query from CLI
    Given I have an RDF graph loaded
    When I run "kgen query --sparql 'SELECT * WHERE { ?s ?p ?o }'"
    Then the SPARQL query should be executed
    And results should be displayed in formatted output

  @cli @config
  Scenario: Display configuration information
    When I run "kgen config --show"
    Then the current configuration should be displayed
    And configuration sources should be identified

  @cli @verbose
  Scenario: Run commands with verbose output
    When I run "kgen generate --verbose --template component"
    Then detailed execution information should be displayed
    And debug messages should be shown

  @cli @dry-run
  Scenario: Perform dry run operations
    When I run "kgen generate --dry-run --template component"
    Then the generation process should be simulated
    And no actual files should be created
    And expected output should be displayed