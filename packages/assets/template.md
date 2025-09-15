---
title: "Consolidated Financial Report"
company: "Demo Corp"
quarter: "Q3 2024"
generated: "2024-09-15"
---

# {{ title }}

**Company:** {{ company }}
**Period:** {{ quarter }}
**Generated:** {{ generated }}

## Financial Summary

{% for record in queries.financials %}
- **{{ record.entity }}**: ${{ record.revenue }} revenue, ${{ record.expenses }} expenses, **${{ record.profit }} profit**
{% endfor %}

## Key Metrics

{% set totalRevenue = 0 %}
{% set totalExpenses = 0 %}
{% set totalProfit = 0 %}
{% for record in queries.financials %}
  {% set totalRevenue = totalRevenue + record.revenue %}
  {% set totalExpenses = totalExpenses + record.expenses %}
  {% set totalProfit = totalProfit + record.profit %}
{% endfor %}

- **Total Revenue:** ${{ totalRevenue }}
- **Total Expenses:** ${{ totalExpenses }}
- **Net Profit:** ${{ totalProfit }}
- **Profit Margin:** {{ ((totalProfit / totalRevenue) * 100) | round(2) }}%

---
*This report was generated automatically using KGEN's knowledge graph pipeline.*