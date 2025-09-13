Feature: Deterministic Filter Execution
  As a KGEN template developer
  I want filters to produce consistent, predictable output
  So that template rendering is deterministic and testable

  Background:
    Given I have a mocked template engine
    And all external dependencies are stubbed

  @unit @filters @mocked
  Scenario: Text filters produce consistent output
    Given a mock template renderer
    And stubbed filter implementations for "upper", "lower", "capitalize"
    When I apply text filter "upper" to "hello world"
    Then the output is exactly "HELLO WORLD"
    And no external file system calls were made
    And the mock was called exactly once

  @unit @filters @mocked
  Scenario: Array filters with deterministic behavior
    Given a mock template renderer
    And stubbed filter implementations for "join", "sort", "slice"
    When I apply array filter "join" with separator "," to ["apple", "banana", "cherry"]
    Then the output is exactly "apple,banana,cherry"
    And no external network calls were made
    And the filter mock received the correct parameters

  @unit @filters @mocked
  Scenario: Date filters with fixed time context
    Given a mock template renderer with fixed time context
    And stubbed date filter for "formatDate"
    And the current time is mocked to "2024-01-01T12:00:00Z"
    When I apply date filter "formatDate" with format "YYYY-MM-DD" to the current time
    Then the output is exactly "2024-01-01"
    And the time mock was called with the expected format
    And no system time was accessed

  @unit @filters @mocked
  Scenario: Custom filters with isolated execution
    Given a mock template renderer
    And a custom filter mock for "extractDomain"
    And the filter mock returns "example.com" for any input
    When I apply custom filter "extractDomain" to "https://example.com/path"
    Then the output is exactly "example.com"
    And the custom filter mock was invoked
    And no actual URL parsing occurred

  @unit @filters @mocked
  Scenario: Filter chaining with mock verification
    Given a mock template renderer
    And stubbed filters "trim", "upper", "slice"
    When I chain filters "trim | upper | slice(0,5)" on "  hello world  "
    Then the output is exactly "HELLO"
    And each filter mock was called in sequence
    And the intermediate values were passed correctly
    And no actual string processing occurred

  @unit @filters @mocked
  Scenario: Error handling in filters with mocked failures
    Given a mock template renderer
    And a filter mock "divide" that throws error for zero divisor
    When I apply filter "divide" with parameters [10, 0]
    Then a DivisionByZeroError should be thrown
    And the error mock was triggered correctly
    And no actual division was attempted
    And the error message is exactly "Cannot divide by zero"