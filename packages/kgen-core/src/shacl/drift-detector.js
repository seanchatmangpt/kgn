/**
 * SHACL Drift Detection System
 * 
 * Detects semantic drift in knowledge graphs and templates
 * between builds. Fails CI/CD pipeline on critical drift.
 */

import { readFile, writeFile, mkdir, readdir, stat } from 'fs/promises';
import { join } from 'path';
import crypto from 'crypto';
import consola from 'consola';
import { Parser, Store, DataFactory } from 'n3';

const { namedNode } = DataFactory;
import { StrictSHACLValidator } from './strict-validator.js';
import { TemplateShapeColocator } from './template-shape-colocator.js';

/**
 * Drift Detection Engine
 * Tracks changes in RDF data, SHACL shapes, and templates
 */
export class DriftDetector {
  constructor(options = {}) {
    this.logger = consola.withTag('drift-detector');
    this.validator = new StrictSHACLValidator();
    this.colocator = new TemplateShapeColocator();
    this.driftThreshold = options.driftThreshold || 0.1; // 10% change threshold
    this.criticalPaths = options.criticalPaths || [];
    this.cacheDir = options.cacheDir || '.kgen/cache';
  }

  /**
   * Detect drift in project artifacts since last build
   * @param {string} projectDir - Project root directory
   * @param {Object} options - Detection options
   * @returns {Object} Comprehensive drift report
   */
  async detectProjectDrift(projectDir, options = {}) {
    const startTime = performance.now();
    
    try {
      // Ensure cache directory exists
      await mkdir(join(projectDir, this.cacheDir), { recursive: true });
      
      // Detect different types of drift
      const [ontologyDrift, shapeDrift, templateDrift, dataDrift] = await Promise.all([
        this.detectOntologyDrift(projectDir),
        this.detectShapeDrift(projectDir), 
        this.detectTemplateDrift(projectDir),
        this.detectDataDrift(projectDir)
      ]);
      
      // Calculate overall drift score
      const driftScore = this.calculateDriftScore({
        ontologyDrift,
        shapeDrift,
        templateDrift,
        dataDrift
      });
      
      const critical = driftScore > this.driftThreshold;
      const duration = performance.now() - startTime;
      
      const report = {
        timestamp: new Date().toISOString(),
        duration,
        projectDir,
        driftScore,
        critical,
        threshold: this.driftThreshold,
        ontologyDrift,
        shapeDrift,
        templateDrift,
        dataDrift,
        recommendations: this.generateRecommendations({
          ontologyDrift,
          shapeDrift,
          templateDrift,
          dataDrift
        })
      };
      
      if (critical) {
        this.logger.error(`Critical drift detected (score: ${driftScore.toFixed(3)})`);
      } else {
        this.logger.info(`Drift within acceptable limits (score: ${driftScore.toFixed(3)})`);
      }
      
      // Save current state as new baseline
      await this.saveBaseline(projectDir, report);
      
      return report;
    } catch (error) {
      this.logger.error('Drift detection failed:', error);
      throw new DriftDetectionError(`Drift detection failed: ${error.message}`, error);
    }
  }

  /**
   * Detect ontology drift (structural changes in OWL files)
   */
  async detectOntologyDrift(projectDir) {
    const ontologyDir = join(projectDir, 'ontologies');
    const cacheFile = join(projectDir, this.cacheDir, 'ontology-fingerprints.json');
    
    try {
      // Get current ontology fingerprints
      const currentFingerprints = await this.generateOntologyFingerprints(ontologyDir);
      
      // Load cached fingerprints
      let cachedFingerprints = {};
      try {
        const cached = await readFile(cacheFile, 'utf-8');
        cachedFingerprints = JSON.parse(cached);
      } catch {
        // No cache - first run
        return {
          isFirstRun: true,
          filesChanged: [],
          filesAdded: Object.keys(currentFingerprints),
          filesRemoved: [],
          driftScore: 0.0
        };
      }
      
      // Compare fingerprints
      const changes = this.compareFingerprints(cachedFingerprints, currentFingerprints);
      const driftScore = this.calculateFingerprintDrift(changes);
      
      return {
        isFirstRun: false,
        ...changes,
        driftScore,
        currentFingerprints,
        cachedFingerprints
      };
    } catch (error) {
      this.logger.error('Ontology drift detection failed:', error);
      return {
        error: error.message,
        driftScore: 1.0 // Maximum drift on error
      };
    }
  }

