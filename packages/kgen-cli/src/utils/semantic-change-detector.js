/**
 * Semantic Change Detection Utilities
 * Detect meaningful changes in RDF/OWL ontologies and SHACL shapes
 */

import { readFileSync } from 'fs';
import { hashContent } from './config.js';

/**
 * Parse turtle/RDF content into triples (simplified)
 */
function parseRdfTriples(content) {
  const triples = [];
  const lines = content.split('\n');
  
  let currentSubject = null;
  let prefixes = {};
  
  for (let line of lines) {
    line = line.trim();
    
    // Skip comments and empty lines
    if (line.startsWith('#') || line === '') continue;
    
    // Handle prefix declarations
    if (line.startsWith('@prefix')) {
      const match = line.match(/@prefix\s+([^:]+):\s+<([^>]+)>\s*\./);
      if (match) {
        prefixes[match[1]] = match[2];
      }
      continue;
    }
    
    // Handle base declarations
    if (line.startsWith('@base')) continue;
    
    // Simple triple parsing (very basic)
    if (line.includes(' a ')) {
      const parts = line.replace(/\s*\.\s*$/, '').split(' a ');
      if (parts.length === 2) {
        triples.push({
          subject: expandPrefix(parts[0].trim(), prefixes),
          predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type',
          object: expandPrefix(parts[1].trim(), prefixes)
        });
      }
    } else {
      // Handle other triple patterns
      const parts = line.replace(/\s*[.;]\s*$/, '').split(/\s+/);
      if (parts.length >= 3) {
        triples.push({
          subject: expandPrefix(parts[0], prefixes),
          predicate: expandPrefix(parts[1], prefixes),
          object: expandPrefix(parts.slice(2).join(' '), prefixes)
        });
      }
    }
  }
  
  return { triples, prefixes };
}

/**
 * Expand prefixed URIs
 */
function expandPrefix(uri, prefixes) {
  if (uri.startsWith('<') && uri.endsWith('>')) {
    return uri.slice(1, -1);
  }
  
  const colonIndex = uri.indexOf(':');
  if (colonIndex > 0) {
    const prefix = uri.substring(0, colonIndex);
    const local = uri.substring(colonIndex + 1);
    if (prefixes[prefix]) {
      return prefixes[prefix] + local;
    }
  }
  
  return uri;
}

/**
 * Compare RDF/OWL ontologies for semantic changes
 */
export function compareOntologies(oldPath, newPath) {
  const oldContent = readFileSync(oldPath, 'utf8');
  const newContent = readFileSync(newPath, 'utf8');
  
  const oldParsed = parseRdfTriples(oldContent);
  const newParsed = parseRdfTriples(newContent);
  
  const changes = {
    classes: compareClasses(oldParsed.triples, newParsed.triples),
    properties: compareProperties(oldParsed.triples, newParsed.triples),
    individuals: compareIndividuals(oldParsed.triples, newParsed.triples),
    axioms: compareAxioms(oldParsed.triples, newParsed.triples),
    prefixes: comparePrefixes(oldParsed.prefixes, newParsed.prefixes)
  };
  
  const semanticImpact = calculateSemanticImpact(changes);
  
  return {
    hasChanges: Object.values(changes).some(change => 
      Array.isArray(change) ? change.length > 0 : Object.keys(change).length > 0
    ),
    changes,
    semanticImpact
  };
}

/**
 * Compare SHACL shapes for constraint changes
 */
export function compareShaclShapes(oldPath, newPath) {
  const oldContent = readFileSync(oldPath, 'utf8');
  const newContent = readFileSync(newPath, 'utf8');
  
  const oldParsed = parseRdfTriples(oldContent);
  const newParsed = parseRdfTriples(newContent);
  
  const changes = {
    shapes: compareShapes(oldParsed.triples, newParsed.triples),
    constraints: compareConstraints(oldParsed.triples, newParsed.triples),
    targets: compareTargets(oldParsed.triples, newParsed.triples)
  };
  
  const validationImpact = calculateValidationImpact(changes);
  
  return {
    hasChanges: Object.values(changes).some(change => 
      Array.isArray(change) ? change.length > 0 : change !== null
    ),
    changes,
    validationImpact
  };
}

/**
 * Compare classes between ontologies
 */
function compareClasses(oldTriples, newTriples) {
  const oldClasses = extractClasses(oldTriples);
  const newClasses = extractClasses(newTriples);
  
  const changes = [];
  
  // Find added classes
  for (const cls of newClasses) {
    if (!oldClasses.includes(cls)) {
      changes.push({ type: 'added', class: cls });
    }
  }
  
  // Find removed classes
  for (const cls of oldClasses) {
    if (!newClasses.includes(cls)) {
      changes.push({ type: 'removed', class: cls });
    }
  }
  
  return changes;
}

/**
 * Compare properties between ontologies
 */
