Feature: KPack Signing and Attestations
  As a KPack publisher
  I want to sign packages and create attestations
  So that consumers can verify authenticity and provenance

  Background:
    Given I have a packaged KPack with identity digest

  Scenario: Sign with Ed25519
    Given I have an Ed25519 signing key
    When I sign the KPack
    Then signature should cover identity.digest and canonical manifest
    And signature should use Ed25519 algorithm
    And public key should be referenced by DID URL
    And signature should be verifiable

  Scenario: Sign with post-quantum Dilithium2
    Given I have a Dilithium2 signing key
    When I add PQC signature alongside Ed25519
    Then both signatures should be present
    And Dilithium2 should use NIST level 2 parameters
    And signature should be quantum-resistant
    And verifiers should check both signatures

  Scenario: Multiple signatures
    When multiple parties sign the KPack:
      | signer     | algorithm  | key_reference        |
      | publisher  | Ed25519    | did:key:publisher    |
      | reviewer   | Ed25519    | did:key:reviewer     |
      | auditor    | Dilithium2 | did:key:auditor-pqc  |
    Then all signatures should be in signatures array
    And each signature should be independently verifiable
    And signature order should not matter
    And verification should support threshold policies

  Scenario: Create build attestation
    When I create a build attestation
    Then attestation should use DSSE format
    And attestation should wrap In-Toto statement
    And subject should be the KPack identity
    And predicate should be kgen.build@v1
    And attestation should include:
      | field            | description                |
      | builder.tool     | KGEN version used         |
      | materials        | Input file digests        |
      | environment      | Build environment info    |
      | reproducible     | Determinism confirmation  |
      | timestamp        | Build time                |

  Scenario: Create provenance attestation
    When I create SLSA provenance
    Then attestation should meet SLSA v1.0 spec
    And SLSA level should be declared (1-4)
    And build service should be identified
    And source repository should be referenced
    And build configuration should be included

  Scenario: Create performance attestation
    When I benchmark the generation process
    Then attestation should record:
      | metric               | unit    |
      | generation_time      | ms      |
      | memory_usage         | MB      |
      | cpu_cycles          | count   |
      | input_triples       | count   |
      | output_size         | bytes   |
      | determinism_score   | 0-1     |

  Scenario: Verify embedded signatures
    Given a KPack with signatures
    When I verify the signatures
    Then I should recompute identity digest
    And I should fetch signer public keys via DID
    And I should verify each signature independently
    And I should check signature algorithms are supported
    And I should report verification status

  Scenario: Verify DSSE attestations
    Given attestation files in ATTESTATIONS/
    When I verify the attestations
    Then I should validate DSSE envelope structure
    And I should extract In-Toto statement
    And I should verify subject matches KPack
    And I should validate predicate schema
    And I should check attestation signatures

  Scenario: Chain of signatures
    Given a KPack with dependency chain:
      | pack              | depends_on         |
      | app-pack         | framework-pack     |
      | framework-pack   | core-pack          |
    When I verify the chain
    Then each pack should have valid signatures
    And dependency pins should match digests
    And transitive trust should be evaluable
    And revocations should propagate

  Scenario: Signature revocation
    Given a signed KPack
    When the publisher issues a revocation:
      | field         | value                    |
      | pack_digest   | blake3-256:abc123...    |
      | reason        | Security vulnerability   |
      | timestamp     | 2025-09-14T12:00:00Z    |
    Then revocation should be DSSE signed
    And revocation should reference pack identity
    And verifiers should check revocation lists
    And revoked packs should fail verification