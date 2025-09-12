/**
 * Graph Operations for kgen-core
 * 
 * Provides core RDF graph operations including hashing, diffing, and indexing.
 * Ported from unjucks RDF functionality.
 * 
 * PURE JAVASCRIPT - no TypeScript
 */

import crypto from 'crypto';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

// Try to import n3 library for RDF parsing, fallback to line parsing
let Parser, Store, Writer, DataFactory;
try {
  const n3 = await import('n3');
  Parser = n3.Parser;
  Store = n3.Store; 
  Writer = n3.Writer;
  DataFactory = n3.DataFactory;
} catch (error) {
  // N3 not available, will use fallback parsing
  console.warn('N3 library not available, using fallback RDF parsing');
}

const { namedNode, literal, blankNode, quad } = DataFactory || {};

/**
 * Calculate SHA256 hash of RDF graph with semantic fallback
 * @param {string} filePath - Path to RDF file
 * @returns {Promise<string>} SHA256 hash of the graph content
 */
export async function graphHash(filePath) {
  try {
    const absolutePath = resolve(filePath);
    
    if (!existsSync(absolutePath)) {
      throw new Error(`File not found: ${absolutePath}`);
    }

    const content = readFileSync(absolutePath, 'utf8');
    
    // If n3 is available, use semantic normalization
    if (Parser && Store) {
      try {
        const normalizedContent = await _normalizeRDFForHashing(content);
        return crypto.createHash('sha256').update(normalizedContent).digest('hex');
      } catch (parseError) {
        console.warn('RDF parsing failed, falling back to content hash:', parseError.message);
        // Fallback to direct content hash with normalization
        return _fallbackHash(content);
      }
    } else {
      // Fallback to content hash with basic normalization
      return _fallbackHash(content);
    }
  } catch (error) {
    throw new Error(`Failed to calculate graph hash: ${error.message}`);
  }
}

/**
 * Compare two RDF graphs and return differences
 * @param {string} file1Path - Path to first RDF file
 * @param {string} file2Path - Path to second RDF file
 * @returns {Promise<Object>} Graph diff results
 */
export async function graphDiff(file1Path, file2Path) {
  try {
    const file1 = resolve(file1Path);
    const file2 = resolve(file2Path);
    
    if (!existsSync(file1)) {
      throw new Error(`Base file not found: ${file1}`);
    }
    
    if (!existsSync(file2)) {
      throw new Error(`Target file not found: ${file2}`);
    }

    const content1 = readFileSync(file1, 'utf8');
    const content2 = readFileSync(file2, 'utf8');

    // If n3 is available, use semantic diff
    if (Parser && Store) {
      try {
        return await _semanticGraphDiff(content1, content2, file1, file2);
      } catch (parseError) {
        console.warn('RDF parsing failed, falling back to line diff:', parseError.message);
        return _fallbackLineDiff(content1, content2, file1, file2);
      }
    } else {
      // Fallback to line-based diff
      return _fallbackLineDiff(content1, content2, file1, file2);
    }
  } catch (error) {
    throw new Error(`Failed to calculate graph diff: ${error.message}`);
  }
}

/**
 * Parse and index RDF triples from file
 * @param {string} filePath - Path to RDF file 
 * @returns {Promise<Object>} Graph index with subjects, predicates, and objects
 */
export async function graphIndex(filePath) {
  try {
    const absolutePath = resolve(filePath);
    
    if (!existsSync(absolutePath)) {
      throw new Error(`File not found: ${absolutePath}`);
    }

    const content = readFileSync(absolutePath, 'utf8');

    // If n3 is available, use semantic indexing
    if (Parser && Store) {
      try {
        return await _semanticGraphIndex(content, absolutePath);
      } catch (parseError) {
        console.warn('RDF parsing failed, falling back to line parsing:', parseError.message);
        return _fallbackLineIndex(content, absolutePath);
      }
    } else {
      // Fallback to line-based parsing
      return _fallbackLineIndex(content, absolutePath);
    }
  } catch (error) {
    throw new Error(`Failed to build graph index: ${error.message}`);
  }
}

// Private helper functions

/**
 * Normalize RDF content for deterministic hashing
 */
async function _normalizeRDFForHashing(content) {
  return new Promise((resolve, reject) => {
    const parser = new Parser();
    const store = new Store();
    const triples = [];
    
    parser.parse(content, (error, quad, prefixes) => {
      if (error) {
        reject(error);
      } else if (quad) {
        triples.push(quad);
      } else {
        // Parsing complete - normalize and sort triples
        try {
          const normalized = _normalizeTriples(triples);
          const serialized = _serializeTriples(normalized);
          resolve(serialized);
        } catch (normalizeError) {
          reject(normalizeError);
        }
      }
    });
  });
}

