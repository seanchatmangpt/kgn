/**
 * Template Resolver - Deterministic template inheritance resolution
 * Implements deterministic extends, blocks, super, and include resolution
 */

import path from 'path';
import crypto from 'crypto';
import { promises as fs } from 'fs';

export class TemplateResolver {
  constructor(options = {}) {
    this.templatesDir = options.templatesDir || './templates';
    this.cache = new Map();
    this.enableCache = options.enableCache !== false;
    this.maxDepth = options.maxDepth || 10;
    this.resolved = new Map(); // Track resolution order
  }

  /**
   * Resolve template inheritance chain deterministically
   * @param {string} templatePath - Path to template file
   * @param {Object} context - Template context
   * @returns {Object} Resolved template with inheritance chain
   */
  async resolve(templatePath, context = {}) {
    const cacheKey = this.getCacheKey(templatePath, context);
    
    if (this.enableCache && this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    try {
      const resolution = await this.resolveInheritance(templatePath, context, 0, []);
      
      if (this.enableCache) {
        this.cache.set(cacheKey, resolution);
      }
      
      return resolution;
    } catch (error) {
      throw new Error(`Template resolution failed for ${templatePath}: ${error.message}`);
    }
  }

  /**
   * Recursively resolve inheritance chain
   */
  async resolveInheritance(templatePath, context, depth, chain) {
    if (depth >= this.maxDepth) {
      throw new Error(`Maximum inheritance depth (${this.maxDepth}) exceeded`);
    }

    const fullPath = path.resolve(this.templatesDir, templatePath);
    
    if (chain.includes(fullPath)) {
      throw new Error(`Circular inheritance detected: ${chain.join(' -> ')} -> ${fullPath}`);
    }

    const templateContent = await this.readTemplate(fullPath);
    const parsed = this.parseTemplate(templateContent);
    
    const resolution = {
      path: fullPath,
      relativePath: templatePath,
      content: parsed.content,
      blocks: parsed.blocks,
      macros: parsed.macros,
      includes: parsed.includes,
      extends: parsed.extends,
      depth: depth,
      chain: [...chain, fullPath]
    };

    // If this template extends another, resolve parent first
    if (parsed.extends) {
      const parentPath = this.resolvePath(parsed.extends, templatePath);
      const parentResolution = await this.resolveInheritance(
        parentPath, 
        context, 
        depth + 1, 
        [...chain, fullPath]
      );
      
      // Merge with parent deterministically
      resolution.parent = parentResolution;
      resolution.mergedBlocks = this.mergeBlocks(parentResolution.blocks, parsed.blocks);
      resolution.mergedMacros = this.mergeMacros(parentResolution.macros, parsed.macros);
    } else {
      resolution.mergedBlocks = parsed.blocks;
      resolution.mergedMacros = parsed.macros;
    }

    return resolution;
  }

  /**
   * Parse template to extract inheritance components
   */
  parseTemplate(content) {
    const result = {
      content: content,
      extends: null,
      blocks: new Map(),
      macros: new Map(),
      includes: []
    };

    // Extract extends declaration (must be first non-comment line)
    const extendsMatch = content.match(/^\s*{%\s*extends\s+["']([^"']+)["']\s*%}/m);
    if (extendsMatch) {
      result.extends = extendsMatch[1];
    }

    // Extract blocks with deterministic ordering
    const blockRegex = /{%\s*block\s+(\w+)\s*%}([\s\S]*?){%\s*endblock\s*(?:\1)?\s*%}/g;
    let blockMatch;
    const blockOrder = [];
    
    while ((blockMatch = blockRegex.exec(content)) !== null) {
      const blockName = blockMatch[1];
      const blockContent = blockMatch[2].trim();
      
      result.blocks.set(blockName, {
        name: blockName,
        content: blockContent,
        order: blockOrder.length,
        superCalls: this.extractSuperCalls(blockContent)
      });
      
      blockOrder.push(blockName);
    }

    // Extract macros
    const macroRegex = /{%\s*macro\s+(\w+)\s*\(([^)]*)\)\s*%}([\s\S]*?){%\s*endmacro\s*%}/g;
    let macroMatch;
    
    while ((macroMatch = macroRegex.exec(content)) !== null) {
      const macroName = macroMatch[1];
      const macroParams = macroMatch[2].split(',').map(p => p.trim()).filter(p => p);
      const macroContent = macroMatch[3].trim();
      
      result.macros.set(macroName, {
        name: macroName,
        params: macroParams,
        content: macroContent,
        deterministic: !this.hasNonDeterministicFeatures(macroContent)
      });
    }

    // Extract includes with static path validation
    const includeRegex = /{%\s*include\s+["']([^"']+)["']\s*%}/g;
    let includeMatch;
    
    while ((includeMatch = includeRegex.exec(content)) !== null) {
      const includePath = includeMatch[1];
      
      if (this.isStaticPath(includePath)) {
        result.includes.push({
          path: includePath,
          resolvedPath: this.resolvePath(includePath, null)
        });
      } else {
        throw new Error(`Dynamic include path not allowed: ${includePath}`);
      }
    }

    return result;
  }

