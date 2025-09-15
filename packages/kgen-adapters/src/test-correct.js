#!/usr/bin/env node

import { renderReport } from './mini-engine-correct.js';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

async function test() {
  console.log('Testing correct mini-engine with unpredictable CSV...\n');

  const templatePath = resolve('examples/test-unpredictable.md');
  const csvPath = resolve('examples/data/weird-headers.csv');

  // Read template
  const templateMd = await readFile(templatePath, 'utf8');

  // Test 1: Show CSV conversion
  console.log('=== CSV to RDF Conversion ===');
  const { csvToRDF } = await import('./universal-csv-rdf.js');
  const csvContent = await readFile(csvPath, 'utf8');
  const rdf = csvToRDF(csvContent, 'https://data.example.org/', 'DataPoint');
  console.log(rdf.substring(0, 800));
  console.log('...\n');

  // Test 2: Render report
  console.log('=== Rendering Report ===');
  const report = await renderReport({
    templateMd,
    csvPaths: [csvPath],
    debug: true
  });

  console.log('\n=== Final Output ===');
  console.log(report);
}

test().catch(console.error);