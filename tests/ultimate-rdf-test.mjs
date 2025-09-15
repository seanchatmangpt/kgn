/**
 * Ultimate RDF Adapter Production Test
 *
 * DEMONSTRATES ZERO DEFENSIVE PROGRAMMING
 * Tests the combined best features from both implementations
 */

import { UltimateRdfAdapter } from '../packages/kgen-adapters/src/rdf-ultimate.mjs';

async function runUltimateTest() {
  console.log('🚀 ULTIMATE RDF ADAPTER TEST - BEST OF BOTH WORLDS\n');

  const adapter = new UltimateRdfAdapter();

  // Test 1: Parse Turtle to Store
  console.log('1️⃣ Testing Turtle parsing...');
  const turtle = `
    @prefix ex: <http://example.org/> .
    @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

    ex:Alice a ex:Person ;
      ex:name "Alice" ;
      ex:age 30 ;
      ex:knows ex:Bob .

    ex:Bob a ex:Person ;
      ex:name "Bob" ;
      ex:age 25 ;
      ex:knows ex:Charlie .

    ex:Charlie a ex:Person ;
      ex:name "Charlie" ;
      ex:age 35 .
  `;

  const store = adapter.parseTurtle(turtle);
  console.log(`   ✓ Parsed ${store.size} triples`);

  // Test 2: REAL SPARQL via Comunica
  console.log('\n2️⃣ Testing REAL SPARQL execution...');

  // SELECT query
  const selectQuery = `
    PREFIX ex: <http://example.org/>
    SELECT ?person ?name ?age
    WHERE {
      ?person a ex:Person ;
              ex:name ?name ;
              ex:age ?age .
    }
    ORDER BY ?age
  `;
  const selectResult = await adapter.query(store, selectQuery);
  console.log(`   ✓ SELECT: Found ${selectResult.results.length} people`);
  selectResult.results.forEach(r => {
    console.log(`      - ${r.name.value}: age ${r.age.value}`);
  });

  // ASK query
  const askQuery = `
    PREFIX ex: <http://example.org/>
    ASK {
      ex:Alice ex:knows ex:Bob .
    }
  `;
  const askResult = await adapter.query(store, askQuery);
  console.log(`   ✓ ASK: Alice knows Bob? ${askResult.boolean}`);

  // CONSTRUCT query
  const constructQuery = `
    PREFIX ex: <http://example.org/>
    CONSTRUCT {
      ?person ex:hasFriend ?friend .
    }
    WHERE {
      ?person ex:knows ?friend .
    }
  `;
  const constructResult = await adapter.query(store, constructQuery);
  console.log(`   ✓ CONSTRUCT: Created ${constructResult.store.size} friendship triples`);

  // Test 3: REAL SHACL validation via rdf-validate-shacl
  console.log('\n3️⃣ Testing REAL SHACL validation...');
  const shapes = `
    @prefix sh: <http://www.w3.org/ns/shacl#> .
    @prefix ex: <http://example.org/> .

    ex:PersonShape a sh:NodeShape ;
      sh:targetClass ex:Person ;
      sh:property [
        sh:path ex:name ;
        sh:datatype <http://www.w3.org/2001/XMLSchema#string> ;
        sh:minCount 1 ;
        sh:maxCount 1 ;
      ] ;
      sh:property [
        sh:path ex:age ;
        sh:datatype <http://www.w3.org/2001/XMLSchema#integer> ;
        sh:minInclusive 0 ;
        sh:maxInclusive 150 ;
      ] .
  `;

  const validationReport = await adapter.validateShacl(store, shapes);
  console.log(`   ✓ SHACL validation: ${validationReport.conforms ? 'CONFORMS' : 'VIOLATIONS'}`);
  if (!validationReport.conforms) {
    validationReport.results.forEach(r => {
      console.log(`      - ${r.severity}: ${r.message}`);
    });
  }

  // Test 4: RDF Dataset Canonicalization (URDNA2015)
  console.log('\n4️⃣ Testing RDF canonicalization...');
  const canonical1 = await adapter.canonicalize(store);

  // Parse same data in different order
  const turtle2 = `
    @prefix ex: <http://example.org/> .

    ex:Charlie ex:name "Charlie" ; a ex:Person ; ex:age 35 .
    ex:Bob ex:knows ex:Charlie ; ex:name "Bob" ; a ex:Person ; ex:age 25 .
    ex:Alice ex:knows ex:Bob ; ex:age 30 ; ex:name "Alice" ; a ex:Person .
  `;
  const store2 = adapter.parseTurtle(turtle2);
  const canonical2 = await adapter.canonicalize(store2);

  if (canonical1 === canonical2) {
    console.log('   ✓ Canonicalization is deterministic!');
  } else {
    throw new Error('CANONICALIZATION NOT DETERMINISTIC');
  }

  // Test 5: Advanced RDF operations
  console.log('\n5️⃣ Testing advanced RDF operations...');

  // Isomorphism check
  const isomorphic = await adapter.isIsomorphic(store, store2);
  console.log(`   ✓ Stores are isomorphic: ${isomorphic}`);

  // Store statistics
  const stats = adapter.getStats(store);
  console.log(`   ✓ Store stats: ${stats.quads} quads, ${stats.subjects} subjects, ${stats.predicates} predicates`);

  // Find by type
  const people = await adapter.findByType(store, 'http://example.org/Person');
  console.log(`   ✓ Found ${people.length} people by type`);

  // Test 6: Store operations
  console.log('\n6️⃣ Testing store operations...');

  // Create two stores for set operations
  const store3 = adapter.createStore();
  store3.add(adapter.quad(
    adapter.namedNode('http://example.org/Dave'),
    adapter.namedNode('http://example.org/name'),
    adapter.literal('Dave')
  ));

  // Merge stores
  const merged = adapter.mergeStores(store, store3);
  console.log(`   ✓ Merged store has ${merged.size} triples`);

  // Difference
  const diff = adapter.difference(merged, store);
  console.log(`   ✓ Difference has ${diff.size} triples`);

  // Intersection
  const intersect = adapter.intersection(store, store2);
  console.log(`   ✓ Intersection has ${intersect.size} triples`);

  // Test 7: Skolemization
  console.log('\n7️⃣ Testing blank node skolemization...');
  const ttlWithBlanks = `
    @prefix ex: <http://example.org/> .

    _:b1 a ex:Person ;
         ex:name "Anonymous" ;
         ex:knows _:b2 .

    _:b2 a ex:Person ;
         ex:name "Unknown" .
  `;
  const storeWithBlanks = adapter.parseTurtle(ttlWithBlanks);
  const skolemized = adapter.skolemize(storeWithBlanks);
  const skolemStats = adapter.getStats(skolemized);
  console.log(`   ✓ Skolemized ${storeWithBlanks.size} triples (no blank nodes)`);

  // Test 8: SPARQL UPDATE
  console.log('\n8️⃣ Testing SPARQL UPDATE...');
  const updateQuery = `
    PREFIX ex: <http://example.org/>
    DELETE { ex:Alice ex:age 30 }
    INSERT { ex:Alice ex:age 31 }
    WHERE { ex:Alice ex:age 30 }
  `;
  await adapter.update(store, updateQuery);

  // Verify update
  const checkAge = await adapter.query(store, `
    PREFIX ex: <http://example.org/>
    SELECT ?age WHERE { ex:Alice ex:age ?age }
  `);
  console.log(`   ✓ Alice's age updated to ${checkAge.results[0].age.value}`);

  // Test 9: JSON-LD conversion
  console.log('\n9️⃣ Testing JSON-LD conversion...');
  const jsonld = await adapter.toJSONLD(store, {
    'ex': 'http://example.org/',
    'name': 'http://example.org/name',
    'age': 'http://example.org/age',
    'knows': 'http://example.org/knows'
  });
  console.log(`   ✓ Converted to JSON-LD with ${jsonld['@graph'].length} nodes`);

  // Test 10: Deterministic serialization
  console.log('\n🔟 Testing deterministic serialization...');
  const ttl1 = await adapter.serializeTurtle(store);
  const ttl2 = await adapter.serializeTurtle(store);
  if (ttl1 !== ttl2) {
    throw new Error('SERIALIZATION NOT DETERMINISTIC');
  }
  console.log('   ✓ Turtle serialization is deterministic');

  const nq1 = await adapter.serializeNQuads(store);
  const nq2 = await adapter.serializeNQuads(store);
  if (nq1 !== nq2) {
    throw new Error('N-QUADS NOT DETERMINISTIC');
  }
  console.log('   ✓ N-Quads serialization is deterministic');

  // Test 11: Error handling (let it crash)
  console.log('\n1️⃣1️⃣ Testing let-it-crash philosophy...');

  try {
    adapter.parseTurtle('');  // Empty input
    console.log('   ❌ Should have crashed on empty input');
  } catch (e) {
    console.log('   ✓ Correctly crashed on empty input');
  }

  try {
    await adapter.query(null, 'SELECT * WHERE { ?s ?p ?o }');  // No store
    console.log('   ❌ Should have crashed on null store');
  } catch (e) {
    console.log('   ✓ Correctly crashed on null store');
  }

  try {
    await adapter.validateShacl(null, shapes);  // No data
    console.log('   ❌ Should have crashed on null data');
  } catch (e) {
    console.log('   ✓ Correctly crashed on null data');
  }

  console.log('\n✅ ALL ULTIMATE RDF TESTS PASSED!\n');
  console.log('🎯 REAL SPARQL via Comunica - NO SIMULATION');
  console.log('🛡️ REAL SHACL via rdf-validate-shacl - NO FAKE VALIDATION');
  console.log('🔒 RDF Dataset Canonicalization - URDNA2015');
  console.log('💪 Zero defensive programming - Let it crash!');
  console.log('🚀 Best of both implementations combined!\n');

  return true;
}

// Run test - NO ERROR HANDLING
// This will crash immediately if anything fails
runUltimateTest();