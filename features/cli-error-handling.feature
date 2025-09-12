Feature: KGEN CLI Error Handling and Exit Codes
  As a KGEN developer
  I want proper error handling and meaningful exit codes
  So that I can diagnose and fix issues effectively

  Background:
    Given I have a KGEN project initialized

  Scenario: Handle missing required arguments
    When I run "kgen validate graph"
    Then the command should exit with code 1
    And the output should contain "Missing required argument"
    And the output should contain usage instructions
    And the error message should be user-friendly

  Scenario: Handle invalid file paths
    When I run "kgen validate graph /nonexistent/path/file.ttl"
    Then the command should exit with code 2
    And the output should contain "File not found"
    And the output should suggest valid file paths
    And the error message should be user-friendly

  Scenario: Handle invalid command options
    Given I have a valid ontology file "test.ttl"
    When I run "kgen validate graph test.ttl --invalid-option value"
    Then the command should exit with code 1
    And the output should contain "Unknown option"
    And the output should list available options
    And the error message should be user-friendly

  Scenario: Handle malformed ontology files gracefully
    Given I have a malformed graph file "broken.ttl"
    When I run "kgen validate graph broken.ttl"
    Then the command should exit with code 3
    And the output should contain "Syntax error"
    And the output should contain line number information
    And the output should suggest fixes
    And the command should handle the error gracefully

  Scenario: Handle permission errors
    Given I have a read-only ontology file "readonly.ttl"
    When I run "kgen artifact generate --graph readonly.ttl --output /protected/"
    Then the command should exit with code 4
    And the output should contain "Permission denied"
    And the error message should be user-friendly

  Scenario: Handle timeout scenarios
    Given I have a large ontology file "large-graph.ttl"
    When I run "kgen validate graph large-graph.ttl" with timeout 1000ms
    Then the command should exit with code 5
    And the output should contain "Operation timed out"
    And the error message should be user-friendly

  Scenario: Validate exit code consistency
    When I run multiple invalid commands
    Then the exit codes should indicate the type of error
    And error messages should be consistent in format
    And each error should provide actionable guidance

  Scenario: Handle resource exhaustion gracefully
    Given I have a memory-intensive operation
    When the system runs out of available memory
    Then the command should exit gracefully
    And the output should suggest optimization strategies
    And no partial artifacts should be created

  Scenario: Validate error logging and debugging
    Given I have debug logging enabled
    When I run "kgen validate graph nonexistent.ttl --verbose --debug"
    Then the command should exit with code 2
    And the output should contain detailed error information
    And the debug output should help with troubleshooting
    And sensitive information should be redacted