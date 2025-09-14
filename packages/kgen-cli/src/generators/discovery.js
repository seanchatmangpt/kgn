/**
 * KGEN Generator Discovery System
 *
 * Provides deterministic discovery, caching, and metadata extraction for KGEN generators.
 * Implements 80/20 principle focusing on core functionality needed for autonomous agents.
 *
 * Key Features:
 * - Content-addressed caching for performance
 * - Deterministic ordering and fingerprinting
 * - Semantic filtering by ontologies and capabilities
 * - JSON-first output for agent consumption
 * - Validation and integrity verification
 */

import { readdir, stat, readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join, resolve, relative, dirname } from 'path';
import { createHash } from 'crypto';
import YAML from 'yaml';

/**
 * Default configuration for generator discovery
 */
export const DEFAULT_CONFIG = {
  templatesDir: './templates',
  cacheEnabled: true,
  cacheTtlMs: 300000, // 5 minutes
  maxScanDepth: 3,
  validateIntegrity: true,
  deterministicOrdering: true,
  includeHidden: false
};

/**
 * Generator metadata schema for validation
 */
const GENERATOR_SCHEMA = {
  name: 'string',
  description: 'string',
  version: 'string',
  variables: 'object',
  ontologies: 'array',
  capabilities: 'array',
  templates: 'array'
};

/**
 * Main Generator Discovery Engine
 */
