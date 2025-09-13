/**
 * KGEN Generator Selection System
 *
 * Provides intelligent generator selection with semantic matching, filtering,
 * and autonomous agent-friendly interfaces.
 *
 * Key Features:
 * - Fuzzy name matching with confidence scoring
 * - Semantic filtering by ontologies and capabilities
 * - Context-aware recommendations
 * - Multi-generator batch selection
 * - History and usage tracking
 * - JSON-first output for agents
 */

import { GeneratorDiscovery } from './discovery.js';
import { createHash } from 'crypto';
import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { resolve } from 'path';

/**
 * Selection scoring weights for different match types
 */
const MATCH_WEIGHTS = {
  exactName: 1.0,
  partialName: 0.8,
  fuzzyName: 0.6,
  ontologyMatch: 0.4,
  capabilityMatch: 0.3,
  recentUsage: 0.2,
  contextMatch: 0.5
};

/**
 * Maximum number of suggestions to return
 */
const MAX_SUGGESTIONS = 10;

/**
 * Generator Selection Engine
 */
export class GeneratorSelection {
  constructor(config = {}) {
    this.config = {
      templatesDir: './templates',
      enableHistory: true,
      enableContextAware: true,
      maxSuggestions: MAX_SUGGESTIONS,
      ...config
    };

    this.discovery = new GeneratorDiscovery(config);
    this.selectionHistory = new Map();
    this.usageStats = new Map();
  }

  /**
   * Select a generator based on criteria
   * @param {string|Object} criteria - Selection criteria (name or complex criteria)
   * @param {Object} options - Selection options
   * @returns {Promise<Object>} Selection result with JSON response
   */
  async select(criteria, options = {}) {
    const startTime = performance.now();

    try {
      // Normalize criteria
      const normalizedCriteria = this._normalizeCriteria(criteria);

      // Discover available generators
      const discoveryResult = await this.discovery.discover({
        templatesDir: options.templatesDir || this.config.templatesDir,
        cached: options.cached !== false,
        verbose: true
      });

      if (!discoveryResult.success) {
        return discoveryResult; // Pass through discovery errors
      }

      const generators = discoveryResult.data.generators;

      if (generators.length === 0) {
        return this._createResponse(false, 'NO_GENERATORS_FOUND',
          'No generators found in templates directory', {
            suggestions: ['Run kgen generators init to create sample generators']
          });
      }

      // Perform selection based on criteria type
      let selectionResult;

      if (normalizedCriteria.name) {
        selectionResult = await this._selectByName(
          normalizedCriteria.name,
          generators,
          normalizedCriteria,
          options
        );
      } else if (normalizedCriteria.interactive) {
        selectionResult = await this._generateInteractiveSelection(generators, options);
      } else if (normalizedCriteria.ontology || normalizedCriteria.capability) {
        selectionResult = await this._selectByCriteria(generators, normalizedCriteria, options);
      } else {
        selectionResult = await this._generateInteractiveSelection(generators, options);
      }

      // Record selection in history if successful
      if (selectionResult.success && selectionResult.data.selectedGenerator && this.config.enableHistory) {
        await this._recordSelection(selectionResult.data.selectedGenerator, normalizedCriteria);
      }

      // Add performance metadata
      selectionResult.metadata = {
        ...selectionResult.metadata,
        selectionTime: performance.now() - startTime,
        criteriaUsed: normalizedCriteria
      };

      return selectionResult;

    } catch (error) {
      return this._createResponse(false, 'SELECTION_ERROR',
        `Generator selection failed: ${error.message}`, {
          error: error.message,
          stack: process.env.KGEN_DEBUG ? error.stack : undefined
        });
    }
  }

