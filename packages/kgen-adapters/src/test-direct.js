import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { moviesCsvToRDF } from './movies-csv-to-rdf.js';
import { renderReport } from './mini-engine-universal.js';

async function test() {
  const csv = await readFile(resolve('examples/movies/movies.csv'), 'utf8');
  const ttl = moviesCsvToRDF(csv, 'http://movies.example.org/');

  console.log('Generated TTL (first 1000 chars):');
  console.log(ttl.substring(0, 1000));

  const sparql = `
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
  `;

  const template = `---
apiVersion: kgen.frontmatter/v1
---
# Movies

{% for movie in queries.financials %}
- {{ movie.title }}: {{ movie.rating }}/10
{% endfor %}`;

  try {
    const report = await renderReport({
      templateMd: template,
      dataTtls: [ttl],
      shapesTtl: '@prefix : <http://movies.example.org/> .\n@prefix sh: <http://www.w3.org/ns/shacl#> .\n:DefaultShape a sh:NodeShape .',
      sparql,
      baseIRI: 'http://movies.example.org/'
    });

    console.log('\nGenerated Report:');
    console.log(report);
  } catch (error) {
    console.error('Error:', error.message);
  }
}

test();