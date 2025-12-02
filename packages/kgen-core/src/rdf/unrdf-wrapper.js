/**
 * KGEN RDF Wrapper - Single source of truth for all RDF operations
 * Uses unrdf package exclusively
 */

// Import from unrdf main entry point (exports knowledge-engine functions)
import {
  // Parsing & Serialization
  parseTurtle,
  parseJsonLd,
  toTurtle,
  toJsonLd,
  toNQuads,

  // SPARQL Queries (only generic query is exported)
  query,

  // SHACL Validation
  validateShacl,
  validateShaclMultiple,
  formatValidationReport,
  hasValidationErrors,
  getValidationErrors,
  getValidationWarnings,

  // Canonicalization
  canonicalize,
  isIsomorphic,
  getCanonicalHash,

  // Reasoning
  reason,
  reasonMultiple,
  extractInferred,

  // RDF Engine (unified interface)
  RdfEngine,

  // Store Context (for async-safe context management)
  initStore,
  createStoreContext,
  setStoreContext,
  useStoreContext
} from 'unrdf';

// Re-export all imported functions
export {
  parseTurtle,
  parseJsonLd,
  toTurtle,
  toJsonLd,
  toNQuads,
  query,
  validateShacl,
  validateShaclMultiple,
  formatValidationReport,
  hasValidationErrors,
  getValidationErrors,
  getValidationWarnings,
  canonicalize,
  isIsomorphic,
  getCanonicalHash,
  reason,
  reasonMultiple,
  extractInferred,
  RdfEngine,
  initStore,
  createStoreContext,
  setStoreContext,
  useStoreContext
};

/**
 * SPARQL SELECT wrapper
 * @param {Store} store - N3 Store
 * @param {string} sparql - SPARQL query string
 * @param {Object} options - Query options
 * @returns {Promise<Array>} Query results
 */
export async function select(store, sparql, options = {}) {
  return query(store, sparql, options);
}

/**
 * SPARQL ASK wrapper
 * @param {Store} store - N3 Store
 * @param {string} sparql - SPARQL ASK query
 * @param {Object} options - Query options
 * @returns {Promise<boolean>} Whether query matches
 */
export async function ask(store, sparql, options = {}) {
  const result = await query(store, sparql, options);
  return result.boolean || false;
}

/**
 * SPARQL CONSTRUCT wrapper
 * @param {Store} store - N3 Store
 * @param {string} sparql - SPARQL CONSTRUCT query
 * @param {Object} options - Query options
 * @returns {Promise<Store>} Constructed graph
 */
export async function construct(store, sparql, options = {}) {
  return query(store, sparql, options);
}

/**
 * SPARQL DESCRIBE wrapper
 * @param {Store} store - N3 Store
 * @param {string} sparql - SPARQL DESCRIBE query
 * @param {Object} options - Query options
 * @returns {Promise<Store>} Described graph
 */
export async function describe(store, sparql, options = {}) {
  return query(store, sparql, options);
}

/**
 * SPARQL UPDATE wrapper
 * @param {Store} store - N3 Store
 * @param {string} sparql - SPARQL UPDATE operation
 * @param {Object} options - Query options
 * @returns {Promise<void>}
 */
export async function update(store, sparql, options = {}) {
  return query(store, sparql, { ...options, update: true });
}

/**
 * Helper: Create RDF Engine instance with KGEN defaults
 */
export function createKgenRdfEngine(options = {}) {
  return new RdfEngine({
    baseIRI: options.baseIRI || 'http://kgen.example.org/',
    ...options
  });
}

/**
 * Helper: Transform N3 Store to Template Context
 * This is the critical missing piece in KGEN's artifact generation
 *
 * @param {Store} store - N3 Store containing RDF data
 * @param {Object} options - Transformation options
 * @returns {Object} Template context with entities, allEntities, domainModel
 */
export function storeToContext(store, options = {}) {
  const domainModel = {};
  const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';

  // Build domain model from quads
  store.getQuads(null, null, null).forEach(quad => {
    const subject = quad.subject.value;
    const predicate = quad.predicate.value;
    const object = quad.object ? quad.object.value : null;

    if (!domainModel[subject]) {
      domainModel[subject] = { _uri: subject };
    }

    // Extract predicate name from URI
    const predicateName = predicate.split(/[#/]/).pop();

    // Handle multiple values
    if (domainModel[subject][predicateName]) {
      if (!Array.isArray(domainModel[subject][predicateName])) {
        domainModel[subject][predicateName] = [domainModel[subject][predicateName]];
      }
      domainModel[subject][predicateName].push(object);
    } else {
      domainModel[subject][predicateName] = object;
    }
  });

  // Organize entities by type
  const entitiesByType = {};
  const allEntities = [];

  store.getQuads(null, RDF_TYPE, null).forEach(quad => {
    const entity = quad.subject.value;
    const type = quad.object.value;
    const typeName = type.split(/[#/]/).pop();

    if (!entitiesByType[typeName]) {
      entitiesByType[typeName] = [];
    }

    const entityData = domainModel[entity];
    entitiesByType[typeName].push(entityData);
    allEntities.push(entityData);
  });

  return {
    entities: entitiesByType,
    allEntities: allEntities,
    domainModel: domainModel,
    tripleCount: store.size
  };
}
