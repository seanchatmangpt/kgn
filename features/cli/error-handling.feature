Feature: KGEN CLI Error Handling and Recovery
  As a developer using KGEN CLI
  I want clear error messages with actionable suggestions
  So that I can quickly identify and fix issues

  Background:
    Given I have a KGEN project initialized

  Scenario: Template not found error with suggestions
    When I run "kgen artifact generate --graph api.ttl --template nonexistent"
    Then I should see "Template not found: nonexistent"
    And I should see "Check template name and path"
    And I should see "List available templates: kgen generators list"
    And I should see "Tried locations:" with the searched paths
    And the exit code should be 1

  Scenario: Knowledge graph file not found
    When I run "kgen artifact generate --graph nonexistent.ttl --template rest-service"
    Then I should see "File not found: nonexistent.ttl"
    And I should see "Check the path: nonexistent.ttl"
    And I should see "Ensure the file/directory exists"
    And I should see "Use an absolute path if relative paths aren't working"
    And the exit code should be 1

  Scenario: Invalid graph file format
    Given I have a file "invalid-graph.txt" with content:
      """
      This is not a valid RDF file
      """
    When I run "kgen artifact generate --graph invalid-graph.txt --template rest-service"
    Then I should see validation error for file format
    And I should see "Please provide a knowledge graph file (.ttl, .rdf, .owl)"
    And the exit code should be 1

  Scenario: Permission denied error
    Given I have a read-only directory "readonly-output"
    When I run "kgen artifact generate --graph api.ttl --template rest-service --output readonly-output"
    Then I should see "Permission denied: cannot write to readonly-output"
    And I should see "Check permissions for: readonly-output"
    And I should see "Try: chmod +w \"readonly-output\""
    And I should see "Run as administrator if needed"
    And the exit code should be 1

  Scenario: Invalid JSON data file
    Given I have a malformed JSON file "invalid.json":
      """
      { "name": "Test", missing: quote }
      """
    When I run "kgen generators execute component --data invalid.json"
    Then I should see "Invalid JSON in data file: invalid.json"
    And I should see "Check JSON syntax for missing commas, quotes, or brackets"
    And I should see "Use a JSON validator to identify syntax errors"
    And I should see the JSON parsing error details
    And the exit code should be 1

  Scenario: Missing required arguments with helpful suggestions
    When I run "kgen artifact generate"
    Then I should see "Missing required arguments: --graph <file>, --template <name>"
    And I should see "Provide both graph file and template"
    And I should see "Example: kgen artifact generate --graph api.ttl --template rest-service"
    And I should see "Use --help for more information"
    And the exit code should be 1

  Scenario: Unknown command with suggestions
    When I run "kgen artifac generate --graph api.ttl --template rest-service"
    Then I should see "Unknown command: artifac"
    And I should see "Did you mean: artifact?"
    And I should see available commands as suggestions
    And the exit code should be 1

  Scenario: Generator validation error
    Given I have a generator "broken" with invalid manifest
    When I run "kgen generators execute broken"
    Then I should see "Generator manifest missing required fields"
    And I should see "Add missing fields to generator.json"
    And I should see "Required: name, description, templates"
    And I should see "Check generator documentation for proper structure"
    And the exit code should be 1

  Scenario: Variable validation error with recovery suggestions
    When I run "kgen generators execute api --name 'Invalid/Name*'"
    Then I should see "Invalid characters in file name: Invalid/Name*"
    And I should see "Remove invalid characters: < > : \" / \\ | ? *"
    And I should see "Use only letters, numbers, dots, hyphens, and underscores"
    And I should see "Example: my-component.ts, UserProfile.jsx"
    And the exit code should be 1

  Scenario: Template parsing error with context
    Given I have a template with invalid syntax
    When I run "kgen artifact generate --graph api.ttl --template broken-template"
    Then I should see "Template parsing error in broken-template"
    And I should see the specific syntax error location
    And I should see line number information
    And the exit code should be 1

  Scenario: Contextual error help in interactive mode
    Given the terminal is interactive
    When I run "kgen generators execute nonexistent"
    Then I should see "❌ Error Help:"
    And I should see "Problem: Generator 'nonexistent' not found"
    And I should see "💡 Suggestions:"
    And I should see numbered suggestion list
    And I should see "📚 For more help:"
    And I should see "kgen help generators"

  Scenario: Batch validation errors
    When I run "kgen generators execute api --name '' --endpoint 'invalid-endpoint' --port 'not-a-number'"
    Then I should see "Multiple validation errors:"
    And I should see validation failure for each invalid parameter
    And I should see consolidated suggestions for fixing all errors
    And the exit code should be 1

  Scenario: Network timeout error with retry suggestions
    Given a generator references remote content that times out
    When I run "kgen generators execute remote-generator"
    Then I should see "Timeout fetching remote template"
    And I should see "Check your internet connection"
    And I should see "Try again later or use cached version"
    And I should see retry suggestions
    And the exit code should be 1

  Scenario: Disk space error with cleanup
    Given there is insufficient disk space
    When I run "kgen artifact generate --graph large-model.ttl --template large-output"
    Then I should see "Insufficient disk space to complete generation"
    And any partially written files should be cleaned up
    And I should see suggestions for freeing up space
    And the exit code should be 1

  Scenario: Recovery from interrupted generation
    When I run a long-running generation command
    And I interrupt it with Ctrl+C
    Then I should see "Generation interrupted by user"
    And any partially created files should be cleaned up
    And the working directory should be left in a clean state
    And the exit code should be 130

  Scenario: Circular dependency error in templates
    Given templates have circular includes
    When I run "kgen artifact generate --graph api.ttl --template circular-template"
    Then I should see "Circular template dependency detected"
    And I should see the dependency chain
    And I should see suggestions for breaking the cycle
    And the exit code should be 1

  Scenario: Version compatibility error
    Given a generator requires a newer KGEN version
    When I run "kgen generators execute future-generator"
    Then I should see "Generator requires KGEN version"
    And I should see current version information
    And I should see upgrade suggestions
    And the exit code should be 1

  Scenario: Configuration file error
    Given I have an invalid kgen.config.js file
    When I run "kgen artifact generate --graph api.ttl --template rest-service"
    Then I should see "Configuration file error"
    And I should see the specific configuration issue
    And I should see examples of correct configuration
    And the exit code should be 1

  Scenario: Error aggregation in verbose mode
    When I run "kgen artifact generate --graph api.ttl --template rest-service --verbose"
    And multiple errors occur during generation
    Then I should see detailed error information
    And I should see full error stack traces
    And I should see current working directory
    And I should see environment information
    And I should see the complete command that was executed