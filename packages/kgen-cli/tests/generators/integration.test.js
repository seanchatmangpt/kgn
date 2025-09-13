/**
 * KGEN Generator System Integration Tests
 *
 * End-to-end tests for the complete generator workflow:
 * discover -> select -> execute -> help
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GeneratorManager } from '../../src/generators/index.js';
import { readdir, readFile, stat, writeFile, mkdir, existsSync } from 'fs/promises';
import { vol } from 'memfs';

// Mock filesystem and external dependencies
vi.mock('fs/promises');
vi.mock('fs', () => ({
  existsSync: vi.fn()
}));

describe('Generator System Integration', () => {
  let manager;
  let mockFileSystem;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Create manager with test configuration
    manager = new GeneratorManager({
      templatesDir: '/test/templates',
      deterministic: true,
      cacheEnabled: false,
      enableProvenance: true
    });

    // Setup comprehensive mock filesystem
    mockFileSystem = {
      '/test/templates': {
        'rdf-component': {
          'generator.json': JSON.stringify({
            name: 'rdf-component',
            description: 'RDF-based React component generator',
            version: '1.2.0',
            variables: {
              name: {
                type: 'string',
                required: true,
                validation: 'pascalCase',
                description: 'Component name in PascalCase'
              },
              ontologyUri: {
                type: 'uri',
                required: true,
                description: 'URI of the ontology to use'
              },
              properties: {
                type: 'array',
                required: false,
                default: [],
                description: 'Properties to include in the component'
              }
            },
            ontologies: ['rdfs', 'owl'],
            capabilities: ['ui', 'rdf-display'],
            complexity: 2
          }),
          'component.tsx.njk': `import React from 'react';

interface {{ name }}Props {
  data: any;
  {%- if properties %}
  {%- for prop in properties %}
  {{ prop }}: any;
  {%- endfor %}
  {%- endif %}
}

export const {{ name }}: React.FC<{{ name }}Props> = ({ data{% if properties %}, {{ properties | join(', ') }}{% endif %} }) => {
  return (
    <div className="rdf-component" data-ontology="{{ ontologyUri }}">
      <h3>{{ name }}</h3>
      {/* Component implementation */}
    </div>
  );
};`,
          'index.ts.njk': `export { {{ name }} } from './{{ name }}';`
        },
        'sparql-service': {
          'generator.json': JSON.stringify({
            name: 'sparql-service',
            description: 'SPARQL endpoint service generator',
            version: '2.1.0',
            variables: {
              serviceName: {
                type: 'string',
                required: true,
                validation: 'camelCase'
              },
              endpoint: {
                type: 'uri',
                required: true
              },
              operations: {
                type: 'array',
                required: false,
                default: ['query']
              }
            },
            ontologies: ['sparql'],
            capabilities: ['query', 'update'],
            complexity: 3
          }),
          'service.js.njk': `const { SparqlEndpointFetcher } = require('fetch-sparql-endpoint');

class {{ serviceName | capitalize }}Service {
  constructor(endpoint = '{{ endpoint }}') {
    this.fetcher = new SparqlEndpointFetcher();
    this.endpoint = endpoint;
  }

  {%- for op in operations %}

  async {{ op }}(query) {
    // {{ op }} implementation
    return await this.fetcher.fetchBindings(this.endpoint, query);
  }
  {%- endfor %}
}

