import matter from 'gray-matter';
import nunjucks from 'nunjucks';
import N3 from 'n3';
import { QueryEngine } from '@comunica/query-sparql';
import SHACLValidator from 'rdf-validate-shacl';

const { Parser, Store, DataFactory } = N3;
const { namedNode, literal, defaultGraph, quad } = DataFactory;

// ---------- Frontmatter ----------
function parseFrontmatter(templateMd) {
  const { data: frontmatter, content: body } = matter(templateMd);
  return { frontmatter, body };
}

// ---------- Store ----------
function buildStore(ttls, baseIRI = 'http://example.org/') {
  const store = new Store();
  const parser = new Parser({ baseIRI });

  for (const ttl of ttls) {
    const quads = parser.parse(ttl);
    store.addQuads(quads);
  }

  return store;
}

// ---------- SHACL ----------
async function validateShacl(dataStore, shapesTtl) {
  const shapesStore = buildStore([shapesTtl]);
  const validator = new SHACLValidator(shapesStore);
  const report = validator.validate(dataStore);
  return report;
}

// ---------- SPARQL ----------
async function runSelect(store, sparql) {
  const queryEngine = new QueryEngine();

  const bindingsStream = await queryEngine.queryBindings(sparql, {
    sources: [store],
    baseIRI: 'http://example.org/'
  });

  const bindings = await bindingsStream.toArray();
  const rows = [];

  for (const binding of bindings) {
    const row = {};
    for (const [key, value] of binding) {
      row[key.value] = extractValue(value);
    }
    rows.push(row);
  }

  return rows;
}

function extractValue(t) {
  if (t.termType === 'Literal') {
    const v = t.value;
    if (t.datatype?.value === 'http://www.w3.org/2001/XMLSchema#integer' ||
        t.datatype?.value === 'http://www.w3.org/2001/XMLSchema#decimal') {
      return parseFloat(v);
    }
    return v;
  }
  return t.value;
}

// ---------- Render ----------
export async function renderReport({ templateMd, dataTtls = [], shapesTtl, sparql, baseIRI = 'http://example.org/', queryName = 'default' }) {
  const { frontmatter, body } = parseFrontmatter(templateMd);

  const dataStore = buildStore(dataTtls, baseIRI);
  const rep = await validateShacl(dataStore, shapesTtl);
  if (!rep.conforms) throw new Error('SHACL failed');

  const rows = await runSelect(dataStore, sparql);

  const env = new nunjucks.Environment(null, { autoescape: false, throwOnUndefined: true });
  return env.renderString(body, {
    ...frontmatter,
    queries: { [queryName]: rows, default: rows }  // Provide both named and default
  });
}