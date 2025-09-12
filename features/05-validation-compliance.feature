Feature: Validation and Compliance
  As a KGEN user
  I want to validate generated code against quality standards
  So that I can ensure compliance and maintainability

  Background:
    Given I have a KGEN CLI available
    And I have generated code files

  @validation @syntax
  Scenario: Validate generated code syntax
    Given I have generated JavaScript files
    When I run KGEN syntax validation
    Then the JavaScript syntax should be valid
    And no syntax errors should be reported

  @validation @linting
  Scenario: Apply linting rules to generated code
    Given I have generated code files
    And I have linting rules configured
    When I run KGEN code validation
    Then the linting rules should be applied
    And any violations should be reported

  @validation @security
  Scenario: Scan generated code for security issues
    Given I have generated code files
    When I run KGEN security validation
    Then common security vulnerabilities should be detected
    And security recommendations should be provided

  @validation @performance
  Scenario: Analyze generated code performance
    Given I have generated code files
    When I run KGEN performance analysis
    Then performance metrics should be calculated
    And optimization suggestions should be provided

  @validation @dependencies
  Scenario: Validate code dependencies
    Given I have generated code with imports
    When I run KGEN dependency validation
    Then all dependencies should be resolvable
    And circular dependencies should be detected

  @validation @compliance
  Scenario: Check compliance with coding standards
    Given I have generated code files
    And I have coding standards defined
    When I run KGEN compliance checking
    Then the code should be checked against standards
    And compliance reports should be generated

  @validation @shacl @requires-rdf
  Scenario: Validate RDF data against SHACL shapes
    Given I have an RDF graph with data
    And I have SHACL shape definitions
    When I run KGEN SHACL validation
    Then the RDF data should be validated against shapes
    And any constraint violations should be reported