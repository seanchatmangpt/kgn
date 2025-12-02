Feature: GITVAN 43 Workflow Patterns
  As a workflow engineer
  I want to use all 43 van der Aalst workflow patterns
  So that I can model complex business processes with Git

  Background:
    Given a clean Git repository
    And GITVAN is configured with default settings
    And I have a workflow user configured

  # Basic Control-Flow Patterns (P1-P5)
  Scenario: P1 - Sequence Pattern
    When I execute a sequence workflow with steps "Start" and "End"
    Then I should see 2 commits in sequence
    And each commit should have a proper message
    And the Git history should be linear

  Scenario: P2 - Parallel Split Pattern
    When I execute a parallel split creating branches "feat-A" and "feat-B"
    Then I should see 2 new branches created from main
    And each branch should have an initial commit
    And branches should be independent of each other

  Scenario: P3 - Synchronization Pattern
    Given I have parallel branches "feat-A" and "feat-B" with work
    When I synchronize both branches back to main
    Then I should see merge commits for both branches
    And the main branch should contain all work
    And no work should be lost in the merge

  Scenario: P4 - Exclusive Choice Pattern
    When I create an exclusive choice between "path-A" and "path-B"
    And I choose "path-A"
    Then only "path-A" branch should have commits
    And "path-B" should remain unchanged
    And the choice should be documented in Git notes

  Scenario: P5 - Simple Merge Pattern
    Given I have two alternative branches "option-1" and "option-2"
    When I perform a simple merge of the completed branch
    Then the merge should succeed without conflicts
    And the alternative branch should be cleanly integrated
    And history should show the merge point clearly

  # Advanced Branching Patterns (P6-P11)
  Scenario: P6 - Multi-Choice Pattern
    When I create multi-choice with branches ["A", "B", "C"]
    And I activate branches "A" and "C"
    Then branches "A" and "C" should have commits
    And branch "B" should remain inactive
    And the choice state should be tracked in notes

  Scenario: P7 - Structured Synchronizing Merge
    Given I have multiple active branches ["A", "B", "C"]
    When I perform a synchronizing merge
    Then all active branches should be merged
    And the merge should be atomic
    And the result should be on the target branch

  Scenario: P8 - Multi-Merge Pattern
    Given I have completed branches ["feat-1", "feat-2", "feat-3"]
    When I perform a multi-merge operation
    Then all branches should be merged in correct order
    And dependencies should be respected
    And no commits should be duplicated

  Scenario: P9 - Structured Discriminator
    Given I have racing branches ["fast", "medium", "slow"]
    When I set up a discriminator for first completion
    And "fast" branch completes first
    Then "fast" should be the winner
    And other branches should be cancelled or ignored
    And the discriminator choice should be recorded

  # Multiple Instance Patterns (P12-P15)
  Scenario: P12 - Multiple Instances Without Synchronization
    When I create 3 instances of task "process-item" without sync
    Then I should see 3 parallel branches
    And each branch should work independently
    And no cross-instance coordination should occur

  Scenario: P13 - Multiple Instances With A Priori Design-Time Knowledge
    When I create 5 instances of task "validate" with known count
    Then exactly 5 branches should be created
    And each instance should be properly numbered
    And the total count should be tracked in metadata

  Scenario: P14 - Multiple Instances With A Priori Runtime Knowledge
    Given a function that returns instance count dynamically
    When I create multiple instances based on runtime count
    Then the correct number of instances should be created
    And the count function should be evaluated once
    And instances should be created atomically

  Scenario: P15 - Multiple Instances Without A Priori Runtime Knowledge
    When I create instances using a producer function
    And the producer generates instances dynamically
    Then instances should be created as needed
    And the process should terminate when producer is done
    And each instance should be tracked properly

  # State-Based Patterns (P16-P18)
  Scenario: P16 - Deferred Choice
    Given I have deferred choice branches ["urgent", "normal", "low"]
    When external conditions determine "urgent" should be taken
    Then only the "urgent" branch should be activated
    And other branches should remain dormant
    And the choice reason should be documented

  Scenario: P17 - Interleaved Parallel Routing
    Given I have tasks that must be interleaved ["A", "B", "C"]
    When I execute them with interleaved routing
    Then tasks should execute in interleaved pattern
    And no two tasks of same type should run concurrently
    And the execution order should be preserved

  Scenario: P18 - Milestone Pattern
    When I create milestones "v1.0" and "v2.0"
    Then I should see Git tags at the milestone points
    And tags should be properly annotated
    And milestone metadata should be stored in notes

  # Cancellation and Force Completion Patterns (P19-P25)
  Scenario: P19 - Cancel Task
    Given I have a running task "long-operation"
    When I cancel the task
    Then the task branch should be marked as cancelled
    And any related cleanup should be performed
    And cancellation should be recorded in history

  Scenario: P20 - Cancel Case
    Given I have an active workflow case
    When I cancel the entire case
    Then all related branches should be cancelled
    And the case should be marked as terminated
    And cleanup operations should be executed

  # Iteration Patterns (P21-P22)
  Scenario: P21 - Structured Loop
    When I create a structured loop with condition "count < 5"
    Then the loop should execute while condition is true
    And each iteration should create a commit
    And the loop should terminate when condition is false

  Scenario: P22 - Recursion Pattern
    When I implement recursion with base case
    Then recursive calls should create nested branches
    And recursion should terminate at base case
    And the call stack should be traceable in Git history

  # Termination Patterns (P23-P25)
  Scenario: P23 - Transient Trigger
    When I set up a transient trigger for "file-change"
    And the trigger condition occurs
    Then the trigger should fire exactly once
    And subsequent occurrences should be ignored
    And trigger state should be tracked

  Scenario: P24 - Persistent Trigger
    When I set up a persistent trigger for "commit-push"
    And the trigger condition occurs multiple times
    Then the trigger should fire for each occurrence
    And trigger history should be maintained
    And no trigger events should be lost

  Scenario: P25 - Cancel Region
    Given I have a region containing multiple tasks
    When I cancel the entire region
    Then all tasks in the region should be cancelled
    And the region should be marked as terminated
    And proper cleanup should occur

  # Advanced Data Patterns (P26-P34)
  Scenario: P26 - Task Data Pattern
    When I set task data "priority" to "high"
    Then the data should be stored in Git notes
    And the data should be retrievable
    And data should be scoped to the specific task

  Scenario: P27 - Block Data Pattern
    When I set block data "config" to "{\"timeout\": 30}"
    Then the data should be accessible to all tasks in block
    And data should persist across task boundaries
    And data should be properly formatted JSON

  Scenario: P28 - Case Data Pattern
    When I set case data "customer_id" to "12345"
    Then the data should be available to entire workflow case
    And data should persist across all branches
    And data should be retrievable from any workflow point

  Scenario: P29 - Environment Data Pattern
    When I access environment data from Git configuration
    Then I should get proper environment values
    And environment data should be read-only
    And access should be secure and validated

  # Resource Patterns (P35-P42)
  Scenario: P35 - Role-Based Allocation
    When I allocate task to role "developer" with GPG key
    Then the allocation should be cryptographically signed
    And only the specified role should be able to execute
    And role verification should be enforced

  Scenario: P36 - Separation of Duties
    Given I have tasks requiring different roles
    When I enforce separation of duties
    Then different GPG keys must sign different tasks
    And the same person cannot perform conflicting duties
    And violations should be detected and prevented

  Scenario: P37 - Case Handling
    When I assign case ownership to "project-manager"
    Then all case operations should be tracked to that owner
    And ownership transfers should be logged
    And owner permissions should be enforced

  Scenario: P38 - Retain Familiar
    Given a task previously performed by "developer-A"
    When similar tasks are allocated
    Then "developer-A" should be preferred for allocation
    And familiarity should be tracked in metadata
    And allocation history should influence decisions

  Scenario: P39 - Capability-Based Routing
    When I route task based on capability "javascript"
    Then only agents with "javascript" capability should receive it
    And capability matching should be verified
    And routing decisions should be auditable

  Scenario: P40 - History-Based Distribution
    Given historical performance data for agents
    When I distribute new tasks
    Then distribution should consider past performance
    And load balancing should be historically informed
    And performance metrics should be tracked

  Scenario: P41 - Random Distribution
    When I use random distribution for task allocation
    Then tasks should be distributed randomly among eligible agents
    And randomness should be cryptographically secure
    And distribution should be auditable

  Scenario: P42 - Round Robin Distribution
    When I use round robin distribution
    Then tasks should be distributed in round robin order
    And the sequence should be maintained accurately
    And distribution state should be persistent

  Scenario: P43 - Shortest Queue
    Given agents with different queue lengths
    When I allocate new task using shortest queue strategy
    Then task should go to agent with shortest queue
    And queue lengths should be accurately tracked
    And allocation should be optimal