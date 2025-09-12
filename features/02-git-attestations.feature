Feature: Git Workflow and Attestations
  As a KGEN user
  I want to track code generation with cryptographic attestations
  So that I can prove the provenance and integrity of generated code

  Background:
    Given I have a KGEN CLI available
    And I have a git repository initialized

  @git @attestation @requires-git
  Scenario: Generate attestation file for code generation
    Given I have generated code files
    When I run KGEN with attestation enabled
    Then an ".attest.json" file should be created
    And the attestation should contain generation timestamp
    And the attestation should contain file hashes
    And the attestation should contain provenance chain

  @git @commit @requires-git
  Scenario: Commit generated code with attestation
    Given I have generated code with attestation
    When I commit the changes to git
    Then the attestation file should be included in the commit
    And the commit message should reference the generation

  @git @validation @requires-git
  Scenario: Validate attestation integrity
    Given I have an existing attestation file
    When I run KGEN attestation validation
    Then the file hashes should be verified
    And the cryptographic signature should be valid

  @git @provenance @requires-git
  Scenario: Track provenance chain across generations
    Given I have an existing generation with attestation
    When I modify the RDF graph and regenerate
    Then the new attestation should reference the previous one
    And the provenance chain should be maintained

  @git @drift-detection @requires-git
  Scenario: Detect drift in generated files
    Given I have generated files with attestation
    And I manually modify a generated file
    When I run KGEN drift detection
    Then KGEN should report the file as modified
    And the specific changes should be identified