  /**
   * Get selection suggestions based on partial input
   * @param {string} input - Partial generator name or criteria
   * @param {Object} options - Selection options
   * @returns {Promise<Object>} Suggestions with confidence scores
   */
  async suggest(input, options = {}) {
    try {
      const discoveryResult = await this.discovery.discover({
        templatesDir: options.templatesDir || this.config.templatesDir,
        cached: options.cached !== false
      });

      if (!discoveryResult.success) {
        return discoveryResult;
      }

      const generators = discoveryResult.data.generators;
      const suggestions = await this._generateSuggestions(input, generators, options);

      return this._createResponse(true, 'SUGGESTIONS_GENERATED',
        `Found ${suggestions.length} suggestions`, {
          input,
          suggestions,
          count: suggestions.length
        });

    } catch (error) {
      return this._createResponse(false, 'SUGGESTION_ERROR',
        `Failed to generate suggestions: ${error.message}`, {
          error: error.message
        });
    }
  }

  /**
   * Select multiple generators for batch processing
   * @param {Array<string>} generatorNames - Array of generator names
   * @param {Object} options - Selection options
   * @returns {Promise<Object>} Batch selection result
   */
  async selectMultiple(generatorNames, options = {}) {
    try {
      const results = [];
      const errors = [];

      for (const name of generatorNames) {
        const result = await this.select(name, { ...options, interactive: false });

        if (result.success) {
          results.push(result.data.selectedGenerator);
        } else {
          errors.push({
            generator: name,
            error: result.error
          });
        }
      }

      // Analyze dependencies and conflicts
      const dependencyAnalysis = await this._analyzeDependencies(results);

      return this._createResponse(true, 'MULTI_SELECT_COMPLETED',
        `Selected ${results.length} of ${generatorNames.length} generators`, {
          selectedGenerators: results,
          errors,
          dependencies: dependencyAnalysis,
          executionOrder: this._calculateExecutionOrder(results, dependencyAnalysis)
        });

    } catch (error) {
      return this._createResponse(false, 'MULTI_SELECT_ERROR',
        `Multi-selection failed: ${error.message}`, {
          error: error.message
        });
    }
  }

  /**
   * Get selection history and statistics
   * @param {Object} options - History options
   * @returns {Promise<Object>} Selection history data
   */
  async getHistory(options = {}) {
    const { limit = 10, includeStats = true } = options;

    const historyEntries = Array.from(this.selectionHistory.entries())
      .sort((a, b) => b[1].lastUsed - a[1].lastUsed)
      .slice(0, limit)
      .map(([name, data]) => ({
        generator: name,
        lastUsed: new Date(data.lastUsed).toISOString(),
        usageCount: data.count,
        successRate: data.successful / data.count,
        avgExecutionTime: data.totalExecutionTime / data.count
      }));

    const result = {
      success: true,
      operation: 'generators:history',
      data: {
        recentSelections: historyEntries,
        totalSelections: Array.from(this.selectionHistory.values())
          .reduce((sum, data) => sum + data.count, 0)
      },
      metadata: {
        historySize: this.selectionHistory.size,
        timestamp: new Date().toISOString()
      }
    };

    if (includeStats) {
      result.data.statistics = this._calculateUsageStatistics();
    }

    return result;
  }

  /**
   * Clear selection history
   */
  clearHistory() {
    this.selectionHistory.clear();
    this.usageStats.clear();
  }

  // Private methods

  _normalizeCriteria(criteria) {
    if (typeof criteria === 'string') {
      return { name: criteria };
    }

    return {
      name: criteria.name,
      ontology: criteria.ontology,
      capability: criteria.capability,
      maxComplexity: criteria.maxComplexity,
      minVersion: criteria.minVersion,
      interactive: criteria.interactive,
      contextAware: criteria.contextAware,
      ...criteria
    };
  }

