@drift @detection @semantic @cicd
Feature: KGEN Drift Detection
  As a DevOps engineer,
  I need to detect when knowledge graphs have changed in ways that affect generated artifacts,
  So that I can gate CI/CD pipelines and ensure deployment consistency.

  Background:
    Given a KGEN project with generated artifacts
    And a baseline knowledge graph state
    And artifact lockfiles are present

  @semantic @changes
  Scenario: Detect semantic changes requiring regeneration
    Given artifacts were generated from "knowledge/api.ttl"
    And the artifacts are recorded in a lockfile
    When I modify the knowledge graph to change API endpoint definitions
    And I run "kgen artifact drift ./generated --exit-code"
    Then the command should exit with code 3 (semantic drift detected)
    And the drift report should identify which artifacts are affected

  @no-drift @unchanged
  Scenario: No drift when knowledge graph is unchanged
    Given artifacts were generated from a stable knowledge graph
    And no changes have been made to the source graph
    When I run "kgen artifact drift ./generated --exit-code"
    Then the command should exit with code 0 (no drift)
    And the report should confirm artifacts are current

  @cosmetic @changes
  Scenario: Ignore cosmetic changes that don't affect semantics
    Given artifacts were generated from "knowledge/config.ttl"
    When I modify the knowledge graph to add comments or whitespace
    And I run "kgen artifact drift ./generated --exit-code"
    Then the command should exit with code 0 (no semantic changes)
    And cosmetic changes should be noted but not flagged as drift

  @partial @drift
  Scenario: Detect partial drift affecting subset of artifacts
    Given multiple artifact types generated from the same knowledge graph
    When I modify only part of the knowledge graph
    And I run "kgen artifact drift ./generated --exit-code"
    Then only affected artifacts should be flagged for regeneration
    And unaffected artifacts should remain valid

  @lockfile @integrity
  Scenario: Validate artifact lockfile integrity
    Given generated artifacts with corresponding lockfile
    When the lockfile becomes corrupted or modified
    And I run drift detection
    Then lockfile integrity issues should be identified
    And recommendations for resolution should be provided

  @cicd @integration
  Scenario Outline: CI/CD pipeline integration
    Given a CI/CD pipeline stage for drift detection
    When drift detection runs with exit code behavior
    Then the pipeline should "<Action>" based on the result

    Examples:
      | ExitCode | Action    |
      | 0        | "proceed" |
      | 3        | "fail"    |
      | 1        | "error"   |

  @detailed @reporting
  Scenario: Detailed drift analysis reporting
    Given artifacts with detected drift
    When I run "kgen artifact drift ./generated --detailed"
    Then the report should include specific changes detected
    And affected file paths should be listed
    And regeneration recommendations should be provided

  @hash @comparison
  Scenario: Hash-based drift detection
    Given artifacts with recorded content hashes
    When source knowledge graphs are modified
    And I run drift detection
    Then hash comparisons should identify changed content
    And hash mismatches should be clearly reported

  @dependency @tracking
  Scenario: Track dependencies between artifacts and graph components
    Given artifacts that depend on specific graph sections
    When I modify only certain parts of the knowledge graph
    And I run drift detection
    Then only artifacts depending on changed sections should be flagged
    And dependency relationships should be clearly shown

  @watch @mode
  Scenario: Continuous drift monitoring
    Given a KGEN project in watch mode
    When knowledge graph files are modified
    Then drift should be detected automatically
    And notifications should be provided in real-time
    And affected artifacts should be identified immediately