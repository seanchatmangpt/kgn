Feature: Git Notes Receipt System

  As a KGEN developer
  I want CAS operation receipts stored in Git notes
  So that I have an immutable audit trail linked to code commits

  Background:
    Given I have a Git repository initialized
    And I have an initialized Git notes receipt system
    And I have the CAS notes ref configured

  Scenario: Store operation receipts in Git notes
    Given I perform a CAS store operation
    When the operation completes successfully
    Then a receipt should be stored in Git notes for the current commit
    And the receipt should include operation details and hash
    And the receipt should have a unique receipt ID
    And the Git notes ref should be updated (no force-push)

  Scenario: Retrieve receipts by commit hash
    Given I have stored receipts for multiple commits
    When I request a receipt for a specific commit
    Then I should get the receipt for that commit only
    And the receipt should include all operation details
    And receipt integrity should be verified

  Scenario: Receipt integrity verification
    Given I have a stored receipt
    When I verify the receipt
    Then the receipt hash should match the content
    And the commit should exist in the repository
    And verification failures should be detected and logged

  Scenario: List receipts with filtering
    Given I have receipts for different operation types and times
    When I list receipts with operation type filter
    Then I should get only matching receipts
    And results should be properly paginated
    And each receipt should include commit information

  Scenario: Verify receipt chain integrity
    Given I have multiple commits with receipts
    When I verify the receipt chain
    Then all valid receipts should pass verification
    And invalid receipts should be identified
    And verification statistics should be provided

  Scenario: Handle Git repository errors gracefully
    Given the Git repository becomes inaccessible
    When I attempt to store a receipt
    Then the receipt storage should fail gracefully
    And the original CAS operation should still succeed
    And appropriate error messages should be logged

  Scenario: Receipt size limits and validation
    Given I have a very large operation to receipt
    When the receipt exceeds the maximum size
    Then the receipt storage should fail with size error
    And the operation should complete normally
    And size limit should be configurable

  Scenario: Export receipts in multiple formats
    Given I have stored multiple receipts
    When I export receipts to JSON format
    Then all receipts should be included in valid JSON
    And each receipt should contain complete information
    And export should handle different operation types

  Scenario: GPG signing of receipts (when enabled)
    Given I have GPG signing enabled for receipts
    When I store a receipt
    Then the Git note should be GPG signed
    And signature verification should work
    And unsigned receipts should be rejected if signing is required

  Scenario: Receipt statistics and monitoring
    When I request receipt system statistics
    Then I should get total receipt counts
    And verification success rates should be included
    And Git notes ref information should be provided
    And cache statistics should be shown

  Scenario: Handle missing or corrupted receipts
    Given I have a commit with a corrupted receipt
    When I attempt to retrieve the receipt
    Then the system should detect the corruption
    And appropriate error messages should be provided
    And the system should continue operating

  Scenario: Multiple receipt types for different operations
    Given I perform store, retrieve, and diff operations
    When receipts are generated
    Then each operation type should have appropriate receipt structure
    And receipt types should be clearly identified
    And all operations should be properly documented in receipts