  async _selectByName(name, generators, criteria, options) {
    // Try exact match first
    const exactMatch = generators.find(g => g.name === name);
    if (exactMatch) {
      return this._createSuccessfulSelection(exactMatch, 'exact-name-match', 1.0);
    }

    // Try case-insensitive match
    const caseInsensitiveMatch = generators.find(g =>
      g.name.toLowerCase() === name.toLowerCase()
    );
    if (caseInsensitiveMatch) {
      return this._createSuccessfulSelection(caseInsensitiveMatch, 'case-insensitive-match', 0.95);
    }

    // Try partial match
    const partialMatches = generators.filter(g =>
      g.name.toLowerCase().includes(name.toLowerCase()) ||
      name.toLowerCase().includes(g.name.toLowerCase())
    );

    if (partialMatches.length === 1) {
      return this._createSuccessfulSelection(partialMatches[0], 'partial-name-match', 0.8);
    }

    if (partialMatches.length > 1) {
      // Multiple matches - require disambiguation
      const rankedMatches = partialMatches
        .map(g => ({
          ...g,
          matchScore: this._calculateMatchScore(name, g, criteria)
        }))
        .sort((a, b) => b.matchScore - a.matchScore);

      if (options.autoSelectBest) {
        return this._createSuccessfulSelection(rankedMatches[0], 'best-match-auto-selected', rankedMatches[0].matchScore);
      }

      return this._createResponse(true, 'DISAMBIGUATION_NEEDED',
        'Multiple generators match the criteria', {
          disambiguationNeeded: true,
          candidates: rankedMatches.slice(0, MAX_SUGGESTIONS).map(g => ({
            name: g.name,
            description: g.description,
            score: g.matchScore,
            matchReason: this._explainMatch(name, g)
          }))
        });
    }

    // No matches - provide suggestions
    const suggestions = await this._generateSuggestions(name, generators, options);

    return this._createResponse(false, 'GENERATOR_NOT_FOUND',
      `Generator '${name}' not found`, {
        generatorName: name,
        suggestions: suggestions.slice(0, 5),
        recoveryCommands: ['kgen generators list', 'kgen generators discover']
      });
  }

  async _selectByCriteria(generators, criteria, options) {
    let filteredGenerators = generators;

    // Apply ontology filter
    if (criteria.ontology) {
      filteredGenerators = filteredGenerators.filter(g =>
        g.ontologies && g.ontologies.includes(criteria.ontology)
      );
    }

    // Apply capability filter
    if (criteria.capability) {
      filteredGenerators = filteredGenerators.filter(g =>
        g.capabilities && g.capabilities.includes(criteria.capability)
      );
    }

    // Apply complexity filter
    if (criteria.maxComplexity) {
      filteredGenerators = filteredGenerators.filter(g =>
        !g.complexity || g.complexity <= criteria.maxComplexity
      );
    }

    // Apply version filter
    if (criteria.minVersion) {
      filteredGenerators = filteredGenerators.filter(g =>
        this._compareVersions(g.version, criteria.minVersion) >= 0
      );
    }

    if (filteredGenerators.length === 0) {
      return this._createResponse(false, 'NO_MATCHING_GENERATORS',
        'No generators match the specified criteria', {
          criteria,
          suggestions: await this._generateSuggestions('', generators, options)
        });
    }

    if (filteredGenerators.length === 1) {
      return this._createSuccessfulSelection(filteredGenerators[0], 'criteria-match', 0.9);
    }

    // Multiple matches - rank by relevance
    const rankedGenerators = filteredGenerators
      .map(g => ({
        ...g,
        relevanceScore: this._calculateRelevanceScore(g, criteria)
      }))
      .sort((a, b) => b.relevanceScore - a.relevanceScore);

    if (options.autoSelectBest) {
      return this._createSuccessfulSelection(rankedGenerators[0], 'best-criteria-match', rankedGenerators[0].relevanceScore);
    }

    return this._createResponse(true, 'MULTIPLE_MATCHES_FOUND',
      'Multiple generators match the criteria', {
        selectionCriteria: criteria,
        candidates: rankedGenerators.map(g => ({
          name: g.name,
          description: g.description,
          score: g.relevanceScore,
          matchedCriteria: this._getMatchedCriteria(g, criteria)
        }))
      });
  }

  async _generateInteractiveSelection(generators, options) {
    // Enhance generators with context-aware scoring if enabled
    let enhancedGenerators = generators;

    if (this.config.enableContextAware && options.contextAware !== false) {
      enhancedGenerators = await this._addContextAwareScoring(generators);
    }

    // Add recent usage scoring if enabled
    if (this.config.enableHistory) {
      enhancedGenerators = this._addHistoryScoring(enhancedGenerators);
    }

    // Sort by combined score
    enhancedGenerators.sort((a, b) => (b.score || 0) - (a.score || 0));

    return this._createResponse(true, 'INTERACTIVE_SELECTION_READY',
      'Interactive selection options prepared', {
        interactiveMode: true,
        generators: enhancedGenerators.map(g => ({
          name: g.name,
          description: g.description,
          score: g.score || 0,
          metadata: {
            ontologies: g.ontologies,
            capabilities: g.capabilities,
            complexity: g.complexity,
            recentlyUsed: this.selectionHistory.has(g.name),
            contextMatch: g.contextMatch || false
          }
        })),
        instructions: {
          selectByIndex: 'Use --selection-index <number>',
          selectByName: 'Use --selection-name <name>',
          filterOptions: 'Use --ontology, --capability, --max-complexity'
        }
      });
  }

