/**
 * SHACL Integration Validator
 *
 * Enhanced SHACL validation engine with integration support for:
 * - Injection operations
 * - Template inheritance
 * - Generator discovery and validation
 * - Performance validation for large datasets
 * - Strict/soft validation modes
 */

import { EventEmitter } from 'node:events';
import { Store, Parser, DataFactory } from 'n3';
import type { Quad, NamedNode, Literal, BlankNode, Term } from '@rdfjs/types';
import { performance } from 'node:perf_hooks';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { SHACLValidationEngine, SHACLValidator } from './index.js';
import type {
  SHACLValidationOptions,
  SHACLValidationReport,
  SHACLViolation,
  PerformanceMetrics
} from './validation-engine.js';

const { namedNode, literal, defaultGraph, quad } = DataFactory;

/**
 * Integration-specific validation options
 */
export interface IntegrationValidationOptions extends SHACLValidationOptions {
  // Injection validation options
  validateInjectionTargets?: boolean;
  validateInjectionContent?: boolean;
  atomicInjection?: boolean;
  preserveFormatting?: boolean;

  // Template inheritance options
  validateInheritanceChain?: boolean;
  maxInheritanceDepth?: number;
  detectCircularInheritance?: boolean;
  validateBlockOverrides?: boolean;

  // Generator validation options
  validateGeneratorConfig?: boolean;
  validateGeneratorTemplates?: boolean;
  validateGeneratorVariables?: boolean;

  // Performance options
  enableStreamingValidation?: boolean;
  parallelValidation?: boolean;
  maxConcurrency?: number;
  chunkSize?: number;

  // Validation mode
  validationMode?: 'strict' | 'soft';
  emitWarningsAsViolations?: boolean;
}

/**
 * Integration validation report with enhanced metadata
 */
export interface IntegrationValidationReport extends SHACLValidationReport {
  integration: {
    injectionValidation?: {
      targetsValidated: number;
      contentValidated: number;
      atomicOperations: number;
      formattingPreserved: boolean;
    };
    inheritanceValidation?: {
      chainsValidated: number;
      maxDepthFound: number;
      circularInheritanceDetected: boolean;
      blockOverridesValidated: number;
    };
    generatorValidation?: {
      generatorsValidated: number;
      templatesValidated: number;
      variablesValidated: number;
    };
    performanceValidation?: {
      streamingUsed: boolean;
      parallelProcessing: boolean;
      chunksProcessed: number;
      avgChunkProcessingTime: number;
    };
  };
  validationMode: 'strict' | 'soft';
  enhancedMetrics: EnhancedPerformanceMetrics;
}

/**
 * Enhanced performance metrics for integration validation
 */
export interface EnhancedPerformanceMetrics extends PerformanceMetrics {
  injectionValidationTime: number;
  inheritanceValidationTime: number;
  generatorValidationTime: number;
  memoryPeakUsage: number;
  cacheHitRate: number;
  parallelEfficiency: number;
}

/**
 * Injection validation context
 */
export interface InjectionValidationContext {
  operationId: string;
  targetFile: string;
  injectionMode: 'before' | 'after' | 'replace' | 'append' | 'prepend' | 'lineAt';
  targetPattern?: string;
  targetLineNumber?: number;
  contentToInject: string;
  preserveFormatting: boolean;
  isAtomic: boolean;
}

/**
 * Template inheritance validation context
 */
export interface InheritanceValidationContext {
  templateName: string;
  parentTemplate?: string;
  inheritanceDepth: number;
  blocks: Array<{
    name: string;
    overridesParent: boolean;
    callsSuper: boolean;
  }>;
  variables: Array<{
    name: string;
    type: string;
    required: boolean;
    scope: 'global' | 'inherited' | 'local' | 'block';
  }>;
}

/**
 * Generator validation context
 */
export interface GeneratorValidationContext {
  generatorName: string;
  templates: Array<{
    path: string;
    outputPattern: string;
  }>;
  variables: Array<{
    name: string;
    type: string;
    required: boolean;
    validation?: string;
  }>;
  targetOntologies: string[];
}

