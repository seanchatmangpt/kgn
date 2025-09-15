---
apiVersion: kgen.frontmatter/v1
kind: TestReport
title: Unpredictable CSV Test
csvPath: ./data/weird-headers.csv
baseIRI: https://data.example.org/
entityType: DataPoint
queryName: analysis
query: |
  PREFIX : <https://data.example.org/>
  SELECT *
  WHERE {
    ?item a :DataPoint ;
          ?prop ?value .
  }
  LIMIT 20
---

# {{ title }}

## Data Analysis

{% set items = queries.analysis %}

**Found {{ items | length }} data points**

### Sample Data

| Subject | Property | Value |
|---------|----------|-------|
{% for item in items %}
| {{ item.item }} | {{ item.prop }} | {{ item.value }} |
{% endfor %}

### Aggregated View

{% set uniqueItems = [] %}
{% for item in items %}
  {% if item.item not in uniqueItems %}
    {% set uniqueItems = uniqueItems.concat([item.item]) %}
  {% endif %}
{% endfor %}

**Unique entities:** {{ uniqueItems | length }}