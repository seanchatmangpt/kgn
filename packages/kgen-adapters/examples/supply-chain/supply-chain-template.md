---
apiVersion: kgen.frontmatter/v1
kind: SupplyChainReport
version: "1.0.0"
description: "Global Supply Chain Analytics"
csvPath: ./supply-chain.csv
baseIRI: http://supply.example.org/
queryName: analytics
query: |
  PREFIX : <http://supply.example.org/>
  PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>

  SELECT
    ?supplier
    (COUNT(?shipment) AS ?totalShipments)
    (SUM(?quantity) AS ?totalUnits)
    (AVG(?quality_score) AS ?avgQuality)
    (SUM(?quantity * ?unit_price) AS ?totalValue)
    (AVG(?transit_days) AS ?avgTransitDays)
  WHERE {
    ?shipment a :Shipment ;
              :supplier ?supplier ;
              :quantity ?quantity ;
              :unit_price ?unit_price ;
              :quality_score ?quality_score ;
              :transit_days ?transit_days .
  }
  GROUP BY ?supplier
  ORDER BY DESC(?totalValue)
---

# 🌍 Global Supply Chain Analytics Report

{% set suppliers = queries.analytics or [] %}

## Executive Summary
- **Total Suppliers:** {{ suppliers | length }}
- **Total Shipment Value:** ${{ (suppliers | sum(attribute='totalValue') / 1000000) | round(2) }}M

## Supplier Performance Rankings

{% for supplier in suppliers %}
### {{ loop.index }}. {{ supplier.supplier | replace("Supplier", "") }}
- **Total Shipments:** {{ supplier.totalShipments }}
- **Units Shipped:** {{ supplier.totalUnits | round | int }}
- **Total Value:** ${{ (supplier.totalValue / 1000) | round(1) }}K
- **Avg Quality Score:** {{ supplier.avgQuality | round(1) }}/100
- **Avg Transit Days:** {{ supplier.avgTransitDays | round(1) }} days
- **Performance:** {% if supplier.avgQuality >= 98 %}⭐ Excellent{% elif supplier.avgQuality >= 95 %}✅ Good{% else %}⚠️ Needs Improvement{% endif %}
{% endfor %}

## Key Insights
{% if suppliers | length > 0 %}
- **Top Supplier:** {{ suppliers[0].supplier | replace("Supplier", "") }} with ${{ (suppliers[0].totalValue / 1000) | round(1) }}K in shipments
- **Best Quality:** {% for s in suppliers %}{% if s.avgQuality == (suppliers | max(attribute='avgQuality')).avgQuality %}{{ s.supplier | replace("Supplier", "") }} ({{ s.avgQuality | round(1) }}/100){% endif %}{% endfor %}
- **Fastest Delivery:** {% for s in suppliers %}{% if s.avgTransitDays == (suppliers | min(attribute='avgTransitDays')).avgTransitDays %}{{ s.supplier | replace("Supplier", "") }} ({{ s.avgTransitDays | round(1) }} days avg){% endif %}{% endfor %}
{% endif %}