/**
 * KGEN London School TDD Test Examples
 *
 * This module demonstrates London School BDD testing patterns for KGEN:
 * - Complete mocking of all external dependencies
 * - Behavior verification over state testing
 * - Outside-in development from user scenarios
 * - Contract-based testing between components
 * - Performance-optimized test execution
 *
 * These examples serve as templates for testing KGEN's core functionality
 */

import { describe, it, beforeEach, afterEach, expect } from 'vitest';
import {
  createLondonBDDTest,
  KGENMockFactory,
  KGEN_PORT_CONTRACTS
} from './london-bdd-framework.js';
import { createGoldenFileManager } from './golden-files-testing.js';
import { createPropertyTestSuite } from './property-based-tests.js';

/**
 * Example 1: CAS Store Operation (London School)
 * Tests the behavior and interactions when storing content
 */
describe('CAS Store Operation (London School)', () => {
  let context;
  let casService;
  let mockPorts;

  beforeEach(async () => {
    // Create all port mocks with contracts
    mockPorts = KGENMockFactory.createAllPortMocks();
    context = mockPorts.context;

    // System under test - CAS Service
    casService = {
      store: async (key, content, metadata = {}) => {
        // Verify content first
        if (!content) {
          throw new Error('Content is required');
        }

        // Hash the content
        const hash = mockPorts.cas.generateHash(content);

        // Check if already exists
        const exists = await mockPorts.cas.has(key);

        if (!exists) {
          // Store new content
          await mockPorts.cas.store(key, content, metadata);

          // Update retrieval index
          await mockPorts.cas.updateIndex(key, hash);

          // Log operation
          await mockPorts.fileSystem.writeFile(
            `/cas-logs/${hash}.log`,
            JSON.stringify({ operation: 'store', key, hash, timestamp: Date.now() })
          );
        }

        return { hash, existed: exists };
      }
    };
  });

  afterEach(() => {
    context.reset();
  });

  it('should store new content and create audit log', async () => {
    // Given: A CAS service with mock collaborators
    const test = createLondonBDDTest()
      .describe('storing new content with audit logging')

      // Setup collaborator expectations
      .givenCollaborator('cas', KGEN_PORT_CONTRACTS.CASPort)
        .willReturn('generateHash', 'abc123')
        .willReturn('has', false)  // Content doesn't exist
        .willReturn('store', undefined)
        .willReturn('updateIndex', undefined)

      .givenCollaborator('fileSystem', KGEN_PORT_CONTRACTS.FileSystemPort)
        .willReturn('writeFile', undefined)

      // Define the action being tested
      .whenAction('storing content', async () => {
        return casService.store('my-key', 'test content', { type: 'text' });
      })

      // Verify expected collaborator interactions
      .thenCollaborator('cas')
        .wasCalledWith('generateHash', 'test content')
        .wasCalledWith('has', 'my-key')
        .wasCalledWith('store', 'my-key', 'test content', { type: 'text' })
        .wasCalledBefore('generateHash', 'cas', 'store')

      .thenCollaborator('fileSystem')
        .wasCalledTimes('writeFile', 1)
        .wasCalledWith('writeFile', '/cas-logs/abc123.log', expect.stringContaining('store'))

      // Verify the result
      .thenResult(result => {
        expect(result).toEqual({
          hash: 'abc123',
          existed: false
        });
      });

    // Execute the complete BDD scenario
    const result = await test.execute();
    expect(result.success).toBe(true);
  });

  it('should handle existing content without re-storing', async () => {
    const test = createLondonBDDTest()
      .describe('handling existing content efficiently')

      .givenCollaborator('cas', KGEN_PORT_CONTRACTS.CASPort)
        .willReturn('generateHash', 'existing123')
        .willReturn('has', true)  // Content already exists

      .whenAction('storing existing content', async () => {
        return casService.store('existing-key', 'existing content');
      })

      .thenCollaborator('cas')
        .wasCalledWith('has', 'existing-key')
        .wasNotCalled('store')  // Should not store again
        .wasNotCalled('updateIndex')  // Should not update index

      .thenResult(result => {
        expect(result).toEqual({
          hash: 'existing123',
          existed: true
        });
      });

    const result = await test.execute();
    expect(result.success).toBe(true);
  });
});

