Feature: GITVAN Daemon Execution
  As a developer using GITVAN
  I want the daemon to automatically execute workflows
  So that my Git events trigger automated processes

  Background:
    Given I have a GITVAN repository
    And the daemon is configured

  Scenario: Execute CLI workflow on Git event
    Given I have a workflow note for CLI execution
    And the workflow has a "pushTo: main" predicate
    When I push to the main branch
    And the daemon processes the commit
    Then the CLI command should be executed
    And the execution should be tracked
    And a workflow receipt should be created

  Scenario: Execute LLM workflow on path change
    Given I have a workflow note for LLM execution
    And the workflow has a "pathChanged: src/**" predicate
    When I modify a file in the src directory
    And commit the change
    And the daemon processes the commit
    Then the LLM should be called
    And the response should be stored
    And a workflow receipt should be created

  Scenario: Skip execution when predicates don't match
    Given I have a workflow note with "branch: feature/*" predicate
    When I commit to the main branch
    And the daemon processes the commit
    Then the workflow should be skipped
    And no execution should occur
    And the action should be marked as skipped

  Scenario: Idempotent execution prevents duplicate runs
    Given I have a workflow note that was already executed
    When the daemon processes the same commit again
    Then the workflow should be skipped
    And I should see "already executed" in the logs
    And no duplicate execution should occur

  Scenario: Handle cron-based workflow execution
    Given I have a workflow note with cron schedule
    And the cron expression matches the current time
    When the daemon tick is processed
    Then the workflow should be executed
    And the execution should be recorded with timestamp

  Scenario: Handle timer-based workflow execution
    Given I have a workflow note with ISO 8601 timer
    And the timer is within the execution window
    When the daemon tick is processed
    Then the workflow should be executed
    And the timer condition should be satisfied

  Scenario: Execute JavaScript module workflow
    Given I have a workflow note for JS module execution
    And the module file exists at the specified path
    When the daemon processes the workflow
    Then the JS module should be dynamically imported
    And the exported function should be called
    And the result should be captured

  Scenario: Handle workflow execution failure
    Given I have a workflow note with invalid configuration
    When the daemon processes the workflow
    Then the execution should fail gracefully
    And the error should be logged
    And a failure receipt should be created

  Scenario: Dry run mode shows what would be executed
    Given the daemon is in dry run mode
    And I have workflow notes to process
    When the daemon tick is processed
    Then workflows should be identified but not executed
    And I should see "[DRY RUN] Would execute" messages
    And no actual execution should occur

  Scenario: Complex predicate evaluation with any/all logic
    Given I have a workflow note with complex predicates
    And the predicates use "any" and "all" logic
    When the daemon evaluates the predicates
    Then the logic should be correctly applied
    And the workflow should execute only when conditions match
