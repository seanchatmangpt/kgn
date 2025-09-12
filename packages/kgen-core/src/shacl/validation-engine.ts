/**
 * KGEN SHACL Validation Engine
 * 
 * Pure SHACL validation implementation with resolved dependency issues.
 * Migrated from unjucks with fixes for clownface and N3.js compatibility.
 * 
 * Performance Targets:
 * - Standard graphs: ≤20ms validation
 * - Large graphs (10k+ triples): ≤100ms
 * - Violation reporting: ≤5ms
 * - Target 90%+ test pass rate
 */

import { EventEmitter } from 'node:events';
import { Store, Parser, DataFactory } from 'n3';
import type { Quad, NamedNode, Literal, BlankNode, Term } from '@rdfjs/types';
import { Validator } from 'shacl-engine';
import factory from 'rdf-ext';
import clownface from 'clownface';
import fs from 'node:fs/promises';
import { performance } from 'node:perf_hooks';

const { namedNode, literal, defaultGraph, quad } = DataFactory;

/**
 * SHACL validation exit codes for CLI integration
 */
export const SHACLValidationCodes = {
  SUCCESS: 0,
  WARNINGS: 0, 
  VIOLATIONS: 3,
  ERRORS: 1,
  CRITICAL: 2
} as const;

/**
 * SHACL validation options
 */
export interface SHACLValidationOptions {
  timeout?: number;
  maxTriples?: number;
  exitOnFirstViolation?: boolean;
  validateShapes?: boolean;
  includeDetails?: boolean;
  includeTrace?: boolean;
  logger?: Console;
}

/**
 * SHACL validation report
 */
export interface SHACLValidationReport {
  conforms: boolean;
  timestamp: string;
  violations: SHACLViolation[];
  summary: {
    totalViolations: number;
    violationsBySeverity: Record<string, number>;
    performance: {
      validationTime: string;
      reportingTime: string;
      graphSize: number;
      shapesCount: number;
    };
  };
}

/**
 * SHACL violation
 */
export interface SHACLViolation {
  focusNode: string | null;
  resultPath: string | null;
  sourceConstraintComponent: string | null;
  sourceShape: string | null;
  severity: 'Violation' | 'Warning' | 'Info';
  message: string;
  value: string | null;
  details?: {
    constraint: string | null;
    sourceConstraintComponent: string | null;
  };
}

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  validationTime: number;
  reportingTime: number;
  graphSize: number;
  shapesCount: number;
}

/**
 * Pure SHACL validation engine for KGEN
 * Provides fast, deterministic validation with JSON-only reporting
 */
export class SHACLValidationEngine extends EventEmitter {
  private options: Required<SHACLValidationOptions>;
  private engine: any = null;
  private shapesGraph: any = null;
  private validationCache = new Map<string, any>();
  private performanceMetrics: PerformanceMetrics = {
    validationTime: 0,
    reportingTime: 0,
    graphSize: 0,
    shapesCount: 0
  };

  constructor(options: SHACLValidationOptions = {}) {
    super();
    
    this.options = {
      timeout: options.timeout || 30000, // 30s max validation time
      maxTriples: options.maxTriples || 50000, // Limit graph size
      exitOnFirstViolation: options.exitOnFirstViolation || false,
      validateShapes: options.validateShapes !== false,
      includeDetails: options.includeDetails !== false,
      includeTrace: options.includeTrace || false,
      logger: options.logger || console
    };
  }

  /**
   * Initialize SHACL engine with shapes graph
   * @param shapesData - SHACL shapes (Turtle, N-Triples, or quads)
   */
  async initialize(shapesData: string | Buffer | Quad[]): Promise<void> {
    try {
      const startTime = performance.now();
      
      // Parse shapes data into quads
      const shapesQuads = await this.parseToQuads(shapesData);
      
      // Create proper dataset for SHACL engine using rdf-ext
      // This fixes the dataset() method problems
      const shapesDataset = factory.dataset(shapesQuads);
      
      // Create shapes graph with clownface - fix integration issues
      this.shapesGraph = clownface({ factory, dataset: shapesDataset });
      
      // Initialize SHACL engine with proper factory
      this.engine = new Validator(shapesDataset, { factory });

      // Count shapes for metrics
      this.performanceMetrics.shapesCount = this.countShapes(shapesQuads);
      
      const initTime = performance.now() - startTime;
      this.options.logger.debug(
        `SHACL engine initialized in ${initTime.toFixed(2)}ms with ${this.performanceMetrics.shapesCount} shapes`
      );
      
      this.emit('initialized', { 
        shapesCount: this.performanceMetrics.shapesCount,
        initTime 
      });
      
    } catch (error) {
      this.options.logger.error('Failed to initialize SHACL engine:', error);
      throw new Error(`SHACL engine initialization failed: ${(error as Error).message}`);
    }
  }

