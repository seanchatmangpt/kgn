/**
 * KGEN Generator Execution System
 *
 * Handles deterministic execution of generators with variable processing,
 * template rendering, and artifact generation with full provenance tracking.
 *
 * Key Features:
 * - Deterministic variable processing and validation
 * - Content-addressed storage integration
 * - Atomic file operations with rollback
 * - Comprehensive provenance tracking
 * - Performance monitoring and metrics
 * - Parallel template processing
 */

import { readFile, writeFile, mkdir, stat, readdir, rm } from 'fs/promises';
import { existsSync } from 'fs';
import { join, resolve, dirname, relative, extname } from 'path';
import { createHash } from 'crypto';
import YAML from 'yaml';
import { GeneratorDiscovery } from './discovery.js';

/**
 * Default execution configuration
 */
const DEFAULT_CONFIG = {
  deterministic: true,
  atomic: true,
  enableProvenance: true,
  enableMetrics: true,
  enableHooks: false,
  parallel: false,
  maxParallel: 4,
  outputEncoding: 'utf8',
  lineEnding: '\n' // Force LF for deterministic output
};

/**
 * Variable validation patterns
 */
const VALIDATION_PATTERNS = {
  identifier: /^[a-zA-Z_][a-zA-Z0-9_]*$/,
  pascalCase: /^[A-Z][a-zA-Z0-9]*$/,
  camelCase: /^[a-z][a-zA-Z0-9]*$/,
  kebabCase: /^[a-z]+(-[a-z0-9]+)*$/,
  uri: /^https?:\/\/.+/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
};

/**
 * Generator Execution Engine
 */
