Feature: Bounded SPARQL Query Engine
  As a KGEN developer
  I want a compile-time optimized SPARQL engine with bounded path lengths
  So that I can achieve predictable performance without runtime query planning

  Background:
    Given I have a Bounded SPARQL engine initialized
    And I have RDF triples loaded into bitset indexes
    And I have schema constraints configured

  @sparql @bounded @performance
  Scenario: Compile-time query optimization
    Given I have a SPARQL query "SELECT ?name ?type WHERE { ?x ex:name ?name ; rdf:type ?type }"
    When I compile the query with schema constraints
    Then the query should be parsed to an optimized AST
    And triple patterns should be reordered by selectivity
    And the compilation should complete in under 10ms
    And the compiled plan should use bitset lookups

  @sparql @bitset @indexing
  Scenario: Fast bitset triple lookups
    Given I have 10000 triples loaded in bitset indexes
    And I have a simple triple pattern query
    When I execute a bitset lookup for pattern "?s ex:name ?o"
    Then the lookup should complete in under 1ms
    And results should be returned using bitset intersections
    And memory usage should remain constant

  @sparql @louds @paths
  Scenario: LOUDS path index with length constraints
    Given I have RDF data with connected entities
    And I have path length constraints set to maximum 3 hops
    When I build LOUDS path indexes
    Then all paths should be bounded to 3 hops maximum
    And path queries should use pre-computed indexes
    And no runtime path discovery should occur

  @sparql @schema @constraints
  Scenario: Schema-enforced path length capping
    Given I have schema constraints with path limits:
      | Predicate Path          | Max Length |
      | rdfs:subClassOf        | 2          |
      | ex:hasProperty/ex:type | 3          |
      | ex:dependsOn           | 4          |
    When I compile queries with these constraints
    Then queries exceeding path limits should be rejected at compile time
    And valid queries should use constraint-optimized indexes
    And no runtime path length checking should occur

  @sparql @ast @parsing
  Scenario: SPARQL AST parsing and validation
    Given I have a complex SPARQL query:
      """
      PREFIX ex: <http://example.org/>
      SELECT ?component ?name ?type
      WHERE {
        ?component ex:name ?name ;
                   rdf:type ?type ;
                   ex:hasProperty ?prop .
        ?prop ex:datatype ?dtype .
      }
      """
    When I parse the query to AST
    Then the AST should contain:
      | Node Type      | Count |
      | TRIPLE_PATTERN | 4     |
      | VARIABLE       | 6     |
      | URI            | 4     |
    And prefixes should be resolved correctly
    And the AST should be valid for optimization

  @sparql @performance @benchmarks
  Scenario: Performance comparison with runtime planners
    Given I have identical test datasets for both engines
    And I have representative SPARQL queries
    When I benchmark Bounded SPARQL vs traditional runtime planner
    Then Bounded SPARQL should be at least 2x faster for execution
    And compile time should be under 50ms for typical queries
    And memory usage should be 30% lower than runtime planners
    And result accuracy should be 100% identical

  @sparql @compilation @caching
  Scenario: Compiled query caching and reuse
    Given I have a SPARQL query compiled once
    When I execute the same query multiple times
    Then subsequent executions should reuse the compiled plan
    And no re-parsing should occur
    And execution time should be consistent across runs
    And cache hit ratio should be tracked

  @sparql @80-20-rule @features
  Scenario: 80/20 SPARQL feature coverage
    Given I focus on the 20% of SPARQL features handling 80% of use cases
    Then the engine should support:
      | Feature           | Status    |
      | Basic triple patterns | Supported |
      | Simple filters    | Supported |
      | SELECT queries    | Supported |
      | CONSTRUCT queries | Supported |
      | Bounded paths     | Supported |
      | Basic graph patterns | Supported |
    And the engine should NOT support:
      | Feature           | Reason                    |
      | Complex reasoning | Out of scope for bounded  |
      | Aggregation       | Runtime complexity        |
      | Subqueries       | Path length complications |

  @sparql @deterministic @consistency
  Scenario: Deterministic query results
    Given I have RDF data with multiple valid orderings
    When I execute the same query multiple times
    Then results should be returned in identical order each time
    And result bindings should be stable across executions
    And no non-deterministic runtime decisions should affect output

  @sparql @integration @kgen
  Scenario: Integration with KGEN template system
    Given I have a template that uses SPARQL data injection
    And I have Bounded SPARQL query results
    When I inject query results into template context
    Then template rendering should access optimized query results
    And SPARQL compilation should integrate with template compilation
    And overall template generation should maintain deterministic behavior