  /**
   * Detect SHACL shape drift
   */
  async detectShapeDrift(projectDir) {
    const shapesDir = join(projectDir, 'ontologies', 'shacl');
    const cacheFile = join(projectDir, this.cacheDir, 'shape-fingerprints.json');
    
    try {
      const currentFingerprints = await this.generateShapeFingerprints(shapesDir);
      
      let cachedFingerprints = {};
      try {
        const cached = await readFile(cacheFile, 'utf-8');
        cachedFingerprints = JSON.parse(cached);
      } catch {
        return {
          isFirstRun: true,
          constraintsChanged: [],
          constraintsAdded: Object.keys(currentFingerprints),
          constraintsRemoved: [],
          driftScore: 0.0
        };
      }
      
      const changes = this.compareShapeFingerprints(cachedFingerprints, currentFingerprints);
      const driftScore = this.calculateShapeDrift(changes);
      
      return {
        isFirstRun: false,
        ...changes,
        driftScore,
        currentFingerprints,
        cachedFingerprints
      };
    } catch (error) {
      this.logger.error('Shape drift detection failed:', error);
      return {
        error: error.message,
        driftScore: 1.0
      };
    }
  }

  /**
   * Detect template drift (template-shape pair changes)
   */
  async detectTemplateDrift(projectDir) {
    try {
      const templatesDir = join(projectDir, 'packages', 'kgen-templates', 'templates');
      const buildCacheDir = join(projectDir, this.cacheDir);
      
      return await this.colocator.detectDrift(templatesDir, buildCacheDir);
    } catch (error) {
      this.logger.error('Template drift detection failed:', error);
      return {
        error: error.message,
        driftDetected: true,
        driftScore: 1.0
      };
    }
  }

  /**
   * Detect data drift (changes in sample/test data)
   */
  async detectDataDrift(projectDir) {
    const testDataDirs = [
      join(projectDir, 'tests', 'test-data'),
      join(projectDir, 'packages', 'test-utils', 'test-data')
    ];
    
    const cacheFile = join(projectDir, this.cacheDir, 'data-fingerprints.json');
    
    try {
      const currentFingerprints = {};
      
      for (const dataDir of testDataDirs) {
        const fingerprints = await this.generateDataFingerprints(dataDir);
        Object.assign(currentFingerprints, fingerprints);
      }
      
      let cachedFingerprints = {};
      try {
        const cached = await readFile(cacheFile, 'utf-8');
        cachedFingerprints = JSON.parse(cached);
      } catch {
        return {
          isFirstRun: true,
          dataFilesChanged: [],
          dataFilesAdded: Object.keys(currentFingerprints),
          dataFilesRemoved: [],
          driftScore: 0.0
        };
      }
      
      const changes = this.compareFingerprints(cachedFingerprints, currentFingerprints);
      const driftScore = this.calculateDataDrift(changes);
      
      return {
        isFirstRun: false,
        dataFilesChanged: changes.filesChanged,
        dataFilesAdded: changes.filesAdded,
        dataFilesRemoved: changes.filesRemoved,
        driftScore,
        currentFingerprints,
        cachedFingerprints
      };
    } catch (error) {
      this.logger.error('Data drift detection failed:', error);
      return {
        error: error.message,
        driftScore: 1.0
      };
    }
  }

