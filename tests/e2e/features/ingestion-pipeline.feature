Feature: Autonomic Ingestion Pipeline
  As a system operator
  I want the ingestion pipeline to run autonomically
  So that documents are converted to knowledge graphs without human intervention

  Background:
    Given the ingestion pipeline is configured
    And SHACL shapes are defined
    And the Ollama service is available or mocked

  @critical @determinism
  Scenario: End-to-end CSV ingestion
    Given I have a CSV file "users.csv" with the following data:
      | id  | name    | email              | role  |
      | 001 | Alice   | alice@example.com  | admin |
      | 002 | Bob     | bob@example.com    | user  |
    And I have an ingestion manifest with:
      | field       | value                 |
      | source      | users.csv             |
      | output      | ./INGESTED/csv        |
      | temperature | 0                     |
      | seed        | 42                    |
    When I run the ingestion pipeline
    Then the pipeline should complete successfully
    And a Turtle RDF file should be generated
    And the RDF should contain 2 User entities
    And the output should be deterministic
    And a determinism proof should be created
    And the proof should be anchored in Git

  @critical @determinism
  Scenario: End-to-end Markdown ingestion
    Given I have a Markdown file "api-spec.md" with content:
      """
      # API Specification

      ## User Service
      - GET /users - List all users
      - POST /users - Create new user

      ## Data Model
      User:
      - id: string
      - name: string
      - email: string
      """
    When I run the ingestion pipeline with the Markdown file
    Then the pipeline should complete successfully
    And a Turtle RDF file should be generated
    And the RDF should contain API endpoint definitions
    And the output should be deterministic

  @critical @validation
  Scenario: SHACL validation gates invalid data
    Given I have a CSV file with invalid data:
      | id  | name  | email        |
      | 001 | Alice | not-an-email |
    And SHACL shapes require valid email format
    When I run the ingestion pipeline
    Then the pipeline should fail at the validation stage
    And a REJECT.KPACK should be created
    And the validation report should list violations
    And no artifacts should be generated

  @critical @determinism
  Scenario: Byte-identical outputs for same inputs
    Given I have a JSON file "data.json" with content:
      """
      {
        "entities": [
          {"id": "001", "name": "Alice", "email": "alice@example.com"}
        ]
      }
      """
    When I run the ingestion pipeline twice with identical inputs
    Then both runs should produce identical outputs
    And the content hashes should match exactly
    And the determinism proofs should be identical
    And the merkle roots should match

  @generation
  Scenario: Generate artifacts from knowledge graph
    Given I have successfully ingested data into a Turtle RDF graph
    And I have a Nunjucks template for OpenAPI specification
    When I run the generation pipeline
    Then an OpenAPI YAML file should be generated
    And the YAML should be valid OpenAPI 3.0
    And the generated artifact should be cryptographically signed
    And an attestation bundle should be created

  @autonomic
  Scenario: Zero-touch pipeline execution
    Given the pipeline is configured for autonomic operation
    And source documents are placed in the watch directory
    When the scheduler triggers (simulated)
    Then the pipeline should run without human intervention
    And all stages should execute sequentially
    And logs should be written to the audit trail
    And success/failure should be reported via exit code

  @llm @determinism
  Scenario: LLM transpilation is deterministic
    Given I have structured data from a CSV file
    And the LLM is configured with temperature 0 and seed 42
    When I transpile the data to Turtle RDF using the LLM
    And I repeat the transpilation 3 times
    Then all 3 outputs should be byte-identical
    And the LLM cache should be used after the first call
    And the cached response should match the original

  @git-anchor
  Scenario: Git anchoring creates immutable audit trail
    Given I have completed a successful ingestion run
    And determinism proofs have been generated
    When I anchor the proofs to Git
    Then git-notes should be created for the commit
    And the notes should contain the proof hash
    And the anchor should be verifiable
    And the audit trail should be immutable

  @performance
  Scenario: Pipeline completes within SLA
    Given I have a standard test dataset of:
      | type     | count | size  |
      | CSV      | 5     | 10MB  |
      | Markdown | 10    | 5MB   |
      | JSON     | 3     | 2MB   |
    When I run the complete pipeline
    Then the pipeline should complete in under 5 minutes
    And memory usage should stay below 1GB
    And all outputs should be generated successfully

  @error-recovery
  Scenario: Pipeline handles transient errors gracefully
    Given the LLM service is temporarily unavailable
    And retry logic is configured with 3 attempts
    When I run the ingestion pipeline
    Then the pipeline should retry failed LLM calls
    And successful retries should continue processing
    And permanent failures should create quarantine packages
    And the pipeline should exit with appropriate error codes