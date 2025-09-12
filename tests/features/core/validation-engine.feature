@validation @shacl @constraints
Feature: KGEN Validation Engine
  As a KGEN user,
  I need comprehensive validation of knowledge graphs and artifacts,
  So that I can ensure data quality and constraint compliance.

  Background:
    Given the KGEN validation engine is configured
    And SHACL shapes are available for testing

  @shacl @basic
  Scenario: Basic SHACL validation
    Given a knowledge graph with RDF data
    And SHACL shapes defining constraints
    When I validate the graph against the shapes
    Then constraint violations should be identified
    And a validation report should be generated

  @constraints @datatype
  Scenario: Data type constraint validation
    Given a SHACL shape requiring integer values
    And RDF data with string values where integers are expected
    When SHACL validation is performed
    Then data type violations should be reported
    And the report should specify expected vs actual types

  @cardinality @constraints
  Scenario Outline: Cardinality constraint validation
    Given a SHACL shape with "<Constraint>" cardinality
    And RDF data with "<ActualCount>" property values
    When validation is performed
    Then the result should be "<IsValid>"

    Examples:
      | Constraint | ActualCount | IsValid |
      | "minCount: 1" | "0" | "false" |
      | "minCount: 1" | "1" | "true"  |
      | "maxCount: 1" | "2" | "false" |
      | "maxCount: 1" | "1" | "true"  |
      | "exactly: 1"  | "1" | "true"  |
      | "exactly: 1"  | "0" | "false" |

  @node @shapes
  Scenario: Node shape validation
    Given a SHACL node shape defining required properties
    And RDF data with missing required properties
    When node validation is performed
    Then missing property violations should be identified
    And the validation path should be clearly specified

  @property @shapes
  Scenario: Property shape validation
    Given SHACL property shapes with value constraints
    And RDF data with invalid property values
    When property validation is performed
    Then property constraint violations should be reported
    And specific property paths should be identified

  @custom @constraints
  Scenario: Custom constraint validation
    Given SHACL shapes with SPARQL-based constraints
    And RDF data that violates the custom constraints
    When validation is executed
    Then custom constraint violations should be detected
    And SPARQL query results should inform the violations

  @severity @levels
  Scenario Outline: Validation severity levels
    Given SHACL shapes with "<Severity>" severity constraints
    And RDF data violating these constraints
    When validation is performed
    Then violations should be categorized by severity
    And the overall validation result should reflect "<Impact>"

    Examples:
      | Severity    | Impact      |
      | "Violation" | "failure"   |
      | "Warning"   | "warning"   |
      | "Info"      | "info"      |

  @closed @shapes
  Scenario: Closed shape validation
    Given a closed SHACL shape allowing only specific properties
    And RDF data with additional unexpected properties
    When closed shape validation is performed
    Then unexpected property violations should be identified
    And only declared properties should be permitted

  @qualified @shapes
  Scenario: Qualified value shapes
    Given SHACL shapes with qualified value constraints
    And RDF data with values not matching qualifications
    When qualified validation is performed
    Then qualification violations should be reported
    And the qualified conditions should be clearly stated

  @validation @reports
  Scenario: Comprehensive validation reporting
    Given multiple constraint violations in RDF data
    When validation is completed
    Then a structured validation report should be generated
    And the report should include violation details, paths, and messages
    And the report should be machine-readable (JSON/RDF)

  @performance @large-graphs
  Scenario: Validation performance on large graphs
    Given a large RDF graph with thousands of triples
    And comprehensive SHACL shapes
    When validation is performed
    Then validation should complete within reasonable time
    And memory usage should remain acceptable
    And progress should be reportable for long operations