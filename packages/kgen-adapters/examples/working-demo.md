---
apiVersion: kgen.frontmatter/v1
kind: FinancialReport
title: Q4 2025 Financial Report
version: "1.0.0"
description: "Working demo with real financial data"
csvPath: ./data/financial-q4.csv
baseIRI: https://finance.example.org/
queryName: financials
query: |
  PREFIX : <https://finance.example.org/>

  SELECT
    ?date ?entity ?account ?amount ?currency
  WHERE {
    ?tx a :Entity ;
        :Date ?date ;
        :Entity ?entity ;
        :Account ?account ;
        :Amount ?amount ;
        :Currency ?currency .
  }
  ORDER BY ?date
  LIMIT 10
---

# {{ title }}

## Report Overview

{{ description }}

## Transaction Details

{% set transactions = queries.financials %}
{% if not transactions %}
  {% set transactions = [] %}
{% endif %}

**Total Transactions Found:** {{ transactions | length }}

<!-- Debug: queries.financials = {{ queries.financials }} -->
<!-- Debug: queries.default = {{ queries.default }} -->

{% if transactions | length > 0 %}

### Recent Transactions

| Date | Entity | Account | Amount | Currency |
|------|--------|---------|--------|----------|
{% for tx in transactions %}
| {{ tx.date }} | {{ tx.entity }} | {{ tx.account }} | {{ (tx.amount / 1000) | round | int }}K | {{ tx.currency }} |
{% endfor %}

### Summary Statistics

{% set totalAmount = 0 %}
{% for tx in transactions %}
  {% set totalAmount = totalAmount + tx.amount %}
{% endfor %}

- **Total Volume:** ${{ (totalAmount / 1000000) | round(2) }}M
- **Average Transaction:** ${{ ((totalAmount / transactions.length) / 1000) | round | int }}K
- **Transaction Count:** {{ transactions | length }}

{% else %}

No transactions found in the dataset.

{% endif %}

---

*Generated with Mini-Engine Multi-Format System*