/**
 * Normalize triples for deterministic comparison
 */
function _normalizeTriples(triples) {
  // Convert blank nodes to deterministic identifiers
  const blankNodeMap = new Map();
  let blankNodeCounter = 0;
  
  const normalizedTriples = triples.map(triple => {
    let subject = triple.subject;
    let object = triple.object;
    
    // Handle blank nodes
    if (subject.termType === 'BlankNode') {
      if (!blankNodeMap.has(subject.value)) {
        blankNodeMap.set(subject.value, `_:b${blankNodeCounter++}`);
      }
      subject = blankNode(blankNodeMap.get(subject.value));
    }
    
    if (object.termType === 'BlankNode') {
      if (!blankNodeMap.has(object.value)) {
        blankNodeMap.set(object.value, `_:b${blankNodeCounter++}`);
      }
      object = blankNode(blankNodeMap.get(object.value));
    }
    
    return quad(subject, triple.predicate, object, triple.graph);
  });

  // Sort triples for deterministic processing
  normalizedTriples.sort((a, b) => {
    const aKey = `${a.subject.value}|${a.predicate.value}|${a.object.value}`;
    const bKey = `${b.subject.value}|${b.predicate.value}|${b.object.value}`;
    return aKey.localeCompare(bKey);
  });
  
  return normalizedTriples;
}

/**
 * Serialize triples to deterministic string representation
 */
function _serializeTriples(triples) {
  return triples
    .map(triple => `${triple.subject.value} ${triple.predicate.value} ${triple.object.value} .`)
    .join('\n');
}

/**
 * Fallback hash for when n3 is not available
 */
