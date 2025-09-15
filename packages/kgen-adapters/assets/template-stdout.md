---
apiVersion: kgen.frontmatter/v1
kind: StaticPack
id: com.globalwidgets.quick-report
version: "1.0.0"
description: "Quick stdout report"
dataPath: ../data/transactions-q4-2025.csv
---

# QUICK FINANCIAL SUMMARY

{% set row = queries.financials and queries.financials[0] or {} %}

**Period:** {{ row.periodStart }} to {{ row.periodEnd }}

## Key Figures
- **Revenue:** ${{ row.consolidatedRevenue | round | int }}
- **EBITDA:** ${{ row.ebitda | round | int }} ({{ ((row.ebitda / row.consolidatedRevenue * 100) if row.consolidatedRevenue else 0) | round(1) }}% margin)
- **Net Income:** ${{ row.netIncome | round | int }}
- **Debt Covenant:** {% if row.covenantCheck %}✅ PASS{% else %}❌ FAIL{% endif %}