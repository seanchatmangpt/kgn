/**
 * Macro System - Deterministic macro processing with no closures
 * Implements macro definitions, calls, and deterministic parameter resolution
 */

import crypto from 'crypto';

export class MacroSystem {
  constructor(options = {}) {
    this.strictMode = options.strictMode !== false;
    this.maxRecursionDepth = options.maxRecursionDepth || 5;
    this.macroCache = new Map();
    this.expansionStack = [];
  }

  /**
   * Process macros for template resolution
   * @param {Map} mergedMacros - Merged macros from inheritance chain
   * @param {Object} context - Template rendering context
   * @returns {Object} Processed macro system
   */
  processMacros(mergedMacros, context = {}) {
    const processed = {
      macros: new Map(),
      expansions: new Map(),
      metadata: {
        totalMacros: mergedMacros.size,
        deterministicCount: 0,
        nonDeterministicCount: 0
      }
    };

    // Sort macros by name for deterministic processing
    const sortedMacros = Array.from(mergedMacros.entries())
      .sort(([nameA], [nameB]) => nameA.localeCompare(nameB));

    for (const [macroName, macro] of sortedMacros) {
      try {
        const processedMacro = this.processMacro(macroName, macro, context);
        processed.macros.set(macroName, processedMacro);

        if (processedMacro.deterministic) {
          processed.metadata.deterministicCount++;
        } else {
          processed.metadata.nonDeterministicCount++;
        }
      } catch (error) {
        throw new Error(`Macro processing failed for '${macroName}': ${error.message}`);\n      }
    }

    return processed;
  }

  /**
   * Process individual macro definition
   */
  processMacro(macroName, macro, context) {
    this.validateMacro(macroName, macro);

    const processed = {
      name: macroName,
      params: this.processParameters(macro.params),
      content: macro.content,
      originalContent: macro.content,
      deterministic: macro.deterministic !== false,
      source: macro.source,
      signature: this.generateSignature(macroName, macro.params),
      hash: this.hashContent(macro.content),
      metadata: {
        paramCount: macro.params.length,
        contentSize: macro.content.length,
        hasRecursion: this.detectRecursion(macro.content, macroName)
      }
    };

    // Pre-compile macro if deterministic
    if (processed.deterministic) {
      processed.compiled = this.compileMacro(processed);
    }

    return processed;
  }

  /**
   * Process macro parameters with type inference
   */
  processParameters(params) {
    return params.map((param, index) => {
      const parts = param.split('=');
      const name = parts[0].trim();
      const defaultValue = parts[1] ? parts[1].trim() : null;

      return {
        name: name,
        index: index,
        defaultValue: defaultValue,
        required: defaultValue === null,
        type: this.inferParameterType(defaultValue)
      };
    });
  }

