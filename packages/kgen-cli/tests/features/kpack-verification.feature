Feature: KPack Verification and Trust
  As a KPack consumer
  I want to verify packages before installation
  So that I only use trusted and authentic knowledge packs

  Background:
    Given I have downloaded a KPack archive

  Scenario: Complete verification pipeline
    When I run the verification pipeline
    Then I should perform these checks in order:
      | step | check                    | failure_action |
      | 1    | Fetch by reference      | abort          |
      | 2    | Hash blob with BLAKE3   | abort          |
      | 3    | Compare to identity     | abort          |
      | 4    | Open TAR archive        | abort          |
      | 5    | Validate canonicalization| abort          |
      | 6    | Load manifest           | abort          |
      | 7    | JCS validation          | abort          |
      | 8    | Verify signatures       | abort          |
      | 9    | Validate attestations   | abort          |
      | 10   | Evaluate trust policy   | abort          |
      | 11   | Settle value vector     | abort          |
      | 12   | Expand to CAS           | cleanup        |
      | 13   | Register in catalog     | log            |

  Scenario: Trust policy evaluation
    Given I have a trust policy:
      """json
      {
        "issuers": ["did:key:trusted1", "did:key:trusted2"],
        "slsaLevel": 3,
        "licensesAllowed": ["MIT", "Apache-2.0"],
        "registriesAllowed": ["registry.kgen.dev"],
        "requireAttestations": true,
        "maxAge": "90d"
      }
      """
    When I evaluate the KPack against the policy
    Then issuer DID should be in allow-list
    And SLSA level should meet minimum requirement
    And license should be acceptable
    And source registry should be trusted
    And required attestations should be present
    And pack age should be within limits

  Scenario: Digest verification
    When I verify the content digest
    Then I should read the entire TAR stream
    And I should compute BLAKE3-256 hash
    And I should compare to manifest identity.digest
    And mismatch should abort installation
    And digest should be logged for audit

  Scenario: Dependency verification
    Given a KPack with dependencies:
      | name            | version | pin                    |
      | @kgen/core     | ^1.0.0  | blake3-256:def456...  |
      | @kgen/shapes   | ~2.1.0  |                       |
    When I verify dependencies
    Then pinned dependencies should match exact digest
    And unpinned dependencies should resolve to latest compatible
    And transitive dependencies should be checked
    And circular dependencies should be detected
    And missing dependencies should fail

  Scenario: License compliance
    Given license requirements:
      | allowed        | forbidden     |
      | MIT           | GPL-3.0       |
      | Apache-2.0    | AGPL-3.0      |
      | BSD-3-Clause  | Commercial    |
    When I check license compatibility
    Then LICENSES/ directory should contain full text
    And manifest should declare SPDX identifier
    And all content should be covered by license
    And license conflicts should be detected
    And compliance report should be generated

  Scenario: SBOM validation
    Given an SBOM in CycloneDX format
    When I validate the SBOM
    Then all components should be listed
    And versions should match manifest
    And vulnerabilities should be checked
    And supply chain should be traceable
    And SBOM signature should be valid

  Scenario: Content integrity checks
    When I verify content integrity
    Then each file digest should match manifest
    And file sizes should match
    And media types should be correct
    And no extra files should exist
    And no files should be missing

  Scenario: Attestation policy matching
    Given required attestation predicates:
      | predicate                  | required |
      | kgen.build@v1             | true     |
      | slsa.provenance@v1        | true     |
      | kgen.performance@v1       | false    |
      | kgen.determinism@v1       | true     |
    When I check attestations
    Then all required predicates should be present
    And attestation signatures should be valid
    And attestation subjects should match pack
    And attestation timestamps should be reasonable

  Scenario: Quarantine suspicious packs
    When verification finds issues:
      | issue                      | severity |
      | Unknown signature algorithm| warning  |
      | Expired attestation        | warning  |
      | Digest mismatch           | critical |
      | Revoked signature         | critical |
      | Malformed manifest        | critical |
    Then critical issues should abort immediately
    And warnings should be logged
    And suspicious packs should be quarantined
    And admin should be notified
    And no partial installation should remain