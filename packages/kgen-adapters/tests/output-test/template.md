---
apiVersion: kgen.frontmatter/v1
kind: TestReport
title: Output Format Test
csvPath: ./test-data.csv
baseIRI: https://test.org/
queryName: summary
query: |
  PREFIX : <https://test.org/>
  SELECT (COUNT(?s) AS ?count) (SUM(?val) AS ?total)
  WHERE {
    ?s a :Record ;
       :value ?val .
  }
---

# Test Report

{% set data = queries.summary and queries.summary[0] or {} %}

## Summary

- **Count:** {{ data.count or 0 }}
- **Total:** {{ data.total or 0 }}

### Table Test

| Column A | Column B |
|----------|----------|
| Value 1  | Value 2  |
| Value 3  | Value 4  |
