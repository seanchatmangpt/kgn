Feature: Append-Only Logging System

  As a KGEN developer
  I want all CAS operations logged immutably
  So that I have a complete audit trail and can replay operations

  Background:
    Given I have an initialized append-only log system
    And I have a clean log directory

  Scenario: Log CAS operations immutably
    Given I perform a store operation
    When the operation completes
    Then the operation should be logged with a unique sequence ID
    And the log entry should include timestamp, operation type, and details
    And the log entry should never be modified
    And the log file should only be appended to

  Scenario: Atomic log entry writes
    Given I have multiple concurrent operations
    When all operations complete simultaneously
    Then each operation should have a unique sequence ID
    And log entries should not interfere with each other
    And all entries should be written atomically

  Scenario: Log entry integrity with hashing
    Given I append a log entry
    Then the entry should include an integrity hash
    And the hash should be verifiable on read
    And tampered entries should be detectable

  Scenario: Batch logging for performance
    Given I have 100 operations to log
    When I append them as a batch
    Then all entries should be written in a single disk operation
    And each entry should maintain its sequence ID
    And the batch should be atomic

  Scenario: Log rotation based on size
    Given I have a log file approaching the maximum size
    When I append new entries
    Then the log should rotate to a new file
    And old entries should remain accessible
    And the current log file should continue normally

  Scenario: Query log entries by criteria
    Given I have log entries with different operations and timestamps
    When I query for specific operations
    Then I should get matching entries only
    And results should be properly filtered and paginated
    And query performance should be acceptable

  Scenario: Replay operations from log
    Given I have a sequence of logged operations
    When I replay operations from sequence ID 100 to 200
    Then each operation should be provided to the callback
    And operations should be in sequence order
    And error handling should be robust

  Scenario: Log compaction for old entries
    Given I have old log files with debug entries
    When I run log compaction
    Then debug entries older than the threshold should be removed
    And important entries should be retained
    And file sizes should be reduced
    And compacted files should be marked appropriately

  Scenario: Handle log write failures gracefully
    Given the log directory becomes read-only
    When I attempt to log an operation
    Then the log write should fail gracefully
    And the original operation should still succeed
    And appropriate error messages should be generated

  Scenario: Auto-flush with configurable intervals
    Given I have buffered log entries
    When the flush interval expires
    Then all buffered entries should be written to disk
    And the buffer should be cleared
    And subsequent entries should start a new buffer

  Scenario: Log statistics and monitoring
    When I request log statistics
    Then I should get total entry counts by operation type
    And error counts should be tracked
    And average entry size should be calculated
    And uptime and performance metrics should be included

  Scenario: Structured log entry format
    Given I log various types of operations
    Then each entry should have consistent structure
    And operation-specific details should be preserved
    And timestamps should be in consistent format
    And all entries should be valid JSON