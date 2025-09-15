import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderReport } from './mini-engine.js';

const baseIRI = 'https://kgen.dev/';

async function main() {
  console.log('Demonstrating time extraction from facts...\n');

  // Use the template without hardcoded time
  const templateMd = await readFile(resolve('assets/template-dynamic.md'), 'utf8');
  const ontologyTtl = await readFile(resolve('assets/ontology.ttl'), 'utf8');
  const factsTtl = await readFile(resolve('assets/facts.ttl'), 'utf8');
  const shapesTtl = await readFile(resolve('assets/shapes.ttl'), 'utf8');
  const sparql = await readFile(resolve('assets/query-with-time.sparql'), 'utf8');

  const out = await renderReport({
    templateMd,
    dataTtls: [ontologyTtl, factsTtl],
    shapesTtl,
    sparql,
    baseIRI
  });

  console.log(out);
}

main().catch(e => { console.error(e); process.exit(1); });