  async _generateSuggestions(input, generators, options = {}) {
    const suggestions = [];

    for (const generator of generators) {
      const score = this._calculateSuggestionScore(input, generator, options);

      if (score > 0.1) { // Minimum relevance threshold
        suggestions.push({
          name: generator.name,
          description: generator.description,
          score,
          reason: this._explainSuggestion(input, generator, score),
          metadata: {
            ontologies: generator.ontologies,
            capabilities: generator.capabilities,
            complexity: generator.complexity
          }
        });
      }
    }

    return suggestions
      .sort((a, b) => b.score - a.score)
      .slice(0, this.config.maxSuggestions);
  }

  _calculateMatchScore(input, generator, criteria) {
    let score = 0;

    // Name similarity
    const nameSimilarity = this._calculateStringSimilarity(input.toLowerCase(), generator.name.toLowerCase());
    score += nameSimilarity * MATCH_WEIGHTS.fuzzyName;

    // Description match
    if (generator.description) {
      const descriptionMatch = generator.description.toLowerCase().includes(input.toLowerCase());
      if (descriptionMatch) {
        score += MATCH_WEIGHTS.partialName * 0.5;
      }
    }

    // Context match
    if (criteria.ontology && generator.ontologies && generator.ontologies.includes(criteria.ontology)) {
      score += MATCH_WEIGHTS.ontologyMatch;
    }

    if (criteria.capability && generator.capabilities && generator.capabilities.includes(criteria.capability)) {
      score += MATCH_WEIGHTS.capabilityMatch;
    }

    // Recent usage boost
    if (this.selectionHistory.has(generator.name)) {
      score += MATCH_WEIGHTS.recentUsage;
    }

    return Math.min(score, 1.0);
  }

  _calculateSuggestionScore(input, generator, options) {
    if (!input) {
      return Math.random() * 0.3; // Low random score for no input
    }

    let score = 0;

    // String similarity for name
    score += this._calculateStringSimilarity(input.toLowerCase(), generator.name.toLowerCase()) * 0.6;

    // Partial name match
    if (generator.name.toLowerCase().includes(input.toLowerCase())) {
      score += 0.4;
    }

    // Description relevance
    if (generator.description && generator.description.toLowerCase().includes(input.toLowerCase())) {
      score += 0.3;
    }

    // Ontology/capability keywords
    const keywords = ['rdf', 'owl', 'sparql', 'jsonld', 'shacl', 'component', 'service', 'ontology'];
    const inputLower = input.toLowerCase();

    for (const keyword of keywords) {
      if (inputLower.includes(keyword)) {
        if (generator.name.toLowerCase().includes(keyword) ||
            (generator.description && generator.description.toLowerCase().includes(keyword))) {
          score += 0.2;
        }
      }
    }

    return Math.min(score, 1.0);
  }

  _calculateRelevanceScore(generator, criteria) {
    let score = 0.5; // Base score

    if (criteria.ontology && generator.ontologies && generator.ontologies.includes(criteria.ontology)) {
      score += 0.3;
    }

    if (criteria.capability && generator.capabilities && generator.capabilities.includes(criteria.capability)) {
      score += 0.2;
    }

    // Recent usage boost
    if (this.selectionHistory.has(generator.name)) {
      const usage = this.selectionHistory.get(generator.name);
      score += Math.min(usage.count * 0.05, 0.2);
    }

    return Math.min(score, 1.0);
  }

  _calculateStringSimilarity(str1, str2) {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) {
      return 1.0;
    }

