import rdfCanonize from 'rdf-canonize';

const nquads = '<http://ex.org/a> <http://ex.org/b> <http://ex.org/c> .';

console.log('Input:', nquads);

// Try with inputFormat
try {
  const result = await rdfCanonize.canonize(nquads, {
    algorithm: 'URDNA2015',
    inputFormat: 'application/n-quads'
  });
  console.log('Success:', result);
} catch (e) {
  console.log('Error with inputFormat:', e.message);
}

// Try without format
try {
  const result = await rdfCanonize.canonize(nquads, {
    algorithm: 'URDNA2015'
  });
  console.log('Success without format:', result);
} catch (e) {
  console.log('Error without format:', e.message);
}