Feature: DI Container and Factory Interactions with London School TDD
  As a KGEN developer
  I want the DI container and factory to have well-defined interaction patterns
  So that dependencies are properly injected and managed

  Background:
    Given I have a London School test environment for DI testing
    And I have mock collaborators for DI container testing

  Scenario: DIContainer Registration and Resolution Interactions
    Given I create a DIContainer with mocked dependencies
    When I register services using different lifecycle patterns
    Then the container should interact with service factories correctly
    And singleton services should be created only once
    And transient services should be created on each resolution
    And service dependencies should be injected in proper order
    And container interactions should be verifiable

  Scenario: makeKgen Factory Function Collaboration
    Given I have mock ports for factory testing
    When I call makeKgen with the mock ports
    Then it should validate port interfaces using the validation collaborator
    And it should register all ports in the DI container correctly
    And it should create core services with proper dependencies
    And it should resolve services in the expected sequence
    And the factory should return a properly configured KGEN instance

  Scenario: makeKgenForTesting Factory Behavior
    Given I need deterministic testing behavior
    When I call makeKgenForTesting with custom fakes
    Then it should create deterministic test doubles
    And it should override production adapters with test fakes
    And it should maintain the same DI structure as production
    And testing instance should behave predictably
    And test collaborations should be traceable

  Scenario: Service Resolution with Dependencies
    Given I have a service with multiple dependencies
    When the DI container resolves the service
    Then it should resolve dependencies in the correct order
    And it should pass dependencies to the service factory
    And circular dependencies should be detected and handled
    And dependency resolution should be optimizable for performance
    And resolution interactions should follow London School patterns

  Scenario: Container Lifecycle Management
    Given I have services with different lifecycle requirements
    When I manage the container lifecycle
    Then singleton services should be created once and reused
    And transient services should be created fresh each time
    And scoped services should respect their scope boundaries
    And lifecycle management should interact with cleanup properly
    And service destruction should follow proper patterns

  Scenario: Port Validation Collaboration
    Given I have ports that may not conform to interfaces
    When the factory validates port interfaces
    Then it should use the validatePortInterface collaborator
    And it should check each required port method
    And it should report validation failures appropriately
    And validation should happen before container registration
    And port validation interactions should be mockable

  Scenario: Extension Mechanism Interactions
    Given I have a configured KGEN instance
    When I use the extend mechanism to add new services
    Then it should register the new service in the container
    And it should resolve dependencies for the extension
    And it should make the extension available on the instance
    And extension registration should follow DI patterns
    And extended services should be properly integrated

  Scenario: Container Error Handling Behavior
    Given I have misconfigured services or dependencies
    When errors occur during service resolution
    Then the container should handle resolution failures gracefully
    And it should provide meaningful error messages
    And it should not leave the container in an inconsistent state
    And error handling should be testable through mocks
    And recovery patterns should be verifiable

  Scenario: Cross-Service Communication Patterns
    Given I have services that need to communicate
    When services interact through the DI container
    Then service-to-service communication should be mediated properly
    And shared dependencies should be reused appropriately
    And communication patterns should be mockable for testing
    And inter-service contracts should be maintainable
    And service collaboration should be traceable

  Scenario: Container Performance and Optimization
    Given I have a complex service dependency graph
    When I measure container resolution performance
    Then service resolution should be optimized for common patterns
    And dependency graphs should be resolved efficiently
    And caching mechanisms should work correctly
    And performance optimizations should not break contracts
    And optimization behavior should be verifiable through mocks