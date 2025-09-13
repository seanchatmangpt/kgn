/**
 * Test Setup Configuration
 * 
 * Global setup for KGEN test suites
 */

import { beforeAll, beforeEach, afterAll, afterEach } from 'vitest';
import { setupTestEnvironment, cleanupTestEnvironment, setupTestEnvVars, restoreEnvVars } from './helpers/environment.js';
import { setupMockServices, resetMockServices, cleanupMockServices } from './mocks/index.js';

// Global test configuration
let testEnvironment = null;
let mockServices = null;

/**
 * Global test setup
 */
beforeAll(async () => {
  console.log('🛠️  Setting up KGEN test environment...');
  
  // Set up environment variables
  setupTestEnvVars();
  
  // Create test environment
  testEnvironment = await setupTestEnvironment();
  
  // Initialize mock services
  mockServices = await setupMockServices();
  
  // Make services available globally for tests
  globalThis.testEnv = testEnvironment;
  globalThis.mocks = mockServices;
  
  console.log('✅ KGEN test environment ready');
});

/**
 * Per-test setup
 */
beforeEach(async () => {
  // Reset mock services for clean test state
  if (mockServices) {
    await resetMockServices(mockServices);
  }
  
  // Reset test environment
  if (testEnvironment) {
    const { resetTestEnvironment } = await import('./helpers/environment.js');
    await resetTestEnvironment(testEnvironment);
  }
});

/**
 * Per-test cleanup
 */
afterEach(async () => {
  // Clear any test-specific state
  // Individual tests should clean up their own resources
});

/**
 * Global test cleanup
 */
afterAll(async () => {
  console.log('🧽 Cleaning up KGEN test environment...');
  
  // Cleanup mock services
  if (mockServices) {
    await cleanupMockServices(mockServices);
  }
  
  // Cleanup test environment
  if (testEnvironment) {
    await cleanupTestEnvironment(testEnvironment);
  }
  
  // Restore original environment variables
  restoreEnvVars();
  
  // Clean up global references
  delete globalThis.testEnv;
  delete globalThis.mocks;
  
  console.log('✅ KGEN test environment cleaned up');
});

/**
 * Utility functions available in tests
 */
export const testUtils = {
  /**
   * Get current test environment
   */
  getEnvironment() {
    return globalThis.testEnv;
  },
  
  /**
   * Get mock services
   */
  getMocks() {
    return globalThis.mocks;
  },
  
  /**
   * Create isolated test environment
   */
  async createIsolatedEnvironment() {
    const { setupTestEnvironment } = await import('./helpers/environment.js');
    return await setupTestEnvironment();
  },
  
  /**
   * Load test fixtures
   */
  async loadFixture(name) {
    const { loadJsonFixture } = await import('./fixtures/index.js');
    return await loadJsonFixture(name);
  },
  
  /**
   * Create test data builders
   */
  builders: {
    async project() {
      const { createProject } = await import('./builders/project-builder.js');
      return createProject();
    },
    async knowledgeGraph() {
      const { createKnowledgeGraph } = await import('./builders/knowledge-graph-builder.js');
      return createKnowledgeGraph();
    },
    async template() {
      const { createTemplate } = await import('./builders/template-builder.js');
      return createTemplate();
    },
    async artifact() {
      const { createArtifact } = await import('./builders/artifact-builder.js');
      return createArtifact();
    },
    async cliCommand() {
      const { createCLICommand } = await import('./builders/cli-command-builder.js');
      return createCLICommand();
    },
    async testCase() {
      const { createTestCase } = await import('./builders/test-case-builder.js');
      return createTestCase();
    }
  },
  
  /**
   * Wait for condition with timeout
   */
  async waitFor(condition, timeout = 5000, interval = 100) {
    const { waitFor } = await import('./helpers/async.js');
    return await waitFor(condition, timeout, interval);
  },
  
  /**
   * Create temporary directory for test
   */
  async createTempDir() {
    const { createTempDir } = await import('./helpers/filesystem.js');
    return await createTempDir();
  },
  
  /**
   * Create temporary file for test
   */
  async createTempFile(content = '') {
    const { createTempFile } = await import('./helpers/filesystem.js');
    return await createTempFile(content);
  }
};

/**
 * Custom matchers for KGEN-specific assertions
 */
export const customMatchers = {
  /**
   * Test if value is a valid knowledge graph
   */
  toBeValidKnowledgeGraph(received) {
    const { expectValidKnowledgeGraph } = require('./helpers/assertions.js');
    try {
      expectValidKnowledgeGraph(received);
      return {
        message: () => `Expected ${received} not to be a valid knowledge graph`,
        pass: true
      };
    } catch (error) {
      return {
        message: () => `Expected ${received} to be a valid knowledge graph: ${error.message}`,
        pass: false
      };
    }
  },
  
  /**
   * Test if value is a valid artifact
   */
  toBeValidArtifact(received) {
    const { expectValidArtifact } = require('./helpers/assertions.js');
    try {
      expectValidArtifact(received);
      return {
        message: () => `Expected ${received} not to be a valid artifact`,
        pass: true
      };
    } catch (error) {
      return {
        message: () => `Expected ${received} to be a valid artifact: ${error.message}`,
        pass: false
      };
    }
  }
};

/**
 * Helper to setup test with specific configuration
 */
export function setupTestSuite(config = {}) {
  const {
    mockFileSystem = true,
    mockCli = true,
    mockNetwork = true,
    mockTemplateEngine = true,
    isolatedEnvironment = false,
    timeout = 10000
  } = config;
  
  if (isolatedEnvironment) {
    let isolatedEnv;
    
    beforeAll(async () => {
      isolatedEnv = await testUtils.createIsolatedEnvironment();
    });
    
    afterAll(async () => {
      if (isolatedEnv) {
        await cleanupTestEnvironment(isolatedEnv);
      }
    });
  }
  
  // Set default timeout for all tests in suite
  beforeEach(() => {
    vi.setTimeout(timeout);
  });
  
  return {
    getEnvironment: () => isolatedEnvironment ? isolatedEnv : testUtils.getEnvironment(),
    getMocks: testUtils.getMocks,
    utils: testUtils
  };
}

/**
 * Quick setup for common test scenarios
 */
export const quickSetup = {
  /**
   * Setup for knowledge graph tests
   */
  knowledgeGraph() {
    return setupTestSuite({
      mockFileSystem: true,
      mockCli: false,
      mockNetwork: false,
      timeout: 5000
    });
  },
  
  /**
   * Setup for template rendering tests
   */
  template() {
    return setupTestSuite({
      mockFileSystem: true,
      mockTemplateEngine: true,
      timeout: 3000
    });
  },
  
  /**
   * Setup for CLI command tests
   */
  cli() {
    return setupTestSuite({
      mockCli: true,
      mockFileSystem: true,
      timeout: 10000
    });
  },
  
  /**
   * Setup for integration tests
   */
  integration() {
    return setupTestSuite({
      mockFileSystem: true,
      mockCli: true,
      mockNetwork: true,
      mockTemplateEngine: true,
      isolatedEnvironment: true,
      timeout: 30000
    });
  },
  
  /**
   * Setup for performance tests
   */
  performance() {
    return setupTestSuite({
      mockFileSystem: false,
      mockCli: false,
      mockNetwork: false,
      timeout: 60000
    });
  }
};

// Export utilities for direct use
export * from './helpers/index.js';
export * from './fixtures/index.js';
export * from './mocks/index.js';
export * from './builders/index.js';