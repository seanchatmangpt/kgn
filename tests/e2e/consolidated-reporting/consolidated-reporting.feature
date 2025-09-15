Feature: Autonomic Consolidated Quarterly Financial Reporting

  As the CFO of Global Widgets Inc.
  I want a fully consolidated financial report generated automatically from multi-currency, multi-entity ledgers
  So that we can eliminate manual consolidation errors, ensure compliance with debt covenants, and get a trusted view of the business in hours, not weeks.

  Background:
    Given a KGEN project for the "Global_Widgets_Q4_2025" consolidated close
    And the project contains the canonical finance ontology with multi-entity support at "ontologies/global-finance-canon.ttl"
    And the project contains the raw general ledger data for all entities at "data/ledgers-q4.csv"
    And the project contains the SPARQL query for full consolidation at "queries/consolidated-financials.rq"
    And the project contains a consolidated board report template at "templates/consolidated-report.njk"

  Scenario: A full, autonomic, and deterministic consolidated close with FX, eliminations, and covenant checks
    # STAGE 1: MULTI-ENTITY INGESTION
    When I run the autonomic ingestion process for the Q4 multi-entity ledgers
    Then the system must properly convert EUR transactions to USD at 1.10 rate
    And the system must identify intercompany transactions for elimination
    And a consolidated RDF graph must be created in the CAS

    # STAGE 2: CONSOLIDATION PROCESSING
    When I run the autonomic report generation process for Q4 consolidated financials
    Then a markdown artifact named "Global_Widgets_Q4_2025_Consolidated_Report.md" must be created
    And the report must contain the correct Consolidated Gross Profit of "$134,000.00"
    And the report must contain the correct Consolidated Net Income of "$-92,000.00"
    And the report must contain the correct Consolidated EBITDA of "$1,000.01"
    And the report must show that the Debt Covenant Check has "FAIL"
    And the consolidation process must have a verifiable determinism proof

    # STAGE 3: ELIMINATION VERIFICATION
    When I verify the intercompany eliminations in the consolidated report
    Then the Intercompany Revenue elimination must be "$100,000.00"
    And the Intercompany COGS elimination must be "$100,000.00"
    And the net effect of eliminations must be zero on consolidated results

    # STAGE 4: MULTI-CURRENCY VERIFICATION
    When I verify the currency conversion calculations
    Then EUR revenue of €200,000 must be converted to USD $220,000.00
    And EUR expenses must be properly converted using the 1.10 exchange rate
    And all final amounts must be reported in USD

    # STAGE 5: DETERMINISM VERIFICATION
    When I run the entire consolidation process again with identical inputs
    Then the newly generated consolidated report must be byte-for-byte identical to the first one
    And the EBITDA covenant check result must remain consistently "FAIL"