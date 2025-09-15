Feature: End-to-End Workflow Validation
  As an enterprise user
  I want the complete KGEN pipeline to work reliably
  So that I can generate artifacts from knowledge graphs in production

  Background:
    Given the KGEN CLI is properly installed
    And all system dependencies are available
    And temporary directories are set up for testing
    And no mock implementations are used

  @production @e2e @critical
  Scenario: Complete artifact generation pipeline
    Given I have created a test ontology file:
      """
      @prefix ex: <http://example.org/> .
      @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      ex:Person a rdfs:Class ;
          rdfs:label "Person" ;
          rdfs:comment "A person entity" .

      ex:name a rdfs:Property ;
          rdfs:domain ex:Person ;
          rdfs:range xsd:string .

      ex:age a rdfs:Property ;
          rdfs:domain ex:Person ;
          rdfs:range xsd:integer .
      """
    And I have created a test template:
      """
      // Generated from {{ meta.inputs.ontologies | keys | first }}
      export class {{ className | pascalCase }} {
        constructor({{ properties | map('name') | map('camelCase') | join(', ') }}) {
          {% for prop in properties -%}
          this.{{ prop.name | camelCase }} = {{ prop.name | camelCase }};
          {% endfor -%}
        }

        {% for prop in properties -%}
        get{{ prop.name | pascalCase }}() {
          return this.{{ prop.name | camelCase }};
        }

        set{{ prop.name | pascalCase }}(value) {
          this.{{ prop.name | camelCase }} = value;
        }
        {% endfor -%}
      }
      """
    When I run the artifact generation command
    Then the command should complete successfully
    And generated files should exist in the output directory
    And the generated JavaScript should be syntactically valid
    And the generated code should contain expected class and methods

  @production @e2e @critical
  Scenario: Deterministic output across multiple generations
    Given I have the same ontology and template from previous scenario
    When I run artifact generation 3 times with identical inputs
    Then all generated outputs should be byte-for-byte identical
    And file timestamps should not affect content
    And deterministic behavior should be maintained

  @production @e2e @high
  Scenario: Data ingestion pipeline with real CSV
    Given I have created a test CSV file:
      """
      name,age,email,department
      John Doe,30,john@example.com,Engineering
      Jane Smith,25,jane@example.com,Design
      Bob Johnson,35,bob@example.com,Sales
      """
    And I have created an ingestion manifest:
      """
      {
        "apiVersion": "kpack/ingest-v1",
        "name": "people-ingest-test",
        "mapping": {
          "model": "qwen3-coder:30b",
          "temperature": 0,
          "seed": 42
        }
      }
      """
    When I run the ingest command with CSV source
    Then the ingestion should complete successfully
    And RDF output files should be created
    And the generated RDF should contain person data
    And the RDF should be valid Turtle syntax

  @production @e2e @high
  Scenario: Determinism proof generation and verification
    Given I have generated artifacts from previous scenarios
    When I run the determinism create command
    Then a proof file should be generated
    And the proof should contain valid JSON structure
    And the proof should have correct apiVersion
    And input and output hashes should be present
    When I run the determinism verify command
    Then verification should pass successfully
    And no integrity violations should be detected

  @production @e2e @medium
  Scenario: Graph validation with SHACL shapes
    Given I have an RDF graph with validation requirements
    And I have corresponding SHACL shapes:
      """
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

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
    When I run the graph validation command
    Then validation should complete successfully
    And conformance report should be generated
    And any violations should be clearly reported

  @production @e2e @medium
  Scenario: Complete pipeline with all components
    Given I have prepared test data for complete workflow
    When I run the full pipeline: ingest → validate → generate → verify
    Then each step should complete successfully
    And data should flow correctly between stages
    And final artifacts should be valid and verified
    And the complete audit trail should be available

  @production @e2e @medium
  Scenario: Error handling in pipeline
    Given I have intentionally malformed input data
    When I run the pipeline with invalid inputs
    Then the system should detect errors gracefully
    And clear error messages should be provided
    And the system should not crash or corrupt data
    And recovery suggestions should be offered

  @production @performance @medium
  Scenario: Pipeline performance with enterprise data
    Given I have a large knowledge graph (1000+ triples)
    And I have complex templates for generation
    When I run the complete pipeline
    Then processing should complete within acceptable time limits
    And memory usage should stay within reasonable bounds
    And the system should handle the load efficiently

  @production @compatibility @low
  Scenario: Cross-platform compatibility
    Given I am running on a Unix-like system
    When I execute all CLI commands
    Then they should work correctly on this platform
    And file paths should be handled properly
    And command-line arguments should parse correctly