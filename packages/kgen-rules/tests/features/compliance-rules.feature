Feature: Compliance and Governance Rules
  As a compliance officer
  I want to enforce governance rules
  So that generated artifacts meet regulatory requirements

  Background:
    Given the rules engine is initialized
    And compliance rules are loaded

  Scenario: GDPR compliance validation
    Given I have data processing artifacts
    When I validate against GDPR rules
    Then privacy requirements should be checked
    And violations should be reported

  Scenario: HIPAA compliance for healthcare data
    Given I have healthcare-related artifacts
    When I validate against HIPAA rules
    Then patient data protection should be verified
    And audit trails should be maintained

  Scenario: SOX compliance for financial reporting
    Given I have financial reporting artifacts
    When I validate against SOX rules
    Then data integrity should be ensured
    And change controls should be verified

  Scenario: Scrum@Scale governance rules
    Given I have project management artifacts
    When I validate against Scrum@Scale rules
    Then team structure should be compliant
    And ceremonies should follow framework