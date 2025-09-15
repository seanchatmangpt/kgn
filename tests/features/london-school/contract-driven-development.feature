Feature: Contract-Driven Development
  As a London School TDD practitioner
  I want to define clear contracts through mocks
  So that I can drive design through collaborations

  Background:
    Given I am using London School TDD methodology
    And I have access to contract definition tools
    And mock factories are available

  Scenario: Define service contracts through mocking
    Given I need to implement a service collaboration
    When I define the contract through mock expectations
    Then the contract should specify clear interfaces
    And the mock should enforce the contract
    And the implementation should satisfy the contract
    And the collaboration should be verifiable

    Examples:
      | Service | Contract Method | Expected Behavior |
      | GitService | commit | resolves with commit hash |
      | FileService | writeFile | resolves with file path |
      | TemplateService | render | resolves with rendered content |
      | ValidationService | validate | resolves with validation result |

  Scenario: Contract evolution based on usage patterns
    Given I have an existing service contract
    When new use cases emerge during development
    Then the contract should evolve to support new patterns
    And existing clients should remain compatible
    And new methods should be properly mocked
    And the evolution should be documented in tests

  Scenario: Cross-package contract consistency
    Given I have services across multiple packages
    When services need to collaborate
    Then contracts should be consistent across package boundaries
    And mock contracts should match real implementations
    And integration tests should verify contract compliance
    And version compatibility should be maintained

  Scenario: Contract testing for external dependencies
    Given I depend on external services
    When I create contracts for external APIs
    Then the contracts should match external specifications
    And mocks should behave like the real services
    And contract changes should be detectable
    And breaking changes should fail tests appropriately

  Scenario: Behavior-driven contract specification
    Given I am writing BDD scenarios
    When I define contracts within the scenarios
    Then the contracts should emerge from business requirements
    And mock behavior should match expected user interactions
    And edge cases should be covered by contract variations
    And acceptance criteria should be verifiable through contracts

  Scenario: Contract verification in CI/CD
    Given I have defined service contracts
    When code changes are made
    Then contracts should be automatically verified
    And breaking changes should be detected
    And contract compliance should gate deployments
    And contract evolution should be tracked over time