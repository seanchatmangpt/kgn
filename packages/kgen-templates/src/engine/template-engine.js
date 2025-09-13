/**
 * Template Engine - Core Nunjucks integration with deterministic rendering
 * Migrated and enhanced from ~/unjucks template system
 */

import nunjucks from 'nunjucks';
import crypto from 'crypto';
import path from 'path';
import { createCustomFilters } from '../filters/index.js';
import { FrontmatterParser } from '../parser/frontmatter.js';
import { VariableExtractor } from '../parser/variables.js';
import { DeterministicRenderer } from '../renderer/deterministic.js';

export class TemplateEngine {
  constructor(options = {}) {
    this.templatesDir = options.templatesDir || './templates';
    this.enableCache = options.enableCache !== false;
    this.strictMode = options.strictMode !== false;
    this.deterministicMode = options.deterministicMode !== false;
    
    // Initialize Nunjucks environment
    this.env = new nunjucks.Environment(
      new nunjucks.FileSystemLoader(this.templatesDir, {
        watch: false, // Disable for determinism
        noCache: !this.enableCache
      }),
      {
        autoescape: false, // Allow raw output for code generation
        throwOnUndefined: this.strictMode,
        trimBlocks: true,
        lstripBlocks: true
      }
    );

    // Add custom filters for deterministic operations
    this.addCustomFilters();
    
    // Initialize components
    this.frontmatterParser = new FrontmatterParser();
    this.variableExtractor = new VariableExtractor();
    this.deterministicRenderer = new DeterministicRenderer({
      staticBuildTime: options.staticBuildTime || '2024-01-01T00:00:00.000Z'
    });
  }

  /**
   * Add custom filters to Nunjucks environment
   */
  addCustomFilters() {
    const filters = createCustomFilters({
      deterministicMode: this.deterministicMode
    });

    Object.entries(filters).forEach(([name, filter]) => {
      this.env.addFilter(name, filter);
    });
  }

  /**
   * Render template with context and optional frontmatter processing
   */
  async render(templatePath, context = {}, options = {}) {
    try {
      // Read and parse template with frontmatter
      const templateContent = await this.readTemplate(templatePath);
      const { frontmatter, content } = this.frontmatterParser.parse(templateContent);
      
      // Extract template variables for validation
      const extractResult = this.variableExtractor.extract(content);
      const templateVars = extractResult.variables || [];
      
      // Validate context has required variables
      if (options.validateVars !== false) {
        this.validateContext(templateVars, context, frontmatter);
      }

      // Merge frontmatter defaults with context
      const finalContext = {
        ...frontmatter,
        ...context,
        // Add deterministic metadata
        __meta: {
          templatePath: path.resolve(templatePath),
          renderedAt: this.deterministicRenderer.getDeterministicTime(),
          templateHash: this.hashContent(content),
          contextHash: this.hashContent(JSON.stringify(context))
        }
      };

      // Render template
      let rendered;
      if (this.deterministicMode) {
        rendered = await this.deterministicRenderer.render(this.env, content, finalContext);
      } else {
        rendered = this.env.renderString(content, finalContext);
      }

      return {
        success: true,
        content: rendered,
        frontmatter,
        variables: templateVars,
        contentHash: this.hashContent(rendered),
        metadata: {
          templatePath: path.resolve(templatePath),
          deterministicMode: this.deterministicMode,
          variableCount: templateVars.length,
          renderTime: this.deterministicRenderer.getDeterministicTime()
        }
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        templatePath: templatePath,
        metadata: {
          errorType: error.constructor.name,
          deterministicMode: this.deterministicMode
        }
      };
    }
  }

  /**
   * Render template from string content
   */
  renderString(templateString, context = {}, options = {}) {
    try {
      const { frontmatter, content } = this.frontmatterParser.parse(templateString);
      const extractResult = this.variableExtractor.extract(content);
      const templateVars = extractResult.variables || [];

      if (options.validateVars !== false) {
        this.validateContext(templateVars, context, frontmatter);
      }

      const finalContext = {
        ...frontmatter,
        ...context,
        __meta: {
          renderedAt: this.deterministicRenderer.getDeterministicTime(),
          templateHash: this.hashContent(content),
          contextHash: this.hashContent(JSON.stringify(context))
        }
      };

      let rendered;
      if (this.deterministicMode) {
        rendered = this.deterministicRenderer.renderString(this.env, content, finalContext);
      } else {
        rendered = this.env.renderString(content, finalContext);
      }

      return {
        success: true,
        content: rendered,
        frontmatter,
        variables: templateVars,
        contentHash: this.hashContent(rendered),
        metadata: {
          deterministicMode: this.deterministicMode,
          variableCount: templateVars.length,
          renderTime: this.deterministicRenderer.getDeterministicTime()
        }
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        metadata: {
          errorType: error.constructor.name,
          deterministicMode: this.deterministicMode
        }
      };
    }
  }