/**
 * Example 2: RDF Template Processing (London School)
 * Tests template rendering with RDF context injection
 */
describe('RDF Template Processing (London School)', () => {
  let templateProcessor;
  let mockPorts;

  beforeEach(() => {
    mockPorts = KGENMockFactory.createAllPortMocks();

    templateProcessor = {
      renderWithRDFContext: async (templateName, rdfQuery) => {
        // Query RDF store for context data
        const queryResult = await mockPorts.rdf.query(rdfQuery);

        // Transform RDF results to template context
        const context = this.transformRDFToContext(queryResult);

        // Validate context against template requirements
        await mockPorts.validation.validate(context, { type: 'template-context' });

        // Render template with context
        const rendered = await mockPorts.template.render(templateName, context);

        // Normalize output for deterministic results
        return this.normalizeOutput(rendered);
      },

      transformRDFToContext: (queryResult) => {
        return {
          items: queryResult.bindings.map(b => ({
            name: b.name?.value,
            description: b.description?.value
          }))
        };
      },

      normalizeOutput: (output) => {
        return output.replace(/\s+/g, ' ').trim();
      }
    };
  });

  it('should render template with RDF context data', async () => {
    const test = createLondonBDDTest()
      .describe('rendering template with RDF-derived context')

      .givenCollaborator('rdf', KGEN_PORT_CONTRACTS.RDFPort)
        .willReturn('query', {
          bindings: [
            { name: { value: 'Item 1' }, description: { value: 'First item' } },
            { name: { value: 'Item 2' }, description: { value: 'Second item' } }
          ]
        })

      .givenCollaborator('validation', KGEN_PORT_CONTRACTS.ValidationPort)
        .willReturn('validate', { conforms: true, results: [] })

      .givenCollaborator('template', KGEN_PORT_CONTRACTS.TemplatePort)
        .willReturn('render', '  <ul><li>Item 1</li><li>Item 2</li></ul>  ')

      .whenAction('rendering template with RDF context', async () => {
        return templateProcessor.renderWithRDFContext(
          'item-list.html',
          'SELECT ?name ?description WHERE { ?item rdfs:label ?name ; rdfs:comment ?description }'
        );
      })

      .thenCollaborator('rdf')
        .wasCalledWith('query', 'SELECT ?name ?description WHERE { ?item rdfs:label ?name ; rdfs:comment ?description }')

      .thenCollaborator('validation')
        .wasCalledWith('validate',
          { items: [
            { name: 'Item 1', description: 'First item' },
            { name: 'Item 2', description: 'Second item' }
          ]},
          { type: 'template-context' }
        )

      .thenCollaborator('template')
        .wasCalledWith('render', 'item-list.html', expect.objectContaining({
          items: expect.arrayContaining([
            expect.objectContaining({ name: 'Item 1' })
          ])
        }))

      .thenResult(result => {
        expect(result).toBe('<ul><li>Item 1</li><li>Item 2</li></ul>');
      });

    const result = await test.execute();
    expect(result.success).toBe(true);
  });
});

/**
 * Example 3: CLI Command Processing (London School)
 * Tests CLI command parsing and execution workflow
 */