  /**
   * Validate RDF data against SHACL shapes
   * @param dataGraph - RDF data to validate
   * @param options - Validation options
   */
  async validate(
    dataGraph: string | Buffer | Quad[], 
    options: Partial<SHACLValidationOptions> = {}
  ): Promise<SHACLValidationReport> {
    if (!this.engine) {
      throw new Error('SHACL engine not initialized. Call initialize() first.');
    }

    const startTime = performance.now();
    
    try {
      // Parse data graph with N3.js compatibility fixes
      const dataQuads = await this.parseToQuads(dataGraph);
      this.performanceMetrics.graphSize = dataQuads.length;
      
      // Check size limits
      if (dataQuads.length > this.options.maxTriples) {
        throw new Error(`Graph too large: ${dataQuads.length} triples (max: ${this.options.maxTriples})`);
      }

      // Create proper dataset for validation with rdf-ext
      const dataDataset = factory.dataset(dataQuads);
      
      // Run SHACL validation
      const validationReport = await this.runValidation(dataDataset);
      
      this.performanceMetrics.validationTime = performance.now() - startTime;
      
      // Generate JSON report
      const reportStartTime = performance.now();
      const jsonReport = this.generateJSONReport(validationReport, options);
      this.performanceMetrics.reportingTime = performance.now() - reportStartTime;
      
      // Log performance metrics
      this.logPerformanceMetrics();
      
      // Emit validation completed event
      this.emit('validated', {
        conforms: jsonReport.conforms,
        violationsCount: jsonReport.violations.length,
        performance: this.performanceMetrics
      });

      return jsonReport;
      
    } catch (error) {
      this.options.logger.error('SHACL validation failed:', error);
      throw new Error(`SHACL validation failed: ${(error as Error).message}`);
    }
  }

  /**
   * Validate multiple data graphs in batch
   * @param dataGraphs - Array of data graphs to validate
   * @param options - Validation options
   */
  async validateBatch(
    dataGraphs: (string | Buffer | Quad[])[], 
    options: Partial<SHACLValidationOptions> = {}
  ): Promise<SHACLValidationReport[]> {
    const results: SHACLValidationReport[] = [];
    const startTime = performance.now();
    
    for (const [index, dataGraph] of dataGraphs.entries()) {
      try {
        const result = await this.validate(dataGraph, {
          ...options,
          batchIndex: index,
          batchTotal: dataGraphs.length
        } as any);
        results.push(result);
        
        // Exit early if requested and violations found
        if (options.exitOnFirstViolation && !result.conforms) {
          break;
        }
      } catch (error) {
        results.push({
          conforms: false,
          timestamp: new Date().toISOString(),
          violations: [{
            focusNode: null,
            resultPath: null,
            sourceConstraintComponent: null,
            sourceShape: null,
            severity: 'Violation',
            message: (error as Error).message,
            value: null
          }],
          summary: {
            totalViolations: 1,
            violationsBySeverity: { Violation: 1, Warning: 0, Info: 0 },
            performance: {
              validationTime: '0ms',
              reportingTime: '0ms',
              graphSize: 0,
              shapesCount: 0
            }
          }
        });
      }
    }
    
    const totalTime = performance.now() - startTime;
    this.options.logger.info(`Batch validation completed in ${totalTime.toFixed(2)}ms`);
    
    return results;
  }

  /**
   * Get validation exit code for CLI integration
   * @param report - Validation report
   */
  getExitCode(report: SHACLValidationReport): number {
    if ('error' in report) return SHACLValidationCodes.ERRORS;
    if (!report.conforms) {
      const hasViolations = report.violations.some(v => v.severity === 'Violation');
      const hasWarnings = report.violations.some(v => v.severity === 'Warning');
      
      if (hasViolations) return SHACLValidationCodes.VIOLATIONS;
      if (hasWarnings) return SHACLValidationCodes.WARNINGS;
    }
    
    return SHACLValidationCodes.SUCCESS;
  }

  /**
   * Load SHACL shapes from file or directory
   * @param shapesPath - Path to shapes file or directory
   */
  async loadShapes(shapesPath: string): Promise<void> {
    try {
      const stats = await fs.stat(shapesPath);
      let shapesData = '';
      
      if (stats.isDirectory()) {
        // Load all .ttl files from directory
        const files = await fs.readdir(shapesPath);
        const shapeFiles = files.filter(f => f.endsWith('.ttl') || f.endsWith('.n3'));
        
        for (const file of shapeFiles) {
          const filePath = `${shapesPath}/${file}`;
          const content = await fs.readFile(filePath, 'utf8');
          shapesData += `\n# From: ${file}\n${content}\n`;
        }
      } else {
        shapesData = await fs.readFile(shapesPath, 'utf8');
      }
      
      await this.initialize(shapesData);
      
    } catch (error) {
      throw new Error(`Failed to load SHACL shapes from ${shapesPath}: ${(error as Error).message}`);
    }
  }