  /**
   * Generate fingerprints for ontology files
   */
  async generateOntologyFingerprints(ontologyDir) {
    const fingerprints = {};
    
    try {
      const entries = await this.walkDirectory(ontologyDir);
      const ttlFiles = entries.filter(e => e.path.endsWith('.ttl'));
      
      for (const file of ttlFiles) {
        const content = await readFile(file.path, 'utf-8');
        
        // Parse RDF to extract structural elements
        const store = await this.parseRDF(content);
        const structural = this.extractStructuralElements(store);
        
        fingerprints[file.path] = {
          hash: this.hashContent(content),
          size: content.length,
          mtime: file.mtime,
          tripleCount: store.size,
          classCount: structural.classes.length,
          propertyCount: structural.properties.length,
          structural: structural
        };
      }
    } catch (error) {
      this.logger.warn(`Cannot generate ontology fingerprints: ${error.message}`);
    }
    
    return fingerprints;
  }

  /**
   * Generate fingerprints for SHACL shape files
   */
  async generateShapeFingerprints(shapesDir) {
    const fingerprints = {};
    
    try {
      const entries = await this.walkDirectory(shapesDir);
      const shapeFiles = entries.filter(e => e.path.endsWith('.ttl'));
      
      for (const file of shapeFiles) {
        const content = await readFile(file.path, 'utf-8');
        const store = await this.parseRDF(content);
        const constraints = this.extractSHACLConstraints(store);
        
        fingerprints[file.path] = {
          hash: this.hashContent(content),
          size: content.length,
          mtime: file.mtime,
          tripleCount: store.size,
          constraintCount: constraints.length,
          constraints: constraints
        };
      }
    } catch (error) {
      this.logger.warn(`Cannot generate shape fingerprints: ${error.message}`);
    }
    
    return fingerprints;
  }

  /**
   * Generate fingerprints for test data files
   */
  async generateDataFingerprints(dataDir) {
    const fingerprints = {};
    
    try {
      const entries = await this.walkDirectory(dataDir);
      const dataFiles = entries.filter(e => e.path.endsWith('.ttl') || e.path.endsWith('.json'));
      
      for (const file of dataFiles) {
        const content = await readFile(file.path, 'utf-8');
        
        fingerprints[file.path] = {
          hash: this.hashContent(content),
          size: content.length,
          mtime: file.mtime
        };
      }
    } catch (error) {
      this.logger.warn(`Cannot generate data fingerprints for ${dataDir}: ${error.message}`);
    }
    
    return fingerprints;
  }

  /**
   * Parse RDF content into N3 Store
   */
  async parseRDF(content) {
    const parser = new Parser();
    const store = new Store();
    
    return new Promise((resolve, reject) => {
      parser.parse(content, (error, quad, prefixes) => {
        if (error) {
          reject(error);
        } else if (quad) {
          store.addQuad(quad);
        } else {
          resolve(store);
        }
      });
    });
  }

  /**
   * Extract structural elements from RDF store
   */
  extractStructuralElements(store) {
    const classes = new Set();
    const properties = new Set();
    const instances = new Set();
    
    for (const quad of store) {
      if (quad.predicate.value === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type') {
        if (quad.object.value === 'http://www.w3.org/2002/07/owl#Class') {
          classes.add(quad.subject.value);
        } else {
          instances.add(`${quad.subject.value}:${quad.object.value}`);
        }
      } else if (quad.predicate.value === 'http://www.w3.org/2000/01/rdf-schema#domain' ||
                 quad.predicate.value === 'http://www.w3.org/2000/01/rdf-schema#range') {
        properties.add(quad.subject.value);
      }
    }
    
    return {
      classes: Array.from(classes),
      properties: Array.from(properties),
      instances: Array.from(instances)
    };
  }

