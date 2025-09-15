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
  ''
];

console.log('🔍 TESTING parseContentURI()');
console.log('-----------------------------');
testURIs.forEach((uri, index) => {
  console.log(`Test ${index + 1}: "${uri}"`);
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
  { algorithm: 'blake3-256', digest: '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3' },
  { algorithm: 'sha256', digest: 'da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15' },
  { algorithm: 'blake2b-256', digest: '1e867ac82b828da062dfa9b53a6ef484b85d24f3ee5c66f9babd13966da2d28f' },

  // Invalid creations
  { algorithm: 'invalid-algo', digest: '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3' },
  { algorithm: 'blake3-256', digest: 'tooshort' },
  { algorithm: 'blake3-256', digest: 'UPPERCASE_NOT_ALLOWED' },
  { algorithm: null, digest: '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3' }
];

testCreations.forEach((params, index) => {
  console.log(`Test ${index + 1}: algorithm="${params.algorithm}", digest="${params.digest}"`);
  try {
    const uri = createContentURI(params.algorithm, params.digest);
    console.log(`   ✅ SUCCESS: "${uri}"`);
  } catch (error) {
    console.log(`   ❌ ERROR: ${error.message}`);
  }
  console.log();
});

console.log('✅ TESTING isContentURI()');
console.log('-------------------------');
const validationTests = [
  'blake3-256://890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',
  'blake3-256:890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3',
  'sha256://da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15',
  'not-a-valid-uri',
  'blake3-256:tooshort',
  ''
];

validationTests.forEach((uri, index) => {
  console.log(`Test ${index + 1}: "${uri}"`);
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
const roundTripTests = [
  { algorithm: 'blake3-256', digest: '890d55e76cffb284124fb57136cb7ee027287b7228cfa3761b6f377ed78c9ba3' },
  { algorithm: 'sha256', digest: 'da16216352c943cec12f6f50f0a98413164e5d74a12e2d62c66ff1cdae4f6e15' }
];

roundTripTests.forEach((test, index) => {
  console.log(`Round-trip test ${index + 1}: ${test.algorithm}`);
  try {
    const createdURI = createContentURI(test.algorithm, test.digest);
    console.log(`   Created: "${createdURI}"`);

    const parsed = parseContentURI(createdURI);
    console.log(`   Parsed back:`);
    console.log(`      Scheme: ${parsed.scheme}`);
    console.log(`      Digest: ${parsed.digest}`);
    console.log(`      Path: "${parsed.path}"`);

    const algorithmsMatch = parsed.scheme === test.algorithm;
    const digestsMatch = parsed.digest === test.digest;
    const success = algorithmsMatch && digestsMatch;

    console.log(`   ${success ? '✅' : '❌'} Round-trip successful: ${success}`);
    if (!success) {
      console.log(`      Algorithm match: ${algorithmsMatch} (expected: ${test.algorithm}, got: ${parsed.scheme})`);
      console.log(`      Digest match: ${digestsMatch} (expected: ${test.digest}, got: ${parsed.digest})`);
    }
  } catch (error) {
    console.log(`   ❌ ERROR: ${error.message}`);
  }
  console.log();
});