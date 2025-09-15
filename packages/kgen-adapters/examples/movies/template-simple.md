---
apiVersion: kgen.frontmatter/v1
kind: MovieReport
id: com.movies.nolan-report
version: "1.0.0"
description: "Christopher Nolan Movies Analysis"
---

# Christopher Nolan Filmography Analysis

{% set movies = queries.default or [] %}

## Overview
**Total Movies:** {{ movies | length }}

## Movies by Rating

{% for movie in movies %}
### {{ loop.index }}. {{ movie.title }}
- **Rating:** ⭐ {{ movie.rating }}/10
- **Box Office:** ${{ (movie.boxOffice / 1000000) | round | int }}M
{% endfor %}

## Top Rated Film
{% if movies | length > 0 %}
**{{ movies[0].title }}** with a rating of {{ movies[0].rating }}/10
{% endif %}