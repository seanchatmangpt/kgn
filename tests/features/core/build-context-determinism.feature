Feature: BuildContext Function Determinism
  As a KGEN developer
  I want the buildContext function to produce deterministic results
  So that template rendering is predictable and reproducible

  Background:
    Given I have a mock RDF store with test data
    And I have a mock template engine
    And I have a mock logger
    And I have a deterministic clock
    And I create a KGEN factory with these mocks

  Scenario: BuildContext produces deterministic RDF entity extraction
    Given the RDF store contains the following triples:
      | subject                    | predicate                              | object                     |
      | http://example.org/Person1 | http://www.w3.org/1999/02/22-rdf-syntax-ns#type | http://example.org/Person |
      | http://example.org/Person1 | http://example.org/name                | "John Doe"                 |
      | http://example.org/Person2 | http://www.w3.org/1999/02/22-rdf-syntax-ns#type | http://example.org/Person |
      | http://example.org/Person2 | http://example.org/name                | "Jane Smith"               |
    When I call buildContext with base context {}
    Then the context should contain entities in deterministic order
    And the context should have exactly 2 entities
    And the context should have exactly 1 type
    And the totalTriples should be 4
    And calling buildContext again should produce identical results

  Scenario: BuildContext handles empty RDF store deterministically
    Given the RDF store is empty
    When I call buildContext with base context {"customData": "test"}
    Then the context should contain empty entities array
    And the context should contain empty types array
    And the totalTriples should be 0
    And the customData should be preserved as "test"
    And calling buildContext again should produce identical results

  Scenario: BuildContext collaboration with dependencies
    Given the RDF store contains test data
    When I call buildContext
    Then it should interact with the RDF store exactly once to get quads
    And it should interact with the clock exactly once to get timestamp
    And it should interact with the logger for debug messages
    And the interactions should occur in the expected sequence

  Scenario: BuildContext error handling preserves determinism
    Given the RDF store throws an error when queried
    When I call buildContext with base context {"fallback": true}
    Then it should return a minimal context with error information
    And the error context should still be deterministic
    And the fallback data should be preserved
    And it should log the error appropriately

  Scenario: BuildContext utility functions work deterministically
    Given the RDF store contains person and organization data
    When I call buildContext and get the context
    Then the utils.entitiesByType function should work consistently
    And the utils.getProperty function should return stable results
    And the utils.getAllProperties function should maintain property order
    And the utils.entitiesWithProperty function should filter consistently