function compareProperties(oldTriples, newTriples) {
  const oldProperties = extractProperties(oldTriples);
  const newProperties = extractProperties(newTriples);
  
  const changes = [];
  
  // Find added properties
  for (const prop of newProperties) {
    if (!oldProperties.some(old => old.uri === prop.uri)) {
      changes.push({ type: 'added', property: prop });
    }
  }
  
  // Find removed properties
  for (const prop of oldProperties) {
    if (!newProperties.some(newProp => newProp.uri === prop.uri)) {
      changes.push({ type: 'removed', property: prop });
    }
  }
  
  // Find modified properties
  for (const newProp of newProperties) {
    const oldProp = oldProperties.find(old => old.uri === newProp.uri);
    if (oldProp && oldProp.type !== newProp.type) {
      changes.push({ 
        type: 'modified', 
        property: newProp.uri, 
        oldType: oldProp.type, 
        newType: newProp.type 
      });
    }
  }
  
  return changes;
}

/**
 * Compare individuals between ontologies
 */
function compareIndividuals(oldTriples, newTriples) {
  const oldIndividuals = extractIndividuals(oldTriples);
  const newIndividuals = extractIndividuals(newTriples);
  
  const changes = [];
  
  for (const individual of newIndividuals) {
    if (!oldIndividuals.includes(individual)) {
      changes.push({ type: 'added', individual });
    }
  }
  
  for (const individual of oldIndividuals) {
    if (!newIndividuals.includes(individual)) {
      changes.push({ type: 'removed', individual });
    }
  }
  
  return changes;
}

/**
 * Compare axioms/statements between ontologies
 */
function compareAxioms(oldTriples, newTriples) {
  const changes = [];
  
  // Convert triples to comparable strings
  const oldAxioms = oldTriples.map(t => `${t.subject} ${t.predicate} ${t.object}`);
  const newAxioms = newTriples.map(t => `${t.subject} ${t.predicate} ${t.object}`);
  
  for (const axiom of newAxioms) {
    if (!oldAxioms.includes(axiom)) {
      changes.push({ type: 'added', axiom });
    }
  }
  
  for (const axiom of oldAxioms) {
    if (!newAxioms.includes(axiom)) {
      changes.push({ type: 'removed', axiom });
    }
  }
  
  return changes;
}

/**
 * Compare prefixes
 */
function comparePrefixes(oldPrefixes, newPrefixes) {
  const changes = {};
  
  for (const [prefix, uri] of Object.entries(newPrefixes)) {
    if (!oldPrefixes[prefix]) {
      changes[prefix] = { type: 'added', uri };
    } else if (oldPrefixes[prefix] !== uri) {
      changes[prefix] = { type: 'modified', oldUri: oldPrefixes[prefix], newUri: uri };
    }
  }
  
  for (const prefix of Object.keys(oldPrefixes)) {
    if (!newPrefixes[prefix]) {
      changes[prefix] = { type: 'removed', uri: oldPrefixes[prefix] };
    }
  }
  
  return changes;
}

/**
 * Compare SHACL shapes
 */
function compareShapes(oldTriples, newTriples) {
  const oldShapes = extractShapes(oldTriples);
  const newShapes = extractShapes(newTriples);
  
  const changes = [];
  
  for (const shape of newShapes) {
    if (!oldShapes.includes(shape)) {
      changes.push({ type: 'added', shape });
    }
  }
  
  for (const shape of oldShapes) {
    if (!newShapes.includes(shape)) {
      changes.push({ type: 'removed', shape });
    }
  }
  
  return changes;
}

/**
 * Compare SHACL constraints
 */
function compareConstraints(oldTriples, newTriples) {
  const oldConstraints = extractConstraints(oldTriples);
  const newConstraints = extractConstraints(newTriples);
  
  const changes = [];
  
  // Simple constraint comparison (in practice, this would be more sophisticated)
  const oldConstraintStrings = oldConstraints.map(c => JSON.stringify(c));
  const newConstraintStrings = newConstraints.map(c => JSON.stringify(c));
  
  for (const constraintStr of newConstraintStrings) {
    if (!oldConstraintStrings.includes(constraintStr)) {
      changes.push({ type: 'added', constraint: JSON.parse(constraintStr) });
    }
  }
  
  for (const constraintStr of oldConstraintStrings) {
    if (!newConstraintStrings.includes(constraintStr)) {
      changes.push({ type: 'removed', constraint: JSON.parse(constraintStr) });
    }
  }
  
  return changes;
}

/**
 * Compare SHACL targets
 */
function compareTargets(oldTriples, newTriples) {
  const oldTargets = extractTargets(oldTriples);
  const newTargets = extractTargets(newTriples);
  
  return {
    added: newTargets.filter(t => !oldTargets.includes(t)),
    removed: oldTargets.filter(t => !newTargets.includes(t))
  };
}

/**
 * Extract classes from triples
 */