  /**
   * Extract super() calls from block content
   */
  extractSuperCalls(content) {
    const superRegex = /{{\s*super\(\)\s*}}/g;
    const calls = [];
    let match;
    
    while ((match = superRegex.exec(content)) !== null) {
      calls.push({
        position: match.index,
        replacement: '__SUPER_PLACEHOLDER__' + calls.length
      });
    }
    
    return calls;
  }

  /**
   * Deterministically merge blocks from parent and child
   */
  mergeBlocks(parentBlocks, childBlocks) {
    const merged = new Map();
    
    // Start with parent blocks
    for (const [name, block] of parentBlocks) {
      merged.set(name, { ...block, source: 'parent' });
    }
    
    // Override with child blocks
    for (const [name, block] of childBlocks) {
      const parentBlock = merged.get(name);
      
      if (parentBlock && block.superCalls.length > 0) {
        // Process super() calls deterministically
        let content = block.content;
        
        for (const superCall of block.superCalls) {
          content = content.replace(
            superCall.replacement,
            parentBlock.content
          );
        }
        
        merged.set(name, {
          ...block,
          content: content,
          source: 'child_with_super',
          parentContent: parentBlock.content
        });
      } else {
        merged.set(name, { ...block, source: 'child' });
      }
    }
    
    return merged;
  }

  /**
   * Merge macros with conflict resolution
   */
  mergeMacros(parentMacros, childMacros) {
    const merged = new Map();
    
    // Add parent macros
    for (const [name, macro] of parentMacros) {
      merged.set(name, { ...macro, source: 'parent' });
    }
    
    // Child macros override parent
    for (const [name, macro] of childMacros) {
      merged.set(name, { ...macro, source: 'child' });
    }
    
    return merged;
  }

  /**
   * Resolve relative template path
   */
  resolvePath(templatePath, currentPath) {
    if (path.isAbsolute(templatePath)) {
      return templatePath;
    }
    
    if (currentPath) {
      const currentDir = path.dirname(currentPath);
      return path.join(currentDir, templatePath);
    }
    
    return templatePath;
  }

  /**
   * Check if path is static (no variables or globs)
   */
  isStaticPath(templatePath) {
    return !templatePath.includes('{{') && 
           !templatePath.includes('*') && 
           !templatePath.includes('?') &&
           !templatePath.includes('[');
  }

  /**
   * Check for non-deterministic features in content
   */
  hasNonDeterministicFeatures(content) {
    const nonDeterministic = [
      /\bnow\(\)/, 
      /\bDate\.now\(\)/, 
      /\bMath\.random\(\)/,
      /\buuid\(/,
      /\btimestamp\(/
    ];
    
    return nonDeterministic.some(pattern => pattern.test(content));
  }

  /**
   * Read template file
   */
  async readTemplate(fullPath) {
    try {
      return await fs.readFile(fullPath, 'utf8');
    } catch (error) {
      throw new Error(`Failed to read template ${fullPath}: ${error.message}`);
    }
  }

  /**
   * Generate cache key for resolved template
   */
  getCacheKey(templatePath, context) {
    const contextHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(context, Object.keys(context).sort()))
      .digest('hex')
      .substring(0, 16);
    
    return `${templatePath}:${contextHash}`;
  }

  /**
   * Clear resolution cache
   */
  clearCache() {
    this.cache.clear();
    this.resolved.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      cacheSize: this.cache.size,
      resolvedCount: this.resolved.size,
      enabled: this.enableCache
    };
  }
}

export default TemplateResolver;