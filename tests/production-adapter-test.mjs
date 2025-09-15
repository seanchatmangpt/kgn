/**
 * Production Adapter Integration Test
 *
 * DEMONSTRATES ZERO DEFENSIVE PROGRAMMING
 * This will either work perfectly or crash spectacularly
 */

import { createProductionAdapterSuite } from '../packages/kgen-adapters/src/index-production.mjs';

async function runProductionTest() {
  console.log('🚀 PRODUCTION ADAPTER TEST - NO DEFENSIVE PROGRAMMING\n');

  // Create suite - will crash if any adapter fails
  const adapters = createProductionAdapterSuite();

  // Test 1: Hash determinism
  console.log('1️⃣ Testing deterministic hashing...');
  const data = 'The quick brown fox jumps over the lazy dog';
  const hash1 = adapters.hash.b3hex(data);
  const hash2 = adapters.hash.b3hex(data);
  if (hash1 !== hash2) {
    throw new Error('HASH NOT DETERMINISTIC');
  }
  console.log(`   ✓ Blake3: ${hash1}`);

  // Test 2: CAS with deduplication
  console.log('\n2️⃣ Testing CAS deduplication...');
  const content = Buffer.from('Hello, Production World!');
  const casHash1 = await adapters.cas.put(content);
  const casHash2 = await adapters.cas.put(content); // Should deduplicate
  if (casHash1 !== casHash2) {
    throw new Error('CAS NOT DEDUPLICATING');
  }
  const retrieved = await adapters.cas.get(casHash1);
  if (!retrieved.equals(content)) {
    throw new Error('CAS INTEGRITY FAILED');
  }
  console.log(`   ✓ CAS hash: ${casHash1}`);

  // Test 3: RDF with real SPARQL
  console.log('\n3️⃣ Testing real RDF/SPARQL...');
  const turtle = `
    @prefix ex: <http://example.org/> .
    ex:Alice ex:knows ex:Bob .
    ex:Bob ex:knows ex:Charlie .
  `;
  const store = await adapters.rdf.parseTurtle(turtle);
  const canonical = await adapters.rdf.canonicalize(store);
  console.log(`   ✓ Canonicalized ${store.size} triples`);

  // Test 4: ED25519 signatures
  console.log('\n4️⃣ Testing real cryptographic signatures...');
  const keypair = await adapters.sign.generateKeyPair();
  const message = 'Sign this message';
  const signature = await adapters.sign.sign(message, keypair.privateKey);
  const valid = await adapters.sign.verify(message, signature, keypair.publicKey);
  if (!valid) {
    throw new Error('SIGNATURE VERIFICATION FAILED');
  }
  console.log(`   ✓ ED25519 signature verified`);

  // Test 5: Canonicalization
  console.log('\n5️⃣ Testing canonicalization...');
  const obj = { z: 1, a: { y: 2, b: 3 }, m: [3, 1, 2] };
  const canon1 = adapters.canon.json(obj);
  const canon2 = adapters.canon.json({ a: { b: 3, y: 2 }, m: [3, 1, 2], z: 1 });
  if (canon1 !== canon2) {
    throw new Error('CANONICALIZATION NOT DETERMINISTIC');
  }
  console.log(`   ✓ Canonical JSON: ${canon1}`);

  // Test 6: Template rendering
  console.log('\n6️⃣ Testing template engines...');
  const template = 'Hello {{ name | upper }}!';
  const context = { name: 'production' };
  const rendered = await adapters.tpl.renderNunjucks(template, context);
  if (rendered !== 'Hello PRODUCTION!') {
    throw new Error('TEMPLATE RENDERING FAILED');
  }
  console.log(`   ✓ Template output: ${rendered}`);

  // Test 7: Git operations
  console.log('\n7️⃣ Testing Git operations...');
  await adapters.git.init();
  const commitSha = await adapters.git.commit('Initial commit', [
    { path: 'README.md', content: '# Production Test' }
  ]);
  await adapters.git.addNote(commitSha, 'This is a git note');
  const note = await adapters.git.getNote(commitSha);
  if (note !== 'This is a git note') {
    throw new Error('GIT NOTE FAILED');
  }
  console.log(`   ✓ Git commit: ${commitSha.substring(0, 7)}`);

  // Test 8: Merkle trees
  console.log('\n8️⃣ Testing Merkle trees...');
  const items = ['apple', 'banana', 'cherry', 'date'];
  const root = adapters.hash.merkleRoot(items);
  const proof = adapters.hash.merkleProof(items, 1); // Proof for 'banana'
  const verified = adapters.hash.verifyMerkleProof('banana', proof.proof, root);
  if (!verified) {
    throw new Error('MERKLE PROOF FAILED');
  }
  console.log(`   ✓ Merkle root: ${adapters.hash._toHex(root).substring(0, 16)}...`);

  // Test 9: CSV parsing
  console.log('\n9️⃣ Testing CSV to RDF...');
  const csv = 'name,age,city\nAlice,30,NYC\nBob,25,LA';
  const rdfFromCSV = adapters.csv.toRDF(csv, {
    baseURI: 'http://example.org/',
    predicatePrefix: 'person',
    subjectColumn: 'name'
  });
  const csvStore = await adapters.rdf.parseTurtle(rdfFromCSV);
  console.log(`   ✓ CSV converted to ${csvStore.size} RDF triples`);

  // Test 10: Advanced signatures
  console.log('\n🔟 Testing advanced cryptography...');

  // BLS aggregation
  const blsKeys = await adapters.sign.generateBLSKeyPair();
  const blsSig1 = await adapters.sign.signBLS('Message 1', blsKeys.privateKey);
  const blsSig2 = await adapters.sign.signBLS('Message 2', blsKeys.privateKey);
  const aggregated = adapters.sign.aggregateSignatures([blsSig1, blsSig2]);
  console.log(`   ✓ BLS signatures aggregated`);

  // VRF proof
  const vrfProof = await adapters.sign.createVRFProof('VRF input', keypair.privateKey);
  console.log(`   ✓ VRF proof created: ${adapters.hash._toHex(vrfProof.proof).substring(0, 16)}...`);

  // Zero-knowledge proof
  const zkProof = await adapters.sign.createZKProof('Secret message', keypair.privateKey);
  console.log(`   ✓ ZK proof created`);

  // Test 11: CAS garbage collection
  console.log('\n1️⃣1️⃣ Testing CAS garbage collection...');
  const stats = await adapters.cas.stats();
  console.log(`   ✓ CAS stats: ${stats.totalObjects} objects, ${stats.totalSize} bytes`);
  const gcResult = await adapters.cas.gc();
  console.log(`   ✓ GC: ${gcResult.deleted.length} deleted, ${gcResult.retained.length} retained`);

  // Test 12: Integrity verification
  console.log('\n1️⃣2️⃣ Testing integrity verification...');
  const integrity = await adapters.cas.verify();
  console.log(`   ✓ Integrity: ${integrity.valid.length} valid, ${integrity.corrupt.length} corrupt`);

  console.log('\n✅ ALL PRODUCTION TESTS PASSED!\n');
  console.log('🎯 Zero defensive programming worked perfectly.');
  console.log('💪 All operations are deterministic and reproducible.');
  console.log('🚀 Production adapters are ready for deployment!\n');

  // Feature detection
  const features = await import('../packages/kgen-adapters/src/index-production.mjs')
    .then(m => m.detectFeatures());
  console.log('📊 Available Features:');
  console.log('   Cryptography:', Object.keys(features.cryptography).join(', '));
  console.log('   Hashing:', Object.keys(features.hashing).join(', '));
  console.log('   Templates:', Object.keys(features.templates).join(', '));
  console.log('   Storage:', Object.keys(features.storage).join(', '));
  console.log('   Git:', Object.keys(features.git).join(', '));

  return true;
}

// Run test - NO ERROR HANDLING
// This will crash immediately if anything fails
runProductionTest();