describe('CLI Command Processing (London School)', () => {
  let cliProcessor;
  let mockPorts;

  beforeEach(() => {
    mockPorts = KGENMockFactory.createAllPortMocks();

    cliProcessor = {
      processCommand: async (args) => {
        // Parse command and options
        const parsed = await mockPorts.cli.parse(args);

        // Load configuration
        const config = await mockPorts.config.load('kgen.config.js');

        // Validate command
        if (!parsed.command) {
          throw new Error('Command is required');
        }

        // Execute command
        const result = await mockPorts.cli.execute(parsed.command, {
          ...parsed.options,
          ...config
        });

        // Output result
        await mockPorts.cli.output(
          `Command ${parsed.command} completed successfully`,
          'info'
        );

        return result;
      }
    };
  });

  it('should process valid CLI command with configuration', async () => {
    const test = createLondonBDDTest()
      .describe('processing CLI command with loaded configuration')

      .givenCollaborator('cli', KGEN_PORT_CONTRACTS.CLIPort)
        .willReturn('parse', { command: 'generate', options: { output: './dist' } })
        .willReturn('execute', { success: true, generated: 5 })
        .willReturn('output', undefined)

      .givenCollaborator('config', KGEN_PORT_CONTRACTS.ConfigPort)
        .willReturn('load', { templates: './templates', verbose: true })

      .whenAction('processing CLI command', async () => {
        return cliProcessor.processCommand(['generate', '--output', './dist']);
      })

      .thenCollaborator('cli')
        .wasCalledWith('parse', ['generate', '--output', './dist'])
        .wasCalledWith('execute', 'generate', {
          output: './dist',
          templates: './templates',
          verbose: true
        })
        .wasCalledWith('output', 'Command generate completed successfully', 'info')
        .wasCalledBefore('parse', 'config', 'load')

      .thenCollaborator('config')
        .wasCalledWith('load', 'kgen.config.js')

      .thenResult(result => {
        expect(result).toEqual({ success: true, generated: 5 });
      });

    const result = await test.execute();
    expect(result.success).toBe(true);
  });

  it('should handle missing command gracefully', async () => {
    const test = createLondonBDDTest()
      .describe('handling invalid command input')

      .givenCollaborator('cli', KGEN_PORT_CONTRACTS.CLIPort)
        .willReturn('parse', { command: null, options: {} })

      .givenCollaborator('config', KGEN_PORT_CONTRACTS.ConfigPort)
        .willReturn('load', {})

      .whenAction('processing invalid command', async () => {
        try {
          return await cliProcessor.processCommand([]);
        } catch (error) {
          return { error: error.message };
        }
      })

      .thenCollaborator('cli')
        .wasCalledWith('parse', [])
        .wasNotCalled('execute')  // Should not execute invalid command

      .thenResult(result => {
        expect(result.error).toBe('Command is required');
      });

    const result = await test.execute();
    expect(result.success).toBe(true);
  });
});

/**
 * Example 4: Golden File Testing Integration
 * Demonstrates deterministic output validation
 */
describe('Golden File Testing Integration', () => {
  let goldenFileManager;
  let kgenProcessor;

  beforeEach(async () => {
    goldenFileManager = createGoldenFileManager({
      goldenDir: './tests/golden',
      updateMode: false
    });

    kgenProcessor = {
      generateArtifact: async (template, data) => {
        // This would be the actual KGEN artifact generation
        return {
          content: `Generated from ${template} with ${Object.keys(data).length} variables`,
          metadata: {
            template,
            variables: Object.keys(data),
            timestamp: '2024-01-01T12:00:00Z'  // Fixed for determinism
          }
        };
      }
    };
  });

  it('should generate deterministic artifacts matching golden files', async () => {
    const templateData = {
      title: 'Test Project',
      version: '1.0.0',
      dependencies: ['dep1', 'dep2']
    };

    const artifact = await kgenProcessor.generateArtifact('package.json.njk', templateData);

    // Compare against golden file
    const comparison = await goldenFileManager.compareWithGolden(
      'package-json-generation',
      artifact,
      { format: 'json', category: 'artifacts' }
    );

    expect(comparison.match).toBe(true);
    expect(comparison.similarity).toBeGreaterThan(0.95);
  });

  it('should validate RDF output determinism', async () => {
    const rdfOutput = `
      @prefix ex: <http://example.org/> .
      ex:project ex:name "Test Project" ;
                ex:version "1.0.0" .
    `;

    const comparison = await goldenFileManager.compareWithGolden(
      'rdf-output-test',
      rdfOutput,
      { format: 'turtle', category: 'rdf' }
    );

    expect(comparison.match).toBe(true);
  });
});

