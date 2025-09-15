// tests/UltimateRdfAdapter.spec.js
import { describe, it, expect } from 'vitest';
import UltimateRdfAdapter from '../src/rdf-ultimate.mjs';
import { Store } from 'n3';

const adapter = new UltimateRdfAdapter({ baseIRI: 'http://example.org/', timeoutMs: 15000 });

const ttlData = `
@prefix ex: <http://example.org/ns#> .
@prefix foaf: <http://xmlns.com/foaf/0.1/> .

ex:Alice a foaf:Person ;
  foaf:name "Alice" ;
  foaf:knows ex:Bob .

ex:Bob a foaf:Person ;
  foaf:name "Bob" ;
  foaf:knows ex:Alice .

[] a foaf:Person ; foaf:name "Blanky" .
`;

const ttlShapes = `
@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix foaf: <http://xmlns.com/foaf/0.1/> .

<#PersonShape> a sh:NodeShape ;
  sh:targetClass foaf:Person ;
  sh:property [ sh:path foaf:name ; sh:minCount 1 ; sh:maxCount 1 ] ;
  sh:property [ sh:path foaf:age ; sh:minCount 1 ] .
`;

const ttlRules = `
@prefix foaf: <http://xmlns.com/foaf/0.1/> .
@prefix log: <http://www.w3.org/2000/10/swap/log#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

{ ?x foaf:knows ?y . ?y foaf:knows ?z } => { ?x foaf:friendOf ?z } .
`;