  /**
   * Analyze template for variables and structure
   */
  async analyzeTemplate(templatePath) {
    try {
      const templateContent = await this.readTemplate(templatePath);
      const { frontmatter, content } = this.frontmatterParser.parse(templateContent);
      const variables = this.variableExtractor.extract(content);

      // Analyze template structure
      const structure = this.analyzeStructure(content);

      return {
        success: true,
        templatePath: path.resolve(templatePath),
        frontmatter,
        variables,
        structure,
        metadata: {
          size: templateContent.length,
          lines: templateContent.split('\n').length,
          complexity: structure.complexity
        }
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        templatePath: templatePath
      };
    }
  }

  /**
   * Read template file content
   */
  async readTemplate(templatePath) {
    const fs = await import('fs/promises');
    const fullPath = path.resolve(this.templatesDir, templatePath);
    return await fs.readFile(fullPath, 'utf8');
  }

  /**
   * Validate context has required template variables
   */
  validateContext(templateVars, context, frontmatter) {
    const missing = [];
    const available = new Set([
      ...Object.keys(context),
      ...Object.keys(frontmatter || {}),
      '__meta' // Always available
    ]);

    // Common loop variables that are typically not required in context
    const loopVars = new Set(['item', 'index', 'key', 'value', 'loop']);

    templateVars.forEach(varName => {
      if (!available.has(varName) && !loopVars.has(varName)) {
        missing.push(varName);
      }
    });

    if (missing.length > 0) {
      throw new Error(`Missing required template variables: ${missing.join(', ')}`);
    }
  }

  /**
   * Analyze template structure for complexity metrics
   */
  analyzeStructure(content) {
    const blocks = (content.match(/\{\%\s*block\s+/g) || []).length;
    const includes = (content.match(/\{\%\s*include\s+/g) || []).length;
    const macros = (content.match(/\{\%\s*macro\s+/g) || []).length;
    const conditions = (content.match(/\{\%\s*if\s+/g) || []).length;
    const loops = (content.match(/\{\%\s*for\s+/g) || []).length;

    return {
      blocks,
      includes,
      macros,
      conditions,
      loops,
      complexity: blocks + includes + macros + conditions + loops
    };
  }

  /**
   * Generate deterministic hash of content
   */
  hashContent(content) {
    return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
  }

  /**
   * Check if template has inheritance features
   */
  async hasInheritanceFeatures(templatePath) {
    try {
      const content = await this.readTemplate(templatePath);

      // Check for inheritance keywords
      const hasExtends = /\{%\s*extends\s+/.test(content);
      const hasBlocks = /\{%\s*block\s+/.test(content);
      const hasMacros = /\{%\s*macro\s+/.test(content);
      const hasIncludes = /\{%\s*include\s+/.test(content);
      const hasSuper = /\{\{\s*super\(\)\s*\}\}/.test(content);

      return hasExtends || hasBlocks || hasMacros || hasIncludes || hasSuper;
    } catch (error) {
      return false; // Assume no inheritance if can't read template
    }
  }

  /**
   * Clear all caches
   */
  async clearCache() {
    if (this.enableInheritance && this.inheritanceEngine) {
      await this.inheritanceEngine.clearCache();
    }
    // Clear Nunjucks cache if needed
    if (this.env.cache) {
      this.env.cache.clear();
    }
  }

  /**
   * Get engine statistics
   */
  getStats() {
    const baseStats = {
      templatesDir: this.templatesDir,
      enableCache: this.enableCache,
      strictMode: this.strictMode,
      deterministicMode: this.deterministicMode,
      enableInheritance: this.enableInheritance,
      filterCount: Object.keys(this.env.filters).length
    };

    if (this.enableInheritance && this.inheritanceEngine) {
      return {
        ...baseStats,
        inheritance: this.inheritanceEngine.getStats()
      };
    }

    return baseStats;
  }
}

/**
 * Enhanced Template Engine with Inheritance
 * Wrapper that provides both basic and inheritance-enabled rendering
 */
export class EnhancedTemplateEngine extends TemplateEngine {
  constructor(options = {}) {
    super({
      ...options,
      enableInheritance: true // Always enable inheritance
    });
  }

  /**
   * Render with automatic inheritance detection
   */
  async render(templatePath, context = {}, options = {}) {
    const result = await super.render(templatePath, context, options);

    // Add inheritance-specific metadata
    if (result.success && result.inheritance) {
      result.enhanced = true;
      result.features = {
        inheritance: result.inheritance.used,
        deterministic: this.deterministicMode,
        cached: result.inheritance.cacheHit || false
      };
    }

    return result;
  }

  /**
   * Force inheritance mode (skip detection)
   */
  async renderWithInheritance(templatePath, context = {}, options = {}) {
    return await super.renderWithInheritance(templatePath, context, options);
  }

  /**
   * Force basic mode (skip inheritance)
   */
  async renderBasic(templatePath, context = {}, options = {}) {
    return await super.renderBasic(templatePath, context, options);
  }

  /**
   * Get detailed performance metrics
   */
  getPerformanceStats() {
    const stats = this.getStats();

    return {
      ...stats,
      performance: {
        inheritanceEnabled: this.enableInheritance,
        cacheEnabled: this.enableCache,
        deterministicMode: this.deterministicMode,
        avgProcessingTime: stats.inheritance?.templatesProcessed > 0
          ? stats.inheritance.avgProcessingTime
          : 'N/A'
      }
    };
  }
}

export default EnhancedTemplateEngine;