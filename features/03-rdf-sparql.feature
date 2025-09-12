Feature: RDF/SPARQL Processing
  As a KGEN user
  I want to query RDF knowledge graphs using SPARQL
  So that I can extract specific data for code generation

  Background:
    Given I have a KGEN CLI available
    And I have an RDF graph loaded

  @rdf @sparql @requires-rdf
  Scenario: Execute SPARQL SELECT query
    Given I have an RDF graph with component data
    And I have a SPARQL SELECT query
    When I run KGEN query execution
    Then the query results should be returned as JSON
    And the results should contain expected data fields

  @rdf @construct @requires-rdf
  Scenario: Execute SPARQL CONSTRUCT query
    Given I have an RDF graph with relationships
    And I have a SPARQL CONSTRUCT query
    When I run KGEN query execution
    Then a new RDF graph should be constructed
    And the constructed graph should contain expected triples

  @rdf @validation @requires-rdf
  Scenario: Validate RDF graph syntax
    Given I have an RDF file in Turtle format
    When I run KGEN RDF validation
    Then the RDF syntax should be validated
    And any syntax errors should be reported

  @rdf @ontology @requires-rdf
  Scenario: Load ontology definitions
    Given I have an ontology file with class definitions
    When I run KGEN ontology loading
    Then the ontology classes should be available
    And the property definitions should be loaded

  @rdf @inference @requires-rdf
  Scenario: Perform basic RDF inference
    Given I have an RDF graph with class hierarchies
    When I run KGEN with inference enabled
    Then implied triples should be inferred
    And the inferred data should be available for templates

  @rdf @prefixes @requires-rdf
  Scenario: Handle RDF namespace prefixes
    Given I have an RDF graph with multiple namespaces
    When I process the graph with KGEN
    Then namespace prefixes should be resolved correctly
    And full URIs should be available in templates