import { frontmatterV1 } from '../packages/kgen-schemas/src/frontmatter-v1.mjs';
import fs from 'fs';
import yaml from 'js-yaml';

console.log('🧪 FRONTMATTER SCHEMA TESTING SUITE');
console.log('=====================================\n');

// Helper function to test frontmatter files
function testFrontmatterFile(filePath, expectedValid = true) {
  console.log(`📄 Testing: ${filePath}`);
  try {
    const yamlContent = fs.readFileSync(filePath, 'utf8');
    const frontmatterData = yaml.load(yamlContent);

    console.log('   📋 Input data:');
    console.log(`      Ontologies: ${Object.keys(frontmatterData.ontologies || {}).length} items`);
    console.log(`      Shapes: ${Object.keys(frontmatterData.shapes || {}).length} items`);
    console.log(`      Queries: ${Object.keys(frontmatterData.queries || {}).length} items`);

    const parsed = frontmatterV1.parse(frontmatterData);

    if (expectedValid) {
      console.log('   ✅ PASSED: Valid frontmatter parsed successfully');
      console.log(`      API Version: ${parsed.apiVersion}`);
      console.log(`      Ontologies: ${Object.keys(parsed.ontologies).join(', ')}`);
      console.log(`      Shapes: ${Object.keys(parsed.shapes).join(', ')}`);
      console.log(`      Queries: ${Object.keys(parsed.queries).join(', ')}`);
      if (parsed.metadata) {
        console.log(`      Metadata keys: ${Object.keys(parsed.metadata).join(', ')}`);
      }
    } else {
      console.log('   ❌ FAILED: Invalid frontmatter was accepted (should have failed)');
    }
  } catch (error) {
    if (!expectedValid) {
      console.log(`   ✅ PASSED: Invalid frontmatter correctly rejected`);
      console.log(`      Error: ${error.message}`);
    } else {
      console.log(`   ❌ FAILED: Valid frontmatter was rejected`);
      console.log(`      Error: ${error.message}`);
    }
  }
  console.log('');
}

// Test valid frontmatter files
console.log('🟢 TESTING VALID FRONTMATTER FILES');
console.log('----------------------------------');
testFrontmatterFile('./tests/test-frontmatter-valid.yaml', true);
testFrontmatterFile('./tests/test-frontmatter-legacy.yaml', true);

console.log('🔴 TESTING INVALID FRONTMATTER FILES');
console.log('------------------------------------');
testFrontmatterFile('./tests/test-frontmatter-invalid-uri.yaml', false);
testFrontmatterFile('./tests/test-frontmatter-missing-required.yaml', false);
testFrontmatterFile('./tests/test-frontmatter-invalid-keys.yaml', false);