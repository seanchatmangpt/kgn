/**
 * Template-Shape Co-location System
 * 
 * Ensures SHACL shapes are co-located with templates and enforces
 * build-time drift detection between templates and their validation shapes.
 */

import { readdir, readFile, stat, writeFile } from 'fs/promises';
import { join, dirname, basename, extname } from 'path';
import consola from 'consola';
import { StrictSHACLValidator } from './strict-validator.js';

/**
 * Template-Shape Co-location Manager
 * Enforces that every template has an associated SHACL shape
 */
export class TemplateShapeColocator {
  constructor(options = {}) {
    this.logger = consola.withTag('template-shape-colocator');
    this.validator = new StrictSHACLValidator();
    this.templateExtensions = options.templateExtensions || ['.hbs', '.handlebars', '.mustache'];
    this.shapeExtension = options.shapeExtension || '.shape.ttl';
    this.strictMode = options.strictMode ?? true; // Fail if no shape found
  }

  /**
   * Discover template-shape pairs in a directory
   * @param {string} templatesDir - Directory containing templates
   * @returns {Array} Array of template-shape pairs
   */
  async discoverTemplatePairs(templatesDir) {
    try {
      const entries = await this.walkDirectory(templatesDir);
      const templates = entries.filter(entry => 
        this.templateExtensions.some(ext => entry.path.endsWith(ext))
      );
      
      const pairs = [];
      const orphanedTemplates = [];
      const orphanedShapes = [];
      
      for (const template of templates) {
        const shapePath = this.getExpectedShapePath(template.path);
        const shapeExists = await this.fileExists(shapePath);
        
        if (shapeExists) {
          pairs.push({
            template: template.path,
            shape: shapePath,
            templateName: this.getTemplateName(template.path),
            status: 'paired'
          });
        } else {
          orphanedTemplates.push(template.path);
          if (this.strictMode) {
            this.logger.error(`Template missing required shape: ${template.path} -> ${shapePath}`);
          }
        }
      }
      
      // Find orphaned shapes (shapes without templates)
      const shapes = entries.filter(entry => entry.path.endsWith(this.shapeExtension));
      for (const shape of shapes) {
        const templatePath = this.getExpectedTemplatePath(shape.path);
        const templateExists = templates.some(t => t.path === templatePath);
        
        if (!templateExists) {
          orphanedShapes.push(shape.path);
        }
      }
      
      return {
        pairs,
        orphanedTemplates,
        orphanedShapes,
        totalTemplates: templates.length,
        pairedCount: pairs.length,
        coveragePercent: templates.length > 0 ? (pairs.length / templates.length) * 100 : 100
      };
    } catch (error) {
      this.logger.error('Failed to discover template pairs:', error);
      throw new CoLocationError(`Template discovery failed: ${error.message}`, error);
    }
  }

  /**
   * Validate all template-shape pairs
   * @param {string} templatesDir - Templates directory
   * @param {string} dataDir - Directory containing sample data
   * @returns {Object} Validation report for all pairs
   */
  async validateAllPairs(templatesDir, dataDir = null) {
    const discovery = await this.discoverTemplatePairs(templatesDir);
    const validationResults = [];
    
    this.logger.info(`Validating ${discovery.pairs.length} template-shape pairs`);
    
    for (const pair of discovery.pairs) {
      try {
        const result = await this.validateTemplatePair(pair, dataDir);
        validationResults.push({
          ...pair,
          validation: result,
          status: result.conforms ? 'valid' : 'invalid'
        });
      } catch (error) {
        this.logger.error(`Failed to validate pair ${pair.template}:`, error);
        validationResults.push({
          ...pair,
          validation: null,
          status: 'error',
          error: error.message
        });
      }
    }
    
    const validCount = validationResults.filter(r => r.status === 'valid').length;
    const invalidCount = validationResults.filter(r => r.status === 'invalid').length;
    const errorCount = validationResults.filter(r => r.status === 'error').length;
    
    return {
      discovery,
      validationResults,
      summary: {
        total: validationResults.length,
        valid: validCount,
        invalid: invalidCount,
        errors: errorCount,
        successRate: validationResults.length > 0 ? (validCount / validationResults.length) * 100 : 100
      },
      conforms: discovery.orphanedTemplates.length === 0 && invalidCount === 0 && errorCount === 0
    };
  }

