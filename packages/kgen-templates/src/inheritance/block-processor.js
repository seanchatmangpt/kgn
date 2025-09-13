/**
 * Block Processor - Deterministic block resolution and compilation
 * Handles named blocks, super() calls, and deterministic merging
 */

import crypto from 'crypto';

export class BlockProcessor {
  constructor(options = {}) {
    this.strictMode = options.strictMode !== false;
    this.preserveWhitespace = options.preserveWhitespace !== false;
    this.blockCache = new Map();
  }

  /**
   * Process blocks for template resolution with deterministic ordering
   * @param {Map} mergedBlocks - Merged blocks from inheritance chain
   * @param {Object} context - Template rendering context
   * @returns {Map} Processed blocks ready for rendering
   */
  processBlocks(mergedBlocks, context = {}) {
    const processed = new Map();

    // Sort blocks by name for deterministic processing order
    const sortedBlocks = Array.from(mergedBlocks.entries())
      .sort(([nameA], [nameB]) => nameA.localeCompare(nameB));

    for (const [blockName, block] of sortedBlocks) {
      try {
        const processedBlock = this.processBlock(blockName, block, context, mergedBlocks);
        processed.set(blockName, processedBlock);
      } catch (error) {
        throw new Error(`Block processing failed for '${blockName}': ${error.message}`);
      }
    }

    return processed;
  }

  /**
   * Process individual block with super() resolution
   */
  processBlock(blockName, block, context, allBlocks) {
    const cacheKey = this.getBlockCacheKey(blockName, block, context);

    if (this.blockCache.has(cacheKey)) {
      return this.blockCache.get(cacheKey);
    }

    let content = block.content;
    const metadata = {
      name: blockName,
      source: block.source,
      hasSuperCalls: block.superCalls && block.superCalls.length > 0,
      processingOrder: this.blockCache.size
    };

    // Process super() calls if present
    if (block.superCalls && block.superCalls.length > 0) {
      content = this.processSuperCalls(content, block, allBlocks, context);
      metadata.superResolved = true;
    }

    // Process nested block references
    content = this.processNestedBlockRefs(content, allBlocks, context);

    // Normalize whitespace if required
    if (!this.preserveWhitespace) {
      content = this.normalizeWhitespace(content);
    }

    const processed = {
      name: blockName,
      content: content,
      originalContent: block.content,
      metadata: metadata,
      hash: this.hashContent(content)
    };

    this.blockCache.set(cacheKey, processed);
    return processed;
  }

  /**
   * Process super() calls deterministically
   */
  processSuperCalls(content, block, allBlocks, context) {
    if (!block.parentContent) {
      if (this.strictMode) {
        throw new Error(`super() called in block '${block.name}' but no parent content available`);
      }
      // Replace super() with empty string in non-strict mode
      return content.replace(/\{\{\s*super\(\)\s*\}\}/g, '');
    }

    let processed = content;

    // Process super() calls in order they appear
    for (const superCall of block.superCalls) {
      const superContent = this.processSuperContent(block.parentContent, allBlocks, context);
      processed = processed.replace(superCall.replacement, superContent);
    }

    return processed;
  }

  /**
   * Recursively process super content
   */
  processSuperContent(parentContent, allBlocks, context) {
    // Check if parent content has its own super() calls
    const parentSuperCalls = this.extractSuperCalls(parentContent);

    if (parentSuperCalls.length === 0) {
      return parentContent;
    }

    // This would require grandparent resolution - simplified for determinism
    return parentContent.replace(/\{\{\s*super\(\)\s*\}\}/g, '<!-- super() in parent -->');
  }

  /**
   * Process nested block references like {% block parent.blockName %}
   */
  processNestedBlockRefs(content, allBlocks, context) {
    const nestedRefRegex = /\{\%\s*block\s+([\w.]+)\s*\%\}/g;
    let processed = content;
    let match;

    while ((match = nestedRefRegex.exec(content)) !== null) {
      const refName = match[1];
      const fullMatch = match[0];

      if (refName.includes('.')) {
        // Qualified block reference - for now, treat as regular block
        const blockName = refName.split('.').pop();
        if (allBlocks.has(blockName)) {
          const referencedBlock = allBlocks.get(blockName);
          processed = processed.replace(fullMatch, referencedBlock.content);
        }
      }
    }

    return processed;
  }

  /**
   * Extract super() calls from content
   */
  extractSuperCalls(content) {
    const superRegex = /\{\{\s*super\(\)\s*\}\}/g;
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
   * Normalize whitespace for consistent output
   */
  normalizeWhitespace(content) {
    return content
      .replace(/\r\n/g, '\n')           // Normalize line endings
      .replace(/\n\s*\n\s*\n/g, '\n\n') // Remove excessive blank lines
      .trim();                          // Remove leading/trailing whitespace
  }

  /**
   * Generate deterministic cache key for block
   */
  getBlockCacheKey(blockName, block, context) {
    const blockData = {
      name: blockName,
      content: block.content,
      source: block.source,
      superCalls: block.superCalls?.length || 0
    };

    const contextHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(context, Object.keys(context).sort()))
      .digest('hex')
      .substring(0, 8);

    const blockHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(blockData))
      .digest('hex')
      .substring(0, 8);

    return `${blockName}:${blockHash}:${contextHash}`;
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
   * Validate block structure
   */
  validateBlock(blockName, block) {
    const errors = [];

    if (!blockName || typeof blockName !== 'string') {
      errors.push('Block name must be a non-empty string');
    }

    if (!block || typeof block !== 'object') {
      errors.push('Block must be an object');
    }

    if (typeof block.content !== 'string') {
      errors.push('Block content must be a string');
    }

    // Check for balanced template tags
    if (this.hasUnbalancedTags(block.content)) {
      errors.push('Block contains unbalanced template tags');
    }

    // Check for forbidden constructs in strict mode
    if (this.strictMode && this.hasNonDeterministicContent(block.content)) {
      errors.push('Block contains non-deterministic content');
    }

    if (errors.length > 0) {
      throw new Error(`Block validation failed: ${errors.join(', ')}`);\n    }

    return true;
  }

  /**
   * Check for unbalanced template tags
   */
  hasUnbalancedTags(content) {
    const openTags = (content.match(/\{\%\s*(?:if|for|macro|block)\b/g) || []).length;
    const closeTags = (content.match(/\{\%\s*(?:endif|endfor|endmacro|endblock)\b/g) || []).length;

    return openTags !== closeTags;
  }

  /**
   * Check for non-deterministic content
   */
  hasNonDeterministicContent(content) {
    const nonDeterministic = [
      /\bnow\(\)/,
      /\bDate\.now\(\)/,
      /\bMath\.random\(\)/,
      /\btimestamp\(\)/,
      /\buuid\(/
    ];

    return nonDeterministic.some(pattern => pattern.test(content));
  }

  /**
   * Clear processing cache
   */
  clearCache() {
    this.blockCache.clear();
  }

  /**
   * Get processing statistics
   */
  getStats() {
    return {
      cacheSize: this.blockCache.size,
      strictMode: this.strictMode,
      preserveWhitespace: this.preserveWhitespace
    };
  }
}

export default BlockProcessor;