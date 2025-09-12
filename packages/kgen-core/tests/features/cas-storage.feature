Feature: Content-Addressed Storage (CAS)
  As a developer
  I want reliable content-addressed storage
  So that I can store and retrieve artifacts with proven performance

  Background:
    Given a CAS storage system is initialized
    And I have test content to store

  Scenario: Store content with high throughput
    When I store 1000 content items
    Then the throughput should exceed 1000 MB/s
    And all items should be stored successfully

  Scenario: Retrieve content with high hit rate
    Given I have stored multiple content items
    When I retrieve the same items multiple times
    Then the cache hit rate should exceed 90%
    And retrieval should be fast

  Scenario: Garbage collection removes unused content
    Given I have stored content items
    And some items are no longer referenced
    When I run garbage collection
    Then unreferenced items should be removed
    And referenced items should remain

  Scenario: Content deduplication works correctly
    Given I store identical content multiple times
    When I check the storage
    Then only one copy should exist
    And all references should point to the same content