  /**
   * Validate a single template-shape pair
   * @param {Object} pair - Template-shape pair object
   * @param {string} dataDir - Directory containing sample data
   * @returns {Object} Validation result
   */
  async validateTemplatePair(pair, dataDir = null) {
    // If no sample data directory provided, just validate shape syntax
    if (!dataDir) {
      return this.validateShapeSyntax(pair.shape);
    }
    
    // Find sample data files for this template
    const sampleDataFiles = await this.findSampleDataFiles(dataDir, pair.templateName);
    
    if (sampleDataFiles.length === 0) {
      this.logger.warn(`No sample data found for template ${pair.templateName}`);
      return this.validateShapeSyntax(pair.shape);
    }
    
    // Validate each sample data file against the shape
    const results = [];
    for (const dataFile of sampleDataFiles) {
      const result = await this.validator.validateFiles(dataFile, pair.shape);
      results.push({
        dataFile,
        result
      });
    }
    
    const allConform = results.every(r => r.result.conforms);
    const totalViolations = results.reduce((sum, r) => sum + r.result.resultCount, 0);
    
    return {
      conforms: allConform,
      results,
      totalViolations,
      sampleCount: results.length
    };
  }

  /**
   * Validate SHACL shape syntax only
   */
  async validateShapeSyntax(shapePath) {
    try {
      const shapesGraph = await this.validator.loadShapes(shapePath);
      const shapeCount = shapesGraph.size;
      
      return {
        conforms: true,
        shapeCount,
        message: `Shape syntax valid (${shapeCount} triples)`
      };
    } catch (error) {
      return {
        conforms: false,
        error: error.message,
        message: `Shape syntax invalid: ${error.message}`
      };
    }
  }

  /**
   * Detect drift between templates and shapes since last build
   * @param {string} templatesDir - Templates directory
   * @param {string} buildCacheDir - Build cache directory
   * @returns {Object} Drift detection report
   */
  async detectDrift(templatesDir, buildCacheDir) {
    const currentPairs = await this.discoverTemplatePairs(templatesDir);
    const cacheFile = join(buildCacheDir, 'template-shape-cache.json');
    
    let cachedPairs = null;
    try {
      const cacheContent = await readFile(cacheFile, 'utf-8');
      cachedPairs = JSON.parse(cacheContent);
    } catch (error) {
      this.logger.info('No build cache found - assuming first build');
      return {
        isFirstBuild: true,
        driftDetected: false,
        currentPairs,
        changes: []
      };
    }
    
    // Compare current vs cached
    const changes = this.detectChanges(cachedPairs, currentPairs);
    const driftDetected = changes.length > 0;
    
    if (driftDetected) {
      this.logger.warn(`Drift detected: ${changes.length} changes since last build`);
      for (const change of changes) {
        this.logger.warn(`  ${change.type}: ${change.description}`);
      }
    }
    
    return {
      isFirstBuild: false,
      driftDetected,
      currentPairs,
      cachedPairs,
      changes
    };
  }

  /**
   * Detect changes between two template-shape pair sets
   */
  detectChanges(oldPairs, newPairs) {
    const changes = [];
    const oldMap = new Map(oldPairs.pairs.map(p => [p.template, p]));
    const newMap = new Map(newPairs.pairs.map(p => [p.template, p]));
    
    // Detect added templates
    for (const [templatePath, pair] of newMap) {
      if (!oldMap.has(templatePath)) {
        changes.push({
          type: 'TEMPLATE_ADDED',
          template: templatePath,
          description: `New template: ${templatePath}`
        });
      }
    }
    
    // Detect removed templates
    for (const [templatePath, pair] of oldMap) {
      if (!newMap.has(templatePath)) {
        changes.push({
          type: 'TEMPLATE_REMOVED',
          template: templatePath,
          description: `Removed template: ${templatePath}`
        });
      }
    }
    
    // Detect orphaned templates (templates without shapes)
    const newOrphans = new Set(newPairs.orphanedTemplates);
    const oldOrphans = new Set(oldPairs.orphanedTemplates || []);
    
    for (const orphan of newOrphans) {
      if (!oldOrphans.has(orphan)) {
        changes.push({
          type: 'SHAPE_MISSING',
          template: orphan,
          description: `Template missing shape: ${orphan}`
        });
      }
    }
    
    // Detect coverage changes
    if (oldPairs.coveragePercent !== newPairs.coveragePercent) {
      changes.push({
        type: 'COVERAGE_CHANGED',
        description: `Coverage changed: ${oldPairs.coveragePercent}% -> ${newPairs.coveragePercent}%`
      });
    }
    
    return changes;
  }