/**
 * Example 5: Property-Based Testing Integration
 * Tests normalizer invariants with generated inputs
 */
describe('Property-Based Testing Integration', () => {
  let propertyTestSuite;
  let mockNormalizers;

  beforeEach(() => {
    mockNormalizers = {
      rdf: {
        normalize: async (triple) => {
          // Mock RDF normalization - ensure consistent output
          return {
            subject: triple.subject.toLowerCase(),
            predicate: triple.predicate.toLowerCase(),
            object: triple.object
          };
        }
      },
      jsonLD: {
        canonicalize: async (jsonLD) => {
          // Mock JSON-LD canonicalization
          const sorted = JSON.parse(JSON.stringify(jsonLD));
          if (sorted['@context']) {
            sorted['@context'] = Object.keys(sorted['@context']).sort().reduce((acc, key) => {
              acc[key] = sorted['@context'][key];
              return acc;
            }, {});
          }
          return sorted;
        }
      },
      turtle: {
        serialize: async (triples) => {
          // Mock Turtle serialization - deterministic order
          return triples
            .map(t => `${t.subject} ${t.predicate} ${t.object} .`)
            .sort()
            .join('\n');
        },
        parse: async (turtle) => {
          // Mock Turtle parsing
          return turtle.split('\n')
            .filter(line => line.trim() && !line.startsWith('#'))
            .map(line => {
              const parts = line.replace(' .', '').split(' ');
              return {
                subject: parts[0],
                predicate: parts[1],
                object: parts.slice(2).join(' ')
              };
            });
        }
      },
      uri: {
        normalize: async (uri) => {
          // Mock URI normalization
          return uri.toLowerCase().replace(/\/+$/, ''); // Remove trailing slashes
        }
      },
      template: {
        normalizeVariables: async (data) => {
          // Mock template variable normalization
          const normalize = (obj) => {
            if (Array.isArray(obj)) {
              return obj.map(normalize);
            }
            if (obj && typeof obj === 'object') {
              const normalized = {};
              Object.keys(obj).sort().forEach(key => {
                normalized[key] = normalize(obj[key]);
              });
              return normalized;
            }
            return String(obj);
          };
          return normalize(data);
        }
      },
      semantic: {
        extractTriples: async (jsonLD) => {
          // Mock semantic triple extraction
          return [
            { subject: jsonLD['@id'], predicate: 'rdf:type', object: jsonLD['@type'] }
          ];
        }
      }
    };

    propertyTestSuite = createPropertyTestSuite(mockNormalizers, {
      iterations: 50  // Reduced for faster testing
    });
  });

  it('should verify RDF normalization idempotency with generated data', async () => {
    const result = await propertyTestSuite.testRDFNormalizationIdempotency();
    expect(result.success).toBe(true);
    expect(result.iterations).toBe(50);
  });

  it('should verify JSON-LD canonicalization consistency', async () => {
    const result = await propertyTestSuite.testJSONLDCanonicalization();
    expect(result.success).toBe(true);
  });

  it('should run all property tests efficiently', async () => {
    const startTime = performance.now();
    const results = await propertyTestSuite.runAllTests();
    const executionTime = performance.now() - startTime;

    expect(results.summary.passed).toBeGreaterThan(0);
    expect(results.summary.totalTime).toBeLessThan(2000); // Under 2 seconds
    expect(executionTime).toBeLessThan(3000); // Test execution under 3 seconds
  });
});

/**
 * Example 6: Complete KGEN Workflow Test (Integration)
 * Tests end-to-end artifact generation workflow
 */