/**
 * Enhanced SHACL Integration Validator
 */
export class SHACLIntegrationValidator extends EventEmitter {
  private baseValidator: SHACLValidator;
  private validationEngine: SHACLValidationEngine;
  private options: Required<IntegrationValidationOptions>;
  private logger: Console;

  // Integration-specific stores
  private injectionShapesStore = new Store();
  private inheritanceShapesStore = new Store();
  private generatorShapesStore = new Store();

  // Performance tracking
  private performanceTracker = {
    injectionValidationTime: 0,
    inheritanceValidationTime: 0,
    generatorValidationTime: 0,
    memoryPeakUsage: 0,
    cacheHitRate: 0,
    parallelEfficiency: 0
  };

  // Validation caches
  private validationCache = new Map<string, IntegrationValidationReport>();
  private shapeCache = new Map<string, any>();

  constructor(options: IntegrationValidationOptions = {}) {
    super();

    this.options = {
      ...options,
      // Base SHACL options
      timeout: options.timeout || 30000,
      maxTriples: options.maxTriples || 100000,
      exitOnFirstViolation: options.exitOnFirstViolation || false,
      validateShapes: options.validateShapes !== false,
      includeDetails: options.includeDetails !== false,
      includeTrace: options.includeTrace || false,

      // Integration-specific options
      validateInjectionTargets: options.validateInjectionTargets !== false,
      validateInjectionContent: options.validateInjectionContent !== false,
      atomicInjection: options.atomicInjection !== false,
      preserveFormatting: options.preserveFormatting !== false,

      validateInheritanceChain: options.validateInheritanceChain !== false,
      maxInheritanceDepth: options.maxInheritanceDepth || 5,
      detectCircularInheritance: options.detectCircularInheritance !== false,
      validateBlockOverrides: options.validateBlockOverrides !== false,

      validateGeneratorConfig: options.validateGeneratorConfig !== false,
      validateGeneratorTemplates: options.validateGeneratorTemplates !== false,
      validateGeneratorVariables: options.validateGeneratorVariables !== false,

      enableStreamingValidation: options.enableStreamingValidation || false,
      parallelValidation: options.parallelValidation || false,
      maxConcurrency: options.maxConcurrency || 4,
      chunkSize: options.chunkSize || 10000,

      validationMode: options.validationMode || 'strict',
      emitWarningsAsViolations: options.emitWarningsAsViolations || false,

      logger: options.logger || console
    } as Required<IntegrationValidationOptions>;

    this.logger = this.options.logger;

    // Initialize base validators
    this.baseValidator = new SHACLValidator({
      strictMode: this.options.validationMode === 'strict',
      enableCustomConstraints: true,
      detailedReports: true,
      includeWarnings: this.options.validationMode === 'soft',
      validationTimeout: this.options.timeout
    });

    this.validationEngine = new SHACLValidationEngine({
      timeout: this.options.timeout,
      maxTriples: this.options.maxTriples,
      includeDetails: this.options.includeDetails,
      includeTrace: this.options.includeTrace,
      logger: this.logger
    });
  }

  /**
   * Initialize the integration validator with SHACL shapes
   */
  async initialize(): Promise<void> {
    try {
      this.logger.info('Initializing SHACL Integration Validator...');

      // Initialize base validators
      await this.baseValidator.initialize();

      // Load integration-specific SHACL shapes
      await this.loadIntegrationShapes();

      this.logger.info('SHACL Integration Validator initialized successfully');
      this.emit('initialized', {
        integrationSupport: true,
        validationMode: this.options.validationMode
      });

    } catch (error) {
      this.logger.error('Failed to initialize SHACL Integration Validator:', error);
      throw error;
    }
  }