export class GeneratorDiscovery {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.cache = new Map();
    this.lastScanTime = 0;
  }

  /**
   * Discover all generators in templates directory
   * @param {Object} options - Discovery options
   * @returns {Promise<Object>} JSON response with discovered generators
   */
  async discover(options = {}) {
    const startTime = performance.now();

    try {
      const {
        templatesDir = this.config.templatesDir,
        cached = this.config.cacheEnabled,
        verbose = false,
        ontology = null,
        capability = null,
        maxComplexity = null,
        verifyIntegrity = this.config.validateIntegrity
      } = options;

      // Validate templates directory exists
      if (!existsSync(templatesDir)) {
        return this._createErrorResponse(
          'TEMPLATES_DIR_NOT_FOUND',
          `Templates directory '${templatesDir}' does not exist`,
          {
            templatesDir: resolve(templatesDir),
            suggestions: [
              `Run 'kgen generators init' to create templates directory`,
              `Use --templates-dir to specify alternative path`,
              `Check directory permissions and path spelling`
            ]
          }
        );
      }

      // Check cache first if enabled
      const cacheKey = this._generateCacheKey(templatesDir, options);
      if (cached && this._isCacheValid(cacheKey)) {
        const cached = this.cache.get(cacheKey);
        return {
          ...cached,
          metadata: {
            ...cached.metadata,
            cacheHit: true,
            cacheAge: Date.now() - cached.metadata.timestamp
          }
        };
      }

      // Perform discovery scan
      const scanResult = await this._scanTemplatesDirectory(templatesDir);
      const generators = await this._processGenerators(scanResult, options);

      // Apply filters
      let filteredGenerators = generators;
      if (ontology) {
        filteredGenerators = filteredGenerators.filter(g =>
          g.ontologies && g.ontologies.includes(ontology)
        );
      }
      if (capability) {
        filteredGenerators = filteredGenerators.filter(g =>
          g.capabilities && g.capabilities.includes(capability)
        );
      }
      if (maxComplexity) {
        filteredGenerators = filteredGenerators.filter(g =>
          !g.complexity || g.complexity <= maxComplexity
        );
      }

      // Apply deterministic ordering
      if (this.config.deterministicOrdering) {
        filteredGenerators.sort((a, b) => a.name.localeCompare(b.name));
      }

      // Perform integrity verification if requested
      if (verifyIntegrity) {
        await this._verifyGeneratorIntegrity(filteredGenerators);
      }

      const result = {
        success: true,
        operation: 'generators:discover',
        data: {
          count: filteredGenerators.length,
          generators: verbose ? filteredGenerators : filteredGenerators.map(g => ({
            name: g.name,
            description: g.description,
            version: g.version,
            contentHash: g.contentHash
          })),
          filters: this._buildFiltersMetadata(options),
          templatesDir: resolve(templatesDir)
        },
        metadata: {
          scanTime: performance.now() - startTime,
          timestamp: Date.now(),
          cacheHit: false,
          kgenVersion: process.env.npm_package_version || '1.0.0'
        }
      };

      // Cache results if enabled
      if (cached) {
        this.cache.set(cacheKey, result);
      }

      return result;

    } catch (error) {
      return this._createErrorResponse(
        'DISCOVERY_ERROR',
        `Generator discovery failed: ${error.message}`,
        {
          error: error.message,
          stack: process.env.KGEN_DEBUG ? error.stack : undefined
        }
      );
    }
  }

  /**
   * Get detailed information about a specific generator
   * @param {string} generatorName - Name of generator to inspect
   * @param {Object} options - Options for inspection
   * @returns {Promise<Object>} JSON response with generator details
   */
  async inspect(generatorName, options = {}) {
    const { templatesDir = this.config.templatesDir } = options;

    try {
      const generatorPath = join(templatesDir, generatorName);

      if (!existsSync(generatorPath)) {
        return this._createErrorResponse(
          'GENERATOR_NOT_FOUND',
          `Generator '${generatorName}' not found`,
          {
            generatorName,
            templatesDir: resolve(templatesDir),
            suggestions: await this._suggestSimilarGenerators(generatorName, templatesDir)
          }
        );
      }

      const generatorData = await this._analyzeGenerator(generatorPath, generatorName);

      return {
        success: true,
        operation: 'generators:inspect',
        data: generatorData,
        metadata: {
          timestamp: new Date().toISOString(),
          generatorPath: resolve(generatorPath)
        }
      };

    } catch (error) {
      return this._createErrorResponse(
        'INSPECTION_ERROR',
        `Generator inspection failed: ${error.message}`,
        { error: error.message }
      );
    }
  }

  /**
   * Validate generator directory structure and metadata
   * @param {string} generatorPath - Path to generator directory
   * @returns {Promise<Object>} Validation result
   */
  async validateGenerator(generatorPath) {
    try {
      const issues = [];
      const warnings = [];

      // Check if directory exists
      if (!existsSync(generatorPath)) {
        issues.push({
          level: 'error',
          code: 'DIR_NOT_FOUND',
          message: 'Generator directory does not exist'
        });
        return { valid: false, issues, warnings };
      }

      // Check for generator.json metadata file
      const metadataPath = join(generatorPath, 'generator.json');
      if (!existsSync(metadataPath)) {
        warnings.push({
          level: 'warning',
          code: 'METADATA_MISSING',
          message: 'No generator.json metadata file found'
        });
      } else {
        // Validate metadata structure
        try {
          const metadata = JSON.parse(await readFile(metadataPath, 'utf8'));
          const validationErrors = this._validateMetadataSchema(metadata);
          issues.push(...validationErrors);
        } catch (error) {
          issues.push({
            level: 'error',
            code: 'METADATA_INVALID',
            message: `Invalid generator.json: ${error.message}`
          });
        }
      }

      // Check for template files
      const templateFiles = await this._findTemplateFiles(generatorPath);
      if (templateFiles.length === 0) {
        issues.push({
          level: 'error',
          code: 'NO_TEMPLATES',
          message: 'No template files found (.njk, .j2, .hbs)'
        });
      }

      // Check for README or documentation
      const docFiles = ['README.md', 'README.txt', 'docs.md'];
      const hasDocumentation = docFiles.some(doc =>
        existsSync(join(generatorPath, doc))
      );

      if (!hasDocumentation) {
        warnings.push({
          level: 'info',
          code: 'NO_DOCS',
          message: 'No documentation found (README.md recommended)'
        });
      }

      return {
        valid: issues.filter(i => i.level === 'error').length === 0,
        issues,
        warnings
      };

    } catch (error) {
      return {
        valid: false,
        issues: [{
          level: 'error',
          code: 'VALIDATION_ERROR',
          message: error.message
        }],
        warnings: []
      };
    }
  }

  /**
   * Clear discovery cache
   */
  clearCache() {
    this.cache.clear();
    this.lastScanTime = 0;
  }

  /**
   * Get cache statistics
   * @returns {Object} Cache statistics
   */
  getCacheStats() {
    return {
      size: this.cache.size,
      maxAge: Math.max(...Array.from(this.cache.values()).map(v =>
        Date.now() - v.metadata.timestamp
      )),
      lastScanTime: this.lastScanTime
    };
  }

  // Private methods

  async _scanTemplatesDirectory(templatesDir) {
    const startTime = performance.now();
    const generators = [];

    try {
      const entries = await readdir(templatesDir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          const generatorPath = join(templatesDir, entry.name);
          generators.push({
            name: entry.name,
            path: generatorPath,
            relativePath: relative(process.cwd(), generatorPath)
          });
        }
      }

      return {
        generators,
        scanTime: performance.now() - startTime
      };

    } catch (error) {
      throw new Error(`Failed to scan templates directory: ${error.message}`);
    }
  }

  async _processGenerators(scanResult, options) {
    const { verbose = false } = options;
    const processed = [];

    for (const generatorInfo of scanResult.generators) {
      try {
        const validation = await this.validateGenerator(generatorInfo.path);

        if (!validation.valid && !options.includeInvalid) {
          if (verbose) {
            console.warn(`Skipping invalid generator '${generatorInfo.name}':`,
              validation.issues.map(i => i.message).join(', '));
          }
          continue;
        }

        const generatorData = await this._analyzeGenerator(generatorInfo.path, generatorInfo.name);
        generatorData.validation = validation;
        processed.push(generatorData);

      } catch (error) {
        if (verbose) {
          console.warn(`Error processing generator '${generatorInfo.name}': ${error.message}`);
        }
      }
    }

    return processed;
  }

  async _analyzeGenerator(generatorPath, generatorName) {
    const stats = await stat(generatorPath);
    const templateFiles = await this._findTemplateFiles(generatorPath);

    // Load metadata if available
    let metadata = {
      name: generatorName,
      description: `Generator: ${generatorName}`,
      version: '1.0.0',
      variables: {},
      ontologies: [],
      capabilities: []
    };

    const metadataPath = join(generatorPath, 'generator.json');
    if (existsSync(metadataPath)) {
      try {
        const fileContent = await readFile(metadataPath, 'utf8');
        const parsedMetadata = JSON.parse(fileContent);
        metadata = { ...metadata, ...parsedMetadata };
      } catch (error) {
        // Use default metadata if parsing fails
      }
    }

    // Calculate content hash for integrity verification
    const contentHash = await this._calculateContentHash(generatorPath);

    // Extract variables from templates if not in metadata
    if (!metadata.variables || Object.keys(metadata.variables).length === 0) {
      metadata.variables = await this._extractVariablesFromTemplates(templateFiles);
    }

    const templates = await Promise.all(templateFiles.map(async f => ({
      name: relative(generatorPath, f),
      path: f,
      size: (await stat(f)).size
    })));

    return {
      ...metadata,
      path: generatorPath,
      relativePath: relative(process.cwd(), generatorPath),
      templates,
      contentHash,
      lastModified: stats.mtime.toISOString(),
      size: await this._calculateDirectorySize(generatorPath),
      complexity: this._calculateComplexity(templateFiles.length, metadata)
    };
  }

  async _findTemplateFiles(generatorPath, extensions = ['.njk', '.j2', '.hbs']) {
    const templateFiles = [];

    const scanDirectory = async (dir) => {
      const entries = await readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = join(dir, entry.name);

        if (entry.isDirectory() && !entry.name.startsWith('.')) {
          await scanDirectory(fullPath);
        } else if (entry.isFile()) {
          const hasTemplateExtension = extensions.some(ext =>
            entry.name.endsWith(ext)
          );

          if (hasTemplateExtension) {
            templateFiles.push(fullPath);
          }
        }
      }
    };

    await scanDirectory(generatorPath);
    return templateFiles.sort(); // Deterministic ordering
  }

  async _calculateContentHash(generatorPath) {
    const hash = createHash('sha256');
    const templateFiles = await this._findTemplateFiles(generatorPath);

    // Include template file contents and metadata in hash
    for (const file of templateFiles.sort()) {
      const content = await readFile(file, 'utf8');
      hash.update(relative(generatorPath, file));
      hash.update(content);
    }

    // Include metadata if present
    const metadataPath = join(generatorPath, 'generator.json');
    if (existsSync(metadataPath)) {
      const metadata = await readFile(metadataPath, 'utf8');
      hash.update('generator.json');
      hash.update(metadata);
    }

    return hash.digest('hex');
  }

  async _calculateDirectorySize(dirPath) {
    let totalSize = 0;

    const entries = await readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = join(dirPath, entry.name);

      if (entry.isDirectory()) {
        totalSize += await this._calculateDirectorySize(fullPath);
      } else {
        const stats = await stat(fullPath);
        totalSize += stats.size;
      }
    }

    return totalSize;
  }

  _calculateComplexity(templateCount, metadata) {
    let complexity = templateCount;

    if (metadata.variables) {
      complexity += Object.keys(metadata.variables).length * 0.5;
    }

    if (metadata.ontologies) {
      complexity += metadata.ontologies.length * 0.3;
    }

    return Math.round(complexity);
  }

  async _extractVariablesFromTemplates(templateFiles) {
    const variables = {};

    // Simple regex to find Nunjucks variables {{ variableName }}
    const variableRegex = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g;

    for (const templateFile of templateFiles) {
      try {
        const content = await readFile(templateFile, 'utf8');
        let match;

        while ((match = variableRegex.exec(content)) !== null) {
          const varName = match[1];
          if (!variables[varName]) {
            variables[varName] = {
              type: 'string',
              required: true,
              description: `Variable used in ${relative(process.cwd(), templateFile)}`
            };
          }
        }
      } catch (error) {
        // Skip files that can't be read
      }
    }

    return variables;
  }

  async _verifyGeneratorIntegrity(generators) {
    for (const generator of generators) {
      try {
        // Recalculate hash to verify integrity
        const currentHash = await this._calculateContentHash(generator.path);
        generator.integrity = currentHash === generator.contentHash ? 'verified' : 'failed';
      } catch (error) {
        generator.integrity = 'error';
      }
    }
  }

  async _suggestSimilarGenerators(searchName, templatesDir) {
    try {
      const discoveryResult = await this.discover({ templatesDir, cached: false });
      if (!discoveryResult.success) return [];

      return discoveryResult.data.generators
        .map(g => ({
          name: g.name,
          score: this._calculateSimilarity(searchName, g.name)
        }))
        .filter(s => s.score > 0.3)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
    } catch {
      return [];
    }
  }

  _calculateSimilarity(a, b) {
    // Simple Levenshtein distance-based similarity
    const maxLength = Math.max(a.length, b.length);
    const distance = this._levenshteinDistance(a.toLowerCase(), b.toLowerCase());
    return (maxLength - distance) / maxLength;
  }

  _levenshteinDistance(str1, str2) {
    const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        if (str1[i - 1] === str2[j - 1]) {
          matrix[j][i] = matrix[j - 1][i - 1];
        } else {
          matrix[j][i] = Math.min(
            matrix[j - 1][i] + 1,
            matrix[j][i - 1] + 1,
            matrix[j - 1][i - 1] + 1
          );
        }
      }
    }

    return matrix[str2.length][str1.length];
  }

  _validateMetadataSchema(metadata) {
    const errors = [];

    for (const [field, expectedType] of Object.entries(GENERATOR_SCHEMA)) {
      if (metadata[field] !== undefined) {
        const actualType = Array.isArray(metadata[field]) ? 'array' : typeof metadata[field];
        if (actualType !== expectedType) {
          errors.push({
            level: 'error',
            code: 'INVALID_TYPE',
            message: `Field '${field}' should be ${expectedType}, got ${actualType}`
          });
        }
      }
    }

    return errors;
  }

  _generateCacheKey(templatesDir, options) {
    const keyData = {
      templatesDir: resolve(templatesDir),
      ontology: options.ontology,
      capability: options.capability,
      maxComplexity: options.maxComplexity
    };

    return createHash('md5').update(JSON.stringify(keyData)).digest('hex');
  }

  _isCacheValid(cacheKey) {
    const cached = this.cache.get(cacheKey);
    if (!cached) return false;

    const age = Date.now() - cached.metadata.timestamp;
    return age < this.config.cacheTtlMs;
  }

  _buildFiltersMetadata(options) {
    const filters = [];

    if (options.ontology) {
      filters.push({ type: 'ontology', value: options.ontology });
    }
    if (options.capability) {
      filters.push({ type: 'capability', value: options.capability });
    }
    if (options.maxComplexity) {
      filters.push({ type: 'max-complexity', value: options.maxComplexity });
    }

    return filters;
  }

  _createErrorResponse(code, message, data = {}) {
    return {
      success: false,
      operation: 'generators:discover',
      error: {
        code,
        message
      },
      data,
      metadata: {
        timestamp: new Date().toISOString()
      }
    };
  }
}

/**
 * Create a new generator discovery instance
 * @param {Object} config - Configuration options
 * @returns {GeneratorDiscovery} Discovery instance
 */
export function createDiscovery(config) {
  return new GeneratorDiscovery(config);
}

/**
 * Convenience function for quick discovery
 * @param {Object} options - Discovery options
 * @returns {Promise<Object>} Discovery results
 */
export async function discoverGenerators(options = {}) {
  const discovery = new GeneratorDiscovery();
  return await discovery.discover(options);
}

export default GeneratorDiscovery;