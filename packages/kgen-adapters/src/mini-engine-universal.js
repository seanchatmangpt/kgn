import matter from 'gray-matter';
import nunjucks from 'nunjucks';
import N3 from 'n3';
import { QueryEngine } from '@comunica/query-sparql';
import SHACLValidator from 'rdf-validate-shacl';
import { readFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import { moviesCsvToRDF } from './movies-csv-to-rdf.js';
import { csvToRDF } from './csv-to-rdf.js';
import { universalCsvToRDF } from './universal-csv-to-rdf.js';

const { Parser, Store, DataFactory } = N3;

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
async function runSelect(store, sparql, baseIRI = 'http://example.org/') {
  const queryEngine = new QueryEngine();

  const bindingsStream = await queryEngine.queryBindings(sparql, {
    sources: [store],
    baseIRI: baseIRI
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

// ---------- Data Loading ----------
async function loadData(paths, type = 'auto', baseURI = 'http://example.org/') {
  const ttls = [];

  for (const path of paths) {
    const content = await readFile(path, 'utf8');

    // Auto-detect type based on extension or content
    let detectedType = type;
    if (type === 'auto') {
      if (path.endsWith('.csv')) {
        // Check CSV content to determine specific type
        if (content.includes('title,director')) {
          detectedType = 'movies-csv';
        } else if (content.includes('date,entity,account')) {
          detectedType = 'financial-csv';
        } else {
          detectedType = 'csv';
        }
      } else if (path.endsWith('.ttl') || path.endsWith('.turtle')) {
        detectedType = 'ttl';
      } else {
        detectedType = 'ttl';
      }
    }

    // Convert based on type
    switch(detectedType) {
      case 'movies-csv':
        ttls.push(moviesCsvToRDF(content, baseURI));
        break;
      case 'financial-csv':
        ttls.push(csvToRDF(content, baseURI));
        break;
      case 'csv':
        // Use universal converter for other CSV types
        ttls.push(universalCsvToRDF(content, baseURI));
        break;
      case 'ttl':
      default:
        ttls.push(content);
        break;
    }
  }

  return ttls;
}

// ---------- Render ----------
export async function renderReport({
  templateMd,
  dataTtls = [],
  csvPaths = [],
  dataFiles = [],
  shapesTtl,
  sparql,
  baseIRI = 'http://example.org/',
  queryName = 'financials'
}) {
  const { frontmatter, body } = parseFrontmatter(templateMd);

  // Load data from various sources
  let allTtls = [...dataTtls];

  if (csvPaths && csvPaths.length > 0) {
    const csvTtls = await loadData(csvPaths, 'csv', baseIRI);
    allTtls = [...allTtls, ...csvTtls];
  }

  if (dataFiles && dataFiles.length > 0) {
    const fileTtls = await loadData(dataFiles, 'auto', baseIRI);
    allTtls = [...allTtls, ...fileTtls];
  }

  const dataStore = buildStore(allTtls, baseIRI);
  const rep = await validateShacl(dataStore, shapesTtl);
  if (!rep.conforms) throw new Error('SHACL failed');

  const rows = await runSelect(dataStore, sparql, baseIRI);

  const env = new nunjucks.Environment(null, { autoescape: false, throwOnUndefined: false });

  // Add sum filter
  env.addFilter('sum', function(arr, attr) {
    if (!arr || !arr.length) return 0;
    return arr.reduce((sum, item) => sum + (attr ? item[attr] : item), 0);
  });

  return env.renderString(body, {
    ...frontmatter,
    queries: { [queryName]: rows, default: rows }
  });
}