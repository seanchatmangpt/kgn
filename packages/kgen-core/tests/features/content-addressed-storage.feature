@core @cas @storage @performance
Feature: Content-Addressed Storage (CAS) System
  As a KGEN developer,
  I need a high-performance content-addressed storage system,
  So that artifacts can be cached efficiently with proven 90%+ hit rates and 1,288 MB/s throughput.

  Background:
    Given a CAS storage system is initialized
    And performance benchmarks are available

  @storage @basic
  Scenario: Store and retrieve artifacts
    Given an artifact with content "test content"
    When I store the artifact in CAS
    Then the artifact should be assigned a unique content hash
    And I should be able to retrieve the artifact using its hash
    And the retrieved content should match the original exactly

  @deduplication @efficiency
  Scenario: Content deduplication
    Given two identical artifacts with the same content
    When I store both artifacts in CAS
    Then only one copy should be stored physically
    And both should return the same content hash
    And storage space should be optimized

  @performance @throughput
  Scenario: High-throughput performance
    Given a set of 1000 test artifacts
    When I store all artifacts in CAS
    Then the throughput should exceed 1000 MB/s
    And the operation should complete within acceptable time limits

  @hit-rate @caching
  Scenario: Cache hit rate optimization
    Given a typical workload pattern
    When I perform repeated artifact operations
    Then the cache hit rate should exceed 90%
    And frequently accessed items should be readily available

  @garbage-collection @cleanup
  Scenario: Garbage collection
    Given a CAS storage with old unused artifacts
    When I trigger garbage collection
    Then unreferenced artifacts should be removed
    And storage space should be reclaimed
    And active artifacts should remain intact

  @concurrent @access
  Scenario: Concurrent access operations
    Given multiple concurrent read/write operations
    When operations execute simultaneously
    Then data integrity should be maintained
    And no race conditions should occur
    And performance should scale appropriately

  @retrieval @speed
  Scenario Outline: Retrieval speed by size
    Given an artifact of size "<Size>"
    When I store and then retrieve the artifact
    Then retrieval should complete within "<MaxTime>"

    Examples:
      | Size     | MaxTime |
      | "1KB"    | "1ms"   |
      | "1MB"    | "10ms"  |
      | "10MB"   | "50ms"  |
      | "100MB"  | "200ms" |

  @lru @eviction
  Scenario: LRU cache eviction policy
    Given a CAS cache with limited capacity
    And the cache is at maximum capacity
    When I store a new artifact
    Then the least recently used item should be evicted
    And the new artifact should be stored successfully

  @persistence @durability
  Scenario: Data persistence and durability
    Given artifacts stored in CAS
    When the system restarts
    Then all stored artifacts should remain accessible
    And content hashes should remain valid
    And no data corruption should occur

  @metadata @indexing
  Scenario: Metadata and indexing
    Given artifacts with associated metadata
    When I query artifacts by metadata properties
    Then relevant artifacts should be found efficiently
    And query performance should be acceptable