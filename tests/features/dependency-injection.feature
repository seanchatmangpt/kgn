Feature: Dependency Injection System
  As a KGEN developer
  I want a simple dependency injection system
  So that I can swap dependencies for testing and maintain zero coupling

  Background:
    Given I have a clean DI container
    And I have test port implementations

  Scenario: Factory creates KGEN instance with production dependencies
    When I call makeKgen() with default configuration
    Then it should return a KGEN instance
    And the instance should have CAS manager
    And the instance should have graph operations
    And the instance should have template renderer
    And the instance should have validator
    And the instance should have artifact generator
    And all dependencies should be resolved

  Scenario: Factory accepts custom ports for testing
    Given I have mock file system port
    And I have mock RDF store port
    And I have deterministic clock port
    When I call makeKgen() with custom ports
    Then it should use the provided ports instead of production ones
    And the KGEN instance should work with test doubles

  Scenario: makeKgenForTesting creates test-ready instance
    When I call makeKgenForTesting()
    Then it should return a KGEN instance with test doubles
    And the file system should be in-memory
    And the RDF store should be fake
    And the clock should be deterministic
    And the RNG should be seeded

  Scenario: DI container manages singleton lifecycle
    Given I register a dependency as singleton
    When I resolve it multiple times
    Then it should return the same instance each time
    And the factory should be called only once

  Scenario: DI container manages transient lifecycle
    Given I register a dependency as transient
    When I resolve it multiple times
    Then it should return different instances each time
    And the factory should be called for each resolution

  Scenario: DI container detects circular dependencies
    Given I register service A that depends on B
    And I register service B that depends on A
    When I try to resolve service A
    Then it should throw a circular dependency error
    And the error should mention both services

  Scenario: DI container validates dependencies exist
    Given I register a service with missing dependencies
    When I validate the container
    Then it should throw a validation error
    And the error should list the missing dependencies

  Scenario: Port validation ensures interface compliance
    Given I have a port missing required methods
    When I try to create KGEN with invalid port
    Then it should throw a port validation error
    And the error should list the missing methods

  Scenario: KGEN instance can be extended with new services
    Given I have a KGEN instance
    When I extend it with a custom service
    Then the service should be available on the instance
    And it should have access to registered dependencies

  Scenario: KGEN instance supports clean shutdown
    Given I have a KGEN instance with active services
    When I call shutdown()
    Then all services should be shut down cleanly
    And resources should be released

  Scenario: Test factories create deterministic environments
    Given I call makeKgenForTesting() multiple times
    When I perform the same operations on each instance
    Then the results should be identical
    And the behavior should be deterministic

  Scenario: Memory file system works in tests
    Given I have a KGEN test instance
    When I write files using the file system port
    And I read the files back
    Then the content should match exactly
    And no actual files should be created on disk

  Scenario: Fake RDF store isolates test data
    Given I have multiple KGEN test instances
    When I add triples to each store
    Then the stores should remain isolated
    And operations should not affect other instances

  Scenario: Deterministic clock enables time-based testing
    Given I have a KGEN test instance with deterministic clock
    When I advance the clock by 1 hour
    And I check timestamps
    Then all operations should use the advanced time
    And behavior should be predictable

  Scenario: Test doubles can be configured
    Given I have test doubles for all ports
    When I configure specific behaviors on the doubles
    And I use them in KGEN operations
    Then the operations should behave according to the configuration
    And I can verify interactions with the doubles