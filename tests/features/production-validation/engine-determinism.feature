Feature: Engine Determinism Validation
  As a production system operator
  I want the KGEN engine to produce deterministic outputs
  So that I can trust the system for critical business operations

  Background:
    Given the KGEN engine is properly configured
    And deterministic context is set with seed "test-42"
    And timezone is set to "UTC"
    And toolchain version is "kgen-v1.0.0"

  @production @determinism @critical
  Scenario: buildContext produces identical outputs across multiple runs
    Given I have a frontmatter contract with:
      """
      ontologies:
        test: "content://blake3-256:abcd1234567890abcdef1234567890abcdef1234567890abcdef1234567890ab"
      shapes:
        test: "content://blake3-256:efgh5678901234567890abcdef1234567890abcdef1234567890abcdef123456"
      queries:
        test: "content://blake3-256:ijkl9012345678901234567890abcdef1234567890abcdef1234567890abcdef"
      """
    When I run buildContext 5 times with identical inputs
    Then all context outputs should be byte-for-byte identical
    And the canonJson should be identical across all runs
    And content-addressed URIs should be consistent
    And no timestamps or random elements should appear

  @production @determinism @critical
  Scenario: Merkle tree construction is deterministic
    Given I have test slices with different input orders:
      | key    | type   | data           |
      | aaa111 | select | ["name"]       |
      | bbb222 | ask    | true           |
      | ccc333 | select | ["age"]        |
    When I construct merkle trees from different orderings
    Then all merkle roots should be identical
    And slice ordering should not affect the result
    And the merkle computation should be stable

  @production @determinism @critical
  Scenario: SPARQL query execution produces consistent results
    Given I have an RDF ontology:
      """
      @prefix ex: <http://example.org/> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

      ex:Person a rdfs:Class .
      ex:name a rdfs:Property ; rdfs:domain ex:Person .
      ex:John a ex:Person ; ex:name "John Doe" .
      ex:Jane a ex:Person ; ex:name "Jane Smith" .
      """
    And I have a SPARQL query:
      """
      SELECT ?name WHERE {
        ?person a ex:Person .
        ?person ex:name ?name .
      }
      """
    When I execute the query multiple times
    Then the results should be deterministically ordered
    And row canonicalization should be consistent
    And no query execution variance should occur

  @production @determinism @high
  Scenario: Engine restart maintains determinism
    Given I have processed a contract and generated a context
    And I have the canonical JSON output
    When I restart the engine with identical configuration
    And I process the same contract again
    Then the new context should match the original exactly
    And no state leakage should occur between runs
    And deterministic behavior should persist across restarts

  @production @performance @medium
  Scenario: Determinism doesn't significantly impact performance
    Given I have a medium-complexity knowledge graph
    When I run deterministic processing
    Then processing time should be under 5 seconds
    And memory usage should be under 200MB
    And deterministic overhead should be minimal