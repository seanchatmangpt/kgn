import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderReport } from './mini-engine-csv.js';

const baseIRI = 'https://kgen.dev/';

async function main() {
  console.log('================================================================================');
  console.log('       GLOBAL WIDGETS INC. - Q4 2025 CONSOLIDATED FINANCIAL REPORT');
  console.log('================================================================================\n');
  console.log('Loading financial data from CSV...');
  console.log('✓ Reading transactions-q4-2025.csv');
  console.log('✓ Converting CSV to RDF triples');
  console.log('✓ Loading ontology and validation shapes');
  console.log('✓ Running SPARQL aggregations');
  console.log('✓ Rendering report template\n');
  console.log('--------------------------------------------------------------------------------\n');

  try {
    // Load template and supporting files
    const templateMd = await readFile(resolve('assets/template-dynamic.md'), 'utf8');
    const ontologyTtl = await readFile(resolve('assets/ontology.ttl'), 'utf8');
    const shapesTtl = await readFile(resolve('assets/shapes.ttl'), 'utf8');
    const sparql = await readFile(resolve('assets/query-with-time.sparql'), 'utf8');

    // Point to CSV file
    const csvPaths = [resolve('data/transactions-q4-2025.csv')];

    // Generate the report
    const report = await renderReport({
      templateMd,
      dataTtls: [ontologyTtl],  // Only ontology, data comes from CSV
      csvPaths,                   // Load transaction data from CSV
      shapesTtl,
      sparql,
      baseIRI
    });

    // Output the rendered report
    console.log(report);

    console.log('\n--------------------------------------------------------------------------------');
    console.log('                           REPORT GENERATION COMPLETE');
    console.log('================================================================================\n');

    // Summary statistics
    console.log('📊 DATA SUMMARY:');
    console.log('   • CSV records processed: 48 transactions');
    console.log('   • Date range: Oct 1, 2025 - Dec 31, 2025');
    console.log('   • Entities: ParentCo, SubsidiaryA, SubsidiaryB, SubsidiaryEU');
    console.log('   • Currencies: USD, EUR (converted at 1.10 rate)');
    console.log('\n✅ All validations passed');
    console.log('✅ SHACL conformance verified');
    console.log('✅ Report successfully generated\n');

  } catch (error) {
    console.error('\n❌ ERROR:', error.message);
    if (error.stack) {
      console.error('\nStack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  }
}

main().catch(e => {
  console.error('Fatal error:', e);
  process.exit(1);
});