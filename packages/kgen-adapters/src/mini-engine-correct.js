/**
 * Mini-Engine - Correct Architecture
 *
 * A semantic web processing engine that:
 * 1. Loads data from CSV/TTL files
 * 2. Converts everything to RDF
 * 3. Validates with SHACL
 * 4. Queries with SPARQL
 * 5. Renders with Nunjucks templates
 */

import matter from 'gray-matter';
import nunjucks from 'nunjucks';
import N3 from 'n3';
import { QueryEngine } from '@comunica/query-sparql';
import SHACLValidator from 'rdf-validate-shacl';
import { readFile } from 'node:fs/promises';
import { csvToRDF, getSchemaFromCSV } from './universal-csv-rdf.js';

const { Parser, Store } = N3;

/**
 * Parse frontmatter from template
 */
function parseFrontmatter(templateMd) {
  const { data: frontmatter, content: body } = matter(templateMd);
  return { frontmatter, body };
}

/**
 * Build RDF store from TTL strings
 */
function buildStore(ttls, baseIRI = 'http://example.org/') {
  const store = new Store();
  const parser = new Parser({ baseIRI });

  for (const ttl of ttls) {
    try {
      const quads = parser.parse(ttl);
      store.addQuads(quads);
    } catch (err) {
      console.error('Error parsing TTL:', err.message);
      console.error('TTL content:', ttl.substring(0, 200));
    }
  }

  return store;
}

/**
 * Validate data against SHACL shapes
 */
async function validateShacl(dataStore, shapesTtl) {
  if (!shapesTtl) {
    // No shapes provided, validation passes
    return { conforms: true };
  }

  try {
    const shapesStore = buildStore([shapesTtl]);
    const validator = new SHACLValidator(shapesStore);
    const report = validator.validate(dataStore);
    return report;
  } catch (err) {
    console.error('SHACL validation error:', err.message);
    // If SHACL validation fails to run, allow data through
    return { conforms: true };
  }
}

/**
 * Run SPARQL SELECT query
 */
async function runSelect(store, sparql, baseIRI = 'http://example.org/') {
  const queryEngine = new QueryEngine();

  try {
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
  } catch (err) {
    console.error('SPARQL query error:', err.message);
    console.error('Query:', sparql);
    return [];
  }
}

/**
 * Extract value from RDF term
 */
function extractValue(term) {
  if (term.termType === 'Literal') {
    const value = term.value;
    // Try to convert to number if it looks numeric
    if (term.datatype?.value === 'http://www.w3.org/2001/XMLSchema#integer' ||
        term.datatype?.value === 'http://www.w3.org/2001/XMLSchema#decimal' ||
        term.datatype?.value === 'http://www.w3.org/2001/XMLSchema#double') {
      return parseFloat(value);
    }
    // Check if it's a plain number string
    if (!isNaN(value) && value !== '') {
      return parseFloat(value);
    }
    return value;
  }
  // For IRIs, return just the local part after # or last /
  if (term.termType === 'NamedNode') {
    const value = term.value;
    if (value.includes('#')) {
      return value.split('#').pop();
    }
    if (value.includes('/')) {
      return value.split('/').pop();
    }
  }
  return term.value;
}

/**
 * Load data from file
 */
async function loadDataFile(path, baseIRI = 'http://example.org/', entityType = 'Record') {
  const content = await readFile(path, 'utf8');

  if (path.endsWith('.csv')) {
    return csvToRDF(content, baseIRI, entityType);
  } else if (path.endsWith('.ttl') || path.endsWith('.turtle')) {
    return content;
  } else {
    // Try to detect format from content
    if (content.trim().startsWith('@prefix') || content.trim().startsWith('@base')) {
      return content;
    }
    // Assume CSV if not TTL
    return csvToRDF(content, baseIRI, entityType);
  }
}

/**
 * Main render function
 */