module.exports = {{ serviceName | capitalize }}Service;`
        }
      },
      '/test/output': {}
    };

    // Mock process.cwd() to return test directory
    vi.spyOn(process, 'cwd').mockReturnValue('/test');

    // Setup mock filesystem
    setupMockFilesystem(mockFileSystem);
  });

  afterEach(() => {
    manager.clearCaches();
  });

  describe('Complete Generator Workflow', () => {
    it('should execute complete discover -> select -> execute workflow', async () => {
      // Phase 1: Discovery
      const discoveryResult = await manager.discover();

      expect(discoveryResult.success).toBe(true);
      expect(discoveryResult.data.count).toBe(2);

      const generatorNames = discoveryResult.data.generators.map(g => g.name);
      expect(generatorNames).toContain('rdf-component');
      expect(generatorNames).toContain('sparql-service');

      // Phase 2: Selection
      const selectionResult = await manager.select('rdf-component');

      expect(selectionResult.success).toBe(true);
      expect(selectionResult.data.selectedGenerator.name).toBe('rdf-component');
      expect(selectionResult.data.selectionMethod).toBe('exact-name-match');

      // Phase 3: Execution
      const executionResult = await manager.execute('rdf-component', {
        name: 'UserProfile',
        ontologyUri: 'http://schema.org/Person',
        properties: ['name', 'email'],
        outputDir: '/test/output'
      });

      expect(executionResult.success).toBe(true);
      expect(executionResult.data.generator).toBe('rdf-component');
      expect(executionResult.data.filesGenerated).toBe(2);
      expect(executionResult.data.artifacts).toHaveLength(2);

      // Verify generated content
      const componentArtifact = executionResult.data.artifacts.find(
        a => a.path.includes('UserProfile.tsx')
      );
      expect(componentArtifact).toBeDefined();
      expect(componentArtifact.contentHash).toMatch(/^[a-f0-9]{64}$/);

      // Phase 4: Help
      const helpResult = await manager.help('rdf-component');

      expect(helpResult.success).toBe(true);
      expect(helpResult.data.generator.name).toBe('rdf-component');
      expect(helpResult.data.variables).toBeDefined();
      expect(helpResult.data.examples).toBeDefined();
    });

    it('should handle semantic filtering across workflow', async () => {
      // Discover with ontology filter
      const filteredDiscovery = await manager.discover({ ontology: 'sparql' });

      expect(filteredDiscovery.success).toBe(true);
      expect(filteredDiscovery.data.count).toBe(1);
      expect(filteredDiscovery.data.generators[0].name).toBe('sparql-service');

      // Select with capability criteria
      const capabilitySelection = await manager.select({
        capability: 'query'
      });

      expect(capabilitySelection.success).toBe(true);
      expect(capabilitySelection.data.selectedGenerator.name).toBe('sparql-service');

      // Execute the filtered generator
      const execution = await manager.execute('sparql-service', {
        serviceName: 'dataService',
        endpoint: 'http://localhost:3030/dataset',
        operations: ['query', 'update']
      });

      expect(execution.success).toBe(true);
      expect(execution.data.generator).toBe('sparql-service');
    });

    it('should handle fuzzy selection and disambiguation', async () => {
      // Test fuzzy matching
      const fuzzySelection = await manager.select('rdf');

      expect(fuzzySelection.success).toBe(true);
      expect(fuzzySelection.data.selectedGenerator.name).toBe('rdf-component');
      expect(fuzzySelection.data.selectionMethod).toBe('partial-name-match');

      // Test ambiguous selection
      const ambiguousResult = await manager.select('service');

      // Should either auto-select or provide candidates
      expect(ambiguousResult.success).toBe(true);
      if (ambiguousResult.data.disambiguationNeeded) {
        expect(ambiguousResult.data.candidates).toBeDefined();
        expect(ambiguousResult.data.candidates.length).toBeGreaterThan(0);
      } else {
        expect(ambiguousResult.data.selectedGenerator).toBeDefined();
      }
    });

    it('should validate variables and provide helpful errors', async () => {
      // Test missing required variable
      const missingVarResult = await manager.execute('rdf-component', {
        ontologyUri: 'http://schema.org/Person'
        // Missing required 'name' variable
      });

      expect(missingVarResult.success).toBe(false);
      expect(missingVarResult.error.code).toBe('VARIABLE_VALIDATION_FAILED');
      expect(missingVarResult.data.validationErrors).toBeDefined();
      expect(missingVarResult.data.requiredVariables).toContain('name');

      // Test invalid variable type
      const invalidTypeResult = await manager.execute('rdf-component', {
        name: 'UserProfile',
        ontologyUri: 'not-a-valid-uri'
      });

      expect(invalidTypeResult.success).toBe(false);
      expect(invalidTypeResult.error.code).toBe('VARIABLE_VALIDATION_FAILED');
    });

    it('should support dry run execution', async () => {
      const dryRunResult = await manager.execute('rdf-component', {
        name: 'TestComponent',
        ontologyUri: 'http://example.org/test',
        dryRun: true
      });

      expect(dryRunResult.success).toBe(true);
      expect(dryRunResult.data.dryRun).toBe(true);
      expect(dryRunResult.data.artifacts).toBeDefined();

      // Files should not actually be written in dry run
      expect(writeFile).not.toHaveBeenCalled();
    });

    it('should provide contextual help and recommendations', async () => {
      // Mock package.json to simulate React project
      mockFileSystem['/test/package.json'] = JSON.stringify({
        dependencies: {
          react: '^18.0.0',
          'react-dom': '^18.0.0'
        }
      });
      setupMockFilesystem(mockFileSystem);

      const contextualHelp = await manager.getContextualHelp();

      expect(contextualHelp.success).toBe(true);
      expect(contextualHelp.data.projectContext.type).toContain('react');
      expect(contextualHelp.data.recommendations).toBeDefined();

      // Should recommend React-compatible generators
      const reactRecommendations = contextualHelp.data.recommendations.filter(
        r => r.generator === 'rdf-component'
      );
      expect(reactRecommendations.length).toBeGreaterThan(0);
    });

    it('should handle search across help system', async () => {
      const searchResult = await manager.searchHelp('rdf component');

      expect(searchResult.success).toBe(true);
      expect(searchResult.data.results).toBeDefined();
      expect(searchResult.data.results.length).toBeGreaterThan(0);

      const componentResult = searchResult.data.results.find(
        r => r.name === 'rdf-component'
      );
      expect(componentResult).toBeDefined();
      expect(componentResult.relevance).toBeGreaterThan(0.5);
    });

    it('should track execution history and statistics', async () => {
      // Execute multiple generators
      await manager.execute('rdf-component', {
        name: 'Component1',
        ontologyUri: 'http://example.org/1'
      });

      await manager.execute('sparql-service', {
        serviceName: 'service1',
        endpoint: 'http://example.org/sparql'
      });

      // Check statistics
      const stats = manager.getStats();
      expect(stats).toBeDefined();
      expect(stats.execution.historySize).toBeGreaterThanOrEqual(2);

      // Get execution history
      const historyResult = await manager.execution.getExecutionHistory();
      expect(historyResult.success).toBe(true);
      expect(historyResult.data.history).toBeDefined();
      expect(historyResult.data.totalExecutions).toBeGreaterThanOrEqual(2);
    });

    it('should handle deterministic output across multiple executions', async () => {
      const variables = {
        name: 'DeterministicComponent',
        ontologyUri: 'http://example.org/test',
        properties: ['prop1', 'prop2']
      };

      // Execute same generator twice
      const execution1 = await manager.execute('rdf-component', variables);
      const execution2 = await manager.execute('rdf-component', variables);

      expect(execution1.success).toBe(true);
      expect(execution2.success).toBe(true);

      // Content hashes should be identical for deterministic output
      const hash1 = execution1.data.artifacts[0].contentHash;
      const hash2 = execution2.data.artifacts[0].contentHash;
      expect(hash1).toBe(hash2);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle non-existent generator gracefully', async () => {
      const result = await manager.execute('non-existent-generator', {});

      expect(result.success).toBe(false);
      expect(result.error.code).toBe('GENERATOR_NOT_FOUND');
      expect(result.data.suggestions).toBeDefined();
    });

    it('should handle template rendering errors', async () => {
      // Add generator with broken template
      mockFileSystem['/test/templates']['broken-generator'] = {
        'generator.json': JSON.stringify({
          name: 'broken-generator',
          description: 'Generator with broken template',
          variables: { name: { type: 'string', required: true } }
        }),
        'broken.njk': '{{ undefined_variable | undefined_filter }}'
      };
      setupMockFilesystem(mockFileSystem);

      const result = await manager.execute('broken-generator', {
        name: 'Test'
      });

      expect(result.success).toBe(false);
      expect(result.error.code).toBe('EXECUTION_ERROR');
    });

    it('should handle file system errors during execution', async () => {
      // Mock writeFile to throw error
      writeFile.mockRejectedValueOnce(new Error('Permission denied'));

      const result = await manager.execute('rdf-component', {
        name: 'TestComponent',
        ontologyUri: 'http://example.org/test'
      });

      expect(result.success).toBe(false);
      expect(result.error.code).toBe('EXECUTION_ERROR');
    });
  });

  // Helper functions
  function setupMockFilesystem(structure) {
    existsSync.mockImplementation((path) => {
      return hasPath(structure, path);
    });

    readdir.mockImplementation(async (path, options = {}) => {
      const pathContent = getPathContent(structure, path);
      if (!pathContent || typeof pathContent !== 'object') {
        throw new Error(`ENOENT: no such file or directory, scandir '${path}'`);
      }

      const entries = Object.keys(pathContent).map(name => {
        const isDirectory = typeof pathContent[name] === 'object' &&
                           !name.endsWith('.json') &&
                           !name.endsWith('.njk');

        return options.withFileTypes ?
          { name, isDirectory: () => isDirectory, isFile: () => !isDirectory } :
          name;
      });

      return entries;
    });

    readFile.mockImplementation(async (path, encoding) => {
      const content = getPathContent(structure, path);
      if (typeof content !== 'string') {
        throw new Error(`ENOENT: no such file or directory, open '${path}'`);
      }
      return content;
    });

    stat.mockImplementation(async (path) => {
      const content = getPathContent(structure, path);
      if (content === undefined) {
        throw new Error(`ENOENT: no such file or directory, stat '${path}'`);
      }

      const isDirectory = typeof content === 'object' &&
                         !path.endsWith('.json') &&
                         !path.endsWith('.njk');

      return {
        isDirectory: () => isDirectory,
        isFile: () => !isDirectory,
        size: typeof content === 'string' ? content.length : 0,
        mtime: new Date('2025-01-01T00:00:00.000Z'),
        birthtime: new Date('2025-01-01T00:00:00.000Z')
      };
    });

    writeFile.mockImplementation(async (path, content) => {
      // Mock successful write
      return undefined;
    });

    mkdir.mockImplementation(async (path, options) => {
      // Mock successful directory creation
      return undefined;
    });
  }

  function hasPath(structure, path) {
    return getPathContent(structure, path) !== undefined;
  }

  function getPathContent(structure, path) {
    const parts = path.split('/').filter(Boolean);
    let current = structure;

    for (const part of parts) {
      if (current && typeof current === 'object' && part in current) {
        current = current[part];
      } else {
        return undefined;
      }
    }

    return current;
  }
});