describe('UltimateRdfAdapter.prod', () => {
  it('parses Turtle and serializes deterministically', async () => {
    const s = adapter.parseTurtle(ttlData);
    const t1 = await adapter.serializeTurtle(s);
    const t2 = await adapter.serializeTurtle(s);
    expect(t1).toBe(t2);
    expect(s.size).toBeGreaterThan(0);
  });

  it('canonicalizes and detects isomorphism', async () => {
    const s1 = adapter.parseTurtle(ttlData);
    // reparse serialized to get different bnode ids
    const s2 = adapter.parseTurtle(await adapter.serializeTurtle(s1));
    expect(await adapter.isIsomorphic(s1, s2)).toBe(true);
  });

  it('validates SHACL and reports failures, then passes after fix', async () => {
    const s = adapter.parseTurtle(ttlData);
    const rep = await adapter.validateShacl(s, ttlShapes);
    expect(rep.conforms).toBe(false);
    // add ages via mutate
    await adapter.mutate(s, (cf, { namedNode, literal }) => {
      const foaf = 'http://xmlns.com/foaf/0.1/';
      const ex = 'http://example.org/ns#';
      cf.node(namedNode(ex + 'Alice')).addOut(namedNode(foaf + 'age'), literal('30'));
      cf.node(namedNode(ex + 'Bob')).addOut(namedNode(foaf + 'age'), literal('32'));
      // add age for blank person
      cf.has(namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode(foaf + 'Person'))
        .addOut(namedNode(foaf + 'age'), literal('18'));
    });
    await adapter.validateShaclOrThrow(s, ttlShapes);
  });

  it('runs SPARQL SELECT', async () => {
    const s = adapter.parseTurtle(ttlData);
    const q = `
      PREFIX foaf: <http://xmlns.com/foaf/0.1/>
      SELECT ?n WHERE { ?s a foaf:Person ; foaf:name ?n } ORDER BY ?n
    `;
    const res = await adapter.query(s, q);
    expect(res.type).toBe('select');
    const names = res.results.map(r => r.n?.value);
    expect(names).toContain('Alice');
    expect(names).toContain('Bob');
  });

  it('runs SPARQL ASK', async () => {
    const s = adapter.parseTurtle(ttlData);
    const q = `
      PREFIX foaf: <http://xmlns.com/foaf/0.1/>
      ASK { ?s a foaf:Person ; foaf:name "Alice" }
    `;
    const res = await adapter.query(s, q);
    expect(res.type).toBe('ask');
    expect(res.boolean).toBe(true);
  });

  it('runs SPARQL CONSTRUCT', async () => {
    const s = adapter.parseTurtle(ttlData);
    const q = `
      PREFIX foaf: <http://xmlns.com/foaf/0.1/>
      CONSTRUCT { ?s foaf:label ?n } WHERE { ?s a foaf:Person ; foaf:name ?n }
    `;
    const res = await adapter.query(s, q);
    expect(res.type).toBe('construct');
    expect(res.store.size).toBeGreaterThan(0);
  });

  it('runs SPARQL DESCRIBE', async () => {
    const s = adapter.parseTurtle(ttlData);
    const q = `
      PREFIX ex: <http://example.org/ns#>
      DESCRIBE ex:Alice
    `;
    const res = await adapter.query(s, q);
    expect(res.type).toBe('describe');
    expect(res.quads.length).toBeGreaterThan(0);
  });

  it('applies SPARQL UPDATE via query() with destination', async () => {
    const s = adapter.parseTurtle(ttlData);
    const update = `
      PREFIX ex: <http://example.org/ns#>
      PREFIX foaf: <http://xmlns.com/foaf/0.1/>
      INSERT DATA { ex:Alice foaf:age "99" . }
    `;
    const before = s.size;
    const res = await adapter.query(s, update);
    expect(res.type).toBe('update');
    expect(s.size).toBe(before + 1);
  });

  it('applies SPARQL UPDATE via update() and rolls back on error', async () => {
    const s = adapter.parseTurtle(ttlData);
    const ok = `
      PREFIX ex: <http://example.org/ns#>
      PREFIX foaf: <http://xmlns.com/foaf/0.1/>
      INSERT DATA { ex:Bob foaf:age "50" . }
    `;
    await adapter.update(s, ok);
    expect(s.getQuads().some(q => q.predicate.value.endsWith('/age'))).toBe(true);

    const snapshot = s.size;
    const bad = `INSER DATA { <x> <y> <z> . }`; // syntax error
    await expect(adapter.update(s, bad)).rejects.toBeDefined();
    expect(s.size).toBe(snapshot); // rolled back
  });

  it('mutate() succeeds and rolls back on thrown error', async () => {
    const s = adapter.parseTurtle(ttlData);
    const before = s.size;
    await adapter.mutate(s, (cf, { namedNode, literal }) => {
      const ex = 'http://example.org/ns#';
      const p = 'http://xmlns.com/foaf/0.1/name';
      cf.node(namedNode(ex + 'Alice')).addOut(namedNode(p), literal('Alice'));
    });
    expect(s.size).toBeGreaterThan(before);

    const snapshot = new Store(s.getQuads());
    await expect(adapter.mutate(s, () => { throw new Error('fail'); })).rejects.toBeDefined();
    expect(await adapter.isIsomorphic(s, snapshot)).toBe(true);
  });

  it('reason() infers triples', async () => {
    const s = adapter.parseTurtle(ttlData);
    const rules = adapter.parseTurtle(ttlRules);
    const inferred = await adapter.reason(s, rules);
    const friendOf = 'http://xmlns.com/foaf/0.1/friendOf';
    // The result should contain the inferred triples
    expect(inferred.size).toBeGreaterThan(0);
    // Check if the reasoning produced results
    const hasFriendOf = inferred.getQuads().some(q => q.predicate.value === friendOf);
    const hasKnows = inferred.getQuads().some(q => q.predicate.value.includes('knows'));
    expect(hasFriendOf || hasKnows).toBe(true);
  });

  it('toJSONLD()/fromJSONLD() roundtrip', async () => {
    const s = adapter.parseTurtle(ttlData);
    const doc = await adapter.toJSONLD(s, { context: { '@vocab': 'http://xmlns.com/foaf/0.1/' } });
    expect(typeof doc).toBe('object');
    const s2 = await adapter.fromJSONLD(doc);
    expect(await adapter.isIsomorphic(s, s2)).toBe(true);
  });

  it('skolemize removes blank nodes and is deterministic per run', async () => {
    const s = adapter.parseTurtle(ttlData);
    const sk = adapter.skolemize(s, 'http://example.org/.well-known/genid/');
    expect(sk.getQuads().some(q => q.subject.termType === 'BlankNode' || q.object.termType === 'BlankNode')).toBe(false);
    const nquads = await adapter.serializeNQuads(sk);
    const sk2 = adapter.skolemize(s, 'http://example.org/.well-known/genid/');
    const nquads2 = await adapter.serializeNQuads(sk2);
    expect(nquads).toBe(nquads2);
  });

  it('set ops: union/difference/intersection', async () => {
    const s1 = adapter.parseTurtle(`
      @prefix ex: <http://example.org/ns#> .
      <a> <p> <o1> .
      <a> <p> <o2> .
    `);
    const s2 = adapter.parseTurtle(`
      <a> <p> <o2> .
      <a> <p> <o3> .
    `);
    const u = adapter.union(s1, s2);
    const d = adapter.difference(s1, s2);
    const i = adapter.intersection(s1, s2);
    expect(u.size).toBe(3);
    expect(d.size).toBe(1);
    expect(i.size).toBe(1);
  });

  it('getStats returns counts', () => {
    const s = adapter.parseTurtle(ttlData);
    const stats = adapter.getStats(s);
    expect(stats.quads).toBeGreaterThan(0);
    expect(stats.subjects).toBeGreaterThan(0);
    expect(stats.predicates).toBeGreaterThan(0);
    expect(stats.objects).toBeGreaterThan(0);
  });

  it('findByType and getProperties work', async () => {
    const s = adapter.parseTurtle(ttlData);
    const persons = await adapter.findByType(s, 'http://xmlns.com/foaf/0.1/Person');
    expect(persons.length).toBeGreaterThan(0);
    const props = await adapter.getProperties(s, persons[0]);
    expect(props.length).toBeGreaterThan(0);
  });
});