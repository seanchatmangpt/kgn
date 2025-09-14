Feature: Template-Shape Co-location System
  As a KGEN developer
  I want templates and their SHACL shapes to be co-located
  So that I can ensure every template has proper validation

  Background:
    Given a templates directory structure
    And the template-shape colocator is initialized

  Scenario: Discover template-shape pairs
    Given templates in the directory:
      | template              | expected_shape           |
      | user-profile.hbs      | user-profile.shape.ttl   |
      | project-report.hbs    | project-report.shape.ttl |
      | api-endpoint.mustache | api-endpoint.shape.ttl   |
    And corresponding shape files exist
    When I discover template pairs
    Then I should find 3 paired templates
    And the coverage percentage should be 100%
    And no orphaned templates should be found

  Scenario: Detect orphaned templates (missing shapes)
    Given templates without corresponding shapes:
      | template           |
      | orphan.hbs         |
      | missing-shape.hbs  |
    And some templates with shapes:
      | template     | shape           |
      | valid.hbs    | valid.shape.ttl |
    When I discover template pairs in strict mode
    Then I should find 2 orphaned templates
    And the coverage percentage should be 33%
    And validation should log errors for missing shapes

  Scenario: Detect orphaned shapes (shapes without templates)
    Given shape files without corresponding templates:
      | shape                  |
      | orphan.shape.ttl       |
      | unused.shape.ttl       |
    And some paired templates:
      | template     | shape           |
      | valid.hbs    | valid.shape.ttl |
    When I discover template pairs
    Then I should find 2 orphaned shapes
    And the system should warn about unused shapes

  Scenario: Validate template-shape pairs
    Given a template "user-form.hbs" with its shape "user-form.shape.ttl":
      """
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
      
      ex:UserShape
        a sh:NodeShape ;
        sh:targetClass ex:User ;
        sh:property [
          sh:path ex:name ;
          sh:datatype xsd:string ;
          sh:minCount 1 ;
        ] .
      """
    And sample data "user-sample.ttl":
      """
      @prefix ex: <http://example.org/> .
      
      ex:user1 a ex:User ;
        ex:name "John Doe" .
      """
    When I validate the template-shape pair with sample data
    Then the validation should pass
    And the result should show 1 sample validated

  Scenario: Validate all pairs in batch
    Given multiple template-shape pairs:
      | template      | shape             | sample_data     |
      | user.hbs      | user.shape.ttl    | user-data.ttl   |
      | project.hbs   | project.shape.ttl | project-data.ttl|
      | invalid.hbs   | invalid.shape.ttl | bad-data.ttl    |
    When I validate all pairs
    Then the summary should show:
      | metric    | value |
      | total     | 3     |
      | valid     | 2     |
      | invalid   | 1     |
      | errors    | 0     |
    And the success rate should be 67%

  Scenario: Handle missing sample data gracefully
    Given a template-shape pair without sample data
    When I validate the pair
    Then the validation should check shape syntax only
    And the result should indicate "no sample data found"
    And the shape syntax should be validated

  Scenario: Validate shape syntax independently
    Given a SHACL shape file with valid syntax:
      """
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .
      
      ex:ValidShape
        a sh:NodeShape ;
        sh:targetClass ex:Something .
      """
    When I validate shape syntax
    Then the validation should pass
    And the result should show the triple count

  Scenario: Detect invalid shape syntax
    Given a SHACL shape file with syntax errors:
      """
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      # Missing closing quote
      ex:BadShape sh:targetClass "unclosed .
      """
    When I validate shape syntax
    Then the validation should fail
    And the error message should indicate syntax problems

  Scenario: Support multiple template extensions
    Given templates with different extensions:
      | template              | extension    |
      | user.hbs              | .hbs         |
      | project.handlebars    | .handlebars  |
      | api.mustache          | .mustache    |
    And the colocator is configured to support all extensions
    When I discover template pairs
    Then all template types should be recognized
    And expected shape paths should be correctly generated

  Scenario: Template name extraction
    Given template files:
      | path                           | expected_name |
      | /templates/user-profile.hbs    | user-profile  |
      | /nested/api-endpoint.mustache  | api-endpoint  |
    When I extract template names
    Then the names should match expected values
    And the names should be used for sample data matching

  Scenario: Find sample data by template name
    Given a data directory with files:
      | file                  |
      | user-profile-data.ttl |
      | user-profile-test.ttl |
      | other-data.ttl        |
      | sample.ttl            |
    And a template named "user-profile"
    When I find sample data files
    Then I should find 3 matching files
    And "other-data.ttl" should not be included

  Scenario: Strict mode enforcement
    Given the colocator is in strict mode
    And there are templates without shapes
    When I discover template pairs
    Then errors should be logged for missing shapes
    And the system should indicate strict mode violations

  Scenario: Non-strict mode tolerance
    Given the colocator is in non-strict mode
    And there are templates without shapes
    When I discover template pairs
    Then warnings may be logged but no errors
    And the system should continue processing

  Scenario: Performance with large template directories
    Given a directory with 100 templates
    And 90 corresponding shape files
    When I discover and validate all pairs
    Then the operation should complete within 10 seconds
    And memory usage should remain reasonable
    And the coverage report should be accurate
