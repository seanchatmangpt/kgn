Feature: KGEN CLI Context-Sensitive Help System
  As a developer using KGEN CLI
  I want comprehensive, contextual help information
  So that I can understand and use all CLI features effectively

  Background:
    Given I have a KGEN project initialized
    And I have generators available in "_templates" directory

  Scenario: Global help displays overview
    When I run "kgen --help"
    Then I should see "🔧 kgen v1.0.0"
    And I should see "Knowledge Graph to Artifact Compilation Tool"
    And I should see "Usage: kgen <tool> <verb> [options]"
    And I should see a list of available tools with descriptions
    And I should see global options with descriptions
    And I should see usage examples
    And I should see helpful tips for getting started

  Scenario: Command-specific help
    When I run "kgen artifact --help"
    Then I should see "📘 artifact - Generate, validate, and explain artifacts from knowledge graphs"
    And I should see "Usage: kgen artifact <verb> [options]"
    And I should see available verbs: generate, drift, explain
    And I should see each verb with description and required argument count
    And I should see examples for each verb

  Scenario: Subcommand help with argument details
    When I run "kgen artifact generate --help"
    Then I should see detailed help for the generate subcommand
    And I should see all arguments with types and descriptions
    And I should see required arguments marked with "*"
    And I should see default values where applicable
    And I should see usage examples specific to generation

  Scenario: Generator-specific help
    Given I have a generator "rest-service" with manifest
    When I run "kgen generators help rest-service"
    Then I should see "🎯 Generator: rest-service"
    And I should see the generator description
    And I should see generator version and capabilities
    And I should see required and optional variables
    And I should see template files and their destinations
    And I should see usage examples for the generator

  Scenario: Interactive help browser
    When I run "kgen generators help --interactive"
    And I am in interactive mode
    Then I should see a help browser interface
    And I should be able to navigate between generators
    And I should be able to search help content
    And I should see contextual recommendations

  Scenario: Help search functionality
    When I run "kgen generators help --search 'REST API'"
    Then I should see generators matching the search term
    And I should see highlighted search results
    And I should see relevant help sections

  Scenario: Contextual error help
    When I run "kgen artifact generate --graph nonexistent.ttl --template unknown"
    And multiple errors occur
    Then I should see error-specific help
    And I should see troubleshooting suggestions
    And I should see related help topics
    And I should see quick fix commands

  Scenario: Help with examples focus
    When I run "kgen generators help rest-service --examples"
    Then I should see detailed usage examples
    And I should see complete command examples
    And I should see expected output samples
    And I should see common use case scenarios

  Scenario: Help for available generators list
    When I run "kgen generators help"
    Then I should see "🛠️ KGEN Generators"
    And I should see all available generators with descriptions
    And I should see generator categories if any
    And I should see quick start commands
    And I should see links to detailed help for each generator

  Scenario: Context-aware help suggestions
    Given I am in a directory with existing knowledge graphs
    When I run "kgen help"
    Then I should see suggestions based on current directory context
    And I should see relevant generators for detected file types
    And I should see next steps recommendations
    And I should see project-specific help

  Scenario: Help export functionality
    When I run "kgen generators help --export markdown --output ./docs"
    Then documentation should be exported to markdown format
    And files should be created in the "./docs" directory
    And I should see confirmation of successful export
    And the exported docs should be properly formatted

  Scenario: Multi-language help support
    When I run "kgen generators help --lang es"
    Then help content should be displayed in Spanish
    And error messages should respect the language setting
    And examples should use locale-appropriate formatting

  Scenario: Help with focus on specific aspects
    When I run "kgen generators help rest-service --focus variables"
    Then I should see detailed information about variables only
    And I should see variable types, defaults, and validation rules
    And I should see variable relationship information

  Scenario: Help system with JSON output for automation
    When I run "kgen generators help rest-service --format json"
    Then I should receive JSON-formatted help data
    And the JSON should include all help information
    And the structure should be consistent for automated processing

  Scenario: Contextual help during command failures
    When I run an invalid command that fails
    Then I should see contextual help relevant to the error
    And I should see suggested corrections
    And I should see related help topics
    And I should see quick recovery commands

  Scenario: Help system performance with caching
    When I run "kgen generators help" multiple times
    Then subsequent calls should be faster due to caching
    And help content should be consistent across calls
    And cache should be invalidated when generators change

  Scenario: Help integration with autocomplete
    When I use tab completion with help commands
    Then I should see available help topics
    And completion should work for generator names
    And completion should suggest help flags and options

  Scenario: Troubleshooting help with solutions
    When I run "kgen help troubleshooting"
    Then I should see common issues and solutions
    And I should see step-by-step problem resolution
    And I should see links to more detailed documentation
    And I should see community support resources

  Scenario: Progressive help disclosure
    When I run "kgen artifact generate" with missing arguments
    Then I should see basic help inline with the error
    And I should see references to more detailed help
    And I should see progressive steps to get more information
    And I should not be overwhelmed with too much information at once