  /**
   * Infer parameter type from default value
   */
  inferParameterType(defaultValue) {
    if (defaultValue === null) {
      return 'any';
    }

    if (defaultValue === 'true' || defaultValue === 'false') {
      return 'boolean';
    }

    if (/^\d+$/.test(defaultValue)) {
      return 'number';
    }

    if (/^['"].*['"]$/.test(defaultValue)) {
      return 'string';
    }

    if (/^\[.*\]$/.test(defaultValue) || /^\{.*\}$/.test(defaultValue)) {
      return 'object';
    }

    return 'any';
  }

  /**
   * Expand macro call with parameters
   * @param {string} macroName - Name of macro to expand
   * @param {Array} args - Macro arguments
   * @param {Map} macros - Available macros
   * @param {Object} context - Template context
   * @returns {string} Expanded macro content
   */
  expandMacro(macroName, args, macros, context = {}) {
    if (this.expansionStack.length >= this.maxRecursionDepth) {\n      throw new Error(`Maximum macro recursion depth (${this.maxRecursionDepth}) exceeded`);\n    }

    if (!macros.has(macroName)) {
      if (this.strictMode) {
        throw new Error(`Macro '${macroName}' not found`);\n      }
      return `<!-- Missing macro: ${macroName} -->`;
    }

    const macro = macros.get(macroName);
    const cacheKey = this.getMacroExpansionCacheKey(macroName, args, context);

    if (this.macroCache.has(cacheKey)) {
      return this.macroCache.get(cacheKey);
    }

    // Track expansion to prevent infinite recursion
    this.expansionStack.push(macroName);

    try {
      const expansion = this.performExpansion(macro, args, macros, context);

      if (macro.deterministic) {
        this.macroCache.set(cacheKey, expansion);
      }

      return expansion;
    } finally {
      this.expansionStack.pop();
    }
  }

  /**
   * Perform actual macro expansion
   */
  performExpansion(macro, args, macros, context) {
    // Build parameter context
    const paramContext = this.buildParameterContext(macro.params, args);

    // Replace parameter references in macro content
    let expanded = macro.content;

    for (const [paramName, paramValue] of paramContext.entries()) {
      // Replace parameter references: {{ paramName }}
      const paramRegex = new RegExp(`\\{\\{\\s*${paramName}\\s*\\}\\}`, 'g');
      expanded = expanded.replace(paramRegex, this.stringifyValue(paramValue));

      // Replace parameter references in filters: {{ someVar | filter(paramName) }}
      const filterParamRegex = new RegExp(`\\b${paramName}\\b`, 'g');
      expanded = expanded.replace(filterParamRegex, this.stringifyValue(paramValue));
    }

    // Process nested macro calls
    expanded = this.processNestedMacros(expanded, macros, context);

    return expanded;
  }

  /**
   * Build parameter context from macro definition and call arguments
   */
  buildParameterContext(paramDefs, args) {
    const context = new Map();

    paramDefs.forEach((paramDef, index) => {
      let value;

      if (index < args.length) {
        // Use provided argument
        value = args[index];
      } else if (paramDef.defaultValue !== null) {
        // Use default value
        value = this.parseValue(paramDef.defaultValue);
      } else if (this.strictMode) {
        throw new Error(`Required parameter '${paramDef.name}' not provided`);\n      } else {
        // Use empty string in non-strict mode
        value = '';
      }

      context.set(paramDef.name, value);
    });

    return context;
  }

  /**
   * Parse parameter value from string
   */
  parseValue(valueStr) {
    if (valueStr === 'true') return true;
    if (valueStr === 'false') return false;
    if (valueStr === 'null') return null;
    if (valueStr === 'undefined') return undefined;

    // Try to parse as number
    if (/^\d+$/.test(valueStr)) {
      return parseInt(valueStr, 10);
    }

    if (/^\d*\.\d+$/.test(valueStr)) {
      return parseFloat(valueStr);
    }

    // Remove quotes from string values
    if (/^['"].*['"]$/.test(valueStr)) {
      return valueStr.slice(1, -1);
    }

    return valueStr;
  }

  /**
   * Process nested macro calls within expanded content
   */
  processNestedMacros(content, macros, context) {
    // Simple macro call pattern: {{ macroName(arg1, arg2) }}
    const macroCallRegex = /\{\{\s*(\w+)\s*\(\s*([^)]*)\s*\)\s*\}\}/g;
    let processed = content;
    let match;

    while ((match = macroCallRegex.exec(content)) !== null) {
      const fullMatch = match[0];
      const macroName = match[1];
      const argsStr = match[2];

      if (macros.has(macroName)) {
        const args = this.parseArguments(argsStr);
        const expansion = this.expandMacro(macroName, args, macros, context);
        processed = processed.replace(fullMatch, expansion);
      }
    }

    return processed;
  }

  /**
   * Parse macro call arguments
   */
  parseArguments(argsStr) {
    if (!argsStr.trim()) {
      return [];
    }

    // Simple argument parsing - split by comma, handle basic quoting
    const args = [];
    let current = '';
    let inQuotes = false;
    let quoteChar = null;

    for (const char of argsStr) {
      if ((char === '"' || char === "'") && !inQuotes) {
        inQuotes = true;
        quoteChar = char;
        current += char;
      } else if (char === quoteChar && inQuotes) {
        inQuotes = false;
        quoteChar = null;
        current += char;
      } else if (char === ',' && !inQuotes) {
        args.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }

    if (current.trim()) {
      args.push(current.trim());
    }

    return args.map(arg => this.parseValue(arg));
  }

  /**
   * Stringify value for template replacement
   */
  stringifyValue(value) {
    if (value === null) return '';
    if (value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'boolean') return value.toString();
    if (typeof value === 'number') return value.toString();
    if (typeof value === 'object') return JSON.stringify(value);

    return String(value);
  }

  /**
   * Detect recursion in macro content
   */
  detectRecursion(content, macroName) {
    const macroCallRegex = new RegExp(`\\{\\{\\s*${macroName}\\s*\\(`);
    return macroCallRegex.test(content);
  }

  /**
   * Compile macro for faster execution (deterministic only)
   */
  compileMacro(macro) {
    return {
      name: macro.name,
      compiled: true,
      template: macro.content,
      paramMap: new Map(macro.params.map(p => [p.name, p.index]))
    };
  }

  /**
   * Generate macro signature for identification
   */
  generateSignature(macroName, params) {
    const paramSignature = params.map(p => p.includes('=') ? p : p + '?').join(',');
    return `${macroName}(${paramSignature})`;
  }

  /**
   * Validate macro definition
   */
  validateMacro(macroName, macro) {
    if (!macroName || typeof macroName !== 'string') {
      throw new Error('Macro name must be a non-empty string');\n    }

    if (!macro || typeof macro !== 'object') {
      throw new Error('Macro must be an object');\n    }

    if (!Array.isArray(macro.params)) {
      throw new Error('Macro params must be an array');\n    }

    if (typeof macro.content !== 'string') {
      throw new Error('Macro content must be a string');\n    }

    // Check parameter names
    const paramNames = new Set();
    for (const param of macro.params) {
      const paramName = param.split('=')[0].trim();

      if (!paramName || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(paramName)) {
        throw new Error(`Invalid parameter name: ${paramName}`);\n      }

      if (paramNames.has(paramName)) {
        throw new Error(`Duplicate parameter name: ${paramName}`);\n      }

      paramNames.add(paramName);
    }
  }

  /**
   * Generate cache key for macro expansion
   */
  getMacroExpansionCacheKey(macroName, args, context) {
    const argsHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(args))
      .digest('hex')
      .substring(0, 8);

    const contextHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(context, Object.keys(context).sort()))
      .digest('hex')
      .substring(0, 8);

    return `${macroName}:${argsHash}:${contextHash}`;
  }

  /**
   * Hash content for integrity checking
   */
  hashContent(content) {
    return crypto
      .createHash('sha256')
      .update(content, 'utf8')
      .digest('hex')
      .substring(0, 16);
  }

  /**
   * Clear macro cache
   */
  clearCache() {
    this.macroCache.clear();
    this.expansionStack.length = 0;
  }

  /**
   * Get macro system statistics
   */
  getStats() {
    return {
      cacheSize: this.macroCache.size,
      expansionStackDepth: this.expansionStack.length,
      maxRecursionDepth: this.maxRecursionDepth,
      strictMode: this.strictMode
    };
  }
}

export default MacroSystem;