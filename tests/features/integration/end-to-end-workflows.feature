@integration @e2e @workflows @complete
Feature: KGEN End-to-End Workflows
  As a KGEN user,
  I need complete workflows that integrate all KGEN components,
  So that I can accomplish real-world development and compliance tasks efficiently.

  Background:
    Given a complete KGEN installation
    And all components are properly configured
    And sample knowledge graphs and templates are available

  @full-stack @development
  Scenario: Full-stack application generation workflow
    Given a comprehensive API specification in RDF
    And templates for frontend, backend, and database components
    When I execute the full-stack generation workflow
    Then frontend React components should be generated
    And backend API endpoints should be created
    And database schema and migrations should be produced
    And configuration files should be generated
    And all components should be consistent with the specification

  @documentation @pipeline
  Scenario: Complete documentation generation pipeline
    Given project knowledge graphs with comprehensive metadata
    And documentation templates for multiple formats
    When I run the documentation generation pipeline
    Then API documentation should be generated
    And user guides should be created in multiple formats
    And developer documentation should be produced
    And compliance documentation should be generated
    And all documentation should be cross-referenced and consistent

  @compliance @audit
  Scenario: End-to-end compliance and audit workflow
    Given enterprise knowledge graphs with regulatory requirements
    And comprehensive compliance rule packs
    When I execute the compliance audit workflow
    Then GDPR compliance should be validated
    And HIPAA requirements should be verified (if applicable)
    And SOX controls should be audited (if applicable)
    And organizational governance should be validated
    And a comprehensive audit report should be generated

  @cicd @integration
  Scenario: CI/CD pipeline integration workflow
    Given a software project with KGEN-generated artifacts
    And CI/CD pipeline configuration
    When code changes trigger the pipeline
    Then drift detection should identify affected artifacts
    And necessary artifacts should be regenerated
    And compliance validation should be performed
    And attestation should be applied to generated artifacts
    And deployment should proceed only with valid artifacts

  @multi-environment @deployment
  Scenario Outline: Multi-environment deployment workflow
    Given knowledge graphs with environment-specific configurations
    And templates supporting multiple deployment targets
    When I generate artifacts for the "<Environment>" environment
    Then environment-specific configurations should be applied
    And deployment artifacts should be environment-appropriate
    And compliance requirements for "<Environment>" should be met

    Examples:
      | Environment |
      | "development" |
      | "staging"     |
      | "production"  |

  @migration @upgrade
  Scenario: Knowledge graph migration and upgrade workflow
    Given an existing KGEN project with version 1.0 knowledge graphs
    And migration templates for version 2.0 structure
    When I execute the migration workflow
    Then knowledge graphs should be upgraded to new format
    And existing artifacts should be validated against new schemas
    And necessary regeneration should be identified and performed
    And migration audit trail should be maintained

  @collaboration @team
  Scenario: Team collaboration workflow
    Given multiple team members working on shared knowledge graphs
    And collaborative templates and governance rules
    When team members contribute changes
    Then merge conflicts in knowledge graphs should be detectable
    And collaborative validation should ensure consistency
    And team-specific artifacts should be generated appropriately
    And collaboration audit trail should be maintained

  @backup @recovery
  Scenario: Backup and disaster recovery workflow
    Given a complete KGEN project with generated artifacts
    And backup/recovery procedures
    When disaster recovery is tested
    Then knowledge graphs should be restorable
    And artifact generation should be reproducible
    And provenance chains should remain intact
    And system state should be fully recoverable

  @performance @scalability
  Scenario: Large-scale performance workflow
    Given enterprise-scale knowledge graphs (>1M triples)
    And complex template hierarchies
    When large-scale generation is performed
    Then generation should complete within acceptable timeframes
    And memory usage should remain reasonable
    And parallel processing should be utilized effectively
    And incremental processing should optimize performance

  @security @hardening
  Scenario: Security hardening workflow
    Given security-sensitive knowledge graphs
    And security-focused templates and validation
    When security hardening workflow is executed
    Then sensitive data should be properly protected
    And access controls should be enforced
    And security attestation should be applied
    And vulnerability scanning should be performed
    And security compliance should be verified

  @monitoring @observability
  Scenario: Production monitoring and observability workflow
    Given KGEN running in production environments
    And monitoring/observability configuration
    When production operations are monitored
    Then generation performance should be tracked
    And compliance status should be continuously monitored
    And attestation validity should be verified regularly
    And operational metrics should be collected and analyzed
    And alerts should be triggered for anomalies