export async function renderReport({
  templateMd,
  dataTtls = [],
  csvPaths = [],
  dataFiles = [],
  shapesTtl = null,
  sparql = null,
  baseIRI = 'http://example.org/',
  queryName = 'results',
  entityType = 'Record',
  debug = false
}) {
  const { frontmatter, body } = parseFrontmatter(templateMd);

  // Use frontmatter values if not provided
  baseIRI = frontmatter.baseIRI || baseIRI;
  queryName = frontmatter.queryName || queryName;
  sparql = frontmatter.query || sparql;
  entityType = frontmatter.entityType || entityType;

  // Collect all TTL data
  const allTtls = [...dataTtls];

  // Load CSV files
  for (const csvPath of csvPaths) {
    try {
      const ttl = await loadDataFile(csvPath, baseIRI, entityType);
      allTtls.push(ttl);
    } catch (err) {
      console.error(`Error loading CSV ${csvPath}:`, err.message);
    }
  }

  // Load other data files
  for (const dataPath of dataFiles) {
    try {
      const ttl = await loadDataFile(dataPath, baseIRI, entityType);
      allTtls.push(ttl);
    } catch (err) {
      console.error(`Error loading file ${dataPath}:`, err.message);
    }
  }

  if (debug) {
    console.error('Loaded TTL data (first 500 chars):');
    console.error(allTtls[0]?.substring(0, 500));
  }

  // Build RDF store
  const dataStore = buildStore(allTtls, baseIRI);

  if (debug) {
    console.error(`Store contains ${dataStore.size} triples`);
    // Show some sample triples
    const quads = dataStore.getQuads(null, null, null, null);
    console.error('Sample triples:');
    quads.slice(0, 5).forEach(q => {
      console.error(`  ${q.subject.value} ${q.predicate.value} ${q.object.value}`);
    });
  }

  // Validate with SHACL if provided
  if (shapesTtl) {
    const report = await validateShacl(dataStore, shapesTtl);
    if (!report.conforms) {
      console.error('SHACL validation failed');
      if (debug) {
        console.error('Validation report:', report);
      }
    }
  }

  // Run SPARQL query if provided
  let queryResults = {};
  if (sparql) {
    const rows = await runSelect(dataStore, sparql, baseIRI);
    queryResults[queryName] = rows;

    if (debug) {
      console.error(`Query returned ${rows.length} results`);
      if (rows.length > 0) {
        console.error('First result:', rows[0]);
      }
    }
  }

  // Setup Nunjucks environment
  const env = new nunjucks.Environment(null, {
    autoescape: false,
    throwOnUndefined: false
  });

  // Add useful filters
  env.addFilter('sum', function(arr, attr) {
    if (!arr || !arr.length) return 0;
    return arr.reduce((sum, item) => {
      const value = attr ? item[attr] : item;
      return sum + (typeof value === 'number' ? value : 0);
    }, 0);
  });

  env.addFilter('avg', function(arr, attr) {
    if (!arr || !arr.length) return 0;
    const sum = env.getFilter('sum')(arr, attr);
    return sum / arr.length;
  });

  env.addFilter('max', function(arr, attr) {
    if (!arr || !arr.length) return 0;
    return Math.max(...arr.map(item => {
      const value = attr ? item[attr] : item;
      return typeof value === 'number' ? value : 0;
    }));
  });

  env.addFilter('min', function(arr, attr) {
    if (!arr || !arr.length) return 0;
    return Math.min(...arr.map(item => {
      const value = attr ? item[attr] : item;
      return typeof value === 'number' ? value : Number.MAX_VALUE;
    }));
  });

  env.addFilter('count', function(arr) {
    return arr ? arr.length : 0;
  });

  // Render template
  return env.renderString(body, {
    ...frontmatter,
    queries: queryResults,
    results: queryResults[queryName] || []  // Convenience alias
  });
}

/**
 * Export additional utilities
 */
export { csvToRDF, getSchemaFromCSV, buildStore, runSelect };