/**
 * KGEN Generator System - Main Export Module
 *
 * Provides unified access to all generator discovery, selection, execution,
 * and help functionality for KGEN CLI and autonomous agents.
 *
 * This module implements the complete generator system based on the 80/20 principle,
 * focusing on core functionality needed for deterministic artifact generation.
 */

import { GeneratorDiscovery, createDiscovery, discoverGenerators } from './discovery.js';
import { GeneratorSelection, createSelection, selectGenerator } from './selection.js';
import { GeneratorExecution, createExecution, executeGenerator } from './execution.js';
import { GeneratorHelp, createHelp, getGeneratorHelp } from './help.js';

export { GeneratorDiscovery, createDiscovery, discoverGenerators };
export { GeneratorSelection, createSelection, selectGenerator };
export { GeneratorExecution, createExecution, executeGenerator };
export { GeneratorHelp, createHelp, getGeneratorHelp };

/**
 * Unified Generator Manager
 * Provides a single interface for all generator operations
 */
export class GeneratorManager {
  constructor(config = {}) {
    this.config = {
      templatesDir: './templates',
      deterministic: true,
      cacheEnabled: true,
      enableProvenance: true,
      ...config
    };

    this.discovery = new GeneratorDiscovery(this.config);
    this.selection = new GeneratorSelection(this.config);
    this.execution = new GeneratorExecution(this.config);
    this.helpManager = new GeneratorHelp(this.config);
  }

  /**
   * Discover available generators
   */
  async discover(options = {}) {
    return await this.discovery.discover({ ...this.config, ...options });
  }

  /**
   * List generators with filtering
   */
  async list(options = {}) {
    return await this.discover({ ...options, verbose: false });
  }

  /**
   * Select a generator
   */
  async select(criteria, options = {}) {
    return await this.selection.select(criteria, { ...this.config, ...options });
  }

  /**
   * Execute a generator
   */
  async execute(generatorName, options = {}) {
    return await this.execution.execute(generatorName, { ...this.config, ...options });
  }

  /**
   * Get help information
   */
  async help(generatorName = null, options = {}) {
    if (generatorName) {
      return await this.helpManager.getGeneratorHelp(generatorName, { ...this.config, ...options });
    } else {
      return await this.helpManager.getGeneralHelp({ ...this.config, ...options });
    }
  }

  /**
   * Search help content
   */
  async searchHelp(query, options = {}) {
    return await this.helpManager.searchHelp(query, { ...this.config, ...options });
  }

  /**
   * Get contextual recommendations
   */
  async getContextualHelp(options = {}) {
    return await this.helpManager.getContextualHelp({ ...this.config, ...options });
  }

  /**
   * Clear all caches
   */
  clearCaches() {
    this.discovery.clearCache();
    this.selection.clearHistory();
    this.execution.clearHistory();
  }

  /**
   * Get system statistics
   */
  getStats() {
    return {
      discovery: this.discovery.getCacheStats(),
      selection: {
        historySize: this.selection.selectionHistory?.size || 0
      },
      execution: {
        historySize: this.execution.executionHistory?.size || 0
      }
    };
  }
}

/**
 * Create a unified generator manager
 */
export function createGeneratorManager(config) {
  return new GeneratorManager(config);
}

/**
 * Default manager instance for convenience functions
 */
const defaultManager = new GeneratorManager();

/**
 * Convenience functions that use the default manager
 */
export const discover = (options) => defaultManager.discover(options);
export const list = (options) => defaultManager.list(options);
export const select = (criteria, options) => defaultManager.select(criteria, options);
export const execute = (generatorName, options) => defaultManager.execute(generatorName, options);
export const help = (generatorName, options) => defaultManager.help(generatorName, options);
export const searchHelp = (query, options) => defaultManager.searchHelp(query, options);
export const getContextualHelp = (options) => defaultManager.getContextualHelp(options);

export default GeneratorManager;