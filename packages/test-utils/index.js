/**
 * KGEN Test Utilities
 * 
 * Comprehensive test utilities package for KGEN monorepo
 * Provides fixtures, helpers, mocks, builders, and setup utilities
 */

// Core exports
export * from './fixtures/index.js';
export * from './helpers/index.js';
export * from './mocks/index.js';
export * from './builders/index.js';
export { testUtils, customMatchers, setupTestSuite, quickSetup } from './setup.js';

// Direct builder exports for convenience
export { createProject } from './builders/project-builder.js';
export { createKnowledgeGraph } from './builders/knowledge-graph-builder.js';
export { createTemplate } from './builders/template-builder.js';
export { createArtifact } from './builders/artifact-builder.js';
export { createCLICommand } from './builders/cli-command-builder.js';
export { createTestCase } from './builders/test-case-builder.js';

// Fixture shortcuts
export {
  SAMPLE_KNOWLEDGE_GRAPHS,
  TURTLE_FIXTURES,
  generateKnowledgeGraphVariations
} from './fixtures/knowledge-graphs.js';

export {
  SAMPLE_TEMPLATES,
  TEMPLATE_CONTEXTS,
  generateTemplateVariations
} from './fixtures/templates.js';

export {
  SAMPLE_CONFIGS,
  KGEN_CONFIG_SCHEMAS,
  validateConfig,
  createTestConfig
} from './fixtures/configs.js';

export {
  SAMPLE_ARTIFACTS,
  ARTIFACT_COLLECTIONS,
  generateArtifactVariations,
  createArtifact as createArtifactFixture
} from './fixtures/artifacts.js';

export {
  SHACL_SHAPES,
  VALID_GRAPHS,
  INVALID_GRAPHS,
  VALIDATION_SCENARIOS
} from './fixtures/shacl-rules.js';

// Helper shortcuts
export {
  pathExists,
  ensureDir,
  writeFile,
  readFile,
  createTempDir,
  createTempFile
} from './helpers/filesystem.js';

export {
  setupTestEnvironment,
  cleanupTestEnvironment,
  createTestProject
} from './helpers/environment.js';

export {
  initializeTestDatabase,
  seedTestDatabase,
  TestDataBuilder
} from './helpers/database.js';

export {
  waitFor,
  sleep,
  retry,
  withTimeout
} from './helpers/async.js';

export {
  expectFileToExist,
  expectFileContentToMatch,
  expectValidArtifact,
  expectValidKnowledgeGraph,
  expectValidationSuccess
} from './helpers/assertions.js';

export {
  createMockFunction,
  mockModule,
  mockTimer,
  mockFilesystem,
  mockConsole
} from './helpers/mocking.js';

// Mock service exports
export {
  setupMockServices,
  resetMockServices,
  cleanupMockServices,
  MockFileSystem,
  MockCLIRunner,
  MockNetworkServices,
  MockTemplateEngine
} from './mocks/index.js';

// Version and metadata
export const version = '0.1.0';
export const name = '@kgen/test-utils';

/**
 * Quick start utilities
 */
export const testUtilsQuickStart = {
  /**
   * Create a complete test project setup
   */
  async createTestProject(name = 'test-project') {
    const project = createProject()
      .withName(name)
      .asBasicProject()
      .build();
    
    const knowledgeGraph = createKnowledgeGraph()
      .asBasicProject()
      .build();
    
    const template = createTemplate()
      .asCliCommand()
      .build();
    
    const artifacts = [
      createArtifact().asTextFile().build(),
      createArtifact().asJavaScriptFile().build(),
      createArtifact().asMarkdownFile().build()
    ];
    
    return {
      project,
      knowledgeGraph,
      template,
      artifacts
    };
  },
  
  /**
   * Create mock environment for testing
   */
  async createMockEnvironment() {
    const mockServices = await setupMockServices();
    const testEnv = await setupTestEnvironment();
    
    return {
      mocks: mockServices,
      environment: testEnv,
      cleanup: async () => {
        await cleanupMockServices(mockServices);
        await cleanupTestEnvironment(testEnv);
      }
    };
  },
  
  /**
   * Create validation test suite
   */
  createValidationTests() {
    return Object.entries(VALIDATION_SCENARIOS).map(([name, scenario]) => {
      return createTestCase()
        .withName(`${name} validation`)
        .asValidationTest()
        .withTestData('scenario', scenario)
        .build();
    });
  },
  
  /**
   * Create performance benchmark suite
   */
  createBenchmarkSuite(iterations = 100) {
    return [
      createTestCase()
        .asPerformanceBenchmark()
        .withName('Knowledge Graph Parsing')
        .withTestData('iterations', iterations)
        .build(),
      
      createTestCase()
        .asPerformanceBenchmark()
        .withName('Template Rendering')
        .withTestData('iterations', iterations)
        .build(),
      
      createTestCase()
        .asPerformanceBenchmark()
        .withName('Artifact Generation')
        .withTestData('iterations', iterations / 10) // Slower operation
        .build()
    ];
  }
};

/**
 * Common test patterns
 */
export const testPatterns = {
  /**
   * Pattern for testing CLI commands
   */
  async testCliCommand(command, args = [], expectedExitCode = 0) {
    const testCase = createTestCase()
      .asCLICommandTest()
      .withName(`Test ${command} command`)
      .withTestData('command', command)
      .withTestData('args', args)
      .withTestData('expectedExitCode', expectedExitCode)
      .build();
    
    return testCase;
  },
  
  /**
   * Pattern for testing knowledge graph validation
   */
  async testKnowledgeGraphValidation(graph, expectedValid = true) {
    return createTestCase()
      .asKnowledgeGraphTest()
      .withName('Knowledge Graph Validation')
      .withTestData('graph', graph)
      .withTestData('expectedValid', expectedValid)
      .expectToBe('validationResult.valid', expectedValid)
      .build();
  },
  
  /**
   * Pattern for testing template rendering
   */
  async testTemplateRendering(template, context, expectedOutput) {
    return createTestCase()
      .asTemplateRenderingTest()
      .withName('Template Rendering')
      .withTestData('template', template)
      .withTestData('context', context)
      .withTestData('expectedOutput', expectedOutput)
      .expectToEqual('renderedOutput', expectedOutput)
      .build();
  }
};