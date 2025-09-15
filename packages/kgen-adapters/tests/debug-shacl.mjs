import { Parser, Store } from 'n3';
import SHACLValidator from 'rdf-validate-shacl';
import rdf from 'rdf-ext';

const parser = new Parser();

const dataText = `
  @prefix ex: <http://example.org/> .
  ex:Alice a ex:Person ;
    ex:name "Alice" ;
    ex:age 30 .
`;

const shapesText = `
  @prefix sh: <http://www.w3.org/ns/shacl#> .
  @prefix ex: <http://example.org/> .
  @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

  ex:PersonShape a sh:NodeShape ;
    sh:targetClass ex:Person ;
    sh:property [
      sh:path ex:name ;
      sh:datatype xsd:string ;
      sh:minCount 1 ;
    ] .
`;

// Parse to N3 stores
const dataQuads = parser.parse(dataText);
const dataStore = new Store(dataQuads);

const shapesQuads = parser.parse(shapesText);
const shapesStore = new Store(shapesQuads);

console.log('Data store size:', dataStore.size);
console.log('Shapes store size:', shapesStore.size);

// Try direct N3 store
try {
  console.log('\nTrying with N3 store directly...');
  const validator1 = new SHACLValidator(shapesStore);
  const report1 = await validator1.validate(dataStore);
  console.log('Success with N3!', report1.conforms);
} catch (e) {
  console.log('Failed with N3:', e.message);
}

// Try with rdf-ext dataset
try {
  console.log('\nTrying with rdf-ext dataset...');
  const dataDataset = rdf.dataset([...dataStore]);
  const shapesDataset = rdf.dataset([...shapesStore]);
  const validator2 = new SHACLValidator(shapesDataset, { factory: rdf });
  const report2 = await validator2.validate(dataDataset);
  console.log('Success with rdf-ext!', report2.conforms);
} catch (e) {
  console.log('Failed with rdf-ext:', e.message);
}