    const distance = this._levenshteinDistance(longer, shorter);
    return (longer.length - distance) / longer.length;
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

  _compareVersions(version1, version2) {
    const v1parts = version1.split('.').map(Number);
    const v2parts = version2.split('.').map(Number);

    const maxLength = Math.max(v1parts.length, v2parts.length);

    for (let i = 0; i < maxLength; i++) {
      const v1part = v1parts[i] || 0;
      const v2part = v2parts[i] || 0;

      if (v1part > v2part) return 1;
      if (v1part < v2part) return -1;
    }

    return 0;
  }

  async _addContextAwareScoring(generators) {
    // Simple context analysis based on current directory contents
    // In a real implementation, this could analyze project files, dependencies, etc.

    try {
      // Check for package.json to identify project type
      let projectType = 'unknown';
      if (existsSync('./package.json')) {
        const packageJson = JSON.parse(await readFile('./package.json', 'utf8'));
        if (packageJson.dependencies?.react || packageJson.devDependencies?.react) {
          projectType = 'react';
        } else if (packageJson.dependencies?.vue || packageJson.devDependencies?.vue) {
          projectType = 'vue';
        } else if (packageJson.dependencies?.express) {
          projectType = 'express';
        }
      }

      return generators.map(generator => ({
        ...generator,
        score: generator.score || 0,
        contextMatch: this._calculateContextMatch(generator, projectType)
      }));

    } catch (error) {
      return generators;
    }
  }

  _calculateContextMatch(generator, projectType) {
    if (projectType === 'react' && generator.name.includes('component')) {
      return true;
    }
    if (projectType === 'express' && generator.name.includes('service')) {
      return true;
    }
    // Add more context matching rules as needed
    return false;
  }

  _addHistoryScoring(generators) {
    return generators.map(generator => {
      const usage = this.selectionHistory.get(generator.name);
      let historyScore = 0;

      if (usage) {
        // More recent and frequent usage gets higher score
        const recencyFactor = Math.max(0, 1 - (Date.now() - usage.lastUsed) / (7 * 24 * 60 * 60 * 1000)); // 1 week decay
        const frequencyFactor = Math.min(usage.count / 10, 1); // Cap at 10 uses
        historyScore = (recencyFactor * 0.7 + frequencyFactor * 0.3) * MATCH_WEIGHTS.recentUsage;
      }

      return {
        ...generator,
        score: (generator.score || 0) + historyScore
      };
    });
  }

  async _analyzeDependencies(generators) {
    // Analyze dependencies and conflicts between selected generators
    const dependencies = {
      required: [],
      optional: [],
      conflicts: []
    };

    // This is a simplified implementation - in practice, this would
    // analyze generator metadata for dependency information

    for (let i = 0; i < generators.length; i++) {
      for (let j = i + 1; j < generators.length; j++) {
        const gen1 = generators[i];
        const gen2 = generators[j];

        // Check for ontology conflicts (simplified)
        if (gen1.ontologies && gen2.ontologies) {
          const commonOntologies = gen1.ontologies.filter(ont =>
            gen2.ontologies.includes(ont)
          );

          if (commonOntologies.length > 0 && gen1.capabilities && gen2.capabilities) {
            const conflictingCapabilities = gen1.capabilities.filter(cap =>
              gen2.capabilities.includes(cap)
            );

            if (conflictingCapabilities.length > 0) {
              dependencies.conflicts.push({
                generators: [gen1.name, gen2.name],
                conflict: 'overlapping-capabilities',
                details: `Both generators provide: ${conflictingCapabilities.join(', ')}`
              });
            }
          }
        }
      }
    }

    return dependencies;
  }

  _calculateExecutionOrder(generators, dependencies) {
    // Simple topological sort based on dependencies
    // In practice, this would be more sophisticated

    return generators.map(g => g.name).sort();
  }

  async _recordSelection(generator, criteria) {
    const name = generator.name;
    const now = Date.now();

    if (!this.selectionHistory.has(name)) {
      this.selectionHistory.set(name, {
        count: 0,
        successful: 0,
        totalExecutionTime: 0,
        lastUsed: now,
        firstUsed: now
      });
    }

    const usage = this.selectionHistory.get(name);
    usage.count++;
    usage.lastUsed = now;
    // successful and totalExecutionTime would be updated after generation
  }

