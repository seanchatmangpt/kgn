Feature: Native JavaScript Concurrency Control

  As a KGEN developer
  I want robust concurrency control without heavy dependencies
  So that I can handle multiple operations safely and efficiently

  Background:
    Given I have an initialized concurrency handler
    And I have configured maximum concurrent operations

  Scenario: Execute operations with semaphore control
    Given I have 20 operations to execute
    And the maximum concurrent operations is set to 5
    When I execute all operations
    Then no more than 5 operations should run simultaneously
    And all operations should complete successfully
    And total execution time should be optimal

  Scenario: Handle operation timeouts gracefully
    Given I have an operation that takes 10 seconds
    And the timeout is set to 5 seconds
    When I execute the operation
    Then the operation should timeout after 5 seconds
    And the timeout should be logged appropriately
    And resources should be cleaned up properly

  Scenario: Cancel operations with AbortSignal
    Given I have a long-running operation in progress
    When I send an abort signal
    Then the operation should be cancelled promptly
    And cancellation should be logged
    And resources should be released immediately

  Scenario: Batch execution with Promise.allSettled
    Given I have 10 operations, where 3 will fail
    When I execute them as a batch
    Then successful operations should complete normally
    And failed operations should be handled gracefully
    And I should get results for all operations
    And the batch should not fail entirely due to individual failures

  Scenario: Backpressure handling with queue limits
    Given I have a high-water mark of 100 operations
    And I submit 200 operations rapidly
    When operations are queued
    Then the system should apply backpressure at 100 operations
    And operations should drain to low-water mark before accepting new ones
    And no operations should be lost
    And memory usage should be controlled

  Scenario: Native semaphore acquire and release
    Given I have a semaphore with 3 permits
    When 5 operations request permits simultaneously
    Then 3 operations should acquire permits immediately
    And 2 operations should wait for permits
    When permits are released
    Then waiting operations should acquire permits in order

  Scenario: Mutex for exclusive access
    Given I have a critical section protected by a mutex
    When multiple operations attempt to enter simultaneously
    Then only one operation should have access at a time
    And other operations should wait in queue
    And operations should proceed in order when mutex is released

  Scenario: Rate limiting with token bucket
    Given I have a rate limiter with 10 tokens per second
    When I submit 50 operations at once
    Then operations should be throttled to the configured rate
    And tokens should refill at the specified rate
    And all operations should eventually complete

  Scenario: Handle concurrent operation metrics
    Given I execute various operations concurrently
    When I request concurrency metrics
    Then I should get active operation counts
    And peak concurrency should be tracked
    And success/failure rates should be calculated
    And average wait times should be provided

  Scenario: Graceful shutdown with operation cleanup
    Given I have operations in progress
    When I initiate system shutdown
    Then all active operations should be cancelled
    And the system should wait for cleanup completion
    And no new operations should be accepted
    And shutdown should complete within timeout

  Scenario: Error propagation and handling
    Given I have operations that throw different types of errors
    When operations complete
    Then errors should be properly categorized
    And error statistics should be maintained
    And error details should include operation context
    And system should remain stable despite errors

  Scenario: Memory management with operation tracking
    Given I execute many operations over time
    Then memory usage should remain stable
    And completed operations should be cleaned up
    And operation tracking maps should not grow unbounded
    And garbage collection should be effective