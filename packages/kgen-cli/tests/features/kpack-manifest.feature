Feature: KPack Manifest Management
  As a KPack publisher
  I want to create and validate KPack manifests
  So that my knowledge packs are properly structured

  Background:
    Given I have a new KPack directory

  Scenario: Create minimal valid manifest
    When I create a kpack.json with required fields:
      | field       | value                |
      | apiVersion  | kpack/v1            |
      | name        | test-pack           |
      | version     | 1.0.0               |
      | publisher   | did:key:test123     |
    Then the manifest should be valid according to schema
    And the manifest should be in canonical JSON format

  Scenario: Validate manifest schema
    Given I have a kpack.json manifest
    When I validate the manifest against KPack v1.0 schema
    Then validation should succeed for valid manifests
    And validation should fail for invalid manifests
    And error messages should indicate missing required fields

  Scenario: Canonical JSON serialization
    Given I have a manifest with unordered keys
    When I serialize to canonical JSON (JCS)
    Then keys should be in alphabetical order
    And formatting should be consistent
    And hash should be deterministic

  Scenario: Identity computation
    Given I have a complete KPack with contents
    When I compute the identity digest
    Then the digest should use BLAKE3-256 algorithm
    And the digest should be deterministic
    And the size should match the TAR archive

  Scenario: Facet categorization
    When I add facets to the manifest:
      | key        | value    |
      | domain     | Finance  |
      | compliance | SOX      |
      | artifact   | DOCX     |
      | region     | US       |
    Then facets should support multi-dimensional tagging
    And facets should be searchable
    And facets should follow standard taxonomy

  Scenario: Dependency declaration
    When I declare dependencies:
      | name              | versionRange | pin                  |
      | @kgen/core-ontology | >=1.0.0     | blake3-256:abc123... |
      | @kgen/shacl-shapes  | ^2.0.0      |                      |
    Then dependencies should use semver ranges
    And optional digest pins should be supported
    And transitive dependencies should be resolvable

  Scenario: Contents inventory
    Given I have files in standard directories:
      | path                    | role        | mediaType         |
      | IR/domain.ttl          | ir          | text/turtle       |
      | SHAPES/compliance.ttl   | shape       | text/turtle       |
      | TEMPLATES/report.njk    | template    | text/x-nunjucks   |
      | ARTIFACTS/report.docx   | artifact    | application/vnd.. |
    When I scan the pack contents
    Then each file should have a BLAKE3 digest
    And each file should have correct media type
    And contents array should be complete

  Scenario: Policy configuration
    When I configure trust policies:
      | setting              | value                    |
      | slsaLevel           | 3                        |
      | requireAttestations | true                     |
      | licensesAllowed     | MIT, Apache-2.0          |
      | registriesAllowed   | registry.kgen.dev        |
    And I configure value vectors:
      | dimension         | value |
      | fiatUSD          | 199   |
      | reputation       | 500   |
      | contributionRefs | 1     |
    Then policies should be enforceable
    And value satisfiability should be computable
    And settlement should be atomic