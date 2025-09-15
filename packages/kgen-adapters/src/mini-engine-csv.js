// Enhanced mini-engine with CSV support
import nunjucks from 'nunjucks';
import matter from 'gray-matter';
import { Parser, Store } from 'n3';
import { QueryEngine } from '@comunica/query-sparql';
import rdf from '@zazuko/env-node';
import SHACLValidator from 'rdf-validate-shacl';
import { loadCSVtoRDF } from './csv-to-rdf.js';

// ---------- Front matter ----------
export function parseFrontmatter(md) {
  const fm = matter(md, { language: 'yaml' });
  if (!fm.data || typeof fm.content !== 'string') throw new Error('front matter required');
  return { frontmatter: fm.data, body: fm.content };
}

// ---------- RDF store helpers ----------
const parseTurtle = (ttl, baseIRI = 'http://example.org/') =>
  new Store(new Parser({ baseIRI }).parse(ttl));

export function buildStore(ttls, baseIRI) {
  const store = new Store();
  for (const ttl of ttls) for (const q of parseTurtle(ttl, baseIRI)) store.addQuad(q);
  return store;
}

export async function validateShacl(dataStore, shapesTurtle) {
  const shapes = parseTurtle(shapesTurtle);
  const dataDs = rdf.dataset([...dataStore]);
  const shapesDs = rdf.dataset([...shapes]);
  const validator = new SHACLValidator(shapesDs, { factory: rdf });
  const report = await validator.validate(dataDs);
  return { conforms: report.conforms, results: report.results };
}

// ---------- SPARQL ----------
const qEngine = new QueryEngine();

export async function runSelect(store, sparql) {
  const stream = await qEngine.queryBindings(sparql.trim(), { sources: [store] });
  const rows = [];
  for await (const b of stream) {
    const row = {};
    for (const v of b.keys()) {
      const term = b.get(v);
      row[v.value] = term ? termToJs(term) : null;
    }
    rows.push(row);
  }
  rows.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return rows;
}

function termToJs(t) {
  if (t.termType === 'Literal') {
    const dt = t.datatype?.value || '';
    if (dt.endsWith('#boolean')) return t.value === 'true';
    if (dt.endsWith('#decimal') || dt.endsWith('#integer') || dt.endsWith('#double')) return Number(t.value);
    return t.value;
  }
  return t.value;
}

// ---------- CSV Support ----------
export async function loadCSVData(csvPaths, baseIRI = 'http://example.org/') {
  const ttls = [];
  for (const csvPath of csvPaths) {
    const ttl = await loadCSVtoRDF(csvPath, baseIRI);
    ttls.push(ttl);
  }
  return ttls;
}

// ---------- Render ----------
export async function renderReport({
  templateMd,
  dataTtls = [],
  csvPaths = [],
  shapesTtl,
  sparql,
  baseIRI = 'http://example.org/'
}) {
  const { frontmatter, body } = parseFrontmatter(templateMd);

  // Load CSV data if provided
  let allDataTtls = [...dataTtls];
  if (csvPaths.length > 0) {
    const csvTtls = await loadCSVData(csvPaths, baseIRI);
    allDataTtls = [...allDataTtls, ...csvTtls];
  }

  const dataStore = buildStore(allDataTtls, baseIRI);
  const rep = await validateShacl(dataStore, shapesTtl);
  if (!rep.conforms) throw new Error('SHACL failed');

  const rows = await runSelect(dataStore, sparql);

  const env = new nunjucks.Environment(null, { autoescape: false, throwOnUndefined: true });
  return env.renderString(body, {
    ...frontmatter,
    queries: { financials: rows }
  });
}