export class GeneratorExecution {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.discovery = new GeneratorDiscovery(config);
    this.executionHistory = new Map();
    this.createdFiles = new Set(); // Track files for rollback
  }

  /**
   * Execute a generator with variables
   * @param {string} generatorName - Name of generator to execute
   * @param {Object} options - Execution options
   * @returns {Promise<Object>} Execution result with JSON response
   */
  async execute(generatorName, options = {}) {
    const startTime = performance.now();
    const executionId = this._generateExecutionId(generatorName, options);

    try {
      // Validate and prepare execution context
      const context = await this._prepareExecutionContext(generatorName, options);
      if (!context.success) {
        return context; // Return error response
      }

      const { generator, variables, resolvedOptions } = context.data;

      // Pre-execution hooks
      if (this.config.enableHooks && resolvedOptions.hooks) {
        await this._executeHook('pre-generate', { generator, variables, options: resolvedOptions });
      }

      // Validate variables
      const variableValidation = await this._validateVariables(variables, generator.variables);
      if (!variableValidation.valid) {
        return this._createResponse(false, 'VARIABLE_VALIDATION_FAILED',
          'Variable validation failed', {
            validationErrors: variableValidation.errors,
            providedVariables: Object.keys(variables),
            requiredVariables: this._getRequiredVariables(generator.variables)
          });
      }

      // Transform variables according to generator rules
      const transformedVariables = await this._transformVariables(variables, generator);

      // Generate execution plan
      const executionPlan = await this._createExecutionPlan(generator, transformedVariables, resolvedOptions);

      // Execute generation plan
      const generationResult = await this._executeGenerationPlan(executionPlan, resolvedOptions);
      if (!generationResult.success) {
        // Rollback if atomic mode is enabled
        if (this.config.atomic) {
          await this._performRollback(executionId);
        }
        return generationResult;
      }

      // Post-generation processing
      const artifacts = await this._processArtifacts(generationResult.data.artifacts, resolvedOptions);

      // Generate provenance information
      const provenance = await this._generateProvenance(generator, transformedVariables, artifacts, resolvedOptions);

      // Post-execution hooks
      if (this.config.enableHooks && resolvedOptions.hooks) {
        await this._executeHook('post-generate', {
          generator,
          variables: transformedVariables,
          artifacts,
          provenance
        });
      }

      // Record execution in history
      await this._recordExecution(executionId, generator, transformedVariables, artifacts);

      const result = {
        success: true,
        operation: 'generators:execute',
        data: {
          generator: generator.name,
          variables: transformedVariables,
          artifacts: artifacts.map(a => ({
            path: a.path,
            size: a.size,
            contentHash: a.contentHash,
            type: a.type
          })),
          filesGenerated: artifacts.length,
          executionId,
          dryRun: resolvedOptions.dryRun || false
        },
        provenance,
        metadata: {
          executionTime: performance.now() - startTime,
          deterministic: this.config.deterministic,
          kgenVersion: process.env.npm_package_version || '1.0.0',
          timestamp: this._getDeterministicTimestamp()
        }
      };

      // Store in content-addressed storage if enabled
      if (resolvedOptions.storeCas) {
        result.data.casStorage = await this._storeToCAS(artifacts);
      }

      return result;

    } catch (error) {
      // Rollback on error if atomic mode is enabled
      if (this.config.atomic) {
        await this._performRollback(executionId);
      }

      return this._createResponse(false, 'EXECUTION_ERROR',
        `Generator execution failed: ${error.message}`, {
          error: error.message,
          stack: process.env.KGEN_DEBUG ? error.stack : undefined,
          executionId
        });
    } finally {
      this.createdFiles.clear(); // Clear tracking set
    }
  }

  /**
   * Preview generator execution without creating files
   * @param {string} generatorName - Name of generator to preview
   * @param {Object} options - Preview options
   * @returns {Promise<Object>} Preview result
   */
  async preview(generatorName, options = {}) {
    return await this.execute(generatorName, {
      ...options,
      dryRun: true
    });
  }

  /**
   * Get execution history and statistics
   * @param {Object} options - History options
   * @returns {Promise<Object>} Execution history
   */
  async getExecutionHistory(options = {}) {
    const { limit = 10, generator = null } = options;

    let entries = Array.from(this.executionHistory.entries());

    if (generator) {
      entries = entries.filter(([, data]) => data.generator === generator);
    }

    const historyEntries = entries
      .sort((a, b) => b[1].timestamp - a[1].timestamp)
      .slice(0, limit)
      .map(([id, data]) => ({
        executionId: id,
        generator: data.generator,
        timestamp: new Date(data.timestamp).toISOString(),
        duration: data.duration,
        filesGenerated: data.artifacts.length,
        success: data.success
      }));

    return this._createResponse(true, 'EXECUTION_HISTORY_RETRIEVED',
      `Retrieved ${historyEntries.length} execution records`, {
        history: historyEntries,
        totalExecutions: this.executionHistory.size
      });
  }

  /**
   * Clear execution history
   */
  clearHistory() {
    this.executionHistory.clear();
  }

  // Private methods

  async _prepareExecutionContext(generatorName, options) {
    try {
      // Discover and validate generator
      const discoveryResult = await this.discovery.inspect(generatorName, {
        templatesDir: options.templatesDir
      });

      if (!discoveryResult.success) {
        return discoveryResult; // Pass through discovery errors
      }

      const generator = discoveryResult.data;

      // Resolve variables from multiple sources
      const variables = await this._resolveVariables(options, generator);

      // Merge configuration options
      const resolvedOptions = {
        ...this.config,
        ...options,
        outputDir: options.outputDir || options.dest || process.cwd(),
        templatesDir: options.templatesDir || this.config.templatesDir || './templates'
      };

      return this._createResponse(true, 'CONTEXT_PREPARED',
        'Execution context prepared', {
          generator,
          variables,
          resolvedOptions
        });

    } catch (error) {
      return this._createResponse(false, 'CONTEXT_PREPARATION_FAILED',
        `Failed to prepare execution context: ${error.message}`, {
          error: error.message
        });
    }
  }

  async _resolveVariables(options, generator) {
    let variables = {};

    // 1. Load from generator defaults
    if (generator.variables) {
      for (const [name, config] of Object.entries(generator.variables)) {
        if (config.default !== undefined) {
          variables[name] = config.default;
        }
      }
    }

    // 2. Load from variables file
    if (options.variablesFile) {
      try {
        const fileContent = await readFile(options.variablesFile, 'utf8');
        const fileVariables = JSON.parse(fileContent);
        variables = { ...variables, ...fileVariables };
      } catch (error) {
        throw new Error(`Failed to load variables file: ${error.message}`);
      }
    }

    // 3. Load from JSON string
    if (options.variablesJson) {
      try {
        const jsonVariables = JSON.parse(options.variablesJson);
        variables = { ...variables, ...jsonVariables };
      } catch (error) {
        throw new Error(`Invalid variables JSON: ${error.message}`);
      }
    }

    // 4. Override with command-line arguments
    const directVariables = this._extractDirectVariables(options);
    variables = { ...variables, ...directVariables };

    return variables;
  }

  _extractDirectVariables(options) {
    const variables = {};

    // Extract variables that are direct options (not internal options)
    const internalOptions = new Set([
      'templatesDir', 'outputDir', 'dest', 'variablesFile', 'variablesJson',
      'dryRun', 'force', 'atomic', 'hooks', 'parallel', 'storeCas',
      'deterministic', 'cached', 'verbose'
    ]);

    for (const [key, value] of Object.entries(options)) {
      if (!internalOptions.has(key) && !key.startsWith('_')) {
        variables[key] = value;
      }
    }

    return variables;
  }

  async _validateVariables(variables, variableSchema) {
    const errors = [];
    const warnings = [];

    if (!variableSchema) {
      return { valid: true, errors, warnings };
    }

    for (const [name, config] of Object.entries(variableSchema)) {
      const value = variables[name];

      // Check required variables
      if (config.required && (value === undefined || value === null || value === '')) {
        errors.push({
          variable: name,
          code: 'REQUIRED_VARIABLE_MISSING',
          message: `Required variable '${name}' is missing`
        });
        continue;
      }

      // Skip validation if variable is not provided and not required
      if (value === undefined || value === null) {
        continue;
      }

      // Type validation
      if (config.type) {
        const isValid = this._validateVariableType(value, config.type);
        if (!isValid) {
          errors.push({
            variable: name,
            code: 'INVALID_TYPE',
            message: `Variable '${name}' should be of type ${config.type}, got ${typeof value}`
          });
        }
      }

      // Pattern validation
      if (config.validation) {
        const isValid = this._validateVariablePattern(value, config.validation);
        if (!isValid) {
          errors.push({
            variable: name,
            code: 'VALIDATION_FAILED',
            message: config.validationMessage || `Variable '${name}' failed validation`
          });
        }
      }

      // Length validation
      if (typeof value === 'string') {
        if (config.minLength && value.length < config.minLength) {
          errors.push({
            variable: name,
            code: 'TOO_SHORT',
            message: `Variable '${name}' must be at least ${config.minLength} characters`
          });
        }
        if (config.maxLength && value.length > config.maxLength) {
          errors.push({
            variable: name,
            code: 'TOO_LONG',
            message: `Variable '${name}' must be no more than ${config.maxLength} characters`
          });
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  _validateVariableType(value, expectedType) {
    switch (expectedType) {
      case 'string':
        return typeof value === 'string';
      case 'number':
        return typeof value === 'number' && !isNaN(value);
      case 'boolean':
        return typeof value === 'boolean' || value === 'true' || value === 'false';
      case 'array':
        return Array.isArray(value) || (typeof value === 'string' && value.includes(','));
      case 'uri':
        return typeof value === 'string' && VALIDATION_PATTERNS.uri.test(value);
      default:
        return true;
    }
  }

  _validateVariablePattern(value, validation) {
    if (typeof validation === 'string') {
      // Named patterns
      const pattern = VALIDATION_PATTERNS[validation];
      return pattern ? pattern.test(value) : true;
    } else if (validation instanceof RegExp) {
      return validation.test(value);
    } else if (typeof validation === 'function') {
      return validation(value);
    }
    return true;
  }

  async _transformVariables(variables, generator) {
    const transformed = { ...variables };

    // Apply built-in transformations
    for (const [name, value] of Object.entries(transformed)) {
      if (typeof value === 'string') {
        // Array transformation for comma-separated strings
        if (name.endsWith('s') || name === 'properties' || name === 'fields') {
          if (value.includes(',')) {
            transformed[name] = value.split(',').map(s => s.trim());
          }
        }

        // Boolean transformation
        if (value === 'true' || value === 'false') {
          transformed[name] = value === 'true';
        }
      }
    }

    // Apply generator-specific transformations
    if (generator.transformations) {
      for (const [name, transformation] of Object.entries(generator.transformations)) {
        if (transformed[name] !== undefined) {
          transformed[name] = this._applyTransformation(transformed[name], transformation);
        }
      }
    }

    return transformed;
  }

  _applyTransformation(value, transformation) {
    if (typeof transformation === 'function') {
      return transformation(value);
    }

    switch (transformation) {
      case 'pascalCase':
        return this._toPascalCase(value);
      case 'camelCase':
        return this._toCamelCase(value);
      case 'kebabCase':
        return this._toKebabCase(value);
      case 'uppercase':
        return value.toString().toUpperCase();
      case 'lowercase':
        return value.toString().toLowerCase();
      default:
        return value;
    }
  }

  async _createExecutionPlan(generator, variables, options) {
    const plan = {
      generator: generator.name,
      variables,
      templates: [],
      outputDir: options.outputDir,
      deterministic: this.config.deterministic
    };

    // Process templates and determine which ones to include
    for (const template of generator.templates) {
      const shouldInclude = await this._shouldIncludeTemplate(template, variables, generator);

      if (shouldInclude) {
        const outputPath = await this._resolveOutputPath(template, variables, options);

        plan.templates.push({
          templatePath: template.path,
          templateName: template.name,
          outputPath,
          variables: await this._resolveTemplateVariables(template, variables),
          conditional: template.conditional || false
        });
      }
    }

    return plan;
  }

  async _shouldIncludeTemplate(template, variables, generator) {
    // Check conditional inclusion rules
    if (template.conditional && generator.conditions) {
      const condition = generator.conditions[template.name];
      if (condition) {
        return this._evaluateCondition(condition, variables);
      }
    }

    return true; // Include by default
  }

  _evaluateCondition(condition, variables) {
    // Simple condition evaluation
    // In practice, this could use a more sophisticated expression evaluator

    if (typeof condition === 'string') {
      // Simple variable existence check
      return variables[condition] !== undefined && variables[condition] !== false;
    }

    if (typeof condition === 'object') {
      // Object-based conditions like { "variable": "expectedValue" }
      for (const [varName, expectedValue] of Object.entries(condition)) {
        if (variables[varName] !== expectedValue) {
          return false;
        }
      }
      return true;
    }

    return true;
  }

  async _resolveOutputPath(template, variables, options) {
    let outputPath = template.name;

    // Remove template extension
    const templateExt = extname(outputPath);
    if (['.njk', '.j2', '.hbs'].includes(templateExt)) {
      outputPath = outputPath.replace(templateExt, '');
    }

    // Substitute variables in filename
    outputPath = this._substituteVariablesInPath(outputPath, variables);

    // Resolve relative to output directory
    return resolve(options.outputDir, outputPath);
  }

  _substituteVariablesInPath(path, variables) {
    let result = path;

    // Replace {{variable}} patterns in path
    const variablePattern = /\{\{(\w+)\}\}/g;
    result = result.replace(variablePattern, (match, varName) => {
      const value = variables[varName];
      if (value !== undefined) {
        // Transform for filename use
        return this._toKebabCase(value.toString());
      }
      return match;
    });

    return result;
  }

  async _executeGenerationPlan(plan, options) {
    const artifacts = [];
    const errors = [];

    try {
      // Load template engine
      const templateEngine = await this._createTemplateEngine(plan);

      // Process templates (parallel if enabled)
      if (this.config.parallel && plan.templates.length > 1) {
        const results = await this._processTemplatesParallel(plan.templates, templateEngine, options);
        artifacts.push(...results.artifacts);
        errors.push(...results.errors);
      } else {
        for (const template of plan.templates) {
          try {
            const artifact = await this._processTemplate(template, templateEngine, options);
            artifacts.push(artifact);
          } catch (error) {
            errors.push({
              template: template.templateName,
              error: error.message
            });
          }
        }
      }

      if (errors.length > 0) {
        return this._createResponse(false, 'TEMPLATE_PROCESSING_FAILED',
          'Some templates failed to process', {
            errors,
            partialArtifacts: artifacts
          });
      }

      return this._createResponse(true, 'GENERATION_COMPLETED',
        `Generated ${artifacts.length} artifacts`, {
          artifacts
        });

    } catch (error) {
      return this._createResponse(false, 'GENERATION_FAILED',
        `Generation failed: ${error.message}`, {
          error: error.message,
          partialArtifacts: artifacts
        });
    }
  }

  async _createTemplateEngine(plan) {
    // Import template engine dynamically
    const { TemplateEngine } = await import('@kgen/templates');

    return new TemplateEngine({
      templatesDir: dirname(plan.templates[0]?.templatePath || ''),
      deterministicMode: this.config.deterministic,
      strictMode: true
    });
  }

  async _processTemplate(template, templateEngine, options) {
    // Read template content
    const templateContent = await readFile(template.templatePath, 'utf8');

    // Render template
    const renderResult = await templateEngine.renderString(templateContent, template.variables, {
      templatePath: template.templatePath
    });

    if (!renderResult.success) {
      throw new Error(`Template rendering failed: ${renderResult.error}`);
    }

    let content = renderResult.content;

    // Apply deterministic formatting
    if (this.config.deterministic) {
      content = this._normalizeDeterministicOutput(content);
    }

    // Calculate content hash
    const contentHash = createHash('sha256').update(content, 'utf8').digest('hex');

    const artifact = {
      templateName: template.templateName,
      path: template.outputPath,
      content,
      contentHash,
      size: Buffer.byteLength(content, 'utf8'),
      type: this._inferFileType(template.outputPath)
    };

    // Write file if not dry run
    if (!options.dryRun) {
      await this._writeArtifact(artifact, options);
    }

    return artifact;
  }

  async _processTemplatesParallel(templates, templateEngine, options) {
    const maxConcurrent = Math.min(this.config.maxParallel, templates.length);
    const artifacts = [];
    const errors = [];

    // Process in batches
    for (let i = 0; i < templates.length; i += maxConcurrent) {
      const batch = templates.slice(i, i + maxConcurrent);

      const batchPromises = batch.map(async (template) => {
        try {
          const artifact = await this._processTemplate(template, templateEngine, options);
          return { success: true, artifact };
        } catch (error) {
          return {
            success: false,
            error: { template: template.templateName, message: error.message }
          };
        }
      });

      const results = await Promise.all(batchPromises);

      for (const result of results) {
        if (result.success) {
          artifacts.push(result.artifact);
        } else {
          errors.push(result.error);
        }
      }
    }

    return { artifacts, errors };
  }

  async _writeArtifact(artifact, options) {
    // Ensure output directory exists
    await mkdir(dirname(artifact.path), { recursive: true });

    // Check for existing file conflicts
    if (existsSync(artifact.path) && !options.force) {
      throw new Error(`File already exists: ${artifact.path}. Use --force to overwrite.`);
    }

    // Create backup if overwriting
    if (existsSync(artifact.path) && options.force) {
      const backupPath = `${artifact.path}.backup.${Date.now()}`;
      const originalContent = await readFile(artifact.path, 'utf8');
      await writeFile(backupPath, originalContent, 'utf8');
      artifact.backup = backupPath;
    }

    // Write file
    await writeFile(artifact.path, artifact.content, 'utf8');
    this.createdFiles.add(artifact.path);
  }

  async _processArtifacts(artifacts, options) {
    // Add file system metadata
    for (const artifact of artifacts) {
      if (!options.dryRun && existsSync(artifact.path)) {
        const stats = await stat(artifact.path);
        artifact.created = stats.birthtime.toISOString();
        artifact.modified = stats.mtime.toISOString();
      }
    }

    return artifacts;
  }

  async _generateProvenance(generator, variables, artifacts, options) {
    if (!this.config.enableProvenance) {
      return null;
    }

    return {
      generator: {
        name: generator.name,
        version: generator.version || '1.0.0',
        contentHash: generator.contentHash
      },
      execution: {
        timestamp: this._getDeterministicTimestamp(),
        kgenVersion: process.env.npm_package_version || '1.0.0',
        nodeVersion: process.version,
        platform: process.platform
      },
      inputs: {
        variables: this._sanitizeVariables(variables),
        options: this._sanitizeOptions(options)
      },
      outputs: {
        artifacts: artifacts.map(a => ({
          path: relative(process.cwd(), a.path),
          contentHash: a.contentHash,
          size: a.size
        })),
        totalSize: artifacts.reduce((sum, a) => sum + a.size, 0)
      }
    };
  }

  async _storeToCAS(artifacts) {
    // This would integrate with a real content-addressed storage system
    // For now, return mock data
    return {
      enabled: true,
      artifacts: artifacts.map(artifact => ({
        hash: artifact.contentHash,
        refs: [`cas://${artifact.contentHash}`],
        size: artifact.size
      }))
    };
  }

  async _performRollback(executionId) {
    try {
      // Remove created files
      for (const filePath of this.createdFiles) {
        if (existsSync(filePath)) {
          await rm(filePath, { force: true });
        }
      }

      // Remove empty directories
      for (const filePath of this.createdFiles) {
        const dir = dirname(filePath);
        try {
          const entries = await readdir(dir);
          if (entries.length === 0) {
            await rm(dir, { recursive: true });
          }
        } catch {
          // Ignore errors when cleaning up directories
        }
      }

    } catch (error) {
      console.warn(`Rollback warning: ${error.message}`);
    }
  }

  async _executeHook(hookName, context) {
    // Hook execution would be implemented here
    // For now, this is a placeholder
    console.log(`Executing hook: ${hookName}`);
  }

  async _recordExecution(executionId, generator, variables, artifacts) {
    this.executionHistory.set(executionId, {
      generator: generator.name,
      timestamp: Date.now(),
      variables: this._sanitizeVariables(variables),
      artifacts: artifacts.map(a => ({
        path: relative(process.cwd(), a.path),
        size: a.size
      })),
      success: true
    });
  }

  async _resolveTemplateVariables(template, variables) {
    // Template-specific variable resolution
    return variables;
  }

  _normalizeDeterministicOutput(content) {
    // Normalize line endings to LF
    let normalized = content.replace(/\r\n|\r/g, '\n');

    // Ensure content ends with single newline
    normalized = normalized.replace(/\n+$/, '\n');

    // Normalize whitespace in specific contexts if needed
    // This could be made more sophisticated based on file type

    return normalized;
  }

  _inferFileType(filePath) {
    const ext = extname(filePath).toLowerCase();

    const typeMap = {
      '.js': 'javascript',
      '.mjs': 'javascript',
      '.ts': 'typescript',
      '.tsx': 'typescript-react',
      '.jsx': 'javascript-react',
      '.vue': 'vue',
      '.py': 'python',
      '.java': 'java',
      '.cs': 'csharp',
      '.cpp': 'cpp',
      '.c': 'c',
      '.rs': 'rust',
      '.go': 'go',
      '.rb': 'ruby',
      '.php': 'php',
      '.html': 'html',
      '.css': 'css',
      '.scss': 'scss',
      '.sass': 'sass',
      '.json': 'json',
      '.yaml': 'yaml',
      '.yml': 'yaml',
      '.xml': 'xml',
      '.md': 'markdown',
      '.txt': 'text',
      '.sql': 'sql',
      '.sh': 'shell',
      '.ps1': 'powershell',
      '.dockerfile': 'dockerfile'
    };

    return typeMap[ext] || 'text';
  }

  _getRequiredVariables(variableSchema) {
    if (!variableSchema) return [];

    return Object.entries(variableSchema)
      .filter(([, config]) => config.required)
      .map(([name]) => name);
  }

  _generateExecutionId(generatorName, options) {
    const data = {
      generator: generatorName,
      timestamp: Date.now(),
      hash: createHash('md5').update(JSON.stringify(options)).digest('hex').substring(0, 8)
    };

    return `exec_${generatorName}_${data.hash}`;
  }

  _getDeterministicTimestamp() {
    if (this.config.deterministic) {
      return process.env.KGEN_BUILD_TIME || '2025-01-01T00:00:00.000Z';
    }
    return new Date().toISOString();
  }

  _sanitizeVariables(variables) {
    // Remove sensitive variables from provenance
    const sanitized = { ...variables };
    const sensitiveKeys = ['password', 'secret', 'key', 'token', 'auth'];

    for (const key of Object.keys(sanitized)) {
      if (sensitiveKeys.some(sensitive => key.toLowerCase().includes(sensitive))) {
        sanitized[key] = '[REDACTED]';
      }
    }

    return sanitized;
  }

  _sanitizeOptions(options) {
    // Remove internal or sensitive options from provenance
    const { _internal, force, ...sanitized } = options;
    return sanitized;
  }

  _toPascalCase(str) {
    return str.replace(/(?:^|[-_\s])(\w)/g, (_, letter) => letter.toUpperCase())
              .replace(/[-_\s]/g, '');
  }

  _toCamelCase(str) {
    const pascal = this._toPascalCase(str);
    return pascal.charAt(0).toLowerCase() + pascal.slice(1);
  }

  _toKebabCase(str) {
    return str.replace(/([A-Z])/g, '-$1')
              .replace(/[-_\s]+/g, '-')
              .replace(/^-|-$/g, '')
              .toLowerCase();
  }

  _createResponse(success, code, message, data = {}) {
    return {
      success,
      operation: 'generators:execute',
      error: success ? undefined : { code, message },
      message: success ? message : undefined,
      data,
      metadata: {
        timestamp: this._getDeterministicTimestamp()
      }
    };
  }
}

/**
 * Create a new generator execution instance
 * @param {Object} config - Configuration options
 * @returns {GeneratorExecution} Execution instance
 */
export function createExecution(config) {
  return new GeneratorExecution(config);
}

/**
 * Convenience function for quick generator execution
 * @param {string} generatorName - Generator to execute
 * @param {Object} options - Execution options
 * @returns {Promise<Object>} Execution result
 */
export async function executeGenerator(generatorName, options = {}) {
  const execution = new GeneratorExecution();
  return await execution.execute(generatorName, options);
}

export default GeneratorExecution;