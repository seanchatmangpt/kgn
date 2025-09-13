Feature: Advanced RDF/SPARQL Integration
  As a semantic web developer using KGEN
  I want comprehensive RDF/SPARQL integration with templates
  So that I can generate semantically-aware code with deterministic behavior

  Background:
    Given I have a KGEN project with RDF support
    And I have the N3 library available
    And I have RDF filters registered

  @rdf @deterministic @critical
  Scenario: Deterministic SPARQL query execution
    Given I have an RDF graph with test data:
      """
      @prefix ex: <http://example.org/> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

      ex:Person a rdfs:Class ;
        rdfs:label "Person" .

      ex:john a ex:Person ;
        ex:name "John Doe" ;
        ex:age 30 .
      """
    When I execute the SPARQL query "SELECT ?name ?age WHERE { ?person ex:name ?name ; ex:age ?age }"
    And I execute the same query again
    Then both query results should be identical
    And the result ordering should be stable
    And each result should contain name and age fields

  @rdf @filters @critical
  Scenario: RDF filter integration with templates
    Given I have a template with RDF filters:
      """
      // Generated class from {{ ontologyUri | expand }}
      export class {{ className }} {
        static URI = {{ classUri | rdfLiteral }};
        static EXPANDED_URI = {{ classUri | expand }};
        static TYPE = {{ classType | contract }};

        constructor(name, age) {
          this.name = {{ 'name' | rdfDatatype('string') }};
          this.age = {{ 'age' | rdfDatatype('integer') }};
        }

        toTurtle() {
          return `{{ individualUri | rdfResource }} a {{ classUri | expand }} ;
            ex:name {{ '${this.name}' | rdfLiteral }} ;
            ex:age {{ '${this.age}' | rdfDatatype('integer') }} .`;
        }
      }
      """
    And I have template context:
      | ontologyUri | ex:ontology |
      | className   | Person      |
      | classUri    | ex:Person   |
      | classType   | http://www.w3.org/2000/01/rdf-schema#Class |
      | individualUri | http://example.org/john |
    When I render the template
    Then the output should contain valid JavaScript code
    And URI expansion should work correctly
    And RDF literals should be properly formatted
    And datatype annotations should be correct

  @rdf @performance @important
  Scenario: Large RDF dataset performance
    Given I have an RDF dataset with 100,000 triples
    When I execute pattern queries on the dataset
    Then each query should complete in under 100ms
    And memory usage should remain stable
    And concurrent queries should not interfere

  @rdf @injection @advanced
  Scenario: RDF data injection into templates
    Given I have an ontology with class definitions
    And I have a template that requires RDF data injection
    When I inject SPARQL query results into the template context
    Then the template should have access to:
      | classes    | Array of class definitions |
      | properties | Array of property definitions |
      | instances  | Array of instance data |
    And all RDF filters should be available
    And the injected data should be deterministic

  @rdf @generators @advanced
  Scenario: Generator discovery with RDF filters
    Given I have generators that require RDF filters
    When the generator discovery system scans for available generators
    Then it should identify RDF-compatible generators
    And it should validate required filter availability
    And it should provide filter usage recommendations

  @rdf @turtle @critical
  Scenario: N3/Turtle stable parsing and serialization
    Given I have a Turtle document with multiple namespaces:
      """
      @prefix ex: <http://example.org/> .
      @prefix ui: <http://example.org/ui#> .
      @prefix form: <http://example.org/form#> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

      ui:Component a rdfs:Class ;
        rdfs:label "UI Component" .

      form:Field a rdfs:Class ;
        rdfs:subClassOf ui:Component .

      ex:button a ui:Component ;
        ui:type "button" ;
        ui:label "Click Me" .

      ex:textField a form:Field ;
        form:type "text" ;
        form:required true .
      """
    When I parse the Turtle document multiple times
    Then each parse should produce identical quad ordering
    And namespace prefixes should be resolved consistently
    And serialization back to Turtle should be stable

  @rdf @validation @advanced
  Scenario: SHACL validation integration
    Given I have SHACL shapes for validation:
      """
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .

      ex:PersonShape a sh:NodeShape ;
        sh:targetClass ex:Person ;
        sh:property [
          sh:path ex:name ;
          sh:datatype xsd:string ;
          sh:minCount 1 ;
          sh:maxCount 1 ;
        ] ;
        sh:property [
          sh:path ex:age ;
          sh:datatype xsd:integer ;
          sh:minInclusive 0 ;
          sh:maxInclusive 150 ;
        ] .
      """
    And I have a template that generates RDF instances
    When I render the template with validation enabled
    Then the generated RDF should pass SHACL validation
    And validation results should be included in output
    And constraint violations should be reported clearly

  @rdf @reasoning @advanced
  Scenario: RDF inference integration
    Given I have an RDF graph with class hierarchies:
      """
      @prefix ex: <http://example.org/> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

      ex:Component a rdfs:Class .
      ex:UIComponent rdfs:subClassOf ex:Component .
      ex:FormComponent rdfs:subClassOf ex:UIComponent .

      ex:button a ex:UIComponent .
      ex:textInput a ex:FormComponent .
      """
    When I enable RDFS reasoning
    And I query for all component instances
    Then the results should include inferred type relationships
    And ex:button should be inferred as ex:Component
    And ex:textInput should be inferred as both ex:Component and ex:UIComponent

  @rdf @namespaces @critical
  Scenario: Complex namespace handling
    Given I have RDF data with multiple custom namespaces
    When I process the data with KGEN templates
    Then all namespace prefixes should be resolved correctly
    And custom prefixes should be maintained
    And URI expansion and contraction should work bidirectionally
    And namespace conflicts should be handled gracefully

  @rdf @concurrent @performance
  Scenario: Concurrent RDF operations
    Given I have multiple templates that use RDF data
    When I render templates concurrently
    Then SPARQL queries should execute in parallel
    And results should not interfere with each other
    And performance should scale linearly
    And memory usage should remain bounded

  @rdf @integration @comprehensive
  Scenario: End-to-end RDF template generation
    Given I have a complete ontology with:
      | Classes    | Person, Organization, Project |
      | Properties | name, email, startDate, endDate |
      | Instances  | john:Person, acme:Organization |
    And I have templates for:
      | JavaScript classes |
      | TypeScript interfaces |
      | JSON-LD schemas |
      | API documentation |
    When I generate all artifacts using RDF data
    Then all outputs should be semantically consistent
    And cross-references should be maintained
    And generated code should be syntactically valid
    And RDF semantics should be preserved in all formats