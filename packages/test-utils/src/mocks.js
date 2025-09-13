/**
 * London School TDD - Comprehensive Mock Library
 *
 * This module provides test doubles for all external dependencies,
 * following London School principles of mock-driven development.
 */

import { vi } from 'vitest';

/**
 * File System Test Double
 * Mocks all file operations with in-memory simulation
 */
export function createFileSystemStub() {
  const files = new Map();

  const mockFs = {
    // File operations
    readFile: vi.fn().mockImplementation(async (path, encoding = 'utf8') => {
      if (!files.has(path)) {
        throw new Error(`File not found: ${path}`);
      }
      return files.get(path);
    }),

    writeFile: vi.fn().mockImplementation(async (path, content) => {
      files.set(path, content);
      return Promise.resolve();
    }),

    exists: vi.fn().mockImplementation(async (path) => {
      return files.has(path);
    }),

    stat: vi.fn().mockImplementation(async (path) => {
      if (!files.has(path)) {
        throw new Error(`File not found: ${path}`);
      }
      return {
        isFile: () => true,
        isDirectory: () => false,
        size: files.get(path).length,
        mtime: new Date('2024-01-01T12:00:00Z')
      };
    }),

    // Test helpers
    addFile: (path, content) => files.set(path, content),
    removeFile: (path) => files.delete(path),
    clear: () => files.clear(),
    getFiles: () => Array.from(files.keys()),
    getContent: (path) => files.get(path)
  };

  return mockFs;
}

/**
 * RDF Store Test Double
 * Fake triple store for semantic data testing
 */
export function createFakeRDFStore() {
  const triples = [];
  const namespaces = new Map([
    ['rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'],
    ['rdfs', 'http://www.w3.org/2000/01/rdf-schema#'],
    ['owl', 'http://www.w3.org/2002/07/owl#'],
    ['xsd', 'http://www.w3.org/2001/XMLSchema#']
  ]);

  const mockStore = {
    // SPARQL query execution
    query: vi.fn().mockImplementation(async (sparql) => {
      // Simulate query processing with fake results
      const mockResults = {
        bindings: [
          {
            name: { type: 'literal', value: 'John' },
            email: { type: 'literal', value: 'john@example.com' }
          }
        ]
      };
      return mockResults;
    }),

    // Triple manipulation
    add: vi.fn().mockImplementation((subject, predicate, object) => {
      triples.push({ subject, predicate, object });
    }),

    remove: vi.fn().mockImplementation((subject, predicate, object) => {
      const index = triples.findIndex(t =>
        t.subject === subject &&
        t.predicate === predicate &&
        t.object === object
      );
      if (index > -1) triples.splice(index, 1);
    }),

    // Graph operations
    size: vi.fn().mockImplementation(() => triples.length),

    clear: vi.fn().mockImplementation(() => {
      triples.length = 0;
    }),

    // Namespace management
    addNamespace: vi.fn().mockImplementation((prefix, uri) => {
      namespaces.set(prefix, uri);
    }),

    getNamespace: vi.fn().mockImplementation((prefix) => {
      return namespaces.get(prefix);
    }),

    // Test helpers
    addTriple: (s, p, o) => triples.push({ subject: s, predicate: p, object: o }),
    getTriples: () => [...triples],
    getTripleCount: () => triples.length
  };

  return mockStore;
}

/**
 * SHACL Validator Test Double
 * Mock validation with configurable results
 */
export function createSHACLValidatorMock() {
  const validationReports = [];

  const mockValidator = {
    validate: vi.fn().mockImplementation(async (dataGraph, shapesGraph) => {
      // Return configurable validation report
      return {
        conforms: true,
        results: validationReports,
        text: validationReports.length === 0 ? 'Validation passed' : 'Validation failed'
      };
    }),

    // Test configuration
    setValidationResult: (conforms, results = []) => {
      mockValidator.validate.mockResolvedValue({
        conforms,
        results,
        text: conforms ? 'Validation passed' : 'Validation failed'
      });
    },

    addValidationError: (focusNode, resultPath, value, message) => {
      validationReports.push({
        focusNode,
        resultPath,
        value,
        message,
        severity: 'Violation'
      });
    },

    clearReports: () => {
      validationReports.length = 0;
    }
  };

  return mockValidator;
}

/**
 * SPARQL Executor Stub
 * Stubbed SPARQL query execution
 */
export function createSPARQLExecutorStub() {
  const queryResults = new Map();

  const mockExecutor = {
    execute: vi.fn().mockImplementation(async (query) => {
      const normalizedQuery = query.replace(/\s+/g, ' ').trim();
      if (queryResults.has(normalizedQuery)) {
        return queryResults.get(normalizedQuery);
      }

      // Default empty result
      return { bindings: [] };
    }),

    // Test configuration
    addQueryResult: (query, result) => {
      const normalizedQuery = query.replace(/\s+/g, ' ').trim();
      queryResults.set(normalizedQuery, result);
    },

    clearResults: () => {
      queryResults.clear();
    },

    getConfiguredQueries: () => Array.from(queryResults.keys())
  };

  return mockExecutor;
}

