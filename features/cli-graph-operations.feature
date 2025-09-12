Feature: KGEN CLI Graph Operations
  As a KGEN developer
  I want to perform operations on knowledge graphs
  So that I can manage and analyze graph data effectively

  Background:
    Given I have a KGEN project initialized
    And I have sample RDF graph files

  Scenario: Hash knowledge graph for integrity verification
    Given I have a knowledge graph file "sample-graph.ttl"
    When I run "kgen graph hash sample-graph.ttl"
    Then the command should exit with code 0
    And the output should contain a SHA-256 hash
    And the hash should be deterministic across runs
    And the output should include file metadata

  Scenario: Compare knowledge graphs for differences
    Given I have two knowledge graph files "graph-v1.ttl" and "graph-v2.ttl"
    When I run "kgen graph diff graph-v1.ttl graph-v2.ttl"
    Then the command should exit with code 0
    And the output should show semantic differences
    And the output should highlight added triples
    And the output should highlight removed triples
    And the output should highlight modified triples

  Scenario: Compare identical graphs
    Given I have two identical graph files "graph-a.ttl" and "graph-b.ttl"
    When I run "kgen graph diff graph-a.ttl graph-b.ttl"
    Then the command should exit with code 0
    And the output should contain "No differences found"

  Scenario: Merge multiple knowledge graphs
    Given I have graph files "base.ttl", "extension-1.ttl", and "extension-2.ttl"
    When I run "kgen graph merge base.ttl extension-1.ttl extension-2.ttl --output merged.ttl"
    Then the command should exit with code 0
    And the file "merged.ttl" should be created
    And the merged graph should contain all triples from source graphs
    And the merged graph should resolve namespace conflicts

  Scenario: Validate graph syntax and semantics
    Given I have a graph file "complex-graph.ttl"
    When I run "kgen graph validate complex-graph.ttl --syntax --semantics"
    Then the command should exit with code 0
    And the output should confirm syntax validity
    And the output should confirm semantic consistency
    And the output should include triple count statistics

  Scenario: Handle malformed graph files
    Given I have a malformed graph file "broken-graph.ttl"
    When I run "kgen graph hash broken-graph.ttl"
    Then the command should exit with code 1
    And the output should contain syntax error details
    And the output should suggest fixes