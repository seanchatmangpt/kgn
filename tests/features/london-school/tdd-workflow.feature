Feature: London School TDD Workflow
  As a developer using KGEN
  I want reliable TDD practices with proper mocking
  So that I can develop with confidence and eliminate test flakiness

  Background:
    Given I have a clean London School TDD environment
    And all mocks are properly isolated
    And test fixtures are deterministic

  Scenario: Mock-driven development workflow
    Given I need to implement a new feature
    When I define the collaborator contracts through mocks
    And I write tests that verify object interactions
    And I implement the minimal code to satisfy the contracts
    Then the feature should work correctly
    And all mock interactions should be verified
    And the contracts should evolve appropriately

  Scenario: Git operations with reliable mocking
    Given I have a git repository mock
    When I perform git operations in my tests
    Then the operations should be deterministic
    And there should be no flakiness from real git commands
    And all git interactions should be properly recorded
    And the git state should be managed consistently

    Examples:
      | Operation | Expected Result | Verification |
      | init      | success: true   | init called with [] |
      | add       | staged: files   | add called with files |
      | commit    | hash: abc123    | commit called with message |
      | push      | success: true   | push called with origin, branch |

  Scenario: Test isolation prevents bleeding
    Given I have multiple test scenarios
    When each scenario uses different mock behaviors
    Then the mocks should be completely isolated
    And state should not leak between scenarios
    And each test should have clean starting conditions
    And cleanup should be automatic and thorough

  Scenario: Parallel test execution safety
    Given I have tests running in parallel
    When multiple tests access shared resources
    Then each test should have isolated environments
    And there should be no race conditions
    And resource cleanup should be thread-safe
    And memory should not leak between tests

  Scenario: Contract evolution and backward compatibility
    Given I have established mock contracts
    When new requirements emerge
    Then contracts should evolve to meet new needs
    And backward compatibility should be maintained
    And existing tests should continue to pass
    And new functionality should be properly mocked

  Scenario: BDD scenario integration with London School
    Given I have BDD scenarios that describe behavior
    When I implement step definitions using London School TDD
    Then the step definitions should use proper mocking
    And interactions should be verified rather than state
    And the scenarios should drive the design through contracts
    And the implementation should emerge from the conversations

  Scenario: Error handling with predictable mocks
    Given I need to test error scenarios
    When I configure mocks to simulate failures
    Then error handling should be predictable
    And recovery mechanisms should be testable
    And error propagation should be verifiable
    And system resilience should be demonstrable

  Scenario: Performance testing with controlled mocks
    Given I need to test performance characteristics
    When I use mocks to control timing and load
    Then performance tests should be deterministic
    And bottlenecks should be identifiable
    And optimization effects should be measurable
    And regression detection should be reliable