describe('Complete KGEN Workflow (Integration)', () => {
  let workflowOrchestrator;
  let mockPorts;

  beforeEach(() => {
    mockPorts = KGENMockFactory.createAllPortMocks();

    workflowOrchestrator = {
      generateFromKnowledgeGraph: async (graphPath, templateName, outputPath) => {
        // 1. Load and validate knowledge graph
        const graphData = await mockPorts.fileSystem.readFile(graphPath);
        const validationResult = await mockPorts.validation.validate(graphData, {});

        if (!validationResult.conforms) {
          throw new Error('Knowledge graph validation failed');
        }

        // 2. Query graph for template data
        const queryResult = await mockPorts.rdf.query(
          'SELECT ?subject ?predicate ?object WHERE { ?subject ?predicate ?object }'
        );

        // 3. Transform to template context
        const context = this.rdfResultsToContext(queryResult);

        // 4. Render template
        const rendered = await mockPorts.template.render(templateName, context);

        // 5. Store result in CAS
        const stored = await mockPorts.cas.store(
          `generated:${templateName}:${Date.now()}`,
          rendered
        );

        // 6. Write output file
        await mockPorts.fileSystem.writeFile(outputPath, rendered);

        return {
          success: true,
          hash: stored.hash,
          outputPath,
          context
        };
      },

      rdfResultsToContext: (results) => {
        return {
          triples: results.bindings.length,
          data: results.bindings
        };
      }
    };
  });

  it('should execute complete generation workflow successfully', async () => {
    const test = createLondonBDDTest()
      .describe('complete KGEN artifact generation workflow')

      // Setup all collaborator expectations in proper order
      .givenCollaborator('fileSystem', KGEN_PORT_CONTRACTS.FileSystemPort)
        .willReturn('readFile', '@prefix ex: <http://example.org/> .')
        .willReturn('writeFile', undefined)

      .givenCollaborator('validation', KGEN_PORT_CONTRACTS.ValidationPort)
        .willReturn('validate', { conforms: true, results: [] })

      .givenCollaborator('rdf', KGEN_PORT_CONTRACTS.RDFPort)
        .willReturn('query', {
          bindings: [
            { subject: { value: 'ex:item1' }, predicate: { value: 'ex:name' }, object: { value: 'Item 1' } }
          ]
        })

      .givenCollaborator('template', KGEN_PORT_CONTRACTS.TemplatePort)
        .willReturn('render', 'Generated content with 1 triples')

      .givenCollaborator('cas', KGEN_PORT_CONTRACTS.CASPort)
        .willReturn('store', { hash: 'workflow123', existed: false })

      .whenAction('executing complete workflow', async () => {
        return workflowOrchestrator.generateFromKnowledgeGraph(
          './knowledge/project.ttl',
          'output.template',
          './output/result.txt'
        );
      })

      // Verify the complete interaction sequence
      .thenCollaborator('fileSystem')
        .wasCalledWith('readFile', './knowledge/project.ttl')
        .wasCalledWith('writeFile', './output/result.txt', 'Generated content with 1 triples')
        .wasCalledBefore('readFile', 'validation', 'validate')

      .thenCollaborator('validation')
        .wasCalledWith('validate', '@prefix ex: <http://example.org/> .', {})
        .wasCalledBefore('validate', 'rdf', 'query')

      .thenCollaborator('rdf')
        .wasCalledWith('query', 'SELECT ?subject ?predicate ?object WHERE { ?subject ?predicate ?object }')
        .wasCalledBefore('query', 'template', 'render')

      .thenCollaborator('template')
        .wasCalledWith('render', 'output.template', { triples: 1, data: expect.any(Array) })
        .wasCalledBefore('render', 'cas', 'store')

      .thenCollaborator('cas')
        .wasCalledWith('store', expect.stringMatching(/^generated:output\.template:/), 'Generated content with 1 triples')
        .wasCalledBefore('store', 'fileSystem', 'writeFile')

      .thenResult(result => {
        expect(result).toEqual({
          success: true,
          hash: 'workflow123',
          outputPath: './output/result.txt',
          context: { triples: 1, data: expect.any(Array) }
        });
      });

    const result = await test.execute();
    expect(result.success).toBe(true);

    // Verify performance
    expect(result.report.performanceMs).toBeLessThan(100);
  });
});

export {
  // Export for use in actual test files
  mockPorts: KGENMockFactory.createAllPortMocks(),
  goldenFileManager: createGoldenFileManager(),
  propertyTestSuite: createPropertyTestSuite
};