Feature: KGEN CLI Interactive Prompts
  As a developer using KGEN CLI
  I want to be prompted for missing variables and parameters
  So that I can generate artifacts without remembering all required arguments

  Background:
    Given I have a KGEN project initialized
    And I have knowledge graphs in the "knowledge" directory
    And I have templates in the "_templates" directory

  Scenario: Interactive prompt for missing graph file
    When I run "kgen artifact generate --template rest-service"
    Then I should be prompted for "Knowledge graph file path"
    And I should see the help text "Path to your knowledge graph file (TTL, RDF, or OWL format)"
    When I enter "knowledge/api-model.ttl"
    Then the variable should be validated for file existence
    And the generation should proceed with the selected graph

  Scenario: Interactive prompt for missing template
    When I run "kgen artifact generate --graph knowledge/api-model.ttl"
    Then I should be prompted for "Template name or path"
    And I should see the help text "Template name (from _templates/) or path to template file"
    When I enter "rest-service"
    Then the template should be found in "_templates/rest-service"
    And the generation should proceed with the selected template

  Scenario: Interactive prompts for both missing arguments
    When I run "kgen artifact generate"
    Then I should see "🎯 Interactive artifact generation"
    And I should be prompted for "Knowledge graph file path"
    When I enter "knowledge/api-model.ttl"
    Then I should be prompted for "Template name or path"
    When I enter "rest-service"
    Then I should be prompted for "Output directory"
    When I press Enter to accept the default
    Then both arguments should be set correctly
    And the generation should complete successfully

  Scenario: Skip prompts in non-interactive mode
    Given the terminal is not interactive
    When I run "kgen artifact generate"
    Then I should see "Missing required arguments: --graph <file>, --template <name>"
    And I should see suggested usage examples
    And the exit code should be 1
    And no files should be created

  Scenario: Interactive prompt with file validation
    When I run "kgen artifact generate --template rest-service"
    And I enter "nonexistent-file.ttl"
    Then I should see "File not found: nonexistent-file.ttl"
    And I should be prompted again
    When I enter "knowledge/api-model.ttl"
    Then the file should be validated and accepted

  Scenario: Interactive prompt with template validation
    When I run "kgen artifact generate --graph knowledge/api-model.ttl"
    And I enter "nonexistent-template"
    Then I should see "Template not found"
    And I should see the list of locations tried
    And I should be prompted again
    When I enter "rest-service"
    Then the template should be found and accepted

  Scenario: Interactive generator selection
    When I run "kgen generators execute"
    Then I should see "🎯 Interactive Generator Execution"
    And I should see "📋 Available generators:"
    And I should see a list of available generators
    When I enter "component-generator"
    Then the selected generator should be executed interactively

  Scenario: Interactive confirmation for file overwrite
    Given the file "generated/api-service.ts" already exists
    When I run "kgen artifact generate --graph knowledge/api-model.ttl --template rest-service"
    Then I should see "File already exists: generated/api-service.ts"
    And I should see file details with action "overwrite"
    And I should see warning "Existing content will be lost"
    When I enter "y"
    Then the file should be overwritten
    And the generation should complete successfully

  Scenario: Cancel interactive generation
    When I run "kgen artifact generate"
    And I press Ctrl+C during prompts
    Then I should see "❌ Generation cancelled by user"
    And the exit code should be 130
    And no files should be created

  Scenario: Interactive prompt with autocompletion history
    Given I have previously used "api-model.ttl" for the graph parameter
    When I run "kgen artifact generate --template rest-service"
    And the autocomplete system is enabled
    Then previous values should be suggested for the graph prompt

  Scenario: Interactive dry run with preview
    When I run "kgen artifact generate --graph knowledge/api-model.ttl --template rest-service --dry"
    Then I should see "🔍 Dry run preview:"
    And I should see the output file path
    And I should see the content hash
    And I should see file size information
    And I should see "📄 Generated content preview:"
    And no actual files should be created

  Scenario: Interactive form validation with retries
    When I run "kgen generators execute component"
    And I enter an invalid component name "invalid-name!"
    Then I should see validation error message
    And I should be prompted again with helpful suggestions
    When I enter "ValidComponent"
    Then the value should be accepted and generation should proceed

  Scenario: Contextual help during interactive prompts
    When I run "kgen artifact generate"
    And I enter "help" at any prompt
    Then I should see contextual help for that parameter
    And I should see examples of valid values
    And I should be able to continue with the prompt

  Scenario: Interactive mode with multiple validation attempts
    When I run "kgen artifact generate --template rest-service"
    And I enter an invalid file path 3 times
    Then I should see "Maximum attempts (3) reached for prompt"
    And the command should exit with an error
    And helpful suggestions should be displayed