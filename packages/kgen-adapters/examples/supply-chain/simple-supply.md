---
apiVersion: kgen.frontmatter/v1
kind: SupplyChainReport
version: "1.0.0"
description: "Supply Chain Analytics"
csvPath: ./supply-chain.csv
baseIRI: http://supply.example.org/
queryName: analytics
query: |
  PREFIX : <http://supply.example.org/>
  SELECT
    ?supplier
    (COUNT(?shipment) AS ?totalShipments)
    (SUM(?quantity) AS ?totalUnits)
    (AVG(?quality_score) AS ?avgQuality)
    (SUM(?quantity * ?unit_price) AS ?totalValue)
  WHERE {
    ?shipment a :Shipment ;
              :supplier ?supplier ;
              :quantity ?quantity ;
              :unit_price ?unit_price ;
              :quality_score ?quality_score .
  }
  GROUP BY ?supplier
  ORDER BY DESC(?totalValue)
---

# Supply Chain Analytics

{% set suppliers = queries.analytics or [] %}

## Summary
**Total Suppliers:** {{ suppliers | length }}

## Supplier Rankings

{% for supplier in suppliers %}
### {{ loop.index }}. {{ supplier.supplier }}
- Shipments: {{ supplier.totalShipments }}
- Units: {{ supplier.totalUnits | round | int }}
- Value: ${{ (supplier.totalValue / 1000) | round(1) }}K
- Quality: {{ supplier.avgQuality | round(1) }}/100
{% endfor %}