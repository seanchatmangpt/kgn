Feature: Autonomic Quarterly Financial Reporting

  As a member of the Board of Directors
  I want the quarterly financial report to be generated automatically and with cryptographic proof
  So that we can eliminate manual rework, ensure accuracy, and have a permanent, auditable record of our finances.

  Background:
    Given a clean KGEN project directory for "ACME_Widgets_Q3_2025"
    And the project contains the canonical finance ontology at "ontologies/finance-canon.ttl"
    And the project contains SHACL shapes for accounting principles at "shapes/accounting-principles.ttl"
    And the project contains the raw general ledger data at "data/general-ledger-q3.csv"
    And the project contains a board report template at "templates/board-report.njk"
    And the project has an ingestion contract at "kpacks/ingest-ledger.kpack.json"
    And the project has a generation contract at "kpacks/generate-report.kpack.json"
    And the project contains SPARQL queries at "queries/calculate-financials.rq"
    And the project contains CSV to RDF mapper at "mappers/ledger-to-rdf.rq"

  Scenario: A full, autonomic, and deterministic quarterly close process
    # STAGE 1: AUTONOMIC INGESTION
    When I run the autonomic ingestion process for the Q3 ledger
    Then a new trusted data KPack for the ledger should be created in the CAS
    And the ingestion process must have a verifiable determinism proof
    And the ingestion proof must be anchored to the Git history

    # STAGE 2: AUTONOMIC GENERATION
    When I run the autonomic report generation process for Q3
    Then a markdown artifact named "ACME_Widgets_Q3_2025_Board_Report.md" must be created
    And the report must contain the correct Gross Profit of "$45,000.00"
    And the report must contain the correct Net Income of "$38,000.00"
    And the generation process must have a verifiable determinism proof
    And the generation proof must be anchored to the Git history

    # STAGE 3: DETERMINISM VERIFICATION
    When I run the entire autonomic ingestion and generation process again
    Then the newly generated report must be byte-for-byte identical to the first one
    And the content hash must remain constant across generations