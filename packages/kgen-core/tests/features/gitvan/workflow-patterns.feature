Feature: GITVAN Workflow Patterns
  As a developer using GITVAN
  I want to execute workflow patterns via Git operations
  So that I can implement van der Aalst's 43 workflow patterns

  Background:
    Given a temporary Git repository
    And GITVAN is configured with default settings

  Scenario: P1 Sequence Pattern
    When I execute a sequence pattern with message "Start workflow"
    Then a commit should be created with message "SEQ: Start workflow"
    And the pattern should return success status

  Scenario: P2 Parallel Split Pattern
    Given I am on branch "main"
    When I execute a parallel split with branches ["feature-A", "feature-B"]
    Then branches "feature-A" and "feature-B" should be created
    And each branch should have a commit marking the split start
    And I should be back on the original branch "main"

  Scenario: P3 Synchronization Pattern
    Given I have parallel branches ["feature-A", "feature-B"] with commits
    When I execute synchronization to merge both branches
    Then both branches should be merged into the target branch
    And merge commits should be created for each branch
    And the synchronization should return success status

  Scenario: P4 Exclusive Choice Pattern
    When I execute exclusive choice to create branch "choice-A" with condition "priority > 5"
    Then branch "choice-A" should be created
    And the branch should have a commit marking the choice
    And workflow notes should contain the choice condition

  Scenario: P9 Discriminator Pattern
    Given I have competing branches ["task-A", "task-B", "task-C"]
    And branch "task-B" has the latest commit
    When I execute discriminator pattern
    Then branch "task-B" should be selected as winner
    And "task-B" should be merged into the target branch
    And other branches should be marked as canceled

  Scenario: P18 Milestone Pattern
    When I execute milestone pattern with name "v1.0" and description "First release"
    Then a Git tag "milestone_v1.0" should be created
    And the tag should have the description "First release"
    And workflow notes should record the milestone achievement

  Scenario: P19 Cancel Activity Pattern
    Given I have an activity branch "feature-task"
    When I cancel the activity with reason "Requirements changed"
    Then a cancellation branch should be created
    And the original activity should be marked as canceled in notes
    And the cancellation reason should be recorded

  Scenario: P25 Task Data Pattern
    When I store task data with key "priority" and value "high"
    Then the data should be stored in workflow notes
    And I should be able to retrieve the data value "high" for key "priority"

  Scenario: P32 Data-based Routing Pattern
    Given I have routing rules for priority levels
    When I execute data-based routing with high priority data
    Then the high priority route should be selected
    And a routing branch should be created
    And the routing decision should be recorded in notes

  Scenario: P41 Role-based Allocation Pattern
    When I allocate task "code-review" to role "senior-developer"
    Then an allocation branch should be created
    And the role assignment should be recorded in notes
    And the allocation should include timestamp information

  Scenario: Idempotency Guards
    Given I have executed a sequence pattern with ID "test-sequence"
    When I execute the same sequence pattern again
    Then the second execution should be skipped
    And the result should indicate "Already executed"
    And no duplicate commits should be created

  Scenario: Compensation Pattern
    Given I have completed workflow steps ["step1", "step2", "step3"]
    And step3 has failed requiring compensation
    When I execute compensation pattern
    Then compensation steps should be executed in reverse order
    And each compensation step should be recorded
    And a compensation branch should be created

  Scenario: Multiple Instance Pattern
    When I create multiple instances of task "process-item" with count 3
    Then 3 instance branches should be created
    And each instance should have its own commit
    And all instances should be tracked in workflow notes

  Scenario: Resource Capability Allocation
    Given I register resource "dev-001" with capabilities ["java", "testing"]
    When I allocate task requiring capabilities ["java"]
    Then resource "dev-001" should be selected
    And the capability match should be recorded
    And an allocation branch should be created