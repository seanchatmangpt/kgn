/**
 * Production Template Adapter with Compilation Cache
 *
 * DETERMINISTIC TEMPLATE RENDERING
 * Let it crash - zero defensive programming
 */

import nunjucks from 'nunjucks';
import Handlebars from 'handlebars';
import ejs from 'ejs';
import pug from 'pug';
import { blake3 } from '@noble/hashes/blake3';

export class TemplateProductionAdapter {
  constructor(options = {}) {
    this.engine = options.engine || 'nunjucks';
    this.cache = new Map(); // Compiled template cache
    this.deterministic = options.deterministic !== false;

    // Initialize engines
    this.initializeEngines();
  }

  /**
   * Initialize all template engines
   */
  initializeEngines() {
    // Nunjucks with deterministic configuration
    this.nunjucks = new nunjucks.Environment(null, {
      autoescape: true,
      throwOnUndefined: true,
      trimBlocks: true,
      lstripBlocks: true,
      tags: {
        blockStart: '{%',
        blockEnd: '%}',
        variableStart: '{{',
        variableEnd: '}}',
        commentStart: '{#',
        commentEnd: '#}'
      }
    });

    // Add deterministic filters
    this._addNunjucksFilters();

    // Handlebars with helpers
    this.handlebars = Handlebars.create();
    this._addHandlebarsHelpers();

    // EJS configuration
    this.ejsOptions = {
      cache: false, // We handle caching ourselves
      rmWhitespace: true,
      strict: true
    };

    // Pug configuration
    this.pugOptions = {
      cache: false,
      compileDebug: false,
      pretty: false // Minified output
    };
  }

  /**
   * Render template with any engine
   */
  async render(template, context, engine = this.engine) {
    // Canonicalize context for determinism
    const canonicalContext = this._canonicalizeContext(context);

    // Get cache key
    const cacheKey = this._getCacheKey(template, canonicalContext, engine);

    // Check cache
    if (this.cache.has(cacheKey)) {
      const compiled = this.cache.get(cacheKey);
      return this._executeCompiled(compiled, canonicalContext, engine);
    }

    // Compile and cache
    const compiled = this._compile(template, engine);
    this.cache.set(cacheKey, compiled);

    // Execute
    return this._executeCompiled(compiled, canonicalContext, engine);
  }

  /**
   * Render Nunjucks template
   */
  renderNunjucks(template, context) {
    const canonical = this._canonicalizeContext(context);
    return this.nunjucks.renderString(template, canonical);
  }

  /**
   * Render Handlebars template
   */
  renderHandlebars(template, context) {
    const canonical = this._canonicalizeContext(context);
    const compiled = this.handlebars.compile(template);
    return compiled(canonical);
  }

  /**
   * Render EJS template
   */
  renderEJS(template, context) {
    const canonical = this._canonicalizeContext(context);
    return ejs.render(template, canonical, this.ejsOptions);
  }

  /**
   * Render Pug template
   */
  renderPug(template, context) {
    const canonical = this._canonicalizeContext(context);
    const compiled = pug.compile(template, this.pugOptions);
    return compiled(canonical);
  }

  /**
   * Render with layout/extends support
   */
  async renderWithLayout(template, layout, context) {
    const canonical = this._canonicalizeContext(context);

    // Render content first
    const content = await this.render(template, canonical);

    // Render layout with content
    const layoutContext = {
      ...canonical,
      content,
      yield: content // Multiple conventions
    };

    return this.render(layout, layoutContext);
  }

  /**
   * Render with partials/includes
   */
  async renderWithPartials(template, partials, context) {
    const canonical = this._canonicalizeContext(context);

    // Register all partials
    for (const [name, partial] of Object.entries(partials)) {
      this._registerPartial(name, partial);
    }

    return this.render(template, canonical);
  }

  /**
   * Batch render multiple templates
   */
  async renderBatch(templates, context) {
    const canonical = this._canonicalizeContext(context);
    const results = [];

    for (const template of templates) {
      results.push(await this.render(template, canonical));
    }

    return results;
  }

  /**
   * Stream rendering for large templates
   */
  async *renderStream(template, context, chunkSize = 1024) {
    const result = await this.render(template, context);
    const bytes = Buffer.from(result);

    for (let i = 0; i < bytes.length; i += chunkSize) {
      yield bytes.slice(i, i + chunkSize);
    }
  }

  /**
   * Compile template to function
   */
  compile(template, engine = this.engine) {
    return this._compile(template, engine);
  }

  /**
   * Internal compile function
   */
  _compile(template, engine) {
    switch (engine) {
      case 'nunjucks':
        return nunjucks.compile(template, this.nunjucks);
      case 'handlebars':
        return this.handlebars.compile(template);
      case 'ejs':
        return ejs.compile(template, this.ejsOptions);
      case 'pug':
        return pug.compile(template, this.pugOptions);
      default:
        throw new Error(`Unknown template engine: ${engine}`);
    }
  }