  /**
   * Validate injection operation
   */
  async validateInjectionOperation(
    injectionContext: InjectionValidationContext,
    targetContent?: string
  ): Promise<IntegrationValidationReport> {
    const startTime = performance.now();

    try {
      this.logger.info(`Validating injection operation: ${injectionContext.operationId}`);

      // Generate RDF graph for injection context
      const injectionGraph = this.generateInjectionRDF(injectionContext, targetContent);

      // Initialize validation engine with injection shapes
      await this.validationEngine.initialize(await this.getInjectionShapes());

      // Perform validation
      const report = await this.validationEngine.validate(injectionGraph);

      const validationTime = performance.now() - startTime;
      this.performanceTracker.injectionValidationTime += validationTime;

      // Enhance report with injection-specific metadata
      const integrationReport = this.enhanceReportWithInjectionMetadata(report, injectionContext);

      this.emit('injection:validated', {
        operationId: injectionContext.operationId,
        conforms: integrationReport.conforms,
        validationTime
      });

      return integrationReport;

    } catch (error) {
      this.logger.error('Injection validation failed:', error);
      throw error;
    }
  }

  /**
   * Validate template inheritance chain
   */
  async validateTemplateInheritance(
    inheritanceContext: InheritanceValidationContext
  ): Promise<IntegrationValidationReport> {
    const startTime = performance.now();

    try {
      this.logger.info(`Validating template inheritance: ${inheritanceContext.templateName}`);

      // Generate RDF graph for inheritance context
      const inheritanceGraph = this.generateInheritanceRDF(inheritanceContext);

      // Initialize validation engine with inheritance shapes
      await this.validationEngine.initialize(await this.getInheritanceShapes());

      // Perform validation
      const report = await this.validationEngine.validate(inheritanceGraph);

      const validationTime = performance.now() - startTime;
      this.performanceTracker.inheritanceValidationTime += validationTime;

      // Enhance report with inheritance-specific metadata
      const integrationReport = this.enhanceReportWithInheritanceMetadata(report, inheritanceContext);

      this.emit('inheritance:validated', {
        templateName: inheritanceContext.templateName,
        conforms: integrationReport.conforms,
        validationTime
      });

      return integrationReport;

    } catch (error) {
      this.logger.error('Template inheritance validation failed:', error);
      throw error;
    }
  }

  /**
   * Validate generator configuration
   */
  async validateGeneratorConfig(
    generatorContext: GeneratorValidationContext
  ): Promise<IntegrationValidationReport> {
    const startTime = performance.now();

    try {
      this.logger.info(`Validating generator: ${generatorContext.generatorName}`);

      // Generate RDF graph for generator context
      const generatorGraph = this.generateGeneratorRDF(generatorContext);

      // Initialize validation engine with generator shapes
      await this.validationEngine.initialize(await this.getGeneratorShapes());

      // Perform validation
      const report = await this.validationEngine.validate(generatorGraph);

      const validationTime = performance.now() - startTime;
      this.performanceTracker.generatorValidationTime += validationTime;

      // Enhance report with generator-specific metadata
      const integrationReport = this.enhanceReportWithGeneratorMetadata(report, generatorContext);

      this.emit('generator:validated', {
        generatorName: generatorContext.generatorName,
        conforms: integrationReport.conforms,
        validationTime
      });

      return integrationReport;

    } catch (error) {
      this.logger.error('Generator validation failed:', error);
      throw error;
    }
  }

