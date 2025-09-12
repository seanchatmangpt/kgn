Feature: Core Code Generation and Determinism
  As a KGEN user
  I want to generate code deterministically from RDF knowledge graphs
  So that I can ensure reproducible and consistent code artifacts

  Background:
    Given I have a KGEN CLI available
    And I have a clean working directory

  @core @determinism
  Scenario: Generate code with deterministic output
    Given I have an RDF graph with component definitions
    And I have a template for code generation
    When I run KGEN with the same inputs twice
    Then the generated code should be identical
    And the determinism hash should be the same

  @core @templates
  Scenario: Generate code from Nunjucks template
    Given I have a Nunjucks template with variables
    And I have an RDF graph with data values
    When I run KGEN generation
    Then the template should be rendered with RDF data
    And the output files should be created

  @core @validation
  Scenario: Validate generated code structure
    Given I have generated code files
    When I run KGEN validation
    Then all generated files should have valid syntax
    And the code structure should match expected patterns

  @core @error-handling
  Scenario: Handle invalid template syntax
    Given I have a template with invalid Nunjucks syntax
    When I run KGEN generation
    Then KGEN should report a template syntax error
    And no files should be generated

  @core @variables
  Scenario: Extract variables from RDF graph
    Given I have an RDF graph with structured data
    When I run KGEN variable extraction
    Then all RDF properties should be available as template variables
    And the variables should have correct data types