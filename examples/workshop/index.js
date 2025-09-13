/**
 * @fileoverview KGEN Workshop Examples Entry Point
 * @description Main entry point for the KGEN workshop examples package
 * Provides access to bootstrap utilities, validators, and example runners
 */

import KGENBootstrap from './bootstrap/kgen-bootstrap.js';
import WorkshopValidator from './test-workshop.js';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/**
 * Workshop Examples Manager
 * Provides programmatic access to workshop functionality
 */
export class WorkshopExamples {
  constructor() {
    this.workshopDir = __dirname;
    this.bootstrap = new KGENBootstrap();
    this.validator = new WorkshopValidator();
  }

  /**
   * Get workshop information
   * @returns {Object} Workshop metadata
   */
  getInfo() {
    const packagePath = join(__dirname, 'package.json');
    const pkg = JSON.parse(readFileSync(packagePath, 'utf8'));
    
    return {
      name: pkg.name,
      version: pkg.version,
      description: pkg.description,
      workshopDir: this.workshopDir,
      availableExamples: this.getAvailableExamples(),
      availableTutorials: this.getAvailableTutorials()
    };
  }

  /**
   * Get list of available example templates
   * @returns {Array<string>} Template names
   */
  getAvailableExamples() {
    const templatesDir = join(__dirname, '_templates');
    if (!existsSync(templatesDir)) return [];
    
    return [
      'nextjs-app',
      'api-service', 
      'office-report'
    ];
  }

  /**
   * Get list of available tutorials
   * @returns {Array<Object>} Tutorial information
   */
  getAvailableTutorials() {
    return [
      {
        id: '01-getting-started',
        title: 'Getting Started',
        description: 'Introduction to KGEN concepts and first generation',
        duration: '30 minutes',
        level: 'beginner'
      },
      {
        id: '02-deterministic-generation', 
        title: 'Deterministic Generation',
        description: 'Ensuring reproducible builds with KGEN',
        duration: '45 minutes',
        level: 'intermediate'
      },
      {
        id: '03-drift-detection',
        title: 'Drift Detection', 
        description: 'Monitoring for unauthorized changes',
        duration: '60 minutes',
        level: 'advanced'
      }
    ];
  }

  /**
   * Run the bootstrap demonstration
   * @returns {Promise<Object>} Bootstrap results
   */
  async runBootstrap() {
    return await this.bootstrap.run();
  }

  /**
   * Validate workshop integrity
   * @returns {Promise<Object>} Validation results
   */
  async validate() {
    return await this.validator.validate();
  }

  /**
   * Get tutorial content by ID
   * @param {string} tutorialId - Tutorial identifier (e.g., '01-getting-started')
   * @returns {string} Tutorial markdown content
   */
  getTutorial(tutorialId) {
    const tutorialPath = join(__dirname, 'tutorials', `${tutorialId}.md`);
    if (!existsSync(tutorialPath)) {
      throw new Error(`Tutorial not found: ${tutorialId}`);
    }
    return readFileSync(tutorialPath, 'utf8');
  }

  /**
   * Get RDF knowledge data
   * @returns {Object} RDF file contents
   */
  getKnowledgeData() {
    const samplePath = join(__dirname, 'knowledge/sample.ttl');
    const shapesPath = join(__dirname, 'knowledge/shapes.ttl');
    
    return {
      sample: existsSync(samplePath) ? readFileSync(samplePath, 'utf8') : null,
      shapes: existsSync(shapesPath) ? readFileSync(shapesPath, 'utf8') : null
    };
  }
}

// Export main classes and utilities
export { KGENBootstrap, WorkshopValidator };
export default WorkshopExamples;

// Convenience exports for direct access
export const createWorkshop = () => new WorkshopExamples();
export const runBootstrap = async () => {
  const bootstrap = new KGENBootstrap();
  return await bootstrap.run();
};
export const validateWorkshop = async () => {
  const validator = new WorkshopValidator();
  return await validator.validate();
};