function extractClasses(triples) {
  return triples
    .filter(t => 
      t.predicate === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' &&
      (t.object === 'http://www.w3.org/2002/07/owl#Class' || t.object.includes('Class'))
    )
    .map(t => t.subject);
}

/**
 * Extract properties from triples
 */
function extractProperties(triples) {
  const properties = [];
  
  for (const triple of triples) {
    if (triple.predicate === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type') {
      if (triple.object.includes('Property')) {
        properties.push({
          uri: triple.subject,
          type: triple.object
        });
      }
    }
  }
  
  return properties;
}

/**
 * Extract individuals from triples
 */
function extractIndividuals(triples) {
  // This is simplified - in practice, individuals are identified by not being classes or properties
  return triples
    .filter(t => 
      t.predicate === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' &&
      !t.object.includes('Class') &&
      !t.object.includes('Property')
    )
    .map(t => t.subject);
}

/**
 * Extract SHACL shapes from triples
 */
function extractShapes(triples) {
  return triples
    .filter(t => 
      t.predicate === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' &&
      (t.object === 'http://www.w3.org/ns/shacl#NodeShape' || t.object === 'http://www.w3.org/ns/shacl#PropertyShape')
    )
    .map(t => t.subject);
}

/**
 * Extract SHACL constraints from triples
 */
function extractConstraints(triples) {
  const constraints = [];
  const shaclProps = [
    'http://www.w3.org/ns/shacl#minCount',
    'http://www.w3.org/ns/shacl#maxCount',
    'http://www.w3.org/ns/shacl#datatype',
    'http://www.w3.org/ns/shacl#class',
    'http://www.w3.org/ns/shacl#pattern',
    'http://www.w3.org/ns/shacl#minLength',
    'http://www.w3.org/ns/shacl#maxLength'
  ];
  
  for (const triple of triples) {
    if (shaclProps.includes(triple.predicate)) {
      constraints.push({
        shape: triple.subject,
        constraint: triple.predicate,
        value: triple.object
      });
    }
  }
  
  return constraints;
}

/**
 * Extract SHACL targets from triples
 */
function extractTargets(triples) {
  return triples
    .filter(t => t.predicate.includes('target'))
    .map(t => ({ shape: t.subject, target: t.object }));
}

/**
 * Calculate semantic impact score
 */
function calculateSemanticImpact(changes) {
  let impactScore = 0;
  
  // Class changes have high impact
  impactScore += (changes.classes || []).length * 20;
  
  // Property changes have medium impact
  impactScore += (changes.properties || []).length * 15;
  
  // Individual changes have low impact
  impactScore += (changes.individuals || []).length * 5;
  
  // Axiom changes vary in impact
  impactScore += (changes.axioms || []).length * 10;
  
  // Prefix changes have medium impact
  impactScore += Object.keys(changes.prefixes || {}).length * 12;
  
  if (impactScore >= 100) return 'high';
  if (impactScore >= 40) return 'medium';
  return 'low';
}

/**
 * Calculate validation impact score
 */
function calculateValidationImpact(changes) {
  let impactScore = 0;
  
  // Shape changes have high impact on validation
  impactScore += (changes.shapes || []).length * 25;
  
  // Constraint changes have very high impact
  impactScore += (changes.constraints || []).length * 30;
  
  // Target changes have medium impact
  const targets = changes.targets || {};
  impactScore += (targets.added || []).length * 15;
  impactScore += (targets.removed || []).length * 20;
  
  if (impactScore >= 80) return 'high';
  if (impactScore >= 30) return 'medium';
  return 'low';
}

/**
 * Detect breaking changes in ontologies
 */
export function detectBreakingChanges(oldPath, newPath) {
  const comparison = compareOntologies(oldPath, newPath);
  const breakingChanges = [];
  
  // Removed classes are breaking
  for (const change of comparison.changes.classes) {
    if (change.type === 'removed') {
      breakingChanges.push({
        type: 'breaking',
        category: 'class_removal',
        description: `Removed class: ${change.class}`,
        severity: 'high'
      });
    }
  }
  
  // Removed properties are breaking
  for (const change of comparison.changes.properties) {
    if (change.type === 'removed') {
      breakingChanges.push({
        type: 'breaking',
        category: 'property_removal',
        description: `Removed property: ${change.property.uri}`,
        severity: 'high'
      });
    }
  }
  
  return {
    hasBreakingChanges: breakingChanges.length > 0,
    breakingChanges,
    totalChanges: comparison.changes,
    recommendation: getBreakingChangeRecommendation(breakingChanges)
  };
}

/**
 * Get recommendation for breaking changes
 */
function getBreakingChangeRecommendation(breakingChanges) {
  if (breakingChanges.length === 0) return 'safe_to_deploy';
  
  const highSeverity = breakingChanges.filter(c => c.severity === 'high');
  
  if (highSeverity.length > 0) return 'requires_major_version_bump';
  return 'requires_minor_version_bump';
}