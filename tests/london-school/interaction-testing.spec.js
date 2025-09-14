/**
 * Interaction Testing Suite
 * London School TDD: Focus on object collaborations and conversations
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { londonSchoolUtils } from '../london-school-setup.js';

describe('London School Interaction Testing', () => {
  let testWorld;

  beforeEach(() => {
    testWorld = londonSchoolUtils.getTestWorld();
  });

  describe('Service Orchestration Interactions', () => {
    it('should test how services coordinate with each other', async () => {
      // Given a service orchestrator with dependencies
      const rdfMock = testWorld.createMock('rdfService', {
        parseGraph: vi.fn().mockResolvedValue({ triples: 100 }),
        validateGraph: vi.fn().mockResolvedValue({ valid: true })
      });

      const templateMock = testWorld.createMock('templateService', {
        loadTemplate: vi.fn().mockResolvedValue({ template: 'loaded' }),
        render: vi.fn().mockResolvedValue('generated code')
      });

      const storageMock = testWorld.createMock('storageService', {
        save: vi.fn().mockResolvedValue({ path: '/output/file.js', hash: 'abc123' })
      });

      // Simulate service orchestrator behavior
      class ServiceOrchestrator {
        constructor(rdfService, templateService, storageService) {
          this.rdf = rdfService;
          this.template = templateService;
          this.storage = storageService;
        }

        async generateArtifact(graphPath, templateName) {
          // Step 1: Parse and validate graph
          const graph = await this.rdf.parseGraph(graphPath);
          const validation = await this.rdf.validateGraph(graph);

          if (!validation.valid) {
            throw new Error('Invalid graph');
          }

          // Step 2: Load and render template
          const template = await this.template.loadTemplate(templateName);
          const rendered = await this.template.render(template, graph);

          // Step 3: Save artifact
          const result = await this.storage.save(rendered, `${templateName}.js`);

          return result;
        }
      }

      // When generating an artifact through orchestration
      const orchestrator = new ServiceOrchestrator(rdfMock, templateMock, storageMock);
      const result = await orchestrator.generateArtifact('/path/to/graph.ttl', 'component');

      // Then verify the collaboration sequence
      const expectedSequence = [
        { mock: 'rdfService', method: 'parseGraph' },
        { mock: 'rdfService', method: 'validateGraph' },
        { mock: 'templateService', method: 'loadTemplate' },
        { mock: 'templateService', method: 'render' },
        { mock: 'storageService', method: 'save' }
      ];

      testWorld.verifyCollaborationSequence(expectedSequence);

      // Verify specific interactions
      testWorld.verifyInteraction('rdfService', 'parseGraph', ['/path/to/graph.ttl']);
      testWorld.verifyInteraction('templateService', 'loadTemplate', ['component']);
      testWorld.verifyInteraction('storageService', 'save', [expect.any(String), 'component.js']);

      expect(result.path).toBe('/output/file.js');
      expect(result.hash).toBe('abc123');
    });

    it('should test error handling interactions', async () => {
      // Given services that can fail
      const rdfMock = testWorld.createMock('rdfService', {
        parseGraph: vi.fn().mockRejectedValue(new Error('Parse failed')),
        validateGraph: vi.fn()
      });

      const templateMock = testWorld.createMock('templateService', {
        loadTemplate: vi.fn(),
        render: vi.fn()
      });

      const storageMock = testWorld.createMock('storageService', {
        save: vi.fn()
      });

      class ErrorHandlingOrchestrator {
        constructor(rdfService, templateService, storageService) {
          this.rdf = rdfService;
          this.template = templateService;
          this.storage = storageService;
        }

        async generateArtifact(graphPath, templateName) {
          try {
            const graph = await this.rdf.parseGraph(graphPath);
            // Continue with success path...
            return { success: true };
          } catch (error) {
            // Error path - should not call other services
            return { success: false, error: error.message };
          }
        }
      }

      // When generation fails at parse step
      const orchestrator = new ErrorHandlingOrchestrator(rdfMock, templateMock, storageMock);
      const result = await orchestrator.generateArtifact('/invalid/graph.ttl', 'component');

      // Then verify failure interaction pattern
      testWorld.verifyInteraction('rdfService', 'parseGraph', ['/invalid/graph.ttl']);

      // Verify other services were NOT called due to early failure
      expect(rdfMock.validateGraph).not.toHaveBeenCalled();
      expect(templateMock.loadTemplate).not.toHaveBeenCalled();
      expect(templateMock.render).not.toHaveBeenCalled();
      expect(storageMock.save).not.toHaveBeenCalled();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Parse failed');
    });
  });

  describe('CLI Command Interactions', () => {
    it('should test CLI command delegation patterns', async () => {
      // Given CLI dependencies
      const configMock = testWorld.createMock('configService', {
        load: vi.fn().mockResolvedValue({ templates: '_templates', output: 'generated' }),
        validate: vi.fn().mockResolvedValue({ valid: true })
      });

      const generatorMock = testWorld.createMock('generatorService', {
        generate: vi.fn().mockResolvedValue({ files: ['component.js'], success: true })
      });

      const loggerMock = testWorld.createMock('loggerService', {
        info: vi.fn(),
        error: vi.fn(),
        success: vi.fn()
      });

      // Simulate CLI command handler
      class ArtifactCommand {
        constructor(config, generator, logger) {
          this.config = config;
          this.generator = generator;
          this.logger = logger;
        }

        async execute(options) {
          this.logger.info('Starting artifact generation...');

          // Load and validate configuration
          const config = await this.config.load(options.config);
          const validation = await this.config.validate(config);

          if (!validation.valid) {
            this.logger.error('Configuration validation failed');
            return { exitCode: 1 };
          }

          // Generate artifacts
          const result = await this.generator.generate(options.graph, options.template, config);

          if (result.success) {
            this.logger.success(`Generated ${result.files.length} files`);
            return { exitCode: 0, files: result.files };
          } else {
            this.logger.error('Generation failed');
            return { exitCode: 1 };
          }
        }
      }

      // When executing CLI command
      const command = new ArtifactCommand(configMock, generatorMock, loggerMock);
      const result = await command.execute({
        graph: 'knowledge/project.ttl',
        template: 'component',
        config: 'kgen.config.js'
      });

      // Then verify CLI interaction pattern
      const expectedSequence = [
        { mock: 'loggerService', method: 'info' },
        { mock: 'configService', method: 'load' },
        { mock: 'configService', method: 'validate' },
        { mock: 'generatorService', method: 'generate' },
        { mock: 'loggerService', method: 'success' }
      ];

      testWorld.verifyCollaborationSequence(expectedSequence);

      // Verify specific CLI interactions
      testWorld.verifyInteraction('loggerService', 'info', ['Starting artifact generation...']);
      testWorld.verifyInteraction('configService', 'load', ['kgen.config.js']);
      testWorld.verifyInteraction('generatorService', 'generate', [
        'knowledge/project.ttl',
        'component',
        expect.any(Object)
      ]);
      testWorld.verifyInteraction('loggerService', 'success', ['Generated 1 files']);

      expect(result.exitCode).toBe(0);
      expect(result.files).toEqual(['component.js']);
    });
  });

  describe('Template Processing Interactions', () => {
    it('should test template compilation and rendering workflow', async () => {
      // Given template processing dependencies
      const compilerMock = testWorld.createMock('templateCompiler', {
        compile: vi.fn().mockReturnValue({ render: vi.fn().mockResolvedValue('output') }),
        addFilter: vi.fn(),
        addGlobal: vi.fn()
      });

      const contextMock = testWorld.createMock('contextBuilder', {
        buildContext: vi.fn().mockResolvedValue({ entities: [], metadata: {} }),
        addHelpers: vi.fn()
      });

      const validatorMock = testWorld.createMock('outputValidator', {
        validate: vi.fn().mockResolvedValue({ valid: true, errors: [] }),
        lint: vi.fn().mockResolvedValue({ issues: [] })
      });

      // Simulate template processor
      class TemplateProcessor {
        constructor(compiler, contextBuilder, validator) {
          this.compiler = compiler;
          this.contextBuilder = contextBuilder;
          this.validator = validator;
        }

        async process(templateSource, graphData) {
          // Step 1: Build context from graph
          const context = await this.contextBuilder.buildContext(graphData);
          this.contextBuilder.addHelpers(context);

          // Step 2: Compile template with filters
          this.compiler.addFilter('camelCase', str => str.replace(/-([a-z])/g, (g) => g[1].toUpperCase()));
          this.compiler.addGlobal('timestamp', Date.now());

          const compiled = this.compiler.compile(templateSource);

          // Step 3: Render with context
          const output = await compiled.render(context);

          // Step 4: Validate output
          const validation = await this.validator.validate(output);
          const linting = await this.validator.lint(output);

          return {
            output,
            valid: validation.valid,
            issues: linting.issues
          };
        }
      }

      // When processing a template
      const processor = new TemplateProcessor(compilerMock, contextMock, validatorMock);
      const result = await processor.process('template {{ name | camelCase }}', { name: 'test-component' });

      // Then verify template processing interactions
      const expectedSequence = [
        { mock: 'contextBuilder', method: 'buildContext' },
        { mock: 'contextBuilder', method: 'addHelpers' },
        { mock: 'templateCompiler', method: 'addFilter' },
        { mock: 'templateCompiler', method: 'addGlobal' },
        { mock: 'templateCompiler', method: 'compile' },
        { mock: 'outputValidator', method: 'validate' },
        { mock: 'outputValidator', method: 'lint' }
      ];

      testWorld.verifyCollaborationSequence(expectedSequence);

      // Verify template processing details
      testWorld.verifyInteraction('contextBuilder', 'buildContext', [{ name: 'test-component' }]);
      testWorld.verifyInteraction('templateCompiler', 'addFilter', ['camelCase', expect.any(Function)]);
      testWorld.verifyInteraction('templateCompiler', 'addGlobal', ['timestamp', expect.any(Number)]);
      testWorld.verifyInteraction('templateCompiler', 'compile', ['template {{ name | camelCase }}']);

      expect(result.output).toBe('output');
      expect(result.valid).toBe(true);
    });
  });

  describe('Parallel Processing Interactions', () => {
    it('should test concurrent service interactions', async () => {
      // Given services that can work in parallel
      const serviceA = testWorld.createMock('serviceA', {
        processAsync: vi.fn().mockResolvedValue('result A')
      });

      const serviceB = testWorld.createMock('serviceB', {
        processAsync: vi.fn().mockResolvedValue('result B')
      });

      const serviceC = testWorld.createMock('serviceC', {
        processAsync: vi.fn().mockResolvedValue('result C')
      });

      const coordinatorMock = testWorld.createMock('coordinator', {
        waitAll: vi.fn().mockResolvedValue(['result A', 'result B', 'result C'])
      });

      // Simulate parallel processor
      class ParallelProcessor {
        constructor(services, coordinator) {
          this.services = services;
          this.coordinator = coordinator;
        }

        async processInParallel(tasks) {
          // Start all services concurrently
          const promises = this.services.map((service, index) =>
            service.processAsync(tasks[index])
          );

          // Wait for all to complete
          const results = await this.coordinator.waitAll(promises);
          return results;
        }
      }

      // When processing in parallel
      const processor = new ParallelProcessor([serviceA, serviceB, serviceC], coordinatorMock);
      const results = await processor.processInParallel(['task A', 'task B', 'task C']);

      // Then verify concurrent interactions
      testWorld.verifyInteraction('serviceA', 'processAsync', ['task A']);
      testWorld.verifyInteraction('serviceB', 'processAsync', ['task B']);
      testWorld.verifyInteraction('serviceC', 'processAsync', ['task C']);
      testWorld.verifyInteraction('coordinator', 'waitAll', [expect.any(Array)]);

      expect(results).toEqual(['result A', 'result B', 'result C']);
    });
  });
});