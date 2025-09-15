Feature: Port Interface Contracts with London School TDD
  As a KGEN architect
  I want port interfaces to have well-defined contracts
  So that adapters can be mocked and tested independently

  Background:
    Given I have a London School test environment
    And I have contract definitions for all ports

  Scenario: FileSystem Port Contract Verification
    Given I create a mock FileSystem port with contract
    When I interact with the FileSystem port methods
    Then it should provide readFile behavior according to contract
    And it should provide writeFile behavior according to contract
    And it should provide exists behavior according to contract
    And it should provide stat behavior according to contract
    And the interactions should be recorded for verification

  Scenario: RDF Store Port Contract Verification
    Given I create a mock RDF Store port with contract
    When I interact with the RDF Store port methods
    Then it should provide query behavior according to contract
    And it should provide add/remove behavior according to contract
    And it should provide namespace management according to contract
    And the RDF operations should maintain contract compliance

  Scenario: Template Engine Port Contract Verification
    Given I create a mock Template Engine port with contract
    When I interact with template rendering methods
    Then it should provide render behavior according to contract
    And it should provide renderString behavior according to contract
    And it should provide helper registration according to contract
    And template operations should be mockable and verifiable

  Scenario: Cache Port Contract Verification
    Given I create a mock Cache port with contract
    When I interact with cache operations
    Then it should provide get/set behavior according to contract
    And it should provide has/delete behavior according to contract
    And it should provide clear and stats according to contract
    And cache interactions should be deterministic

  Scenario: Logger Port Contract Verification
    Given I create a mock Logger port with contract
    When I perform logging operations at different levels
    Then it should provide debug logging according to contract
    And it should provide info logging according to contract
    And it should provide warn logging according to contract
    And it should provide error logging according to contract
    And logging interactions should be capturable for testing

  Scenario: Clock Port Contract Verification
    Given I create a mock Clock port with contract
    When I request time-related operations
    Then it should provide now() according to contract
    And it should provide date() according to contract
    And it should provide timestamp() according to contract
    And time operations should be deterministic for testing

  Scenario: RNG Port Contract Verification
    Given I create a mock RNG port with contract
    When I request random number generation
    Then it should provide random() according to contract
    And it should provide uuid() according to contract
    And it should provide seed() according to contract
    And random operations should be deterministic for testing

  Scenario: HTTP Client Port Contract Verification
    Given I create a mock HTTP Client port with contract
    When I make HTTP requests
    Then it should provide GET requests according to contract
    And it should provide POST requests according to contract
    And it should provide proper error handling according to contract
    And HTTP interactions should be mockable for testing

  Scenario: SHACL Validator Port Contract Verification
    Given I create a mock SHACL Validator port with contract
    When I perform validation operations
    Then it should provide validate() according to contract
    And it should provide validation reports according to contract
    And it should handle validation errors according to contract
    And validation interactions should be traceable

  Scenario: Port Contract Evolution
    Given I have an existing port contract
    When I need to add new methods to the contract
    Then I should be able to evolve the contract without breaking existing mocks
    And existing mock interactions should remain valid
    And new methods should be properly contracted
    And contract versioning should be maintained

  Scenario: Cross-Port Interaction Verification
    Given I have multiple ports with established contracts
    When ports need to collaborate through the DI system
    Then port interactions should follow established patterns
    And collaboration sequences should be verifiable
    And inter-port contracts should be maintained
    And mock orchestration should support complex workflows