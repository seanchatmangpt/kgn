// Minimal, deterministic bridge: Front matter → RDF validate → SPARQL → Nunjucks render.
import nunjucks from 'nunjucks';
import YAML from 'yaml';
import { Parser, Store } from 'n3';
import { QueryEngine } from '@comunica/query-sparql';
import rdf from '@zazuko/env-node';
import SHACLValidator from 'rdf-validate-shacl';

// ---------- Front matter ----------
export function parseFrontmatter(md) {
  // More robust frontmatter parsing similar to gray-matter
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/;
  const match = md.match(frontmatterRegex);

  if (!match) {
    // Check if file starts with frontmatter but malformed
    if (md.trim().startsWith('---')) {
      throw new Error('Malformed frontmatter: missing closing ---');
    }
    throw new Error('Front matter required');
  }

  try {
    const frontmatter = YAML.parse(match[1]);
    const body = match[2];
    return { frontmatter, body };
  } catch (yamlError) {
    throw new Error(`Invalid YAML in frontmatter: ${yamlError.message}`);
  }
}

// ---------- RDF store helpers ----------
const pTurtle = (ttl, baseIRI = 'http://example.org/') => new Store(new Parser({ baseIRI }).parse(ttl));
export function buildStore(ttls, baseIRI) {
  const s = new Store();
  for (const t of ttls) for (const q of pTurtle(t, baseIRI)) s.addQuad(q);
  return s;
}

export async function validateShacl(dataStore, shapesTurtle) {
  const shapes = pTurtle(shapesTurtle);
  const data = rdf.dataset([...dataStore]);
  const shapesDs = rdf.dataset([...shapes]);
  const validator = new SHACLValidator(shapesDs, { factory: rdf });
  const report = await validator.validate(data);
  return { conforms: report.conforms, results: report.results };
}

// ---------- SPARQL ----------
const qEngine = new QueryEngine();
export async function runSelect(store, sparql) {
  const bindings = await qEngine.queryBindings(sparql.trim(), { sources: [store] });
  const out = [];
  for await (const b of bindings) {
    const row = {};
    for (const v of b.keys()) {
      const term = b.get(v);
      row[v.value] = term ? termToJs(term) : null;
    }
    out.push(row);
  }
  // deterministic order
  out.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return out;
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

// ---------- Render ----------
export async function renderReport({ templateMd, dataTtls = [], shapesTtl, sparql, baseIRI = 'http://example.org/' }) {
  const { frontmatter, body } = parseFrontmatter(templateMd);

  const dataStore = buildStore(dataTtls, baseIRI);
  const rep = await validateShacl(dataStore, shapesTtl);
  if (!rep.conforms) throw new Error('SHACL failed');

  const financials = await runSelect(dataStore, sparql);

  // Simplified context - just pass frontmatter and financials directly
  const env = new nunjucks.Environment(null, { autoescape: false, throwOnUndefined: true });
  const ctx = {
    ...frontmatter,
    queries: { financials }
  };
  return env.renderString(body, ctx);
}
