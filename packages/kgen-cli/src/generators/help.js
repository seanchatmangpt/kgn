/**
 * KGEN Generator Help System
 *
 * Provides comprehensive, context-aware help and documentation for generators
 * with autonomous agent-friendly JSON interfaces.
 *
 * Key Features:
 * - Multi-level help (system, command, generator-specific)
 * - Searchable documentation with relevance scoring
 * - Context-aware recommendations
 * - Interactive help browsing
 * - Multilingual support
 * - Exportable documentation
 */

import { GeneratorDiscovery } from './discovery.js';
import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { join, resolve } from 'path';

/**
 * Help system configuration
 */
const DEFAULT_CONFIG = {
  templatesDir: './templates',
  defaultLanguage: 'en',
  supportedLanguages: ['en', 'es', 'fr', 'de'],
  maxSearchResults: 20,
  enableInteractive: true,
  enableContextAware: true
};

/**
 * Help content structure
 */
const HELP_SECTIONS = {
  'getting-started': 'Getting Started Guide',
  'commands': 'Command Reference',
  'generators': 'Generator Documentation',
  'variables': 'Variable System',
  'ontologies': 'Ontology Integration',
  'capabilities': 'Generator Capabilities',
  'examples': 'Usage Examples',
  'troubleshooting': 'Troubleshooting Guide',
  'api': 'JSON API Reference'
};

/**
 * Generator Help System
 */
