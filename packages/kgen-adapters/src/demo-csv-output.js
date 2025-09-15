import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { renderReport } from './mini-engine-csv.js';

const baseIRI = 'https://kgen.dev/';

async function main() {
  console.log('================================================================================');
  console.log('    FINANCIAL REPORT GENERATION - MULTIPLE OUTPUT OPTIONS');
  console.log('================================================================================\n');

  // Load all required files
  const templateMd = await readFile(resolve('assets/template-simple.md'), 'utf8');
  const ontologyTtl = await readFile(resolve('assets/ontology.ttl'), 'utf8');
  const shapesTtl = await readFile(resolve('assets/shapes.ttl'), 'utf8');
  const sparql = await readFile(resolve('assets/query-with-time.sparql'), 'utf8');
  const csvPaths = [resolve('data/transactions-q4-2025.csv')];

  // Generate the report
  const report = await renderReport({
    templateMd,
    dataTtls: [ontologyTtl],
    csvPaths,
    shapesTtl,
    sparql,
    baseIRI
  });

  // Option 1: Output to console/stdout (current behavior)
  console.log('📺 OPTION 1: Rendering to CONSOLE/STDOUT');
  console.log('----------------------------------------\n');
  console.log(report);

  // Option 2: Save to file
  const outputPath = resolve('output/financial-report-q4-2025.md');
  await writeFile(outputPath, report, 'utf8');
  console.log('\n📁 OPTION 2: Saved to FILE');
  console.log(`   Location: ${outputPath}`);

  // Option 3: Return as string for programmatic use
  console.log('\n📊 OPTION 3: Available as STRING for programmatic use');
  console.log(`   Report length: ${report.length} characters`);
  console.log(`   Lines: ${report.split('\n').length}`);

  // Option 4: Could be sent to API, database, email, etc.
  console.log('\n🔄 OPTION 4: Ready for OTHER DESTINATIONS');
  console.log('   - Send via email');
  console.log('   - POST to API endpoint');
  console.log('   - Store in database');
  console.log('   - Render as HTML');
  console.log('   - Convert to PDF');

  console.log('\n================================================================================');
  console.log('✅ Report generated and available in multiple formats');
  console.log('================================================================================\n');

  return report; // Return for programmatic use
}

main().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});