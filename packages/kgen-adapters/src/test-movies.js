import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderReport } from './mini-engine-flexible.js';

async function testMovies() {
  console.log('🎬 Testing Movie Knowledge Graph\n');

  try {
    // Load movie ontology and data
    const ontologyTtl = await readFile(resolve('examples/movies/ontology.ttl'), 'utf8');
    const dataTtl = await readFile(resolve('examples/movies/data.ttl'), 'utf8');
    const shapesTtl = await readFile(resolve('examples/movies/shapes-basic.ttl'), 'utf8');
    const sparql = await readFile(resolve('examples/movies/nolan-query.sparql'), 'utf8');
    const templateMd = await readFile(resolve('examples/movies/template-simple.md'), 'utf8');

    // Render report
    const report = await renderReport({
      templateMd,
      dataTtls: [ontologyTtl, dataTtl],
      shapesTtl,
      sparql,
      baseIRI: 'http://movies.example.org/'
    });

    console.log(report);
    console.log('\n✅ Movie knowledge graph test passed!\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.validationReport) {
      console.error('Validation errors:', error.validationReport);
    }
    process.exit(1);
  }
}

testMovies();