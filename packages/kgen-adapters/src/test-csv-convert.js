import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { moviesCsvToRDF } from './movies-csv-to-rdf.js';

async function test() {
  const csv = await readFile(resolve('examples/movies/movies.csv'), 'utf8');
  console.log('CSV content:');
  console.log(csv.substring(0, 200));

  try {
    const ttl = moviesCsvToRDF(csv);
    console.log('\nGenerated TTL:');
    console.log(ttl.substring(0, 500));
  } catch (error) {
    console.error('Error:', error.message);
    console.error(error.stack);
  }
}

test();