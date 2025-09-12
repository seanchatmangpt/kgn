@provenance @attestation @security @integrity
Feature: KGEN Provenance and Attestation
  As a security engineer,
  I need comprehensive provenance tracking and cryptographic attestation of generated artifacts,
  So that I can ensure integrity, authenticity, and auditability of the software supply chain.

  Background:
    Given the KGEN provenance system is configured
    And cryptographic signing capabilities are available
    And audit logging is enabled

  @basic @provenance
  Scenario: Basic provenance tracking
    Given a knowledge graph used for artifact generation
    When I generate an artifact with provenance tracking enabled
    Then a provenance record should be created
    And the record should link the artifact to its source graph
    And generation metadata should be captured

  @attestation @signing
  Scenario: Cryptographic attestation of artifacts
    Given artifact generation with attestation enabled
    When an artifact is generated
    Then a cryptographic signature should be created
    And an attestation file should be generated alongside the artifact
    And the attestation should be verifiable using public keys

  @chain @integrity
  Scenario: Provenance chain integrity
    Given a series of artifacts generated from evolving knowledge graphs
    When provenance chains are established
    Then the complete generation history should be traceable
    And chain integrity should be cryptographically verifiable
    And any tampering should be detectable

  @metadata @capture
  Scenario: Comprehensive metadata capture
    Given artifact generation with full metadata capture
    When generation occurs
    Then the following metadata should be recorded:
      | Metadata Type        | Required |
      | Source graph hash    | Yes      |
      | Template version     | Yes      |
      | Generation timestamp | Yes      |
      | Tool version         | Yes      |
      | User/system identity | Yes      |
      | Environment info     | Optional |

  @verification @validation
  Scenario: Attestation verification
    Given artifacts with attached attestations
    When I verify the attestations
    Then signature validation should succeed for authentic artifacts
    And tampered artifacts should fail verification
    And verification results should be clearly reported

  @supply-chain @security
  Scenario: Software supply chain security
    Given a complex artifact generation pipeline
    And multiple generation stages with different templates
    When supply chain attestation is performed
    Then each stage should have verifiable provenance
    And the complete pipeline should have end-to-end attestation
    And supply chain integrity should be maintained

  @tamper @detection
  Scenario: Tamper detection and response
    Given generated artifacts with attestations
    When artifacts are modified without regeneration
    And verification is performed
    Then tampering should be detected immediately
    And specific changes should be identified
    And security alerts should be triggered

  @audit @compliance
  Scenario: Audit trail for compliance
    Given artifacts subject to regulatory requirements
    When audit trail generation is requested
    Then complete provenance records should be available
    And regulatory compliance should be demonstrable
    And audit evidence should be preserved immutably

  @batch @attestation
  Scenario: Batch attestation for multiple artifacts
    Given multiple artifacts generated simultaneously
    When batch attestation is performed
    Then all artifacts should receive individual attestations
    And a batch attestation summary should be created
    And verification should work for individual and batch attestations

  @key @management
  Scenario Outline: Cryptographic key management
    Given different key types for signing operations
    When attestation uses "<KeyType>" keys
    Then cryptographic operations should succeed
    And security should be appropriate for the use case

    Examples:
      | KeyType    |
      | "RSA-2048" |
      | "RSA-4096" |
      | "Ed25519"  |
      | "ECDSA"    |

  @timestamping @service
  Scenario: Trusted timestamping integration
    Given integration with trusted timestamping services
    When artifacts are attested with timestamps
    Then timestamp validity should be verifiable
    And time-based security properties should be maintained
    And temporal ordering should be preserved

  @revocation @management
  Scenario: Key revocation and attestation updates
    Given artifacts attested with keys that are later revoked
    When key revocation occurs
    Then affected attestations should be identified
    And re-attestation processes should be available
    And revocation status should be trackable