---
apiVersion: kgen.frontmatter/v1
kind: MovieReport
id: com.movies.nolan-report
version: "1.0.0"
description: "Christopher Nolan Movies Analysis"
---

# Christopher Nolan Filmography Analysis

{% set movies = queries.movies or [] %}

## Overview
**Total Movies:** {{ movies | length }}
**Average Rating:** {{ (movies | map(attribute='rating') | sum / movies | length) | round(1) if movies else 0 }}
**Total Box Office:** ${{ (movies | map(attribute='boxOffice') | sum / 1000000) | round | int }}M

## Movies by Rating

{% for movie in movies %}
### {{ loop.index }}. {{ movie.title }}
- **Rating:** ⭐ {{ movie.rating }}/10
- **Box Office:** ${{ (movie.boxOffice / 1000000) | round | int }}M
{% endfor %}

## Financial Performance
The combined box office of Christopher Nolan's films exceeds ${{ (movies | map(attribute='boxOffice') | sum / 1000000000) | round(1) }} billion dollars.