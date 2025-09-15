import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildStore, runSelect } from './mini-engine.js';

async function debugMovies() {
  console.log('🔍 Debugging Movie Knowledge Graph\n');

  try {
    // Load movie ontology and data
    const ontologyTtl = await readFile(resolve('examples/movies/ontology.ttl'), 'utf8');
    const dataTtl = await readFile(resolve('examples/movies/data.ttl'), 'utf8');

    // Build store
    const store = buildStore([ontologyTtl, dataTtl], 'http://movies.example.org/');

    // Test query 1: Find all movies
    const query1 = `
      PREFIX : <http://movies.example.org/>
      SELECT ?movie ?title
      WHERE {
        ?movie a :Movie ;
               :title ?title .
      }
      LIMIT 5
    `;

    console.log('Query 1: Find all movies');
    const results1 = await runSelect(store, query1);
    console.log('Results:', results1);

    // Test query 2: Find Christopher Nolan
    const query2 = `
      PREFIX : <http://movies.example.org/>
      SELECT ?director ?name
      WHERE {
        ?director a :Director ;
                  :name ?name .
      }
    `;

    console.log('\nQuery 2: Find all directors');
    const results2 = await runSelect(store, query2);
    console.log('Results:', results2);

    // Test query 3: Find movies with directors
    const query3 = `
      PREFIX : <http://movies.example.org/>
      SELECT ?movie ?title ?director
      WHERE {
        ?movie a :Movie ;
               :title ?title ;
               :hasDirector ?director .
      }
      LIMIT 5
    `;

    console.log('\nQuery 3: Find movies with directors');
    const results3 = await runSelect(store, query3);
    console.log('Results:', results3);

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

debugMovies();