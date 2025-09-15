---
apiVersion: kgen.frontmatter/v1
kind: StaticPack
id: com.globalwidgets.consolidated-report-detailed
version: "1.0.0"
description: "Detailed consolidated report with entity breakdown"
---

# Consolidated Financial Report — Global Widgets Inc.

{% set row = queries.financials and queries.financials[0] or {} %}

**Reporting Period:** {{ row.periodStart or 'N/A' }} to {{ row.periodEnd or 'N/A' }}
**Report Generated:** {{ row.maxDate or 'N/A' }}

---

## Executive Summary

| Key Metrics | Amount (USD) |
| :--- | ---: |
| **Total Gross Revenue** | ${{ row.grossExternalRevenue or 0 }} |
| **Consolidated Revenue** (after eliminations) | ${{ row.consolidatedRevenue or 0 }} |
| **Gross Profit** | ${{ row.grossProfit or 0 }} |
| **EBITDA** | ${{ row.ebitda or 0 }} |
| **Net Income** | ${{ row.netIncome or 0 }} |

**Debt Covenant Status (EBITDA ≥ $200,000):** {% if row.covenantCheck %}✅ PASS{% else %}❌ FAIL{% endif %}

---

## Detailed Income Statement (USD)

### Revenue
| Line Item | Amount | Notes |
| :--- | ---: | :--- |
| Gross External Revenue | ${{ row.grossExternalRevenue or 0 }} | All entities combined |
| Less: Intercompany Revenue | $({{ row.intercoRevenueUSD or 0 }}) | Elimination entry |
| **Net Consolidated Revenue** | **${{ row.consolidatedRevenue or 0 }}** | After eliminations |

### Cost of Goods Sold
| Line Item | Amount | Notes |
| :--- | ---: | :--- |
| Direct COGS | ${{ row.totalCogs or 0 }} | Manufacturing & service delivery |
| Less: Intercompany COGS | $({{ row.intercoCogsUSD or 0 }}) | Elimination entry |
| **Net Consolidated COGS** | **${{ row.consolidatedCogs or 0 }}** | After eliminations |

### Operating Performance
| Metric | Amount | Margin % |
| :--- | ---: | ---: |
| **Gross Profit** | **${{ row.grossProfit or 0 }}** | {{ '{:.1f}%'.format((row.grossProfit / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) }} |
| Operating Expenses | $({{ row.consolidatedOpex or 0 }}) | {{ '{:.1f}%'.format((row.consolidatedOpex / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) }} |
| **Operating Income** | **${{ row.netIncome or 0 }}** | {{ '{:.1f}%'.format((row.netIncome / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) }} |

---

## EBITDA Reconciliation

| Component | Amount |
| :--- | ---: |
| Net Income | ${{ row.netIncome or 0 }} |
| Add: Interest Expense | ${{ row.interestUSD or 0 }} |
| Add: Tax Expense | ${{ row.taxUSD or 0 }} |
| Add: Depreciation | ${{ row.depEUR_USD or 0 }} |
| Add: Amortization | ${{ row.amortEUR_USD or 0 }} |
| **EBITDA** | **${{ row.ebitda or 0 }}** |

---

## Key Performance Indicators

| Metric | Value | Status |
| :--- | ---: | :--- |
| Gross Margin | {{ '{:.1f}%'.format((row.grossProfit / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) }} | {% if row.grossProfit / row.consolidatedRevenue > 0.5 %}🟢 Strong{% elif row.grossProfit / row.consolidatedRevenue > 0.4 %}🟡 Moderate{% else %}🔴 Low{% endif %} |
| Operating Margin | {{ '{:.1f}%'.format((row.netIncome / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) }} | {% if row.netIncome / row.consolidatedRevenue > 0.25 %}🟢 Strong{% elif row.netIncome / row.consolidatedRevenue > 0.15 %}🟡 Moderate{% else %}🔴 Low{% endif %} |
| EBITDA Margin | {{ '{:.1f}%'.format((row.ebitda / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) }} | {% if row.ebitda / row.consolidatedRevenue > 0.35 %}🟢 Strong{% elif row.ebitda / row.consolidatedRevenue > 0.25 %}🟡 Moderate{% else %}🔴 Low{% endif %} |
| Debt Service Coverage | {% if row.ebitda / row.interestUSD > 5 %}Excellent{% elif row.ebitda / row.interestUSD > 3 %}Good{% else %}Needs Attention{% endif %} | {{ (row.ebitda / row.interestUSD if row.interestUSD else 0) | round(1) }}x |

---

## Currency Exposure

| Currency | Revenue Exposure | COGS Exposure | OPEX Exposure |
| :--- | ---: | ---: | ---: |
| USD | Primary | Primary | Primary |
| EUR | Converted @ 1.10 | Converted @ 1.10 | Converted @ 1.10 |

---

*This report is generated from CSV transaction data loaded and processed through RDF/SPARQL pipeline.*
*All intercompany transactions have been eliminated in consolidation.*
*Numbers are subject to audit and final adjustments.*