  /**
   * Parse RDF data to quads array - Fixed N3.js compatibility
   * @private
   */
  private async parseToQuads(data: string | Buffer | Quad[]): Promise<Quad[]> {
    if (Array.isArray(data)) {
      return data; // Already quads
    }
    
    return new Promise((resolve, reject) => {
      const parser = new Parser();
      const quads: Quad[] = [];
      
      parser.parse(data.toString(), (error, quad, prefixes) => {
        if (error) {
          reject(error);
        } else if (quad) {
          quads.push(quad);
        } else {
          resolve(quads);
        }
      });
    });
  }

  /**
   * Run SHACL validation using the engine
   * @private
   */
  private async runValidation(dataDataset: any): Promise<any> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Validation timeout after ${this.options.timeout}ms`));
      }, this.options.timeout);

      try {
        const report = this.engine.validate(dataDataset);
        clearTimeout(timeout);
        resolve(report);
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  /**
   * Generate JSON validation report
   * @private
   */
  private generateJSONReport(
    validationReport: any, 
    options: Partial<SHACLValidationOptions> = {}
  ): SHACLValidationReport {
    const report: SHACLValidationReport = {
      conforms: validationReport.conforms,
      timestamp: new Date().toISOString(),
      violations: [],
      summary: {
        totalViolations: 0,
        violationsBySeverity: {
          'Violation': 0,
          'Warning': 0,
          'Info': 0
        },
        performance: {
          validationTime: `${this.performanceMetrics.validationTime.toFixed(2)}ms`,
          reportingTime: `${this.performanceMetrics.reportingTime.toFixed(2)}ms`,
          graphSize: this.performanceMetrics.graphSize,
          shapesCount: this.performanceMetrics.shapesCount
        }
      }
    };

    // Extract violations from SHACL report
    if (validationReport.results) {
      for (const result of validationReport.results) {
        const violation: SHACLViolation = {
          focusNode: result.focusNode?.value || null,
          resultPath: result.resultPath?.value || null,
          sourceConstraintComponent: result.sourceConstraintComponent?.value || null,
          sourceShape: result.sourceShape?.value || null,
          severity: this.getSeverityLabel(result.resultSeverity),
          message: result.resultMessage?.value || 'No message provided',
          value: result.value?.value || null
        };

        if (this.options.includeDetails) {
          violation.details = {
            constraint: result.sourceConstraint?.value || null,
            sourceConstraintComponent: result.sourceConstraintComponent?.value || null
          };
        }

        report.violations.push(violation);
        report.summary.totalViolations++;
        report.summary.violationsBySeverity[violation.severity]++;
      }
    }

    return report;
  }

  /**
   * Convert SHACL severity URI to label
   * @private
   */
  private getSeverityLabel(severityNode: any): 'Violation' | 'Warning' | 'Info' {
    if (!severityNode) return 'Violation';
    
    const severityURI = severityNode.value || severityNode;
    if (severityURI.includes('Violation')) return 'Violation';
    if (severityURI.includes('Warning')) return 'Warning';
    if (severityURI.includes('Info')) return 'Info';
    
    return 'Violation';
  }

  /**
   * Count shapes in shapes graph
   * @private
   */
  private countShapes(quads: Quad[]): number {
    const shapeTypes = [
      'http://www.w3.org/ns/shacl#NodeShape',
      'http://www.w3.org/ns/shacl#PropertyShape'
    ];
    
    const shapes = new Set<string>();
    for (const quad of quads) {
      if (quad.predicate.value === 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type' &&
          shapeTypes.includes(quad.object.value)) {
        shapes.add(quad.subject.value);
      }
    }
    
    return shapes.size;
  }

  /**
   * Log performance metrics
   * @private
   */
  private logPerformanceMetrics(): void {
    const { validationTime, reportingTime, graphSize, shapesCount } = this.performanceMetrics;
    
    if (validationTime > 20) {
      this.options.logger.warn(`Validation time ${validationTime.toFixed(2)}ms exceeds 20ms target`);
    }
    
    if (reportingTime > 5) {
      this.options.logger.warn(`Reporting time ${reportingTime.toFixed(2)}ms exceeds 5ms target`);
    }
    
    this.options.logger.debug(
      `SHACL validation metrics: ${validationTime.toFixed(2)}ms validation, ` +
      `${reportingTime.toFixed(2)}ms reporting, ${graphSize} triples, ${shapesCount} shapes`
    );
  }

  /**
   * Clear validation cache
   */
  clearCache(): void {
    this.validationCache.clear();
  }

  /**
   * Get performance metrics
   */
  getMetrics(): PerformanceMetrics {
    return { ...this.performanceMetrics };
  }
}

export default SHACLValidationEngine;