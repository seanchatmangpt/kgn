---
apiVersion: kgen.frontmatter/v1
kind: MovieReport
version: "1.0.0"
description: "Movies from CSV"
csvPath: ./movies.csv
# shapesPath: ./shapes-basic.ttl
baseIRI: http://movies.example.org/
queryName: financials
query: |
  PREFIX : <http://movies.example.org/>
  SELECT ?title ?rating ?boxOffice
  WHERE {
    ?movie a :Movie ;
           :title ?title ;
           :rating ?rating ;
           :boxOffice ?boxOffice ;
           :hasDirector ?director .
    ?director :name "Christopher Nolan" .
  }
  ORDER BY DESC(?rating)
---

# Christopher Nolan Movies

{% set movies = queries.financials or [] %}

**Total Movies:** {{ movies | length }}

{% for movie in movies %}
## {{ movie.title }}
- Rating: {{ movie.rating }}/10
- Box Office: ${{ (movie.boxOffice / 1000000) | round | int }}M
{% endfor %}