Feature: Git Operations Safety
  As a workflow engineer
  I want to ensure all Git operations are safe and don't lose data
  So that I can trust GITVAN with production workflows

  Background:
    Given a Git repository with initial commit
    And GITVAN is properly configured
    And I have proper Git user configuration

  Scenario: Safe Branch Creation
    When I create a branch "feature-branch"
    Then the branch should exist
    And it should point to the correct commit
    And no existing branches should be affected
    And the operation should be idempotent

  Scenario: Safe Merge Operations
    Given I have branches "main" and "feature" with different commits
    When I merge "feature" into "main"
    Then both branch histories should be preserved
    And no commits should be lost
    And the merge commit should reference both parents
    And fast-forward merges should be avoided for traceability

  Scenario: Safe Tag Creation
    When I create an annotated tag "v1.0.0" with message "Release version 1.0.0"
    Then the tag should exist at the current commit
    And the tag should be annotated with the message
    And creating the same tag again should be safe
    And tag metadata should be preserved

  Scenario: Safe Revert Operations
    Given I have a commit that needs to be reverted
    When I revert the commit
    Then a new revert commit should be created
    And the original commit should remain in history
    And the working directory should reflect the reverted state
    And the revert should be clearly documented

  Scenario: Safe Reset Operations
    Given I have commits that need to be reset
    When I perform a hard reset to a previous commit
    Then the working directory should match the target commit
    And no data should be permanently lost
    And the operation should be clearly logged
    And recovery should be possible via reflog

  Scenario: Safe Notes Operations
    When I add a note "Important information" to a commit
    Then the note should be stored in the specified notes ref
    And the original commit should remain unchanged
    And notes should be retrievable later
    And notes should support structured JSON data

  Scenario: Safe Configuration Changes
    When I update Git configuration for the repository
    Then only repository-specific settings should change
    And global Git configuration should remain unaffected
    And configuration changes should be reversible
    And invalid configurations should be rejected

  Scenario: Repository Integrity Checks
    Given a repository with various Git operations performed
    When I check repository integrity
    Then all objects should be valid
    And all references should point to valid objects
    And no corruption should be detected
    And the repository should be in a consistent state

  Scenario: Concurrent Operation Safety
    Given multiple GITVAN operations running concurrently
    When operations modify the repository simultaneously
    Then no race conditions should occur
    And all operations should complete successfully
    And repository state should remain consistent
    And no data should be lost or corrupted

  Scenario: Error Recovery
    Given a Git operation that fails midway
    When the failure occurs
    Then the repository should remain in a consistent state
    And partial changes should be cleaned up
    And error messages should be informative
    And recovery instructions should be provided

  Scenario: Large Repository Performance
    Given a repository with 10,000+ commits
    When I perform GITVAN operations
    Then operations should complete in reasonable time
    And memory usage should remain acceptable
    And performance should not degrade significantly
    And Git operations should be optimized

  Scenario: Binary File Handling
    Given a repository containing binary files
    When I perform workflow operations
    Then binary files should be handled correctly
    And no corruption should occur
    And diff operations should be safe
    And storage should be efficient

  Scenario: Submodule Safety
    Given a repository with Git submodules
    When I perform GITVAN operations
    Then submodule integrity should be maintained
    And submodule references should remain valid
    And recursive operations should work correctly
    And submodule updates should be safe

  Scenario: Remote Repository Safety
    Given a repository with remote tracking branches
    When I perform local GITVAN operations
    Then remote references should not be affected inappropriately
    And push/pull operations should remain safe
    And remote tracking should be preserved
    And conflict resolution should be handled properly

  Scenario: Hook Execution Safety
    Given a repository with Git hooks configured
    When GITVAN triggers operations that invoke hooks
    Then hooks should execute safely
    And hook failures should be handled gracefully
    And hook output should be captured and logged
    And malicious hooks should be detected