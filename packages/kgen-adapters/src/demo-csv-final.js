import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderReport } from './mini-engine-csv.js';

const baseIRI = 'https://kgen.dev/';

async function main() {
  console.log('\n🔄 Loading financial data from CSV...\n');

  const templateMd = await readFile(resolve('assets/template-simple.md'), 'utf8');
  const ontologyTtl = await readFile(resolve('assets/ontology.ttl'), 'utf8');
  const shapesTtl = await readFile(resolve('assets/shapes.ttl'), 'utf8');
  const sparql = await readFile(resolve('assets/query-with-time.sparql'), 'utf8');

  const csvPaths = [resolve('data/transactions-q4-2025.csv')];

  const report = await renderReport({
    templateMd,
    dataTtls: [ontologyTtl],
    csvPaths,
    shapesTtl,
    sparql,
    baseIRI
  });

  console.log(report);

  console.log('\n✅ Report generated successfully from CSV data\n');
}

main().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});