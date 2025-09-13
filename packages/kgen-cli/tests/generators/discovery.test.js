/**
 * KGEN Generator Discovery Tests
 *
 * Tests for the generator discovery system using London BDD style
 * with comprehensive test doubles and mocks.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GeneratorDiscovery } from '../../src/generators/discovery.js';
import { readdir, readFile, stat, existsSync } from 'fs/promises';
import { vol } from 'memfs';

// Mock filesystem for isolated testing
vi.mock('fs/promises');
vi.mock('fs', () => ({
  existsSync: vi.fn()
}));

describe('GeneratorDiscovery', () => {
  let discovery;
  let mockFileSystem;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Create discovery instance with test configuration
    discovery = new GeneratorDiscovery({
      templatesDir: '/test/templates',
      cacheEnabled: false, // Disable cache for testing
      deterministicOrdering: true
    });

    // Setup mock filesystem
    mockFileSystem = {
      '/test/templates': {
        'rdf-component': {
          'generator.json': JSON.stringify({
            name: 'rdf-component',
            description: 'RDF-based React component',
            version: '1.2.0',
            variables: {
              name: { type: 'string', required: true },
              ontologyUri: { type: 'uri', required: true }
            },
            ontologies: ['rdfs', 'owl'],
            capabilities: ['ui', 'rdf-display']
          }),
          'component.tsx.njk': '<template content>',
          'index.ts.njk': '<index content>'
        },
        'sparql-service': {
          'generator.json': JSON.stringify({
            name: 'sparql-service',
            description: 'SPARQL endpoint service',
            version: '2.1.0',
            variables: {
              endpoint: { type: 'uri', required: true },
              operations: { type: 'array', required: false }
            },
            ontologies: ['sparql'],
            capabilities: ['query', 'update']
          }),
          'service.js.njk': '<service content>'
        }
      }
    };
  });

  afterEach(() => {
    discovery.clearCache();
  });

  describe('discover()', () => {
    it('should discover generators in templates directory', async () => {
      // Given: Mock filesystem with generators
      setupMockFilesystem(mockFileSystem);

      // When: Discovering generators
      const result = await discovery.discover();

      // Then: Should return successful discovery result
      expect(result.success).toBe(true);
      expect(result.operation).toBe('generators:discover');
      expect(result.data.count).toBe(2);
      expect(result.data.generators).toHaveLength(2);

      // And: Generators should be in deterministic order
      const generatorNames = result.data.generators.map(g => g.name);
      expect(generatorNames).toEqual(['rdf-component', 'sparql-service']);
    });

    it('should handle missing templates directory', async () => {
      // Given: Non-existent templates directory
      existsSync.mockReturnValue(false);

      // When: Attempting to discover generators
      const result = await discovery.discover({
        templatesDir: '/nonexistent/templates'
      });

      // Then: Should return error response
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('TEMPLATES_DIR_NOT_FOUND');
      expect(result.data.suggestions).toContain(
        "Run 'kgen generators init' to create templates directory"
      );
    });

    it('should filter generators by ontology', async () => {
      // Given: Mock filesystem with generators
      setupMockFilesystem(mockFileSystem);

      // When: Discovering generators filtered by ontology
      const result = await discovery.discover({ ontology: 'sparql' });

      // Then: Should return only matching generators
      expect(result.success).toBe(true);
      expect(result.data.count).toBe(1);
      expect(result.data.generators[0].name).toBe('sparql-service');
    });

    it('should filter generators by capability', async () => {
      // Given: Mock filesystem with generators
      setupMockFilesystem(mockFileSystem);

      // When: Discovering generators filtered by capability
      const result = await discovery.discover({ capability: 'ui' });

      // Then: Should return only matching generators
      expect(result.success).toBe(true);
      expect(result.data.count).toBe(1);
      expect(result.data.generators[0].name).toBe('rdf-component');
    });

    it('should handle empty templates directory', async () => {
      // Given: Empty templates directory
      setupMockFilesystem({
        '/test/templates': {}
      });

      // When: Discovering generators
      const result = await discovery.discover();

      // Then: Should return empty result
      expect(result.success).toBe(true);
      expect(result.data.count).toBe(0);
      expect(result.data.generators).toHaveLength(0);
    });

    it('should skip invalid generators with warnings', async () => {
      // Given: Mix of valid and invalid generators
      const mixedFileSystem = {
        '/test/templates': {
          'valid-generator': {
            'generator.json': JSON.stringify({
              name: 'valid-generator',
              description: 'Valid generator'
            }),
            'template.njk': '<template>'
          },
          'invalid-generator': {
            // Missing generator.json and templates
          },
          'broken-metadata': {
            'generator.json': '{ invalid json',
            'template.njk': '<template>'
          }
        }
      };

      setupMockFilesystem(mixedFileSystem);

      // When: Discovering generators with verbose mode
      const result = await discovery.discover({ verbose: true });

      // Then: Should return only valid generator
      expect(result.success).toBe(true);
      expect(result.data.count).toBe(1);
      expect(result.data.generators[0].name).toBe('valid-generator');
    });

    it('should calculate content hashes for integrity verification', async () => {
      // Given: Mock filesystem with generators
      setupMockFilesystem(mockFileSystem);

      // When: Discovering generators with integrity verification
      const result = await discovery.discover({ verifyIntegrity: true });

      // Then: Should include content hashes
      expect(result.success).toBe(true);
      result.data.generators.forEach(generator => {
        expect(generator.contentHash).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hash
        expect(generator.integrity).toBe('verified');
      });
    });

    it('should support nested generators', async () => {
      // Given: Nested generator structure
      const nestedFileSystem = {
        '/test/templates': {
          'knowledge-graph': {
            'owl-ontology': {
              'generator.json': JSON.stringify({
                name: 'owl-ontology',
                description: 'OWL ontology generator'
              }),
              'ontology.ttl.njk': '<ontology>'
            }
          },
          'ui': {
            'semantic-browser': {
              'generator.json': JSON.stringify({
                name: 'semantic-browser',
                description: 'Semantic data browser'
              }),
              'browser.tsx.njk': '<browser>'
            }
          }
        }
      };

      setupMockFilesystem(nestedFileSystem);

      // When: Discovering nested generators
      const result = await discovery.discover({ nested: true });

      // Then: Should find nested generators
      expect(result.success).toBe(true);
      expect(result.data.count).toBe(2);

      const generatorNames = result.data.generators.map(g => g.name);
      expect(generatorNames).toContain('owl-ontology');
      expect(generatorNames).toContain('semantic-browser');
    });
  });

  describe('inspect()', () => {
    it('should provide detailed generator information', async () => {
      // Given: Mock filesystem with generator
      setupMockFilesystem(mockFileSystem);

      // When: Inspecting specific generator
      const result = await discovery.inspect('rdf-component');

      // Then: Should return detailed information
      expect(result.success).toBe(true);
      expect(result.operation).toBe('generators:inspect');
      expect(result.data.name).toBe('rdf-component');
      expect(result.data.description).toBe('RDF-based React component');
      expect(result.data.version).toBe('1.2.0');
      expect(result.data.variables.name.required).toBe(true);
      expect(result.data.ontologies).toContain('rdfs');
      expect(result.data.capabilities).toContain('ui');
      expect(result.data.templates).toHaveLength(2);
    });

    it('should handle non-existent generator', async () => {
      // Given: Mock filesystem without requested generator
      setupMockFilesystem(mockFileSystem);

      // When: Inspecting non-existent generator
      const result = await discovery.inspect('non-existent');

      // Then: Should return error with suggestions
      expect(result.success).toBe(false);
      expect(result.error.code).toBe('GENERATOR_NOT_FOUND');
      expect(result.data.suggestions).toBeDefined();
      expect(result.data.suggestions.length).toBeGreaterThan(0);
    });
  });

  describe('validateGenerator()', () => {
    it('should validate generator structure', async () => {
      // Given: Valid generator directory
      const generatorPath = '/test/templates/rdf-component';
      setupMockFilesystem(mockFileSystem);

      // When: Validating generator
      const result = await discovery.validateGenerator(generatorPath);

      // Then: Should pass validation
      expect(result.valid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should detect missing metadata file', async () => {
      // Given: Generator without metadata
      const invalidFileSystem = {
        '/test/templates': {
          'incomplete-generator': {
            'template.njk': '<template>'
          }
        }
      };

      setupMockFilesystem(invalidFileSystem);

      // When: Validating incomplete generator
      const result = await discovery.validateGenerator('/test/templates/incomplete-generator');

      // Then: Should report metadata warning
      expect(result.warnings.some(w => w.code === 'METADATA_MISSING')).toBe(true);
    });

    it('should detect missing template files', async () => {
      // Given: Generator with only metadata
      const metadataOnlyFileSystem = {
        '/test/templates': {
          'metadata-only': {
            'generator.json': JSON.stringify({
              name: 'metadata-only',
              description: 'Generator with only metadata'
            })
          }
        }
      };

      setupMockFilesystem(metadataOnlyFileSystem);

      // When: Validating metadata-only generator
      const result = await discovery.validateGenerator('/test/templates/metadata-only');

      // Then: Should report missing templates error
      expect(result.valid).toBe(false);
      expect(result.issues.some(i => i.code === 'NO_TEMPLATES')).toBe(true);
    });
  });

  describe('getCacheStats()', () => {
    it('should return cache statistics', () => {
      // When: Getting cache statistics
      const stats = discovery.getCacheStats();

      // Then: Should return valid stats object
      expect(stats).toHaveProperty('size');
      expect(stats).toHaveProperty('maxAge');
      expect(stats).toHaveProperty('lastScanTime');
      expect(typeof stats.size).toBe('number');
    });
  });

  // Helper function to setup mock filesystem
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