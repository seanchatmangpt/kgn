@load-testing @stress
Feature: KGEN Load Testing
  As a KGEN performance engineer  
  I need to validate system behavior under various load conditions
  So that KGEN performs reliably in production environments

  Background:
    Given the KGEN system is initialized with production configuration
    And load testing metrics are enabled
    And system resources are monitored

  @load @ramp-up
  Scenario: Gradual load ramp-up testing
    Given load testing configuration with gradual ramp-up
    And monitoring for 0, 10, 25, 50, 75, 100 concurrent users
    When I gradually increase load from 1 to 100 concurrent users over 10 minutes
    Then response times should remain acceptable at each load level
    And error rates should stay below 1% throughout ramp-up
    And system resources should scale appropriately
    And throughput should increase linearly until system limits

  @load @sustained
  Scenario: Sustained load testing
    Given a steady load of 50 concurrent users
    And continuous artifact generation for 60 minutes
    When I maintain constant load throughout the test period
    Then average response time should remain under 2 seconds
    And 95th percentile response time should stay under 5 seconds
    And system should maintain stable performance
    And memory usage should not grow continuously

  @load @spike
  Scenario: Spike load testing
    Given normal load of 10 concurrent users
    When load suddenly spikes to 100 users for 5 minutes
    And then returns to normal load
    Then system should handle the spike without failures
    And response times should recover within 2 minutes
    And no data corruption should occur during spike
    And system should return to baseline performance

  @load @volume
  Scenario: High volume data processing
    Given knowledge graphs with 100,000+ nodes each
    And complex artifact templates
    When I process 10 large graphs simultaneously
    Then system should complete all processing within 30 minutes
    And memory usage should be optimized for large datasets
    And progress should be trackable throughout processing
    And intermediate results should be persisted safely

  @burst @capacity
  Scenario: Burst capacity testing
    Given normal system operation
    When multiple burst requests arrive simultaneously
    And burst load is 5x normal capacity for 60 seconds
    Then system should queue requests appropriately
    And priority requests should be processed first
    And system should not crash or hang under burst load
    And recovery should happen automatically after burst

  @concurrent @isolation  
  Scenario: Concurrent user isolation
    Given 20 users with different workloads
    And each user has different graph and template requirements
    When all users operate simultaneously for 20 minutes
    Then each user's operations should be isolated from others
    And one user's heavy workload should not impact others significantly
    And resource sharing should be fair across users
    And individual user performance should be predictable

  @load @breakdown
  Scenario: Load breakdown point identification
    Given incrementally increasing load from 1 user
    When I increase concurrent users by 10 every 2 minutes until failure
    Then I should identify the maximum sustainable load
    And failure modes should be graceful, not catastrophic
    And system should provide early warning before breakdown
    And recovery should be possible after load reduction

  @load @mixed-workload
  Scenario: Mixed workload performance
    Given 30% light users (simple graphs/templates)
    And 50% medium users (moderate complexity)
    And 20% heavy users (complex graphs/large templates)
    When all user types operate concurrently for 45 minutes
    Then each workload type should meet its performance targets
    And resource allocation should be balanced
    And heavy users should not starve light users
    And overall system efficiency should be optimized

  @database @connection-pool
  Scenario: Database connection pool under load
    Given database connection pooling is configured
    And 100 concurrent database operations
    When I stress test the connection pool for 15 minutes
    Then connection pool should not be exhausted
    And connection acquisition times should remain low
    And deadlocks should be avoided
    And database performance should remain stable

  @cache @eviction
  Scenario: Cache performance under load pressure
    Given memory-limited cache configuration
    And high cache turnover workload
    When I generate artifacts that exceed cache capacity
    Then cache eviction should happen efficiently
    And most frequently used items should be retained
    And cache hit ratios should remain above 60%
    And cache management overhead should be minimal

  @error @recovery
  Scenario: Error handling under load
    Given simulated random errors (5% error rate)
    And high concurrent load (50 users)
    When system operates with errors for 20 minutes  
    Then error handling should not impact overall performance significantly
    And failed operations should be retried appropriately
    And system should maintain stability despite errors
    And error recovery should happen automatically

  @network @latency
  Scenario: Network latency impact on load performance  
    Given simulated network latency (100ms, 500ms, 1000ms)
    And moderate concurrent load (25 users)
    When I test performance across different latency conditions
    Then system should adapt to network conditions
    And timeouts should be configured appropriately
    And user experience should remain acceptable
    And network utilization should be optimized