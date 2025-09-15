import { parseContentURI, createContentURI, isContentURI } from '../packages/kgen-core/src/uri.mjs';

console.log('🧪 CONTENT URI PARSING TESTS');
console.log('============================\n');

// Test URIs with different formats
const testURIs = [
  // Valid URIs
  'blake3-256://890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',
  'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',
  'sha256://da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15',
  'sha256:da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15',
  'blake3-256://890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3/path/to/file',
  '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',

  // Invalid URIs
  'not-a-valid-uri',
  'blake3-256:tooshort',
  'blake3-256://tooshort',
  '',
  null,
  undefined,
  123
];

console.log('🔍 TESTING parseContentURI()');
console.log('-----------------------------');
testURIs.forEach((uri, index) => {
  console.log(`Test ${index + 1}: ${typeof uri === 'string' ? `"${uri}"` : uri}`);
  try {
    const result = parseContentURI(uri);
    console.log(`   ✅ SUCCESS:`);
    console.log(`      Scheme: ${result.scheme}`);
    console.log(`      Digest: ${result.digest}`);
    console.log(`      Path: "${result.path}"`);
  } catch (error) {
    console.log(`   ❌ ERROR: ${error.message}`);
  }
  console.log();
});

console.log('🏗️  TESTING createContentURI()');
console.log('------------------------------');
const testCreations = [
  // Valid creations
  { digest: '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3' },
  { digest: '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3', path: '/test/file.txt' },
  { digest: '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3', scheme: 'sha256' },
  { digest: '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3', path: '/data.json', scheme: 'sha256' },

  // Invalid creations
  { digest: null },
  { digest: '' },
  { digest: 'tooshort' },
  {}
];

testCreations.forEach((params, index) => {
  console.log(`Test ${index + 1}: digest="${params.digest}", path="${params.path || ''}", scheme="${params.scheme || 'default'}"`);
  try {
    const uri = createContentURI(params.digest, params.path, params.scheme);
    console.log(`   ✅ SUCCESS: "${uri}"`);
  } catch (error) {
    console.log(`   ❌ ERROR: ${error.message}`);
  }
  console.log();
});

console.log('✅ TESTING isContentURI()');
console.log('------------------------------');
const validationTests = [
  'blake3-256://890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',
  'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',
  'sha256://da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15',
  'not-a-valid-uri',
  'blake3-256:tooshort',
  '',
  null,
  undefined
];

validationTests.forEach((uri, index) => {
  console.log(`Test ${index + 1}: ${typeof uri === 'string' ? `"${uri}"` : uri}`);
  try {
    const isValid = isContentURI(uri);
    console.log(`   ${isValid ? '✅' : '❌'} Valid: ${isValid}`);
  } catch (error) {
    console.log(`   ❌ ERROR: ${error.message}`);
  }
  console.log();
});

console.log('🧪 ROUND-TRIP TESTING');
console.log('---------------------');
// Test creating URIs and parsing them back
const testHashes = [
  '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',
  'da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15'
];

testHashes.forEach((hash, index) => {
  console.log(`Round-trip test ${index + 1}:`);
  try {
    const createdURI = createContentURI(hash);
    console.log(`   Created: "${createdURI}"`);

    const parsed = parseContentURI(createdURI);
    console.log(`   Parsed back:`);
    console.log(`      Scheme: ${parsed.scheme}`);
    console.log(`      Digest: ${parsed.digest}`);
    console.log(`      Path: "${parsed.path}"`);

    const matches = parsed.digest === hash;
    console.log(`   ${matches ? '✅' : '❌'} Round-trip successful: ${matches}`);
  } catch (error) {
    console.log(`   ❌ ERROR: ${error.message}`);
  }
  console.log();
});