Feature: Deterministic Code Generation
  As a developer
  I want code generation to be completely deterministic
  So that I can trust the output for CI/CD and reproducible builds

  Background:
    Given a clean KGEN environment
    And KGEN core is initialized
    And I have deterministic configuration

  @P0 @deterministic @critical
  Scenario: Identical input produces identical output
    Given I have template files
    And I have data files
    When I generate artifacts
    And I generate the same artifacts again
    Then the outputs should be identical
    And the hashes should match
    And no timestamps should vary

  @P0 @deterministic @performance
  Scenario: Deterministic generation under parallel load
    Given I have multiple template sets
    And I configure parallel processing
    When I generate artifacts concurrently 10 times
    Then all outputs should be byte-identical
    And generation should complete within performance targets
    And no race conditions should occur

  @P0 @deterministic @validation
  Scenario: Hash verification of deterministic output
    Given I have generated artifacts
    When I verify the artifact checksums
    Then all checksums should validate
    And no semantic drift should be detected
    And provenance should be verifiable