/**
 * NunjucksTemplateAdapter - Template Processing Adapter
 * 
 * Implements TemplatePort interface using Nunjucks templating engine.
 * Provides deterministic template rendering with context injection.
 */

import nunjucks from 'nunjucks'

export class NunjucksTemplateAdapter {
  constructor(options = {}) {
    this.options = {
      autoescape: options.autoescape !== false,
      throwOnUndefined: options.throwOnUndefined !== false,
      trimBlocks: options.trimBlocks !== false,
      lstripBlocks: options.lstripBlocks !== false,
      noCache: options.noCache !== false, // Disable caching for deterministic output
      watch: false, // Disable file watching
      ...options
    }
    
    // Create Nunjucks environment
    this.env = new nunjucks.Environment(null, this.options)
    
    // Add custom filters for deterministic output
    this._addCustomFilters()
  }

  /**
   * Render template with context
   * @param {string} templateText - Template content to render
   * @param {object} ctx - Context object for template variables
   * @returns {Uint8Array} Rendered template as bytes
   */
  render(templateText, ctx = {}) {
    if (!templateText || typeof templateText !== 'string') {
      throw new Error('Invalid template text provided')
    }
    
    if (!ctx || typeof ctx !== 'object') {
      throw new Error('Invalid context object provided')
    }

    try {
      // Ensure deterministic context by deep cloning and sorting
      const deterministicCtx = this._makeDeterministic(ctx)
      
      // Render template
      const rendered = this.env.renderString(templateText, deterministicCtx)
      
      // Convert to Uint8Array
      return new Uint8Array(Buffer.from(rendered, 'utf8'))
    } catch (error) {
      throw new Error(`Template rendering failed: ${error.message}`)
    }
  }

  /**
   * Render template synchronously and return string
   * @param {string} templateText - Template content
   * @param {object} ctx - Context object
   * @returns {string} Rendered template as string
   */
  renderString(templateText, ctx = {}) {
    const bytes = this.render(templateText, ctx)
    return new TextDecoder().decode(bytes)
  }

  /**
   * Pre-compile template for reuse
   * @param {string} templateText - Template content to compile
   * @returns {object} Compiled template object
   */
  compile(templateText) {
    if (!templateText || typeof templateText !== 'string') {
      throw new Error('Invalid template text provided')
    }

    try {
      const compiled = nunjucks.compile(templateText, this.env)
      
      return {
        render: (ctx = {}) => {
          const deterministicCtx = this._makeDeterministic(ctx)
          const rendered = compiled.render(deterministicCtx)
          return new Uint8Array(Buffer.from(rendered, 'utf8'))
        },
        renderString: (ctx = {}) => {
          const deterministicCtx = this._makeDeterministic(ctx)
          return compiled.render(deterministicCtx)
        }
      }
    } catch (error) {
      throw new Error(`Template compilation failed: ${error.message}`)
    }
  }

  /**
   * Add a custom filter to the environment
   * @param {string} name - Filter name
   * @param {function} filterFunc - Filter function
   */
  addFilter(name, filterFunc) {
    if (!name || typeof name !== 'string') {
      throw new Error('Filter name must be a non-empty string')
    }
    
    if (typeof filterFunc !== 'function') {
      throw new Error('Filter must be a function')
    }
    
    this.env.addFilter(name, filterFunc)
  }

  /**
   * Add a global variable to the environment
   * @param {string} name - Global variable name
   * @param {any} value - Global variable value
   */
  addGlobal(name, value) {
    if (!name || typeof name !== 'string') {
      throw new Error('Global name must be a non-empty string')
    }
    
    this.env.addGlobal(name, value)
  }

  /**
   * Make context deterministic by deep cloning and normalizing
   * @private
   */
  _makeDeterministic(ctx) {
    if (ctx === null || ctx === undefined) {
      return {}
    }
    
    // Deep clone to avoid mutation
    const cloned = this._deepClone(ctx)
    
    // Sort object keys recursively for deterministic iteration
    return this._sortObjectKeys(cloned)
  }

  /**
   * Deep clone object
   * @private
   */
  _deepClone(obj) {
    if (obj === null || typeof obj !== 'object') {
      return obj
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this._deepClone(item))
    }
    
    if (obj instanceof Date) {
      return new Date(obj.getTime())
    }
    
    if (obj instanceof RegExp) {
      return new RegExp(obj.source, obj.flags)
    }
    
    const cloned = {}
    for (const [key, value] of Object.entries(obj)) {
      cloned[key] = this._deepClone(value)
    }
    
    return cloned
  }

  /**
   * Sort object keys recursively
   * @private
   */
  _sortObjectKeys(obj) {
    if (obj === null || typeof obj !== 'object') {
      return obj
    }
    
    if (Array.isArray(obj)) {
      return obj.map(item => this._sortObjectKeys(item))
    }
    
    const sorted = {}
    const keys = Object.keys(obj).sort()
    
    for (const key of keys) {
      sorted[key] = this._sortObjectKeys(obj[key])
    }
    
    return sorted
  }

  /**
   * Add custom filters for deterministic output
   * @private
   */
  _addCustomFilters() {
    // Sort filter for deterministic array ordering
    this.env.addFilter('sort', (arr, key) => {
      if (!Array.isArray(arr)) {
        return arr
      }
      
      return [...arr].sort((a, b) => {
        if (key) {
          const aVal = typeof a === 'object' ? a[key] : a
          const bVal = typeof b === 'object' ? b[key] : b
          return String(aVal).localeCompare(String(bVal))
        }
        return String(a).localeCompare(String(b))
      })
    })
    
    // Stable JSON filter
    this.env.addFilter('json', (obj, indent = 2) => {
      try {
        const sorted = this._sortObjectKeys(obj)
        return JSON.stringify(sorted, null, indent)
      } catch {
        return String(obj)
      }
    })
    
    // Deterministic date formatting
    this.env.addFilter('isodate', (date) => {
      if (!date) return ''
      if (typeof date === 'string') date = new Date(date)
      if (!(date instanceof Date) || isNaN(date.getTime())) return ''
      return date.toISOString()
    })
    
    // Safe string escaping
    this.env.addFilter('escape_quotes', (str) => {
      if (typeof str !== 'string') return String(str)
      return str.replace(/"/g, '\\"').replace(/'/g, "\\'")  
    })
    
    // Deterministic hash filter (simplified)
    this.env.addFilter('hash', (str) => {
      if (typeof str !== 'string') str = String(str)
      let hash = 0
      for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i)
        hash = ((hash << 5) - hash) + char
        hash = hash & hash // Convert to 32-bit integer
      }
      return Math.abs(hash).toString(16)
    })
  }

  /**
   * Get template environment configuration
   * @returns {object} Environment configuration
   */
  getConfig() {
    return {
      autoescape: this.options.autoescape,
      throwOnUndefined: this.options.throwOnUndefined,
      trimBlocks: this.options.trimBlocks,
      lstripBlocks: this.options.lstripBlocks,
      noCache: this.options.noCache
    }
  }

  /**
   * Get list of available filters
   * @returns {string[]} Array of filter names
   */
  getFilters() {
    return Object.keys(this.env.filters || {})
  }

  /**
   * Get list of available globals
   * @returns {string[]} Array of global variable names
   */
  getGlobals() {
    return Object.keys(this.env.globals || {})
  }

  /**
   * Clear all cached templates
   */
  clearCache() {
    // Nunjucks doesn't expose cache clearing, so recreate environment
    this.env = new nunjucks.Environment(null, this.options)
    this._addCustomFilters()
  }
}

export default NunjucksTemplateAdapter