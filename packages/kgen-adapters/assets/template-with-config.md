---
apiVersion: kgen.frontmatter/v1
kind: StaticPack
id: com.globalwidgets.consolidated-report
version: "1.0.0"
description: "Q4 2025 Consolidated Financial Report"
dataPath: ../data/transactions-q4-2025.csv
outputPath: ../output/report-from-cli.md
---

# CONSOLIDATED FINANCIAL REPORT — GLOBAL WIDGETS INC.

{% set row = queries.financials and queries.financials[0] or {} %}

**Reporting Period:** {{ row.periodStart }} to {{ row.periodEnd }}

================================================================================

## EXECUTIVE SUMMARY

**Consolidated Revenue:** ${{ row.consolidatedRevenue | round | int }}
**Consolidated EBITDA:** ${{ row.ebitda | round | int }}
**Net Income:** ${{ row.netIncome | round | int }}

**Debt Covenant (EBITDA ≥ $200,000):** {% if row.covenantCheck %}✅ PASS{% else %}❌ FAIL{% endif %}

================================================================================

## CONSOLIDATED INCOME STATEMENT (USD)

```
REVENUE
  Gross External Revenue                     $  {{ row.grossExternalRevenue | round | int }}
  Less: Intercompany Revenue                 $ ({{ row.intercoRevenueUSD | round | int }})
  ─────────────────────────────────────────────────────────
  Net Consolidated Revenue                   $  {{ row.consolidatedRevenue | round | int }}

COST OF GOODS SOLD
  Direct COGS                                $  {{ row.totalCogs | round | int }}
  Less: Intercompany COGS                    $ ({{ row.intercoCogsUSD | round | int }})
  ─────────────────────────────────────────────────────────
  Net Consolidated COGS                      $  {{ row.consolidatedCogs | round | int }}

GROSS PROFIT                                 $  {{ row.grossProfit | round | int }}

OPERATING EXPENSES                           $ ({{ row.consolidatedOpex | round | int }})

OPERATING INCOME                             $  {{ row.netIncome | round | int }}
```

================================================================================

## EBITDA RECONCILIATION

```
Net Income                                   $  {{ row.netIncome | round | int }}
Add Back:
  Interest Expense                           $  {{ row.interestUSD | round | int }}
  Tax Expense                                $  {{ row.taxUSD | round | int }}
  Depreciation                               $  {{ row.depEUR_USD | round | int }}
  Amortization                               $  {{ row.amortEUR_USD | round | int }}
  ─────────────────────────────────────────────────────────
EBITDA                                       $  {{ row.ebitda | round | int }}
```

================================================================================

## KEY METRICS

Gross Margin: {{ ((row.grossProfit / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) | round(1) }}%
Operating Margin: {{ ((row.netIncome / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) | round(1) }}%
EBITDA Margin: {{ ((row.ebitda / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) | round(1) }}%

Debt Service Coverage: {{ (row.ebitda / row.interestUSD if row.interestUSD else 0) | round(1) }}x

================================================================================

*Report generated from CSV transaction data processed through RDF/SPARQL pipeline*
*All figures in USD with EUR amounts converted at 1.10 exchange rate*