  /**
   * Get expected shape path for a template
   */
  getExpectedShapePath(templatePath) {
    const dir = dirname(templatePath);
    const base = basename(templatePath, extname(templatePath));
    return join(dir, `${base}${this.shapeExtension}`);
  }

  /**
   * Get expected template path for a shape
   */
  getExpectedTemplatePath(shapePath) {
    if (!shapePath.endsWith(this.shapeExtension)) {
      throw new Error(`Invalid shape path: ${shapePath}`);
    }
    
    const dir = dirname(shapePath);
    const base = basename(shapePath, this.shapeExtension);
    
    // Try to find template with any of the supported extensions
    for (const ext of this.templateExtensions) {
      const templatePath = join(dir, `${base}${ext}`);
      return templatePath; // Return first match (caller should check existence)
    }
    
    // Default to .hbs if none found
    return join(dir, `${base}.hbs`);
  }

  /**
   * Get template name from path
   */
  getTemplateName(templatePath) {
    return basename(templatePath, extname(templatePath));
  }

  /**
   * Find sample data files for a template
   */
  async findSampleDataFiles(dataDir, templateName) {
    try {
      const entries = await this.walkDirectory(dataDir);
      const dataFiles = entries.filter(entry => 
        entry.path.endsWith('.ttl') && 
        (entry.path.includes(templateName) || entry.path.includes('sample'))
      );
      
      return dataFiles.map(f => f.path);
    } catch (error) {
      this.logger.warn(`Cannot read data directory ${dataDir}:`, error);
      return [];
    }
  }

  /**
   * Recursively walk directory and return all files
   */
  async walkDirectory(dir) {
    const entries = [];
    
    try {
      const items = await readdir(dir);
      
      for (const item of items) {
        const fullPath = join(dir, item);
        const stats = await stat(fullPath);
        
        if (stats.isDirectory()) {
          const subEntries = await this.walkDirectory(fullPath);
          entries.push(...subEntries);
        } else {
          entries.push({
            path: fullPath,
            name: item,
            size: stats.size,
            mtime: stats.mtime
          });
        }
      }
    } catch (error) {
      // Directory might not exist or be readable
      this.logger.debug(`Cannot read directory ${dir}:`, error.message);
    }
    
    return entries;
  }

  /**
   * Check if file exists
   */
  async fileExists(path) {
    try {
      await stat(path);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Save template-shape cache for drift detection
   */
  async saveCache(templatesDir, buildCacheDir) {
    const pairs = await this.discoverTemplatePairs(templatesDir);
    const cacheFile = join(buildCacheDir, 'template-shape-cache.json');
    
    try {
      const cacheData = {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        ...pairs
      };
      
      await writeFile(cacheFile, JSON.stringify(cacheData, null, 2));
      this.logger.info(`Saved template-shape cache: ${cacheFile}`);
    } catch (error) {
      this.logger.error('Failed to save cache:', error);
      throw new CoLocationError(`Cache save failed: ${error.message}`, error);
    }
  }
}

/**
 * Custom error class for co-location errors
 */
export class CoLocationError extends Error {
  constructor(message, cause = null) {
    super(message);
    this.name = 'CoLocationError';
    this.cause = cause;
  }
}

/**
 * Factory function for creating colocator instances
 */
export function createTemplateShapeColocator(options = {}) {
  return new TemplateShapeColocator(options);
}

/**
 * Utility for quick template-shape validation
 */
export async function validateTemplateShapes(templatesDir, dataDir = null, options = {}) {
  const colocator = createTemplateShapeColocator(options);
  return colocator.validateAllPairs(templatesDir, dataDir);
}