/**
 * Template Engine Mock
 * Mock Nunjucks template rendering
 */
export function createMockTemplateEngine() {
  const templates = new Map();
  const filters = new Map();
  const macros = new Map();

  const mockEngine = {
    // Template operations
    render: vi.fn().mockImplementation(async (templateName, context = {}) => {
      if (!templates.has(templateName)) {
        throw new Error(`Template not found: ${templateName}`);
      }

      const template = templates.get(templateName);
      // Simple variable substitution mock
      return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
        return context[key] || match;
      });
    }),

    renderString: vi.fn().mockImplementation(async (templateString, context = {}) => {
      return templateString.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
        return context[key] || match;
      });
    }),

    // Filter operations
    addFilter: vi.fn().mockImplementation((name, filterFn) => {
      filters.set(name, filterFn);
    }),

    // Test helpers
    addTemplate: (name, content) => templates.set(name, content),
    addMacro: (name, content) => macros.set(name, content),
    clearTemplates: () => templates.clear(),
    clearFilters: () => filters.clear(),
    getTemplates: () => Array.from(templates.keys())
  };

  return mockEngine;
}

/**
 * Performance Timer Mock
 * Mock timing operations for deterministic tests
 */
export function createTimerMock() {
  let mockTime = 0;
  const startTimes = new Map();

  const mockTimer = {
    now: vi.fn().mockImplementation(() => mockTime),

    start: vi.fn().mockImplementation((label) => {
      startTimes.set(label, mockTime);
    }),

    end: vi.fn().mockImplementation((label) => {
      const startTime = startTimes.get(label) || 0;
      return mockTime - startTime;
    }),

    // Test controls
    setTime: (time) => { mockTime = time; },
    advance: (delta) => { mockTime += delta; },
    reset: () => {
      mockTime = 0;
      startTimes.clear();
    }
  };

  return mockTimer;
}

/**
 * Context Provider Mock
 * Mock context resolution for templates
 */
export function createContextProviderMock() {
  const contexts = new Map();

  const mockProvider = {
    resolve: vi.fn().mockImplementation(async (contextId) => {
      return contexts.get(contextId) || {};
    }),

    // Test configuration
    addContext: (id, context) => contexts.set(id, context),
    clearContexts: () => contexts.clear(),
    getContextIds: () => Array.from(contexts.keys())
  };

  return mockProvider;
}

/**
 * Comprehensive Mock Factory
 * Creates all mocks in one call for convenience
 */
export function createAllMocks() {
  return {
    fileSystem: createFileSystemStub(),
    rdfStore: createFakeRDFStore(),
    shaclValidator: createSHACLValidatorMock(),
    sparqlExecutor: createSPARQLExecutorStub(),
    templateEngine: createMockTemplateEngine(),
    timer: createTimerMock(),
    contextProvider: createContextProviderMock()
  };
}

/**
 * Mock Verification Helpers
 * Utilities for London School interaction verification
 */
export const MockVerification = {
  // Verify mock was called exactly n times
  calledTimes: (mock, times) => {
    expect(mock).toHaveBeenCalledTimes(times);
  },

  // Verify mock was called with specific arguments
  calledWith: (mock, ...args) => {
    expect(mock).toHaveBeenCalledWith(...args);
  },

  // Verify mock call order
  calledBefore: (mockA, mockB) => {
    const callsA = mockA.mock.invocationCallOrder;
    const callsB = mockB.mock.invocationCallOrder;
    if (callsA.length === 0 || callsB.length === 0) {
      throw new Error('One or both mocks were not called');
    }
    expect(Math.max(...callsA)).toBeLessThan(Math.min(...callsB));
  },

  // Verify no external calls were made
  noExternalCalls: (...mocks) => {
    mocks.forEach(mock => {
      expect(mock).not.toHaveBeenCalled();
    });
  },

  // Reset all mocks
  resetAll: (...mocks) => {
    mocks.forEach(mock => {
      if (mock.mockReset) mock.mockReset();
      if (mock.clear) mock.clear();
    });
  }
};

/**
 * Test Contract Definitions
 * Define expected interfaces for London School contract testing
 */
export const TestContracts = {
  TemplateEngine: {
    render: { params: ['templateName', 'context'], returns: 'string' },
    renderString: { params: ['templateString', 'context'], returns: 'string' },
    addFilter: { params: ['name', 'filterFn'], returns: 'void' }
  },

  RDFStore: {
    query: { params: ['sparql'], returns: 'object' },
    add: { params: ['subject', 'predicate', 'object'], returns: 'void' },
    size: { params: [], returns: 'number' }
  },

  FileSystem: {
    readFile: { params: ['path', 'encoding'], returns: 'string' },
    writeFile: { params: ['path', 'content'], returns: 'void' },
    exists: { params: ['path'], returns: 'boolean' }
  }
};

export default {
  createFileSystemStub,
  createFakeRDFStore,
  createSHACLValidatorMock,
  createSPARQLExecutorStub,
  createMockTemplateEngine,
  createTimerMock,
  createContextProviderMock,
  createAllMocks,
  MockVerification,
  TestContracts
};