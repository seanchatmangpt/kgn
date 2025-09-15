---
apiVersion: kgen.frontmatter/v1
kind: StaticPack
id: com.globalwidgets.consolidated-report
version: "1.0.0"
description: "Consolidated Q4 report (deterministic, no human write paths)"
owners:
  - finance@globalwidgets.example
labels:
  domain: finance
  report: consolidated-q4
time:
  now: "2025-12-31T23:59:59Z"
  asOf: "2025-12-31T23:59:59Z"
  tz: "UTC"
  period:
    start: "2025-10-01"
    end: "2025-12-31"
    label: "Q4 2025"
ontologies:
  financeCanon: "ontology://blake3-256:demo-finance-v1"
shapes:
  accountingPrinciples: "shapes://blake3-256:demo-gaap-v1"
queries:
  financials: "query://blake3-256:demo-financials-v1"
---

# Consolidated Financial Report — Global Widgets Inc.

**Period:** {{ time.period.label }}
**As of:** {{ time.asOf }}

---

## Consolidated Income Statement (USD)

{% set row = queries.financials and queries.financials[0] or {} %}

| Metric | Amount (USD) |
| :--- | ---: |
| Gross Revenue | {{ row.grossExternalRevenue or '0' }} |
| Less: Intercompany Revenue | {{ row.intercoRevenueUSD or '0' }} |
| **Consolidated Revenue** | **{{ row.consolidatedRevenue or '0' }}** |
| | |
| Gross COGS | {{ row.totalCogs or '0' }} |
| Plus: Intercompany COGS | {{ row.intercoCogsUSD or '0' }} |
| **Consolidated COGS** | **{{ row.consolidatedCogs or '0' }}** |
| | |
| **Consolidated Gross Profit** | **{{ row.grossProfit or '0' }}** |
| Total Operating Expenses | {{ row.consolidatedOpex or '0' }} |
| **Consolidated Net Income** | **{{ row.netIncome or '0' }}** |

---

## Key Performance Indicators

| Metric | Value |
| :--- | ---: |
| Interest Expense | {{ row.interestUSD or '0' }} |
| Tax Expense | {{ row.taxUSD or '0' }} |
| Depreciation | {{ row.depEUR_USD or '0' }} |
| Amortization | {{ row.amortEUR_USD or '0' }} |
| **Consolidated EBITDA** | **{{ row.ebitda or '0' }}** |
| **Debt Covenant (EBITDA ≥ 200000)** | **{% if row.covenantCheck %}PASS{% else %}FAIL{% endif %}** |

---

*All figures are deterministically computed from attested inputs (OWL, SHACL, SPARQL) for {{ time.period.label }}; no human write paths.*