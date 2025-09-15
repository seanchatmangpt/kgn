---
apiVersion: kgen.frontmatter/v1
kind: MultiFormatDemo
title: Q4 2025 Financial Analysis Report
version: "1.0.0"
description: "Comprehensive financial report with multi-format output"
csvPath: ../data/transactions-q4-2025.csv
baseIRI: https://kgen.dev/
queryName: financials
query: |
  PREFIX : <https://kgen.dev/>
  PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>

  SELECT
    (MIN(?date) AS ?periodStart)
    (MAX(?date) AS ?periodEnd)
    (SUM(?revenue) AS ?grossRevenue)
    (SUM(?intercoRev) AS ?intercoRevenue)
    (SUM(?revenue) - SUM(?intercoRev) AS ?netRevenue)
    (SUM(?cogs) AS ?totalCOGS)
    (SUM(?cogs) - SUM(?intercoCogs) AS ?netCOGS)
    (SUM(?revenue) - SUM(?intercoRev) - (SUM(?cogs) - SUM(?intercoCogs)) AS ?grossProfit)
    (SUM(?opex) AS ?operatingExpenses)
    (SUM(?tax) AS ?taxes)
    (?grossProfit - ?operatingExpenses - ?taxes AS ?netIncome)
  WHERE {
    ?tx a :Transaction ;
        :date ?date ;
        :amount ?amount ;
        :account ?accountType .

    BIND(IF(?accountType = "SalesRevenue", ?amount, 0) AS ?revenue)
    BIND(IF(?accountType = "IntercoRevenue", ?amount, 0) AS ?intercoRev)
    BIND(IF(?accountType = "COGS", ?amount, 0) AS ?cogs)
    BIND(IF(?accountType = "IntercoCOGS", ?amount, 0) AS ?intercoCogs)
    BIND(IF(CONTAINS(STR(?accountType), "Expense"), ?amount, 0) AS ?opex)
    BIND(IF(?accountType = "TaxExpense", ?amount, 0) AS ?tax)
  }
---

# Q4 2025 Financial Analysis Report

{% set row = queries.financials and queries.financials[0] or {} %}

## Executive Summary

**Reporting Period:** {{ row.periodStart }} to {{ row.periodEnd }}

### Key Financial Metrics

| Metric | Amount (USD) | % of Revenue |
|--------|-------------|--------------|
| **Gross Revenue** | ${{ (row.grossRevenue / 1000) | round | int }}K | 100% |
| **Net Revenue** | ${{ (row.netRevenue / 1000) | round | int }}K | {{ ((row.netRevenue / row.grossRevenue * 100) if row.grossRevenue else 0) | round(1) }}% |
| **Gross Profit** | ${{ (row.grossProfit / 1000) | round | int }}K | {{ ((row.grossProfit / row.netRevenue * 100) if row.netRevenue else 0) | round(1) }}% |
| **Net Income** | ${{ (row.netIncome / 1000) | round | int }}K | {{ ((row.netIncome / row.netRevenue * 100) if row.netRevenue else 0) | round(1) }}% |

## Income Statement

### Revenue
- **Gross Revenue:** ${{ row.grossRevenue | round | int }}
- **Less: Intercompany Revenue:** $({{ row.intercoRevenue | round | int }})
- **Net Revenue:** ${{ row.netRevenue | round | int }}

### Cost of Goods Sold
- **Total COGS:** ${{ row.totalCOGS | round | int }}
- **Less: Intercompany COGS:** $({{ (row.totalCOGS - row.netCOGS) | round | int }})
- **Net COGS:** ${{ row.netCOGS | round | int }}

### Operating Performance
- **Gross Profit:** ${{ row.grossProfit | round | int }}
- **Operating Expenses:** $({{ row.operatingExpenses | round | int }})
- **Taxes:** $({{ row.taxes | round | int }})
- **Net Income:** ${{ row.netIncome | round | int }}

## Performance Analysis

### Profitability Ratios
- **Gross Margin:** {{ ((row.grossProfit / row.netRevenue * 100) if row.netRevenue else 0) | round(1) }}%
- **Operating Margin:** {{ (((row.grossProfit - row.operatingExpenses) / row.netRevenue * 100) if row.netRevenue else 0) | round(1) }}%
- **Net Margin:** {{ ((row.netIncome / row.netRevenue * 100) if row.netRevenue else 0) | round(1) }}%

### Efficiency Metrics
- **COGS as % of Revenue:** {{ ((row.netCOGS / row.netRevenue * 100) if row.netRevenue else 0) | round(1) }}%
- **OpEx as % of Revenue:** {{ ((row.operatingExpenses / row.netRevenue * 100) if row.netRevenue else 0) | round(1) }}%
- **Tax Rate:** {{ ((row.taxes / (row.grossProfit - row.operatingExpenses) * 100) if (row.grossProfit - row.operatingExpenses) else 0) | round(1) }}%

---

*This report can be exported to multiple formats:*
- **LaTeX** for academic publications
- **Word** for business documents
- **Excel** for data analysis
- **PowerPoint** for presentations
- **HTML** for web publishing