  /**
   * Extract SHACL constraints from store
   */
  extractSHACLConstraints(store) {
    const constraints = [];
    const shaclNS = 'http://www.w3.org/ns/shacl#';
    
    // Find all property shapes
    const propertyQuads = store.getQuads(null, namedNode(`${shaclNS}property`), null);
    
    for (const propQuad of propertyQuads) {
      const propertyNode = propQuad.object;
      
      // Extract constraint details
      const pathQuads = store.getQuads(propertyNode, namedNode(`${shaclNS}path`), null);
      const minCountQuads = store.getQuads(propertyNode, namedNode(`${shaclNS}minCount`), null);
      const maxCountQuads = store.getQuads(propertyNode, namedNode(`${shaclNS}maxCount`), null);
      const datatypeQuads = store.getQuads(propertyNode, namedNode(`${shaclNS}datatype`), null);
      
      if (pathQuads.length > 0) {
        constraints.push({
          shape: propQuad.subject.value,
          path: pathQuads[0].object.value,
          minCount: minCountQuads.length > 0 ? parseInt(minCountQuads[0].object.value) : null,
          maxCount: maxCountQuads.length > 0 ? parseInt(maxCountQuads[0].object.value) : null,
          datatype: datatypeQuads.length > 0 ? datatypeQuads[0].object.value : null
        });
      }
    }
    
    return constraints;
  }

  /**
   * Compare fingerprints to detect changes
   */
  compareFingerprints(oldFingerprints, newFingerprints) {
    const oldKeys = new Set(Object.keys(oldFingerprints));
    const newKeys = new Set(Object.keys(newFingerprints));
    
    const filesAdded = [...newKeys].filter(key => !oldKeys.has(key));
    const filesRemoved = [...oldKeys].filter(key => !newKeys.has(key));
    const filesChanged = [];
    
    for (const key of oldKeys) {
      if (newKeys.has(key)) {
        const oldHash = oldFingerprints[key].hash;
        const newHash = newFingerprints[key].hash;
        
        if (oldHash !== newHash) {
          filesChanged.push({
            file: key,
            oldHash,
            newHash,
            oldSize: oldFingerprints[key].size,
            newSize: newFingerprints[key].size
          });
        }
      }
    }
    
    return { filesAdded, filesRemoved, filesChanged };
  }

  /**
   * Compare shape fingerprints specifically
   */
  compareShapeFingerprints(oldFingerprints, newFingerprints) {
    const basic = this.compareFingerprints(oldFingerprints, newFingerprints);
    
    // Additional shape-specific analysis
    const constraintsChanged = [];
    const constraintsAdded = [];
    const constraintsRemoved = [];
    
    for (const file of basic.filesChanged) {
      const oldConstraints = oldFingerprints[file.file]?.constraints || [];
      const newConstraints = newFingerprints[file.file]?.constraints || [];
      
      // Simple constraint comparison (could be more sophisticated)
      if (JSON.stringify(oldConstraints) !== JSON.stringify(newConstraints)) {
        constraintsChanged.push({
          file: file.file,
          oldCount: oldConstraints.length,
          newCount: newConstraints.length
        });
      }
    }
    
    return {
      ...basic,
      constraintsChanged,
      constraintsAdded: basic.filesAdded, // New files = new constraints
      constraintsRemoved: basic.filesRemoved // Removed files = removed constraints
    };
  }

  /**
   * Calculate drift scores
   */
  calculateDriftScore(driftData) {
    const weights = {
      ontology: 0.4,
      shape: 0.3,
      template: 0.2,
      data: 0.1
    };
    
    return (
      (driftData.ontologyDrift?.driftScore || 0) * weights.ontology +
      (driftData.shapeDrift?.driftScore || 0) * weights.shape +
      (driftData.templateDrift?.driftScore || 0) * weights.template +
      (driftData.dataDrift?.driftScore || 0) * weights.data
    );
  }

  calculateFingerprintDrift(changes) {
    const total = changes.filesAdded.length + changes.filesRemoved.length + changes.filesChanged.length;
    return Math.min(total * 0.1, 1.0); // 10% drift per change, max 100%
  }

  calculateShapeDrift(changes) {
    // Shape changes are more critical
    const total = changes.constraintsChanged.length + changes.constraintsAdded.length + changes.constraintsRemoved.length;
    return Math.min(total * 0.2, 1.0); // 20% drift per constraint change
  }