  _calculateUsageStatistics() {
    const entries = Array.from(this.selectionHistory.entries());

    if (entries.length === 0) {
      return {
        totalSelections: 0,
        uniqueGenerators: 0,
        avgSelectionsPerGenerator: 0,
        mostUsed: null,
        recentlyUsed: []
      };
    }

    const totalSelections = entries.reduce((sum, [, data]) => sum + data.count, 0);
    const mostUsed = entries.reduce((max, [name, data]) =>
      data.count > (max?.count || 0) ? { name, ...data } : max
    );

    const recentlyUsed = entries
      .sort((a, b) => b[1].lastUsed - a[1].lastUsed)
      .slice(0, 5)
      .map(([name, data]) => ({
        name,
        lastUsed: new Date(data.lastUsed).toISOString(),
        count: data.count
      }));

    return {
      totalSelections,
      uniqueGenerators: entries.length,
      avgSelectionsPerGenerator: totalSelections / entries.length,
      mostUsed: mostUsed ? { name: mostUsed.name, count: mostUsed.count } : null,
      recentlyUsed
    };
  }

  _explainMatch(input, generator) {
    const reasons = [];

    if (generator.name.toLowerCase().includes(input.toLowerCase())) {
      reasons.push('name contains input');
    }

    if (generator.description && generator.description.toLowerCase().includes(input.toLowerCase())) {
      reasons.push('description matches');
    }

    if (this.selectionHistory.has(generator.name)) {
      reasons.push('recently used');
    }

    return reasons.join(', ') || 'similarity match';
  }

  _explainSuggestion(input, generator, score) {
    if (score > 0.8) return 'strong match';
    if (score > 0.6) return 'good match';
    if (score > 0.4) return 'partial match';
    if (score > 0.2) return 'weak match';
    return 'possible match';
  }

  _getMatchedCriteria(generator, criteria) {
    const matches = {};

    if (criteria.ontology && generator.ontologies && generator.ontologies.includes(criteria.ontology)) {
      matches.ontology = true;
    }

    if (criteria.capability && generator.capabilities && generator.capabilities.includes(criteria.capability)) {
      matches.capability = true;
    }

    if (criteria.maxComplexity && (!generator.complexity || generator.complexity <= criteria.maxComplexity)) {
      matches.complexity = true;
    }

    if (criteria.minVersion && this._compareVersions(generator.version, criteria.minVersion) >= 0) {
      matches.version = true;
    }

    return matches;
  }

  _createSuccessfulSelection(generator, method, score) {
    return this._createResponse(true, 'GENERATOR_SELECTED',
      `Generator '${generator.name}' selected`, {
        selectedGenerator: generator,
        selectionMethod: method,
        matchScore: score,
        variables: this._extractVariableDefinitions(generator)
      });
  }

  _extractVariableDefinitions(generator) {
    // Extract variable definitions from generator metadata
    const variables = [];

    if (generator.variables) {
      for (const [name, config] of Object.entries(generator.variables)) {
        variables.push({
          name,
          type: config.type || 'string',
          required: config.required !== false,
          description: config.description || `Variable: ${name}`,
          default: config.default,
          validation: config.validation
        });
      }
    }

    return variables;
  }

  _createResponse(success, code, message, data = {}) {
    return {
      success,
      operation: 'generators:select',
      error: success ? undefined : { code, message },
      message: success ? message : undefined,
      data,
      metadata: {
        timestamp: new Date().toISOString()
      }
    };
  }
}

/**
 * Create a new generator selection instance
 * @param {Object} config - Configuration options
 * @returns {GeneratorSelection} Selection instance
 */
export function createSelection(config) {
  return new GeneratorSelection(config);
}

/**
 * Convenience function for quick generator selection
 * @param {string|Object} criteria - Selection criteria
 * @param {Object} options - Selection options
 * @returns {Promise<Object>} Selection result
 */
export async function selectGenerator(criteria, options = {}) {
  const selection = new GeneratorSelection();
  return await selection.select(criteria, options);
}

export default GeneratorSelection;