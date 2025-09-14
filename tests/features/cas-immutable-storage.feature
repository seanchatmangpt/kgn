Feature: Immutable Content-Addressed Storage

  As a KGEN developer
  I want to store content immutably with content-addressed hashing
  So that I can ensure content integrity and avoid mutations

  Background:
    Given I have an initialized CAS system
    And I have a clean storage directory

  Scenario: Store content with content-addressed hashing
    Given I have content "Hello, immutable world!"
    When I store the content with key "test-content"
    Then the content should be stored with a SHA-256 hash
    And the hash should be deterministic for the same content
    And the content should be retrievable by key
    And the content should be retrievable by hash

  Scenario: Immutable content - no mutations allowed
    Given I have stored content "Original content" with key "immutable-test"
    When I attempt to store different content "Modified content" with the same key "immutable-test"
    Then a new hash should be generated for the new content
    And both versions should be stored separately
    And the key mapping should point to the latest content
    And both content hashes should remain accessible

  Scenario: Content deduplication with identical content
    Given I have content "Shared content"
    When I store the content with key "copy-1"
    And I store the same content with key "copy-2"
    Then both keys should map to the same hash
    And only one copy should be stored on disk
    And both keys should retrieve the same content

  Scenario: Atomic write operations
    Given I have large content that takes time to write
    When I start storing the content
    And another process attempts to read the same content
    Then the read should either succeed with complete content or fail cleanly
    And there should be no partial or corrupted content returned

  Scenario: Content integrity verification
    Given I have stored content with hash verification enabled
    When I retrieve the content
    Then the system should verify the content hash matches
    And the retrieval should fail if integrity is compromised
    And integrity failures should be logged

  Scenario: Handle concurrent storage operations
    Given I have 10 different content items
    When I store all items concurrently
    Then all items should be stored successfully
    And each item should have a unique hash
    And all items should be retrievable
    And the append-only log should record all operations

  Scenario: Diff generation as first-class artifacts
    Given I have content "Version 1 content"
    And I store it as "v1"
    And I have content "Version 2 content"
    And I store it as "v2"
    When I generate a diff between "v1" and "v2"
    Then the diff should be stored as an immutable artifact
    And the diff should have its own content-addressed hash
    And I should be able to retrieve the diff by its hash

  Scenario: Apply diffs to reconstruct content
    Given I have base content and a stored diff
    When I apply the diff to the base content
    Then I should get the target content
    And the result should match the original target hash
    And the operation should be logged

  Scenario: Storage statistics and metrics
    Given I have stored multiple content items
    When I request storage statistics
    Then I should get accurate counts of total chunks
    And total size should be correct
    And hit rate should be calculated properly
    And integrity check statistics should be included

  Scenario: Content removal with append-only log
    Given I have stored content with key "removable"
    When I remove the content
    Then the content should be marked as deleted
    And the operation should be logged in append-only fashion
    And the content hash should no longer be accessible by key
    But the physical file may remain for integrity

  Scenario: Large content handling
    Given I have content larger than the max chunk size
    When I store the large content
    Then it should be processed appropriately
    And retrieval should work correctly
    And integrity checks should pass

  Scenario: Content type detection and metadata
    Given I have JSON content '{"test": true}'
    When I store the content
    Then the content type should be detected as "json"
    And metadata should include size information
    And creation timestamp should be recorded
    And access count should be initialized