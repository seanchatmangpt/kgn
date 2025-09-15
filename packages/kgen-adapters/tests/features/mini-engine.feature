Feature: Mini-Engine Financial Reporting Demo
  As a financial analyst using KGEN
  I want to process financial data through the complete pipeline
  So that I can generate validated, consolidated financial reports

  Background:
    Given I have a mini-engine pipeline

  Scenario: Parse valid frontmatter from financial report template
    Given I have a financial report template with valid frontmatter
    When I parse the frontmatter
    Then the frontmatter should contain report metadata
    And the body should contain the Nunjucks template

  Scenario: Reject malformed frontmatter
    Given I have a template with malformed frontmatter
    When I attempt to parse the frontmatter
    Then it should throw an error about malformed frontmatter

  Scenario: Reject missing frontmatter
    Given I have a template without frontmatter
    When I attempt to parse the frontmatter
    Then it should throw an error about missing frontmatter

  Scenario: Validate financial data with SHACL shapes
    Given I have valid financial data in RDF format
    And I have SHACL shapes for financial validation
    When I validate the data against the shapes
    Then the validation should pass
    And the report should show conformance

  Scenario: Reject invalid financial data with SHACL
    Given I have invalid financial data missing required fields
    And I have SHACL shapes for financial validation
    When I validate the data against the shapes
    Then the validation should fail
    And the report should show non-conformance with specific errors

  Scenario: Execute SPARQL queries for financial calculations
    Given I have financial data with multiple entities
    And I have a SPARQL query for calculating totals
    When I execute the SPARQL query
    Then I should get financial calculation results
    And the results should be sorted deterministically

  Scenario: Multi-currency consolidation with FX rates
    Given I have financial data in USD and EUR
    And I have foreign exchange rates
    And I have a SPARQL query for currency consolidation
    When I execute the consolidation query
    Then I should get results with converted amounts
    And all amounts should be in the base currency USD

  Scenario: Intercompany elimination calculations
    Given I have financial data with intercompany transactions
    And I have a SPARQL query for intercompany eliminations
    When I execute the elimination query
    Then intercompany receivables and payables should be eliminated
    And the consolidated totals should exclude intercompany amounts

  Scenario: EBITDA calculation from financial data
    Given I have financial data with revenue and expenses
    And I have a SPARQL query for EBITDA calculation
    When I execute the EBITDA query
    Then I should get EBITDA values for each entity
    And the EBITDA should equal revenue minus operating expenses

  Scenario: Debt covenant compliance checks
    Given I have financial data with debt and financial metrics
    And I have SPARQL queries for covenant calculations
    When I execute the covenant compliance queries
    Then I should get debt-to-equity ratios
    And I should get interest coverage ratios
    And compliance status should be calculated correctly

  Scenario: Complete financial report generation pipeline
    Given I have a complete financial report template
    And I have valid financial data in multiple currencies
    And I have SHACL shapes for validation
    And I have SPARQL queries for all calculations
    When I run the complete renderReport pipeline
    Then the data should pass SHACL validation
    And the SPARQL queries should execute successfully
    And the final report should be rendered with all financial metrics

  Scenario: Pipeline fails on SHACL validation errors
    Given I have a financial report template
    And I have invalid financial data
    And I have SHACL shapes for validation
    When I run the renderReport pipeline
    Then it should throw a SHACL validation error
    And no report should be generated

  Scenario: Error handling for invalid YAML frontmatter
    Given I have a template with invalid YAML syntax
    When I attempt to parse the frontmatter
    Then it should throw an error about invalid YAML
    And the error message should include details about the YAML problem

  Scenario: RDF store building with multiple TTL sources
    Given I have multiple TTL files with financial data
    When I build an RDF store from the TTL sources
    Then the store should contain all triples from all sources
    And the store should be queryable with SPARQL

  Scenario: SPARQL term conversion to JavaScript types
    Given I have SPARQL results with different data types
    When I convert the terms to JavaScript values
    Then boolean literals should become JavaScript booleans
    And numeric literals should become JavaScript numbers
    And string literals should remain as strings
    And URI terms should return their string value

  Scenario: Deterministic SPARQL result ordering
    Given I have SPARQL results in random order
    When I process the results
    Then the results should be sorted deterministically
    And multiple runs should produce identical ordering