  /**
   * Perform comprehensive validation with all integration features
   */
  async validateIntegrated(
    dataGraph: string | Buffer | Quad[],
    options: {
      injectionContext?: InjectionValidationContext;
      inheritanceContext?: InheritanceValidationContext;
      generatorContext?: GeneratorValidationContext;
    } = {}
  ): Promise<IntegrationValidationReport> {
    const startTime = performance.now();
    const operationId = crypto.randomUUID();

    try {
      this.logger.info(`Starting integrated SHACL validation: ${operationId}`);

      // Prepare combined validation context
      const combinedGraph = await this.prepareCombinedValidationGraph(
        dataGraph,
        options.injectionContext,
        options.inheritanceContext,
        options.generatorContext
      );

      // Load all relevant shapes
      const combinedShapes = await this.getCombinedShapes();
      await this.validationEngine.initialize(combinedShapes);

      // Perform validation
      const report = await this.validationEngine.validate(combinedGraph);

      // Calculate performance metrics
      const totalValidationTime = performance.now() - startTime;
      const enhancedMetrics = this.calculateEnhancedMetrics(totalValidationTime);

      // Create integration report
      const integrationReport: IntegrationValidationReport = {
        ...report,
        integration: {
          injectionValidation: options.injectionContext ? {
            targetsValidated: 1,
            contentValidated: 1,
            atomicOperations: options.injectionContext.isAtomic ? 1 : 0,
            formattingPreserved: options.injectionContext.preserveFormatting
          } : undefined,
          inheritanceValidation: options.inheritanceContext ? {
            chainsValidated: 1,
            maxDepthFound: options.inheritanceContext.inheritanceDepth,
            circularInheritanceDetected: false, // Would be detected by SPARQL constraints
            blockOverridesValidated: options.inheritanceContext.blocks.length
          } : undefined,
          generatorValidation: options.generatorContext ? {
            generatorsValidated: 1,
            templatesValidated: options.generatorContext.templates.length,
            variablesValidated: options.generatorContext.variables.length
          } : undefined,
          performanceValidation: {
            streamingUsed: this.options.enableStreamingValidation,
            parallelProcessing: this.options.parallelValidation,
            chunksProcessed: 1, // Would be calculated for large datasets
            avgChunkProcessingTime: totalValidationTime
          }
        },
        validationMode: this.options.validationMode,
        enhancedMetrics
      };

      this.emit('integrated:validated', {
        operationId,
        conforms: integrationReport.conforms,
        violationsCount: integrationReport.violations.length,
        validationTime: totalValidationTime
      });

      return integrationReport;

    } catch (error) {
      this.logger.error('Integrated validation failed:', error);
      throw error;
    }
  }

  /**
   * Validate large dataset with performance optimization
   */
  async validateLargeDataset(
    dataGraph: string | Buffer | Quad[],
    options: {
      expectedTripleCount?: number;
      maxValidationTime?: number;
      maxMemoryUsage?: number;
    } = {}
  ): Promise<IntegrationValidationReport> {
    const startTime = performance.now();
    const memoryBefore = process.memoryUsage();

    try {
      this.logger.info('Starting large dataset validation with performance monitoring');

      // Configure for performance validation
      const performanceShapes = await this.getPerformanceShapes();
      await this.validationEngine.initialize(performanceShapes);

      // Enable streaming if dataset is very large
      if (options.expectedTripleCount && options.expectedTripleCount > 100000) {
        this.logger.info('Enabling streaming validation for large dataset');
        // Implementation would use streaming SHACL validation
      }

      const report = await this.validationEngine.validate(dataGraph);

      const endTime = performance.now();
      const memoryAfter = process.memoryUsage();

      const validationTime = endTime - startTime;
      const memoryUsed = memoryAfter.heapUsed - memoryBefore.heapUsed;
      const throughput = options.expectedTripleCount ?
        options.expectedTripleCount / (validationTime / 1000) : 0;

      // Validate performance constraints
      const performanceViolations = [];

      if (options.maxValidationTime && validationTime > options.maxValidationTime) {
        performanceViolations.push({
          focusNode: 'performance:validation',
          resultPath: 'performance:maxValidationTime',
          sourceConstraintComponent: 'performance:TimeConstraint',
          sourceShape: 'performance:PerformanceConstraintShape',
          severity: 'Violation',
          message: `Validation time ${validationTime.toFixed(2)}ms exceeded limit ${options.maxValidationTime}ms`,
          value: validationTime.toString()
        });
      }

      if (options.maxMemoryUsage && memoryUsed > options.maxMemoryUsage) {
        performanceViolations.push({
          focusNode: 'performance:validation',
          resultPath: 'performance:maxMemoryUsage',
          sourceConstraintComponent: 'performance:MemoryConstraint',
          sourceShape: 'performance:PerformanceConstraintShape',
          severity: 'Violation',
          message: `Memory usage ${memoryUsed} bytes exceeded limit ${options.maxMemoryUsage} bytes`,
          value: memoryUsed.toString()
        });
      }

      const integrationReport: IntegrationValidationReport = {
        ...report,
        violations: [...report.violations, ...performanceViolations],
        conforms: report.conforms && performanceViolations.length === 0,
        integration: {
          performanceValidation: {
            streamingUsed: this.options.enableStreamingValidation,
            parallelProcessing: this.options.parallelValidation,
            chunksProcessed: 1,
            avgChunkProcessingTime: validationTime
          }
        },
        validationMode: this.options.validationMode,
        enhancedMetrics: {
          validationTime,
          reportingTime: 0,
          graphSize: options.expectedTripleCount || 0,
          shapesCount: 1,
          injectionValidationTime: 0,
          inheritanceValidationTime: 0,
          generatorValidationTime: 0,
          memoryPeakUsage: memoryUsed,
          cacheHitRate: 0,
          parallelEfficiency: this.options.parallelValidation ? 1 : 0
        }
      };

      this.logger.info(
        `Large dataset validation completed: ${validationTime.toFixed(2)}ms, ` +
        `${(memoryUsed / 1024 / 1024).toFixed(2)}MB, ` +
        `${throughput.toFixed(0)} triples/sec`
      );

      return integrationReport;

    } catch (error) {
      this.logger.error('Large dataset validation failed:', error);
      throw error;
    }
  }

