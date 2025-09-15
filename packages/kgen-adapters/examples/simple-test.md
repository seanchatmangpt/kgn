---
apiVersion: kgen.frontmatter/v1
kind: Test
title: Simple Test
csvPath: ./data/simple.csv
baseIRI: https://test.org/
queryName: results
query: |
  PREFIX : <https://test.org/>
  SELECT *
  WHERE {
    ?s ?p ?o .
  }
  LIMIT 10
---

# {{ title }}

## Query Results

{% set items = queries.results %}

Found {{ items | length }} results.

{% for item in items %}
- Subject: {{ item.s }}, Predicate: {{ item.p }}, Object: {{ item.o }}
{% endfor %}