function _fallbackHash(content) {
  // Basic normalization: remove extra whitespace and sort lines
  const normalized = content
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#')) // Remove comments and empty lines
    .sort()
    .join('\n');
    
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

/**
 * Semantic graph diff using n3
 */
async function _semanticGraphDiff(content1, content2, file1, file2) {
  const triples1 = await _parseRDFContent(content1);
  const triples2 = await _parseRDFContent(content2);
  
  // Normalize both sets
  const normalized1 = _normalizeTriples(triples1);
  const normalized2 = _normalizeTriples(triples2);
  
  // Create maps for comparison
  const triplesMap1 = new Map();
  const triplesMap2 = new Map();
  
  normalized1.forEach(triple => {
    const key = `${triple.subject.value}|${triple.predicate.value}|${triple.object.value}`;
    triplesMap1.set(key, triple);
  });
  
  normalized2.forEach(triple => {
    const key = `${triple.subject.value}|${triple.predicate.value}|${triple.object.value}`;
    triplesMap2.set(key, triple);
  });
  
  // Find added and removed triples
  const added = [];
  const removed = [];
  const unchanged = [];
  
  // Check for added triples (in file2 but not in file1)
  triplesMap2.forEach((triple, key) => {
    if (!triplesMap1.has(key)) {
      added.push({
        subject: triple.subject.value,
        predicate: triple.predicate.value,
        object: triple.object.value
      });
    } else {
      unchanged.push({
        subject: triple.subject.value,
        predicate: triple.predicate.value,
        object: triple.object.value
      });
    }
  });
  
  // Check for removed triples (in file1 but not in file2)
  triplesMap1.forEach((triple, key) => {
    if (!triplesMap2.has(key)) {
      removed.push({
        subject: triple.subject.value,
        predicate: triple.predicate.value,
        object: triple.object.value
      });
    }
  });
  
  return {
    success: true,
    baseGraph: file1,
    targetGraph: file2,
    changes: {
      added: added.length,
      removed: removed.length,
      modified: 0, // Simple implementation doesn't track modifications
      unchanged: unchanged.length
    },
    triples: {
      added,
      removed,
      unchanged
    },
    metadata: {
      timestamp: new Date().toISOString(),
      totalTriples: {
        base: normalized1.length,
        target: normalized2.length
      }
    }
  };
}

/**
 * Parse RDF content into triples
 */
async function _parseRDFContent(content) {
  return new Promise((resolve, reject) => {
    const parser = new Parser();
    const triples = [];
    
    parser.parse(content, (error, quad, prefixes) => {
      if (error) {
        reject(error);
      } else if (quad) {
        triples.push(quad);
      } else {
        resolve(triples);
      }
    });
  });
}

/**
 * Fallback line-based diff
 */
function _fallbackLineDiff(content1, content2, file1, file2) {
  const lines1 = content1.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const lines2 = content2.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  
  const set1 = new Set(lines1);
  const set2 = new Set(lines2);
  
  const added = [];
  const removed = [];
  const unchanged = [];
  
  // Find added lines
  lines2.forEach(line => {
    if (!set1.has(line)) {
      added.push({ line });
    } else {
      unchanged.push({ line });
    }
  });
  
  // Find removed lines
  lines1.forEach(line => {
    if (!set2.has(line)) {
      removed.push({ line });
    }
  });
  
  return {
    success: true,
    baseGraph: file1,
    targetGraph: file2,
    changes: {
      added: added.length,
      removed: removed.length,
      modified: 0,
      unchanged: unchanged.length
    },
    lines: {
      added,
      removed,
      unchanged
    },
    metadata: {
      timestamp: new Date().toISOString(),
      totalLines: {
        base: lines1.length,
        target: lines2.length
      },
      note: 'Line-based comparison (n3 library not available)'
    }
  };
}

/**
 * Semantic graph indexing using n3
 */
async function _semanticGraphIndex(content, filePath) {
  const triples = await _parseRDFContent(content);
  const subjects = new Set();
  const predicates = new Set();
  const objects = new Set();
  const types = new Set();
  const entities = new Map();
  
  // Process each triple
  triples.forEach(triple => {
    const s = triple.subject.value;
    const p = triple.predicate.value;
    const o = triple.object.value;
    
    subjects.add(s);
    predicates.add(p);
    objects.add(o);
    
    // Track entity information
    if (!entities.has(s)) {
      entities.set(s, {
        uri: s,
        predicates: new Set(),
        types: new Set(),
        properties: {}
      });
    }
    
    const entity = entities.get(s);
    entity.predicates.add(p);
    
    // Handle type assertions
    if (p === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' || p === 'rdf:type') {
      types.add(o);
      entity.types.add(o);
    }
    
    // Store property values
    if (!entity.properties[p]) {
      entity.properties[p] = [];
    }
    entity.properties[p].push(o);
  });
  
  // Convert entities to array and sort
  const entityArray = Array.from(entities.values())
    .map(entity => ({
      uri: entity.uri,
      predicates: Array.from(entity.predicates).sort(),
      types: Array.from(entity.types).sort(),
      properties: Object.fromEntries(
        Object.entries(entity.properties).map(([p, values]) => [p, values.sort()])
      ),
      tripleCount: entity.predicates.size
    }))
    .sort((a, b) => a.uri.localeCompare(b.uri));
  
  return {
    success: true,
    source: filePath,
    statistics: {
      subjects: subjects.size,
      predicates: predicates.size,
      objects: objects.size,
      types: types.size,
      triples: triples.length,
      entities: entityArray.length
    },
    index: {
      subjects: Array.from(subjects).sort(),
      predicates: Array.from(predicates).sort(),
      objects: Array.from(objects).sort().slice(0, 100), // Limit for performance
      types: Array.from(types).sort()
    },
    entities: entityArray,
    metadata: {
      timestamp: new Date().toISOString(),
      format: 'semantic-rdf',
      processingTime: Date.now()
    }
  };
}

/**
 * Fallback line-based indexing
 */
function _fallbackLineIndex(content, filePath) {
  const lines = content.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const subjects = new Set();
  const predicates = new Set();
  const objects = new Set();
  const types = new Set();
  
  // Simple regex to extract RDF triples (very basic)
  const tripleRegex = /^(<[^>]+>|\w+:\w+)\s+(<[^>]+>|\w+:\w+)\s+(.+?)\s*\.?\s*$/;
  
  lines.forEach(line => {
    const match = line.match(tripleRegex);
    if (match) {
      const [, s, p, o] = match;
      subjects.add(s);
      predicates.add(p);
      objects.add(o);
      
      // Check for type assertions
      if (p.includes('type')) {
        types.add(o);
      }
    }
  });
  
  return {
    success: true,
    source: filePath,
    statistics: {
      subjects: subjects.size,
      predicates: predicates.size,
      objects: objects.size,
      types: types.size,
      triples: lines.length
    },
    index: {
      subjects: Array.from(subjects).sort(),
      predicates: Array.from(predicates).sort(),
      objects: Array.from(objects).sort().slice(0, 100),
      types: Array.from(types).sort()
    },
    metadata: {
      timestamp: new Date().toISOString(),
      format: 'line-based-fallback',
      note: 'Basic line parsing (n3 library not available)',
      processingTime: Date.now()
    }
  };
}

export default { graphHash, graphDiff, graphIndex };