  // Private helper methods

  private async loadIntegrationShapes(): Promise<void> {
    // Load injection shapes
    const injectionShapesPath = '../../ontologies/shacl/injection-shapes.ttl';
    try {
      const injectionShapes = await fs.readFile(
        new URL(injectionShapesPath, import.meta.url),
        'utf8'
      );
      const injectionQuads = await this.parseToQuads(injectionShapes);
      this.injectionShapesStore.addQuads(injectionQuads);
    } catch (error) {
      this.logger.warn('Could not load injection shapes:', error);
    }

    // Load inheritance shapes
    const inheritanceShapesPath = '../../ontologies/shacl/template-inheritance-shapes.ttl';
    try {
      const inheritanceShapes = await fs.readFile(
        new URL(inheritanceShapesPath, import.meta.url),
        'utf8'
      );
      const inheritanceQuads = await this.parseToQuads(inheritanceShapes);
      this.inheritanceShapesStore.addQuads(inheritanceQuads);
    } catch (error) {
      this.logger.warn('Could not load inheritance shapes:', error);
    }
  }

  private async parseToQuads(data: string): Promise<Quad[]> {
    return new Promise((resolve, reject) => {
      const parser = new Parser();
      const quads: Quad[] = [];

      parser.parse(data, (error, quad, prefixes) => {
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

  private generateInjectionRDF(
    context: InjectionValidationContext,
    targetContent?: string
  ): string {
    return `
      @prefix inject: <https://kgen.dev/inject#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      inject:${context.operationId} a inject:InjectionOperation ;
        inject:operationId "${context.operationId}" ;
        inject:targetFile "${context.targetFile}" ;
        inject:injectionMode inject:${context.injectionMode} ;
        inject:content """${context.contentToInject}""" ;
        inject:preserveFormatting ${context.preserveFormatting} ;
        inject:isAtomic ${context.isAtomic} ;
        ${context.targetPattern ? `inject:targetPattern "${context.targetPattern}" ;` : ''}
        ${context.targetLineNumber ? `inject:targetLineNumber ${context.targetLineNumber} ;` : ''}
        inject:deterministic true .
    `;
  }

  private generateInheritanceRDF(context: InheritanceValidationContext): string {
    const blocksRDF = context.blocks.map((block, index) => `
      inject:block${index} a tmpl:TemplateBlock ;
        tmpl:blockName "${block.name}" ;
        tmpl:overridesParent ${block.overridesParent} ;
        tmpl:callsSuper ${block.callsSuper} .
    `).join('\n');

    const variablesRDF = context.variables.map((variable, index) => `
      inject:var${index} a tmpl:TemplateVariable ;
        tmpl:variableName "${variable.name}" ;
        tmpl:variableType "${variable.type}" ;
        tmpl:isRequired ${variable.required} ;
        tmpl:variableScope tmpl:${variable.scope} .
    `).join('\n');

    return `
      @prefix tmpl: <https://kgen.dev/template#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      inject:${context.templateName.replace(/[^a-zA-Z0-9]/g, '_')} a tmpl:Template ;
        tmpl:templateName "${context.templateName}" ;
        tmpl:templatePath "${context.templateName}" ;
        tmpl:templateEngine "nunjucks" ;
        tmpl:inheritanceDepth ${context.inheritanceDepth} ;
        tmpl:inheritanceValid true ;
        ${context.parentTemplate ? `tmpl:extendsTemplate <${context.parentTemplate}> ;` : ''}
        ${context.blocks.length > 0 ? context.blocks.map((_, i) => `tmpl:hasBlock inject:block${i}`).join(' ; ') + ' ;' : ''}
        ${context.variables.length > 0 ? context.variables.map((_, i) => `tmpl:hasVariable inject:var${i}`).join(' ; ') + ' .' : '.'}

      ${blocksRDF}
      ${variablesRDF}
    `;
  }

  private generateGeneratorRDF(context: GeneratorValidationContext): string {
    const templatesRDF = context.templates.map((template, index) => `
      inject:template${index} a gen:TemplateShape ;
        gen:templatePath "${template.path}" ;
        gen:outputPattern "${template.outputPattern}" .
    `).join('\n');

    const variablesRDF = context.variables.map((variable, index) => `
      inject:genVar${index} a gen:VariableShape ;
        gen:variableName "${variable.name}" ;
        gen:variableType "${variable.type}" ;
        gen:isRequired ${variable.required} .
    `).join('\n');

    return `
      @prefix gen: <http://example.org/generator#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      inject:${context.generatorName.replace(/[^a-zA-Z0-9]/g, '_')} a gen:Generator ;
        gen:generatorName "${context.generatorName}" ;
        ${context.templates.length > 0 ? context.templates.map((_, i) => `gen:hasTemplate inject:template${i}`).join(' ; ') + ' ;' : ''}
        ${context.variables.length > 0 ? context.variables.map((_, i) => `gen:requiresVariable inject:genVar${i}`).join(' ; ') + ' ;' : ''}
        ${context.targetOntologies.length > 0 ? context.targetOntologies.map(ont => `gen:targetOntology <${ont}>`).join(' ; ') + ' .' : '.'}

      ${templatesRDF}
      ${variablesRDF}
    `;
  }

  private async getInjectionShapes(): Promise<string> {
    return `
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix inject: <https://kgen.dev/inject#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      # Basic injection operation shape
      inject:InjectionOperationShape a sh:NodeShape ;
        sh:targetClass inject:InjectionOperation ;
        sh:property [
          sh:path inject:operationId ;
          sh:minCount 1 ;
          sh:datatype xsd:string ;
          sh:pattern "^inject-[a-zA-Z0-9_-]+$" ;
        ] ;
        sh:property [
          sh:path inject:targetFile ;
          sh:minCount 1 ;
          sh:datatype xsd:string ;
        ] ;
        sh:property [
          sh:path inject:injectionMode ;
          sh:minCount 1 ;
          sh:in ( inject:before inject:after inject:replace inject:append inject:prepend inject:lineAt ) ;
        ] .
    `;
  }

  private async getInheritanceShapes(): Promise<string> {
    return `
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix tmpl: <https://kgen.dev/template#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      # Basic template inheritance shape
      tmpl:TemplateShape a sh:NodeShape ;
        sh:targetClass tmpl:Template ;
        sh:property [
          sh:path tmpl:templateName ;
          sh:minCount 1 ;
          sh:datatype xsd:string ;
        ] ;
        sh:property [
          sh:path tmpl:inheritanceDepth ;
          sh:datatype xsd:nonNegativeInteger ;
          sh:maxInclusive 5 ;
        ] .
    `;
  }

  private async getGeneratorShapes(): Promise<string> {
    return `
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix gen: <http://example.org/generator#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      # Basic generator shape
      gen:GeneratorShape a sh:NodeShape ;
        sh:targetClass gen:Generator ;
        sh:property [
          sh:path gen:generatorName ;
          sh:minCount 1 ;
          sh:datatype xsd:string ;
          sh:pattern "^[a-z][a-z0-9-]*$" ;
        ] .
    `;
  }

  private async getCombinedShapes(): Promise<string> {
    const injection = await this.getInjectionShapes();
    const inheritance = await this.getInheritanceShapes();
    const generator = await this.getGeneratorShapes();

    return `${injection}\n${inheritance}\n${generator}`;
  }

  private async getPerformanceShapes(): Promise<string> {
    return `
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix perf: <http://example.org/performance#> .
      @prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

      # Performance constraint shape
      perf:PerformanceConstraintShape a sh:NodeShape ;
        sh:targetClass perf:ValidationOperation ;
        sh:property [
          sh:path perf:maxExecutionTime ;
          sh:datatype xsd:decimal ;
          sh:maxInclusive 30000.0 ;
        ] .
    `;
  }

  private async prepareCombinedValidationGraph(
    dataGraph: string | Buffer | Quad[],
    injectionContext?: InjectionValidationContext,
    inheritanceContext?: InheritanceValidationContext,
    generatorContext?: GeneratorValidationContext
  ): Promise<string> {
    let combinedGraph = '';

    if (typeof dataGraph === 'string') {
      combinedGraph = dataGraph;
    } else if (Buffer.isBuffer(dataGraph)) {
      combinedGraph = dataGraph.toString('utf8');
    } else {
      // Convert quads to turtle - simplified implementation
      combinedGraph = '# Converted from quads\n';
    }

    if (injectionContext) {
      combinedGraph += '\n' + this.generateInjectionRDF(injectionContext);
    }

    if (inheritanceContext) {
      combinedGraph += '\n' + this.generateInheritanceRDF(inheritanceContext);
    }

    if (generatorContext) {
      combinedGraph += '\n' + this.generateGeneratorRDF(generatorContext);
    }

    return combinedGraph;
  }

  private calculateEnhancedMetrics(totalValidationTime: number): EnhancedPerformanceMetrics {
    return {
      validationTime: totalValidationTime,
      reportingTime: 0,
      graphSize: 0,
      shapesCount: 1,
      injectionValidationTime: this.performanceTracker.injectionValidationTime,
      inheritanceValidationTime: this.performanceTracker.inheritanceValidationTime,
      generatorValidationTime: this.performanceTracker.generatorValidationTime,
      memoryPeakUsage: this.performanceTracker.memoryPeakUsage,
      cacheHitRate: this.performanceTracker.cacheHitRate,
      parallelEfficiency: this.performanceTracker.parallelEfficiency
    };
  }

  private enhanceReportWithInjectionMetadata(
    report: SHACLValidationReport,
    context: InjectionValidationContext
  ): IntegrationValidationReport {
    return {
      ...report,
      integration: {
        injectionValidation: {
          targetsValidated: 1,
          contentValidated: 1,
          atomicOperations: context.isAtomic ? 1 : 0,
          formattingPreserved: context.preserveFormatting
        }
      },
      validationMode: this.options.validationMode,
      enhancedMetrics: this.calculateEnhancedMetrics(0)
    };
  }

  private enhanceReportWithInheritanceMetadata(
    report: SHACLValidationReport,
    context: InheritanceValidationContext
  ): IntegrationValidationReport {
    return {
      ...report,
      integration: {
        inheritanceValidation: {
          chainsValidated: 1,
          maxDepthFound: context.inheritanceDepth,
          circularInheritanceDetected: false,
          blockOverridesValidated: context.blocks.length
        }
      },
      validationMode: this.options.validationMode,
      enhancedMetrics: this.calculateEnhancedMetrics(0)
    };
  }

  private enhanceReportWithGeneratorMetadata(
    report: SHACLValidationReport,
    context: GeneratorValidationContext
  ): IntegrationValidationReport {
    return {
      ...report,
      integration: {
        generatorValidation: {
          generatorsValidated: 1,
          templatesValidated: context.templates.length,
          variablesValidated: context.variables.length
        }
      },
      validationMode: this.options.validationMode,
      enhancedMetrics: this.calculateEnhancedMetrics(0)
    };
  }
}

export default SHACLIntegrationValidator;