export class GeneratorHelp {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.discovery = new GeneratorDiscovery(config);
    this.helpCache = new Map();
    this.searchIndex = new Map();
  }

  /**
   * Get general KGEN generators help
   * @param {Object} options - Help options
   * @returns {Promise<Object>} Help information with JSON response
   */
  async getGeneralHelp(options = {}) {
    try {
      const { language = this.config.defaultLanguage, interactive = false } = options;

      const helpData = {
        success: true,
        operation: 'generators:help',
        data: {
          system: {
            name: this._localize('KGEN Generator System', language),
            version: process.env.npm_package_version || '1.0.0',
            description: this._localize('Deterministic knowledge graph code generation', language)
          },
          usage: {
            description: this._localize('Generate code from templates with semantic data', language),
            commands: [
              {
                name: 'discover',
                description: this._localize('Discover available generators', language),
                usage: 'kgen generators discover [options]'
              },
              {
                name: 'list',
                description: this._localize('List generators with filtering', language),
                usage: 'kgen generators list [options]'
              },
              {
                name: 'select',
                description: this._localize('Select generator interactively', language),
                usage: 'kgen generators select [criteria]'
              },
              {
                name: 'execute',
                description: this._localize('Execute generator with variables', language),
                usage: 'kgen generators execute <generator> [options]'
              },
              {
                name: 'help',
                description: this._localize('Show help and documentation', language),
                usage: 'kgen generators help [generator|topic]'
              }
            ]
          },
          globalOptions: [
            {
              name: '--templates-dir',
              description: this._localize('Specify templates directory', language),
              type: 'string',
              default: './templates'
            },
            {
              name: '--format',
              description: this._localize('Output format (json|table)', language),
              type: 'string',
              default: 'json'
            },
            {
              name: '--verbose',
              description: this._localize('Enable verbose output', language),
              type: 'boolean'
            }
          ],
          quickStart: [
            'kgen generators discover',
            'kgen generators list --ontology owl',
            'kgen generators execute rdf-component --name UserProfile',
            'kgen generators help rdf-component'
          ],
          sections: Object.entries(HELP_SECTIONS).map(([key, title]) => ({
            id: key,
            title: this._localize(title, language),
            description: this._getHelpSectionDescription(key, language)
          }))
        },
        metadata: {
          language,
          interactive,
          timestamp: new Date().toISOString()
        }
      };

      if (interactive) {
        helpData.data.interactiveMode = true;
        helpData.data.searchCommands = {
          searchTopics: 'Search help topics by keyword',
          searchGenerators: 'Search generators by name or description',
          searchExamples: 'Search usage examples'
        };
      }

      return helpData;

    } catch (error) {
      return this._createErrorResponse('HELP_ERROR',
        `Failed to get general help: ${error.message}`);
    }
  }

  /**
   * Get help for a specific generator
   * @param {string} generatorName - Name of generator
   * @param {Object} options - Help options
   * @returns {Promise<Object>} Generator-specific help
   */
  async getGeneratorHelp(generatorName, options = {}) {
    try {
      const {
        language = this.config.defaultLanguage,
        focus = null, // 'variables', 'templates', 'examples', etc.
        examples = false,
        verbose = false
      } = options;

      // Get generator information
      const generatorInfo = await this.discovery.inspect(generatorName, {
        templatesDir: options.templatesDir || this.config.templatesDir
      });

      if (!generatorInfo.success) {
        return this._createGeneratorNotFoundResponse(generatorName, options);
      }

      const generator = generatorInfo.data;

      // Load additional documentation if available
      const additionalDocs = await this._loadGeneratorDocumentation(generator.path);

      const helpData = {
        success: true,
        operation: 'generators:help',
        data: {
          generator: {
            name: generator.name,
            description: generator.description,
            version: generator.version,
            path: generator.relativePath
          },
          variables: this._formatVariableHelp(generator.variables, language),
          ontologies: this._formatOntologyHelp(generator.ontologies, language),
          capabilities: this._formatCapabilityHelp(generator.capabilities, language),
          templates: this._formatTemplateHelp(generator.templates, language),
          examples: await this._generateExamples(generator, language),
          ...additionalDocs
        },
        metadata: {
          language,
          focus,
          generator: generatorName,
          timestamp: new Date().toISOString()
        }
      };

      // Apply focus filter if specified
      if (focus) {
        helpData.data = this._applyHelpFocus(helpData.data, focus);
        helpData.data.focus = focus;
      }

      return helpData;

    } catch (error) {
      return this._createErrorResponse('GENERATOR_HELP_ERROR',
        `Failed to get help for generator '${generatorName}': ${error.message}`);
    }
  }

  /**
   * Search help content
   * @param {string} query - Search query
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Search results
   */
  async searchHelp(query, options = {}) {
    try {
      const {
        language = this.config.defaultLanguage,
        category = 'all', // 'generators', 'topics', 'examples'
        limit = this.config.maxSearchResults
      } = options;

      const results = [];

      // Search generators
      if (category === 'all' || category === 'generators') {
        const generatorResults = await this._searchGenerators(query, language);
        results.push(...generatorResults.map(r => ({ ...r, category: 'generator' })));
      }

      // Search help topics
      if (category === 'all' || category === 'topics') {
        const topicResults = await this._searchTopics(query, language);
        results.push(...topicResults.map(r => ({ ...r, category: 'topic' })));
      }

      // Search examples
      if (category === 'all' || category === 'examples') {
        const exampleResults = await this._searchExamples(query, language);
        results.push(...exampleResults.map(r => ({ ...r, category: 'example' })));
      }

      // Sort by relevance and limit results
      const sortedResults = results
        .sort((a, b) => b.relevance - a.relevance)
        .slice(0, limit);

      return {
        success: true,
        operation: 'generators:help',
        data: {
          query,
          results: sortedResults,
          totalFound: results.length,
          categories: this._groupResultsByCategory(sortedResults)
        },
        metadata: {
          language,
          searchCategory: category,
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      return this._createErrorResponse('SEARCH_ERROR',
        `Help search failed: ${error.message}`);
    }
  }

  /**
   * Get contextual help based on current environment
   * @param {Object} options - Context options
   * @returns {Promise<Object>} Contextual help
   */
  async getContextualHelp(options = {}) {
    try {
      const { language = this.config.defaultLanguage } = options;

      // Analyze current project context
      const projectContext = await this._analyzeProjectContext();

      // Get relevant generators based on context
      const discoveryResult = await this.discovery.discover({
        templatesDir: options.templatesDir || this.config.templatesDir
      });

      if (!discoveryResult.success) {
        return discoveryResult;
      }

      const generators = discoveryResult.data.generators;
      const recommendations = this._generateContextualRecommendations(generators, projectContext);

      const helpData = {
        success: true,
        operation: 'generators:help',
        data: {
          projectContext: {
            type: projectContext.type,
            confidence: projectContext.confidence,
            detectedFeatures: projectContext.features
          },
          recommendations: recommendations.map(rec => ({
            generator: rec.name,
            reason: this._localize(rec.reason, language),
            priority: rec.priority,
            score: rec.score,
            quickStart: rec.quickStart
          })),
          contextualQuickStart: recommendations
            .filter(r => r.priority === 'high')
            .slice(0, 3)
            .map(r => r.quickStart)
        },
        metadata: {
          language,
          contextAnalyzed: true,
          timestamp: new Date().toISOString()
        }
      };

      return helpData;

    } catch (error) {
      return this._createErrorResponse('CONTEXTUAL_HELP_ERROR',
        `Failed to generate contextual help: ${error.message}`);
    }
  }

  /**
   * Export help documentation
   * @param {Object} options - Export options
   * @returns {Promise<Object>} Export result
   */
  async exportDocumentation(options = {}) {
    try {
      const {
        format = 'markdown',
        outputDir = './docs',
        language = this.config.defaultLanguage,
        includeExamples = true
      } = options;

      // This would implement actual documentation export
      // For now, return a mock response

      const exportedFiles = [
        `${outputDir}/generators-overview.${format}`,
        `${outputDir}/command-reference.${format}`,
        `${outputDir}/api-documentation.${format}`
      ];

      // Add generator-specific documentation files
      const discoveryResult = await this.discovery.discover({
        templatesDir: options.templatesDir || this.config.templatesDir
      });

      if (discoveryResult.success) {
        for (const generator of discoveryResult.data.generators) {
          exportedFiles.push(`${outputDir}/generators/${generator.name}.${format}`);
        }
      }

      return {
        success: true,
        operation: 'generators:help',
        data: {
          exportedFiles: exportedFiles.map(path => ({
            path,
            format,
            size: 'N/A' // Would be calculated in real implementation
          })),
          searchIndices: {
            generators: `${outputDir}/search/generators.json`,
            variables: `${outputDir}/search/variables.json`,
            examples: `${outputDir}/search/examples.json`
          }
        },
        metadata: {
          format,
          language,
          outputDir,
          timestamp: new Date().toISOString()
        }
      };

    } catch (error) {
      return this._createErrorResponse('EXPORT_ERROR',
        `Documentation export failed: ${error.message}`);
    }
  }

  // Private methods

  async _loadGeneratorDocumentation(generatorPath) {
    const docs = {};

    // Try to load README.md
    const readmePath = join(generatorPath, 'README.md');
    if (existsSync(readmePath)) {
      try {
        docs.readme = await readFile(readmePath, 'utf8');
      } catch {
        // Ignore if can't read
      }
    }

    // Try to load custom help metadata
    const helpPath = join(generatorPath, 'help.json');
    if (existsSync(helpPath)) {
      try {
        const helpContent = await readFile(helpPath, 'utf8');
        const helpData = JSON.parse(helpContent);
        docs.customHelp = helpData;
      } catch {
        // Ignore if can't parse
      }
    }

    return docs;
  }

  _formatVariableHelp(variables, language) {
    if (!variables || Object.keys(variables).length === 0) {
      return [];
    }

    return Object.entries(variables).map(([name, config]) => ({
      name,
      type: config.type || 'string',
      required: config.required !== false,
      description: this._localize(config.description || `Variable: ${name}`, language),
      default: config.default,
      validation: config.validation,
      examples: config.examples || this._generateVariableExamples(name, config.type)
    }));
  }

  _formatOntologyHelp(ontologies, language) {
    if (!ontologies || ontologies.length === 0) {
      return [];
    }

    return ontologies.map(ontology => ({
      name: ontology,
      uri: this._getOntologyURI(ontology),
      prefix: this._getOntologyPrefix(ontology),
      description: this._localize(this._getOntologyDescription(ontology), language)
    }));
  }

  _formatCapabilityHelp(capabilities, language) {
    if (!capabilities || capabilities.length === 0) {
      return [];
    }

    return capabilities.map(capability => ({
      name: capability,
      description: this._localize(this._getCapabilityDescription(capability), language),
      category: this._getCapabilityCategory(capability)
    }));
  }

  _formatTemplateHelp(templates, language) {
    if (!templates || templates.length === 0) {
      return [];
    }

    return templates.map(template => ({
      name: template.name,
      path: template.path,
      size: template.size,
      purpose: this._inferTemplatePurpose(template.name),
      variables: this._extractTemplateVariables(template.name)
    }));
  }

  async _generateExamples(generator, language) {
    const examples = [];

    // Basic usage example
    examples.push({
      title: this._localize('Basic Usage', language),
      command: `kgen generators execute ${generator.name} --name Example`,
      description: this._localize('Generate with minimal required variables', language)
    });

    // Advanced example with multiple variables
    if (generator.variables && Object.keys(generator.variables).length > 1) {
      const variableExample = Object.entries(generator.variables)
        .slice(0, 3)
        .map(([name, config]) => `--${name} ${this._getExampleValue(name, config)}`)
        .join(' ');

      examples.push({
        title: this._localize('Advanced Usage', language),
        command: `kgen generators execute ${generator.name} ${variableExample}`,
        description: this._localize('Generate with multiple variables', language)
      });
    }

    // JSON variables example
    if (generator.variables) {
      const jsonVars = {};
      for (const [name, config] of Object.entries(generator.variables)) {
        jsonVars[name] = this._getExampleValue(name, config);
      }

      examples.push({
        title: this._localize('Using Variables File', language),
        command: `kgen generators execute ${generator.name} --variables-json '${JSON.stringify(jsonVars)}'`,
        description: this._localize('Generate using JSON variable definition', language)
      });
    }

    return examples;
  }

  async _searchGenerators(query, language) {
    const discoveryResult = await this.discovery.discover({
      templatesDir: this.config.templatesDir,
      verbose: true
    });

    if (!discoveryResult.success) {
      return [];
    }

    return discoveryResult.data.generators
      .map(generator => {
        const relevance = this._calculateSearchRelevance(query, {
          name: generator.name,
          description: generator.description,
          capabilities: generator.capabilities,
          ontologies: generator.ontologies
        });

        return {
          type: 'generator',
          name: generator.name,
          description: generator.description,
          relevance,
          url: `kgen generators help ${generator.name}`
        };
      })
      .filter(result => result.relevance > 0.1);
  }

  async _searchTopics(query, language) {
    const topics = [
      {
        name: 'variables',
        description: 'Variable system and validation',
        keywords: ['variable', 'validation', 'type', 'required']
      },
      {
        name: 'ontologies',
        description: 'Ontology integration and semantic web',
        keywords: ['ontology', 'rdf', 'owl', 'sparql', 'semantic']
      },
      {
        name: 'capabilities',
        description: 'Generator capabilities and features',
        keywords: ['capability', 'feature', 'function']
      }
    ];

    return topics
      .map(topic => {
        const relevance = this._calculateSearchRelevance(query, {
          name: topic.name,
          description: topic.description,
          keywords: topic.keywords
        });

        return {
          type: 'topic',
          name: topic.name,
          description: topic.description,
          relevance,
          url: `kgen generators help --topic ${topic.name}`
        };
      })
      .filter(result => result.relevance > 0.1);
  }

  async _searchExamples(query, language) {
    // This would search through example snippets and usage patterns
    // For now, return mock data
    return [];
  }

  _calculateSearchRelevance(query, content) {
    const queryLower = query.toLowerCase();
    let relevance = 0;

    // Exact name match
    if (content.name && content.name.toLowerCase() === queryLower) {
      relevance += 1.0;
    }

    // Partial name match
    if (content.name && content.name.toLowerCase().includes(queryLower)) {
      relevance += 0.8;
    }

    // Description match
    if (content.description && content.description.toLowerCase().includes(queryLower)) {
      relevance += 0.6;
    }

    // Keyword matches
    if (content.keywords) {
      for (const keyword of content.keywords) {
        if (keyword.toLowerCase().includes(queryLower)) {
          relevance += 0.4;
        }
      }
    }

    // Array field matches (capabilities, ontologies, etc.)
    for (const field of ['capabilities', 'ontologies', 'tags']) {
      if (content[field] && Array.isArray(content[field])) {
        for (const item of content[field]) {
          if (item.toLowerCase().includes(queryLower)) {
            relevance += 0.3;
          }
        }
      }
    }

    return Math.min(relevance, 1.0);
  }

  async _analyzeProjectContext() {
    const context = {
      type: 'unknown',
      confidence: 0,
      features: []
    };

    try {
      // Check for package.json
      if (existsSync('./package.json')) {
        const packageJson = JSON.parse(await readFile('./package.json', 'utf8'));

        if (packageJson.dependencies?.react || packageJson.devDependencies?.react) {
          context.type = 'react-project';
          context.confidence = 0.9;
          context.features.push('react', 'frontend', 'ui');
        } else if (packageJson.dependencies?.vue || packageJson.devDependencies?.vue) {
          context.type = 'vue-project';
          context.confidence = 0.9;
          context.features.push('vue', 'frontend', 'ui');
        } else if (packageJson.dependencies?.express) {
          context.type = 'express-project';
          context.confidence = 0.8;
          context.features.push('express', 'backend', 'api');
        }

        // Check for RDF/semantic web dependencies
        const rdfPackages = ['n3', 'rdflib', 'sparql', 'jsonld'];
        const hasRdfDeps = rdfPackages.some(pkg =>
          packageJson.dependencies?.[pkg] || packageJson.devDependencies?.[pkg]
        );

        if (hasRdfDeps) {
          context.features.push('rdf', 'semantic-web');
          context.confidence = Math.min(context.confidence + 0.3, 1.0);
        }
      }

      // Check for data files
      if (existsSync('./data')) {
        context.features.push('data-driven');
      }

    } catch {
      // Ignore errors in context analysis
    }

    return context;
  }

  _generateContextualRecommendations(generators, projectContext) {
    const recommendations = [];

    for (const generator of generators) {
      let score = 0;
      let reasons = [];
      let priority = 'low';

      // Match project type
      if (projectContext.type === 'react-project' && generator.name.includes('component')) {
        score += 0.8;
        reasons.push('Matches React project type');
        priority = 'high';
      }

      // Match features
      if (projectContext.features.includes('rdf') &&
          generator.ontologies && generator.ontologies.some(ont => ['rdf', 'rdfs', 'owl'].includes(ont))) {
        score += 0.6;
        reasons.push('Supports RDF/semantic web');
        priority = priority === 'low' ? 'medium' : priority;
      }

      if (score > 0.3) {
        recommendations.push({
          name: generator.name,
          score,
          reason: reasons.join(', '),
          priority,
          quickStart: `kgen generators execute ${generator.name} --name Example`
        });
      }
    }

    return recommendations.sort((a, b) => b.score - a.score);
  }

  _applyHelpFocus(helpData, focus) {
    const focused = { generator: helpData.generator };

    switch (focus) {
      case 'variables':
        focused.variables = helpData.variables;
        break;
      case 'templates':
        focused.templates = helpData.templates;
        break;
      case 'examples':
        focused.examples = helpData.examples;
        break;
      case 'ontologies':
        focused.ontologies = helpData.ontologies;
        break;
      case 'capabilities':
        focused.capabilities = helpData.capabilities;
        break;
      default:
        return helpData;
    }

    return focused;
  }

  _groupResultsByCategory(results) {
    const grouped = {};

    for (const result of results) {
      if (!grouped[result.category]) {
        grouped[result.category] = [];
      }
      grouped[result.category].push(result);
    }

    return grouped;
  }

  _getHelpSectionDescription(section, language) {
    const descriptions = {
      'getting-started': 'Quick start guide and basic concepts',
      'commands': 'Complete command line reference',
      'generators': 'Available generators and their usage',
      'variables': 'Variable system and validation rules',
      'ontologies': 'Ontology integration and semantic web support',
      'capabilities': 'Generator capabilities and feature matrix',
      'examples': 'Usage examples and common patterns',
      'troubleshooting': 'Common issues and solutions',
      'api': 'JSON API reference for autonomous agents'
    };

    return this._localize(descriptions[section] || '', language);
  }

  _getOntologyURI(ontology) {
    const uris = {
      'rdf': 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
      'rdfs': 'http://www.w3.org/2000/01/rdf-schema#',
      'owl': 'http://www.w3.org/2002/07/owl#',
      'sparql': 'http://www.w3.org/2005/sparql-results#',
      'shacl': 'http://www.w3.org/ns/shacl#',
      'jsonld': 'http://www.w3.org/ns/json-ld#'
    };

    return uris[ontology] || '';
  }

  _getOntologyPrefix(ontology) {
    return ontology; // Simple implementation
  }

  _getOntologyDescription(ontology) {
    const descriptions = {
      'rdf': 'Resource Description Framework - Core semantic web vocabulary',
      'rdfs': 'RDF Schema - Basic vocabulary for RDF data modeling',
      'owl': 'Web Ontology Language - Advanced ontology modeling',
      'sparql': 'SPARQL Query Language - RDF data querying',
      'shacl': 'Shapes Constraint Language - RDF data validation',
      'jsonld': 'JSON-LD - JSON-based RDF serialization'
    };

    return descriptions[ontology] || `Ontology: ${ontology}`;
  }

  _getCapabilityDescription(capability) {
    const descriptions = {
      'ui': 'User interface generation and component creation',
      'validation': 'Data validation and constraint checking',
      'query': 'Data querying and retrieval capabilities',
      'transform': 'Data transformation and conversion',
      'reasoning': 'Logical reasoning and inference',
      'api': 'API and service generation'
    };

    return descriptions[capability] || `Capability: ${capability}`;
  }

  _getCapabilityCategory(capability) {
    const categories = {
      'ui': 'frontend',
      'validation': 'data-quality',
      'query': 'data-access',
      'transform': 'data-processing',
      'reasoning': 'ai-ml',
      'api': 'backend'
    };

    return categories[capability] || 'general';
  }

  _inferTemplatePurpose(templateName) {
    if (templateName.includes('component')) return 'UI component generation';
    if (templateName.includes('service')) return 'Service layer generation';
    if (templateName.includes('model')) return 'Data model generation';
    if (templateName.includes('api')) return 'API endpoint generation';
    if (templateName.includes('test')) return 'Test code generation';
    return 'Code generation';
  }

  _extractTemplateVariables(templateName) {
    // This would parse the template to extract variables
    // For now, return empty array
    return [];
  }

  _generateVariableExamples(name, type) {
    const examples = {
      'name': ['UserProfile', 'ProductCard', 'DataService'],
      'email': ['user@example.com', 'admin@company.org'],
      'url': ['http://example.org/api', 'https://schema.org/Person'],
      'number': [42, 100, 0],
      'boolean': [true, false]
    };

    if (examples[name]) return examples[name];

    switch (type) {
      case 'string': return ['example', 'sample', 'demo'];
      case 'number': return [1, 10, 100];
      case 'boolean': return [true, false];
      case 'uri': return ['http://example.org', 'https://schema.org'];
      default: return [];
    }
  }

  _getExampleValue(name, config) {
    if (config.default !== undefined) return config.default;
    if (config.examples && config.examples.length > 0) return config.examples[0];

    const examples = this._generateVariableExamples(name, config.type);
    return examples.length > 0 ? examples[0] : 'example';
  }

  _localize(text, language) {
    // Simple localization - in practice this would use a proper i18n system
    if (language === 'en' || !this.config.supportedLanguages.includes(language)) {
      return text;
    }

    // Mock translations for demonstration
    const translations = {
      'es': {
        'Discover available generators': 'Descubrir generadores disponibles',
        'List generators with filtering': 'Listar generadores con filtros',
        'Execute generator with variables': 'Ejecutar generador con variables'
      }
    };

    return translations[language]?.[text] || text;
  }

  async _createGeneratorNotFoundResponse(generatorName, options) {
    // Try to provide suggestions
    const discoveryResult = await this.discovery.discover({
      templatesDir: options.templatesDir || this.config.templatesDir
    });

    let suggestions = [];
    if (discoveryResult.success) {
      suggestions = discoveryResult.data.generators
        .map(g => ({
          name: g.name,
          score: this._calculateStringSimilarity(generatorName, g.name)
        }))
        .filter(s => s.score > 0.3)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
    }

    return {
      success: false,
      operation: 'generators:help',
      error: {
        code: 'GENERATOR_NOT_FOUND',
        message: `Generator '${generatorName}' not found`
      },
      data: {
        generatorName,
        suggestions: suggestions.map(s => s.name),
        recoveryCommands: [
          'kgen generators list',
          'kgen generators discover'
        ]
      },
      metadata: {
        timestamp: new Date().toISOString()
      }
    };
  }

  _calculateStringSimilarity(str1, str2) {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1.0;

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

  _createErrorResponse(code, message, data = {}) {
    return {
      success: false,
      operation: 'generators:help',
      error: { code, message },
      data,
      metadata: {
        timestamp: new Date().toISOString()
      }
    };
  }
}

/**
 * Create a new generator help instance
 * @param {Object} config - Configuration options
 * @returns {GeneratorHelp} Help instance
 */
export function createHelp(config) {
  return new GeneratorHelp(config);
}

/**
 * Convenience function for getting generator help
 * @param {string} generatorName - Generator name (optional)
 * @param {Object} options - Help options
 * @returns {Promise<Object>} Help information
 */
export async function getGeneratorHelp(generatorName = null, options = {}) {
  const help = new GeneratorHelp();

  if (generatorName) {
    return await help.getGeneratorHelp(generatorName, options);
  } else {
    return await help.getGeneralHelp(options);
  }
}

export default GeneratorHelp;