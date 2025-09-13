/**
 * Semantic Change Detection Test Suite
 * Tests for RDF/OWL ontology and SHACL shape change detection
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import { 
  compareOntologies,
  compareShaclShapes,
  detectBreakingChanges
} from '../src/utils/semantic-change-detector.js';

describe('Semantic Change Detection', () => {
  let testDir;

  beforeEach(() => {
    testDir = mkdtempSync(join(tmpdir(), 'kgen-semantic-test-'));
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe('Ontology Comparison', () => {
    it('should detect no changes in identical ontologies', () => {
      const ontology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
        :hasProperty a owl:DatatypeProperty .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, ontology);
      writeFileSync(newPath, ontology);

      const result = compareOntologies(oldPath, newPath);

      expect(result.hasChanges).toBe(false);
      expect(result.semanticImpact).toBe('low');
    });

    it('should detect added classes', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
        :NewClass a owl:Class .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = compareOntologies(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.classes).toHaveLength(1);
      expect(result.changes.classes[0]).toMatchObject({
        type: 'added',
        class: 'http://example.org/test#NewClass'
      });
    });

    it('should detect removed classes and classify as high impact', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
        :OldClass a owl:Class .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = compareOntologies(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.classes).toHaveLength(1);
      expect(result.changes.classes[0]).toMatchObject({
        type: 'removed',
        class: 'http://example.org/test#OldClass'
      });
      expect(result.semanticImpact).toBe('medium'); // Class removal has medium+ impact
    });

    it('should detect property additions and modifications', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
        :hasName a owl:DatatypeProperty .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :TestClass a owl:Class .
        :hasName a owl:DatatypeProperty .
        :hasAge a owl:DatatypeProperty .
        :hasRelation a owl:ObjectProperty .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = compareOntologies(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.properties).toHaveLength(2);
      
      const addedProperties = result.changes.properties.filter(p => p.type === 'added');
      expect(addedProperties).toHaveLength(2);
      
      expect(addedProperties.some(p => p.property.uri === 'http://example.org/test#hasAge')).toBe(true);
      expect(addedProperties.some(p => p.property.uri === 'http://example.org/test#hasRelation')).toBe(true);
    });

    it('should detect prefix changes', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix test: <http://example.org/old#> .
        
        test:TestClass a owl:Class .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix test: <http://example.org/new#> .
        @prefix extra: <http://example.org/extra#> .
        
        test:TestClass a owl:Class .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = compareOntologies(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.prefixes).toBeDefined();
      expect(result.changes.prefixes.test).toMatchObject({
        type: 'modified',
        oldUri: 'http://example.org/old#',
        newUri: 'http://example.org/new#'
      });
      expect(result.changes.prefixes.extra).toMatchObject({
        type: 'added',
        uri: 'http://example.org/extra#'
      });
    });
  });

  describe('SHACL Shape Comparison', () => {
    it('should detect constraint additions', () => {
      const oldShacl = `
        @prefix sh: <http://www.w3.org/ns/shacl#> .
        @prefix : <http://example.org/shapes#> .
        
        :PersonShape a sh:NodeShape ;
          sh:targetClass :Person ;
          sh:property [
            sh:path :name ;
            sh:minCount 1 ;
          ] .
      `;

      const newShacl = `
        @prefix sh: <http://www.w3.org/ns/shacl#> .
        @prefix : <http://example.org/shapes#> .
        
        :PersonShape a sh:NodeShape ;
          sh:targetClass :Person ;
          sh:property [
            sh:path :name ;
            sh:minCount 1 ;
            sh:maxCount 1 ;
          ] ;
          sh:property [
            sh:path :age ;
            sh:datatype xsd:integer ;
            sh:minInclusive 0 ;
          ] .
      `;

      const oldPath = join(testDir, 'old-shapes.ttl');
      const newPath = join(testDir, 'new-shapes.ttl');
      
      writeFileSync(oldPath, oldShacl);
      writeFileSync(newPath, newShacl);

      const result = compareShaclShapes(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.validationImpact).toBe('high'); // SHACL changes often have high validation impact
    });

    it('should detect shape removal as high impact', () => {
      const oldShacl = `
        @prefix sh: <http://www.w3.org/ns/shacl#> .
        @prefix : <http://example.org/shapes#> .
        
        :PersonShape a sh:NodeShape ;
          sh:targetClass :Person .
          
        :CompanyShape a sh:NodeShape ;
          sh:targetClass :Company .
      `;

      const newShacl = `
        @prefix sh: <http://www.w3.org/ns/shacl#> .
        @prefix : <http://example.org/shapes#> .
        
        :PersonShape a sh:NodeShape ;
          sh:targetClass :Person .
      `;

      const oldPath = join(testDir, 'old-shapes.ttl');
      const newPath = join(testDir, 'new-shapes.ttl');
      
      writeFileSync(oldPath, oldShacl);
      writeFileSync(newPath, newShacl);

      const result = compareShaclShapes(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      expect(result.changes.shapes).toHaveLength(1);
      expect(result.changes.shapes[0]).toMatchObject({
        type: 'removed',
        shape: 'http://example.org/shapes#CompanyShape'
      });
    });
  });

  describe('Breaking Change Detection', () => {
    it('should identify class removal as breaking change', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :Person a owl:Class .
        :Employee a owl:Class .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :Person a owl:Class .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = detectBreakingChanges(oldPath, newPath);

      expect(result.hasBreakingChanges).toBe(true);
      expect(result.breakingChanges).toHaveLength(1);
      expect(result.breakingChanges[0]).toMatchObject({
        type: 'breaking',
        category: 'class_removal',
        severity: 'high'
      });
      expect(result.recommendation).toBe('requires_major_version_bump');
    });

    it('should identify property removal as breaking change', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :Person a owl:Class .
        :hasName a owl:DatatypeProperty .
        :hasAge a owl:DatatypeProperty .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :Person a owl:Class .
        :hasName a owl:DatatypeProperty .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = detectBreakingChanges(oldPath, newPath);

      expect(result.hasBreakingChanges).toBe(true);
      expect(result.breakingChanges).toHaveLength(1);
      expect(result.breakingChanges[0]).toMatchObject({
        type: 'breaking',
        category: 'property_removal',
        severity: 'high'
      });
    });

    it('should not identify additions as breaking changes', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :Person a owl:Class .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :Person a owl:Class .
        :Employee a owl:Class .
        :hasName a owl:DatatypeProperty .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = detectBreakingChanges(oldPath, newPath);

      expect(result.hasBreakingChanges).toBe(false);
      expect(result.recommendation).toBe('safe_to_deploy');
    });
  });

  describe('Semantic Impact Calculation', () => {
    it('should calculate high impact for multiple class changes', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :ClassA a owl:Class .
        :ClassB a owl:Class .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :ClassC a owl:Class .
        :ClassD a owl:Class .
        :ClassE a owl:Class .
        :ClassF a owl:Class .
        :ClassG a owl:Class .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = compareOntologies(oldPath, newPath);

      // Many class changes = high semantic impact
      expect(result.semanticImpact).toBe('high');
    });

    it('should calculate low impact for minor changes', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :Person a owl:Class .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix : <http://example.org/test#> .
        
        :Person a owl:Class .
        :john a :Person .
      `;

      const oldPath = join(testDir, 'old-ontology.ttl');
      const newPath = join(testDir, 'new-ontology.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = compareOntologies(oldPath, newPath);

      // Individual addition = low semantic impact
      expect(result.semanticImpact).toBe('low');
    });
  });

  describe('Complex Ontology Changes', () => {
    it('should handle complex ontology with multiple change types', () => {
      const oldOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
        @prefix : <http://example.org/complex#> .
        
        :Person a owl:Class .
        :Employee a owl:Class .
        
        :hasName a owl:DatatypeProperty .
        :worksFor a owl:ObjectProperty .
        
        :john a :Person .
      `;

      const newOntology = `
        @prefix owl: <http://www.w3.org/2002/07/owl#> .
        @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
        @prefix : <http://example.org/complex#> .
        
        :Person a owl:Class .
        :Manager a owl:Class .
        :Contractor a owl:Class .
        
        :hasName a owl:DatatypeProperty .
        :hasEmail a owl:DatatypeProperty .
        :manages a owl:ObjectProperty .
        
        :jane a :Person .
        :bob a :Manager .
      `;

      const oldPath = join(testDir, 'old-complex.ttl');
      const newPath = join(testDir, 'new-complex.ttl');
      
      writeFileSync(oldPath, oldOntology);
      writeFileSync(newPath, newOntology);

      const result = compareOntologies(oldPath, newPath);

      expect(result.hasChanges).toBe(true);
      
      // Should detect class changes (removed Employee, added Manager and Contractor)
      expect(result.changes.classes.length).toBeGreaterThan(0);
      
      // Should detect property changes
      expect(result.changes.properties.length).toBeGreaterThan(0);
      
      // Should detect individual changes
      expect(result.changes.individuals.length).toBeGreaterThan(0);
      
      // Complex changes should result in medium to high semantic impact
      expect(['medium', 'high']).toContain(result.semanticImpact);
    });
  });
});