  calculateDataDrift(changes) {
    // Data changes are less critical
    const total = changes.dataFilesChanged.length + changes.dataFilesAdded.length + changes.dataFilesRemoved.length;
    return Math.min(total * 0.05, 1.0); // 5% drift per data change
  }

  /**
   * Generate recommendations based on drift analysis
   */
  generateRecommendations(driftData) {
    const recommendations = [];
    
    if (driftData.ontologyDrift?.driftScore > 0.2) {
      recommendations.push({
        type: 'ONTOLOGY_REVIEW',
        priority: 'HIGH',
        message: 'Significant ontology changes detected. Review impact on dependent systems.'
      });
    }
    
    if (driftData.shapeDrift?.constraintsChanged?.length > 0) {
      recommendations.push({
        type: 'VALIDATION_UPDATE',
        priority: 'HIGH',
        message: 'SHACL constraints changed. Update validation tests and documentation.'
      });
    }
    
    if (driftData.templateDrift?.orphanedTemplates?.length > 0) {
      recommendations.push({
        type: 'SHAPE_CREATION',
        priority: 'MEDIUM',
        message: 'Templates without shapes detected. Create corresponding SHACL shapes.'
      });
    }
    
    return recommendations;
  }

  /**
   * Hash content for fingerprinting
   */
  hashContent(content) {
    return crypto.createHash('sha256').update(content, 'utf-8').digest('hex');
  }

  /**
   * Walk directory recursively
   */
  async walkDirectory(dir) {
    // Implementation would be similar to TemplateShapeColocator
    // Simplified for brevity
    const entries = [];
    try {
      const items = await readdir(dir);
      for (const item of items) {
        const fullPath = join(dir, item);
        const stats = await stat(fullPath);
        
        if (stats.isFile()) {
          entries.push({
            path: fullPath,
            name: item,
            size: stats.size,
            mtime: stats.mtime
          });
        } else if (stats.isDirectory()) {
          const subEntries = await this.walkDirectory(fullPath);
          entries.push(...subEntries);
        }
      }
    } catch (error) {
      // Directory might not exist
    }
    
    return entries;
  }

  /**
   * Save current state as baseline for future drift detection
   */
  async saveBaseline(projectDir, report) {
    const baselineFile = join(projectDir, this.cacheDir, 'baseline.json');
    
    try {
      const baseline = {
        timestamp: report.timestamp,
        version: '1.0.0',
        ontologyFingerprints: report.ontologyDrift.currentFingerprints,
        shapeFingerprints: report.shapeDrift.currentFingerprints,
        dataFingerprints: report.dataDrift.currentFingerprints,
        templateCache: report.templateDrift.currentPairs
      };
      
      await writeFile(baselineFile, JSON.stringify(baseline, null, 2));
      this.logger.info(`Saved drift baseline: ${baselineFile}`);
    } catch (error) {
      this.logger.error('Failed to save baseline:', error);
    }
  }
}

/**
 * Custom error class for drift detection errors
 */
export class DriftDetectionError extends Error {
  constructor(message, cause = null) {
    super(message);
    this.name = 'DriftDetectionError';
    this.cause = cause;
  }
}

/**
 * Factory function
 */
export function createDriftDetector(options = {}) {
  return new DriftDetector(options);
}

/**
 * Utility for CI/CD drift checking with exit codes
 */
export async function checkDriftForCI(projectDir, options = {}) {
  const detector = createDriftDetector(options);
  const report = await detector.detectProjectDrift(projectDir);
  
  if (report.critical) {
    console.error(`Critical drift detected (score: ${report.driftScore.toFixed(3)})`);
    console.error('Recommendations:');
    for (const rec of report.recommendations) {
      console.error(`  ${rec.priority}: ${rec.message}`);
    }
    process.exit(1);
  }
  
  console.log(`Drift check passed (score: ${report.driftScore.toFixed(3)})`);
  return report;
}
