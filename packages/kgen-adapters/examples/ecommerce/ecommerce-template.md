---
apiVersion: kgen.frontmatter/v1
kind: EcommerceAnalytics
version: "1.0.0"
description: "E-commerce Sales Analytics Dashboard"
csvPath: ./orders.csv
baseIRI: http://ecommerce.example.org/
queryName: sales
query: |
  PREFIX : <http://ecommerce.example.org/>
  PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>

  SELECT
    ?product_category
    (COUNT(?order) AS ?orderCount)
    (SUM(?quantity) AS ?unitsSold)
    (SUM(?quantity * ?unit_price) AS ?grossRevenue)
    (SUM(?quantity * ?unit_price * ?discount / 100) AS ?totalDiscount)
    (SUM(?quantity * ?unit_price * (100 - ?discount) / 100) AS ?netRevenue)
    (AVG(?unit_price) AS ?avgPrice)
  WHERE {
    ?order a :Order ;
           :product_category ?product_category ;
           :quantity ?quantity ;
           :unit_price ?unit_price ;
           :discount ?discount .
  }
  GROUP BY ?product_category
  ORDER BY DESC(?netRevenue)
---

# 🛒 E-Commerce Analytics Dashboard

{% set categories = queries.sales or [] %}

## 📊 Sales Performance Summary

**Reporting Period:** January 2024

### Key Metrics
- **Total Categories:** {{ categories | length }}
- **Total Orders:** {{ categories | sum(attribute='orderCount') }}
- **Gross Revenue:** ${{ (categories | sum(attribute='grossRevenue') / 1000) | round(1) }}K
- **Total Discounts:** ${{ (categories | sum(attribute='totalDiscount') / 1000) | round(1) }}K
- **Net Revenue:** ${{ (categories | sum(attribute='netRevenue') / 1000) | round(1) }}K

## 📈 Category Performance

{% for cat in categories %}
### {{ loop.index }}. {{ cat.product_category }}
<div style="background: #f5f5f5; padding: 10px; margin: 10px 0; border-radius: 5px;">

- **Orders:** {{ cat.orderCount }} | **Units Sold:** {{ cat.unitsSold }}
- **Gross Revenue:** ${{ (cat.grossRevenue / 1000) | round(2) }}K
- **Discounts Given:** ${{ (cat.totalDiscount / 1000) | round(2) }}K ({{ ((cat.totalDiscount / cat.grossRevenue * 100) if cat.grossRevenue else 0) | round(1) }}%)
- **Net Revenue:** ${{ (cat.netRevenue / 1000) | round(2) }}K
- **Average Price:** ${{ cat.avgPrice | round(2) }}
- **Revenue Share:** {{ ((cat.netRevenue / (categories | sum(attribute='netRevenue')) * 100) if categories else 0) | round(1) }}%

</div>
{% endfor %}

## 💡 Business Insights

{% if categories | length > 0 %}
### Top Performers
1. **Best Selling Category:** {{ categories[0].product_category }} (${{ (categories[0].netRevenue / 1000) | round(1) }}K)
2. **Highest Volume:** {% for c in categories %}{% if c.unitsSold == (categories | max(attribute='unitsSold')).unitsSold %}{{ c.product_category }} ({{ c.unitsSold }} units){% endif %}{% endfor %}
3. **Highest Avg Price:** {% for c in categories %}{% if c.avgPrice == (categories | max(attribute='avgPrice')).avgPrice %}{{ c.product_category }} (${{ c.avgPrice | round(2) }}){% endif %}{% endfor %}

### Discount Analysis
- **Average Discount Rate:** {{ ((categories | sum(attribute='totalDiscount')) / (categories | sum(attribute='grossRevenue')) * 100) | round(1) }}%
- **Category with Highest Discounts:** {% for c in categories %}{% if (c.totalDiscount / c.grossRevenue) == (categories | max(attribute='totalDiscount')).totalDiscount / (categories | max(attribute='grossRevenue')).grossRevenue %}{{ c.product_category }}{% endif %}{% endfor %}
{% endif %}

---
*Generated with Mini-Engine Semantic Analytics*