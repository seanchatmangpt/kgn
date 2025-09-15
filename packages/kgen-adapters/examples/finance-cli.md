---
apiVersion: kgen.frontmatter/v1
kind: FinancialReport
version: "1.0.0"
description: "Q4 2025 Financial Report via CLI"
csvPath: ../data/transactions-q4-2025.csv
baseIRI: https://kgen.dev/
queryName: financials
outputPath: ../output/cli-financial-report.md
query: |
  PREFIX : <https://kgen.dev/>
  PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>

  SELECT
    (MIN(?date) AS ?periodStart)
    (MAX(?date) AS ?periodEnd)
    (SUM(?revenue) AS ?grossExternalRevenue)
    (SUM(?intercoRev) AS ?intercoRevenueUSD)
    (SUM(?revenue) - SUM(?intercoRev) AS ?consolidatedRevenue)
    (SUM(?cogs) AS ?totalCogs)
    (SUM(?intercoCogs) AS ?intercoCogsUSD)
    (SUM(?cogs) - SUM(?intercoCogs) AS ?consolidatedCogs)
    (?consolidatedRevenue - ?consolidatedCogs AS ?grossProfit)
    (SUM(?opex) AS ?consolidatedOpex)
    (?grossProfit - ?consolidatedOpex AS ?netIncome)
    (SUM(?interest) AS ?interestUSD)
    (SUM(?tax) AS ?taxUSD)
    (SUM(?depEUR) * 1.10 AS ?depEUR_USD)
    (SUM(?amortEUR) * 1.10 AS ?amortEUR_USD)
    (?netIncome + ?interestUSD + ?taxUSD + ?depEUR_USD + ?amortEUR_USD AS ?ebitda)
    (IF(?ebitda >= 200000, true, false) AS ?covenantCheck)
  WHERE {
    ?tx a :Transaction ;
        :date ?date ;
        :amount ?amount ;
        :account ?accountType .

    OPTIONAL { ?tx :entity ?entity }
    OPTIONAL { ?tx :currency ?currency }
    OPTIONAL { ?tx :intercompany ?isInterco }

    BIND(IF(?accountType = "SalesRevenue" && (!BOUND(?isInterco) || ?isInterco = false), ?amount, 0) AS ?revenue)
    BIND(IF(?accountType = "IntercoRevenue" && ?isInterco = true, ?amount, 0) AS ?intercoRev)
    BIND(IF(?accountType = "COGS" && (!BOUND(?isInterco) || ?isInterco = false), ?amount, 0) AS ?cogs)
    BIND(IF(?accountType = "IntercoCOGS" && ?isInterco = true, ?amount, 0) AS ?intercoCogs)
    BIND(IF(CONTAINS(STR(?accountType), "Expense"), ?amount, 0) AS ?opex)
    BIND(IF(?accountType = "InterestExpense", ?amount, 0) AS ?interest)
    BIND(IF(?accountType = "TaxExpense", ?amount, 0) AS ?tax)
    BIND(IF(?accountType = "Depreciation" && ?currency = "EUR", ?amount, 0) AS ?depEUR)
    BIND(IF(?accountType = "Amortization" && ?currency = "EUR", ?amount, 0) AS ?amortEUR)
  }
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

*Generated using mini-engine CLI*