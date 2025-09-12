Feature: KGEN CLI Command Chaining and Pipelines
  As a KGEN developer
  I want to chain CLI commands and create processing pipelines
  So that I can automate complex workflows

  Background:
    Given I have a KGEN project initialized
    And I have sample ontology files
    And I have template files configured

  Scenario: Execute simple command chain
    Given I have an ontology file "workflow.ttl"
    When I run the command chain:
      | kgen validate graph workflow.ttl |
      | kgen artifact generate --graph workflow.ttl --output temp/ |
      | kgen validate artifacts temp/ |
    Then each command in the chain should execute successfully
    And the final output should combine results from all commands
    And all intermediate artifacts should be preserved

  Scenario: Execute conditional command chain
    Given I have a valid ontology file "conditional.ttl"
    When I run "kgen validate graph conditional.ttl && kgen artifact generate --graph conditional.ttl"
    Then the command should exit with code 0
    And both validation and generation should complete
    And the output should show both operations

  Scenario: Handle command chain failures
    Given I have an invalid ontology file "invalid-chain.ttl"
    When I run "kgen validate graph invalid-chain.ttl && kgen artifact generate --graph invalid-chain.ttl"
    Then the command should exit with code 3
    And only the first command should execute
    And the second command should be skipped
    And the error should indicate chain failure

  Scenario: Execute parallel command processing
    Given I have multiple ontology files "ont1.ttl", "ont2.ttl", "ont3.ttl"
    When I run parallel validation on all files
    Then all validations should execute concurrently
    And the total execution time should be optimized
    And individual results should be aggregated
    And the output should show parallel execution metrics

  Scenario: Create processing pipeline with data flow
    Given I have source ontology "source.ttl"
    When I run the processing pipeline:
      | kgen graph hash source.ttl > source.hash |
      | kgen artifact generate --graph source.ttl --output stage1/ |
      | kgen validate artifacts stage1/ --exit-code |
      | kgen artifact drift stage1/ --baseline source.hash |
    Then each stage should pass data to the next
    And intermediate files should be created correctly
    And the pipeline should maintain data integrity
    And the final output should include pipeline summary

  Scenario: Execute command chain with error recovery
    Given I have mixed valid and invalid ontology files
    When I run a command chain with error recovery enabled
    Then failed commands should be retried with fallback options
    And successful commands should continue processing
    And the final report should show recovery attempts
    And partial results should be preserved

  Scenario: Measure pipeline performance
    Given I have a complex ontology "performance-test.ttl"
    When I run "kgen validate graph performance-test.ttl" and measure performance
    Then the command should complete within 5000ms
    And the memory usage should be reasonable
    And the performance metrics should be logged
    And resource utilization should be optimized

  Scenario: Execute command chain with custom variables
    Given I have configurable ontology "template.ttl"
    When I run command chain with variables:
      | kgen artifact generate --graph template.ttl --var env=production |
      | kgen validate artifacts generated/ --var strict=true |
      | kgen artifact package generated/ --var version=1.0.0 |
    Then variables should propagate through the chain
    And each command should use appropriate variable values
    And the output should reflect variable substitution
    And configuration should be validated at each stage