  /**
   * Execute compiled template
   */
  _executeCompiled(compiled, context, engine) {
    switch (engine) {
      case 'nunjucks':
        return compiled.render(context);
      case 'handlebars':
      case 'ejs':
      case 'pug':
        return compiled(context);
      default:
        throw new Error(`Unknown template engine: ${engine}`);
    }
  }

  /**
   * Register partial template
   */
  _registerPartial(name, template) {
    // Nunjucks uses includes via filesystem
    // Handlebars has explicit partial registration
    this.handlebars.registerPartial(name, template);
  }

  /**
   * Add Nunjucks filters for determinism
   */
  _addNunjucksFilters() {
    // Deterministic JSON
    this.nunjucks.addFilter('json', (obj, indent = 2) => {
      return JSON.stringify(this._sortObjectKeys(obj), null, indent);
    });

    // Stable sort
    this.nunjucks.addFilter('sort', (arr, key) => {
      if (!Array.isArray(arr)) return arr;
      return [...arr].sort((a, b) => {
        const aVal = key ? a[key] : a;
        const bVal = key ? b[key] : b;
        return String(aVal).localeCompare(String(bVal));
      });
    });

    // Deterministic date
    this.nunjucks.addFilter('isodate', (date) => {
      if (!date) return '';
      const d = date instanceof Date ? date : new Date(date);
      return d.toISOString();
    });

    // Hash filter
    this.nunjucks.addFilter('hash', (str) => {
      const bytes = Buffer.from(String(str));
      const hash = blake3(bytes);
      return Array.from(hash)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    });

    // Base64 encoding
    this.nunjucks.addFilter('base64', (str) => {
      return Buffer.from(String(str)).toString('base64');
    });

    // Truncate with ellipsis
    this.nunjucks.addFilter('truncate', (str, length = 50) => {
      const s = String(str);
      if (s.length <= length) return s;
      return s.substring(0, length - 3) + '...';
    });
  }

  /**
   * Add Handlebars helpers
   */
  _addHandlebarsHelpers() {
    // Conditional helpers
    this.handlebars.registerHelper('eq', (a, b) => a === b);
    this.handlebars.registerHelper('ne', (a, b) => a !== b);
    this.handlebars.registerHelper('lt', (a, b) => a < b);
    this.handlebars.registerHelper('gt', (a, b) => a > b);
    this.handlebars.registerHelper('lte', (a, b) => a <= b);
    this.handlebars.registerHelper('gte', (a, b) => a >= b);

    // Array helpers
    this.handlebars.registerHelper('join', (arr, sep) => {
      return Array.isArray(arr) ? arr.join(sep) : '';
    });

    // Object helpers
    this.handlebars.registerHelper('keys', (obj) => {
      return Object.keys(obj || {});
    });

    this.handlebars.registerHelper('values', (obj) => {
      return Object.values(obj || {});
    });

    // Format helpers
    this.handlebars.registerHelper('json', (obj) => {
      return JSON.stringify(obj, null, 2);
    });

    this.handlebars.registerHelper('upper', (str) => {
      return String(str).toUpperCase();
    });

    this.handlebars.registerHelper('lower', (str) => {
      return String(str).toLowerCase();
    });
  }

  /**
   * Canonicalize context for determinism
   */
  _canonicalizeContext(context) {
    if (!this.deterministic) return context;
    return this._sortObjectKeys(this._deepClone(context));
  }

  /**
   * Deep clone object
   */
  _deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (obj instanceof Date) return new Date(obj.getTime());
    if (obj instanceof RegExp) return new RegExp(obj.source, obj.flags);
    if (Array.isArray(obj)) return obj.map(item => this._deepClone(item));

    const cloned = {};
    for (const [key, value] of Object.entries(obj)) {
      cloned[key] = this._deepClone(value);
    }
    return cloned;
  }

  /**
   * Sort object keys recursively
   */
  _sortObjectKeys(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(item => this._sortObjectKeys(item));

    const sorted = {};
    const keys = Object.keys(obj).sort();
    for (const key of keys) {
      sorted[key] = this._sortObjectKeys(obj[key]);
    }
    return sorted;
  }

  /**
   * Get cache key for template
   */
  _getCacheKey(template, context, engine) {
    const templateHash = this._hash(template);
    const contextHash = this._hash(JSON.stringify(context));
    return `${engine}:${templateHash}:${contextHash}`;
  }

  /**
   * Compute hash
   */
  _hash(data) {
    const bytes = Buffer.from(String(data));
    const hash = blake3(bytes);
    return Array.from(hash)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  /**
   * Clear template cache
   */
  clearCache() {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      size: this.cache.size,
      keys: [...this.cache.keys()]
    };
  }
}

export default TemplateProductionAdapter;