import { QueryEngine } from '@comunica/query-sparql';
import { Parser, Store } from 'n3';

const engine = new QueryEngine();
const parser = new Parser();

const turtle = `
  @prefix ex: <http://example.org/> .
  ex:Alice ex:name "Alice" ;
           ex:age 30 .
`;

const quads = parser.parse(turtle);
const store = new Store(quads);

const query = `
  PREFIX ex: <http://example.org/>
  SELECT ?name ?age
  WHERE {
    ex:Alice ex:name ?name ;
             ex:age ?age .
  }
`;

const bindingsStream = await engine.queryBindings(query, { sources: [store] });
const bindings = await bindingsStream.toArray();

console.log('Raw bindings:', bindings);
console.log('\nFirst binding:', bindings[0]);

if (bindings[0]) {
  console.log('\nBinding keys:', [...bindings[0].keys()]);
  console.log('Name term:', bindings[0].get('name'));
  console.log('Age term:', bindings[0].get('age'));

  const nameTerm = bindings[0].get('name');
  console.log('\nName term properties:');
  console.log('  value:', nameTerm.value);
  console.log('  termType:', nameTerm.termType);
  console.log('  datatype:', nameTerm.datatype);
}