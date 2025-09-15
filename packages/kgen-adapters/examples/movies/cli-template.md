---
apiVersion: kgen.frontmatter/v1
kind: MovieReport
id: com.movies.cli-report
version: "1.0.0"
description: "Movie Knowledge Graph Report"
dataPath: ./data.ttl
ontologyPath: ./ontology.ttl
shapesPath: ./shapes-basic.ttl
queryPath: ./nolan-query.sparql
outputPath: ./movie-report.md
baseIRI: http://movies.example.org/
---

# Christopher Nolan Filmography Analysis

{% set movies = queries.financials or [] %}

## Overview
**Total Movies:** {{ movies | length }}

## Movies by Rating

{% for movie in movies %}
### {{ loop.index }}. {{ movie.title }}
- **Rating:** ⭐ {{ movie.rating }}/10
- **Box Office:** ${{ (movie.boxOffice / 1000000) | round | int }}M
{% endfor %}

## Financial Summary
{% if movies | length > 0 %}
**Top Rated:** {{ movies[0].title }} ({{ movies[0].rating }}/10)
**Total Box Office:** ${{ (movies | sum(attribute='boxOffice') / 1000000) | round | int }}M
{% endif %}