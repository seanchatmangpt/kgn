/**
 * Pure Mock Library - No Vitest Dependencies
 *
 * London School TDD mocks that work independently of test frameworks.
 * These can be used standalone or with any testing framework.
 */

/**
 * Simple function mock implementation
 */
class SimpleMock {
  constructor() {
    this.calls = [];
    this.returnValue = undefined;
    this.implementation = null;
    this.throwError = null;
  }

  mockReturnValue(value) {
    this.returnValue = value;
    return this;
  }

  mockImplementation(fn) {
    this.implementation = fn;
    return this;
  }

  mockResolvedValue(value) {
    this.implementation = async () => value;
    return this;
  }

  mockRejectedValue(error) {
    this.implementation = async () => { throw error; };
    return this;
  }

  mockThrow(error) {
    this.throwError = error;
    return this;
  }

  __call__(...args) {
    this.calls.push(args);

    if (this.throwError) {
      throw this.throwError;
    }

    if (this.implementation) {
      return this.implementation(...args);
    }

    return this.returnValue;
  }

  // Compatibility methods
  toHaveBeenCalled() {
    return this.calls.length > 0;
  }

  toHaveBeenCalledTimes(times) {
    return this.calls.length === times;
  }

  toHaveBeenCalledWith(...args) {
    return this.calls.some(call =>
      call.length === args.length &&
      call.every((arg, i) => arg === args[i])
    );
  }

  mockReset() {
    this.calls = [];
    this.returnValue = undefined;
    this.implementation = null;
    this.throwError = null;
  }
}

// Create mock function factory
function createMockFunction(name = 'mock') {
  const mock = new SimpleMock();

  const mockFn = function(...args) {
    return mock.__call__(...args);
  };

  // Copy mock methods to function
  Object.setPrototypeOf(mockFn, mock);
  Object.assign(mockFn, mock);

  return mockFn;
}

/**
 * File System Test Double
 * Pure implementation without Vitest dependency
 */
export function createFileSystemStub() {
  const files = new Map();

  return {
    // File operations
    readFile: createMockFunction('readFile').mockImplementation(async (path, encoding = 'utf8') => {
      if (!files.has(path)) {
        throw new Error(`File not found: ${path}`);
      }
      return files.get(path);
    }),

    writeFile: createMockFunction('writeFile').mockImplementation(async (path, content) => {
      files.set(path, content);
      return Promise.resolve();
    }),

    exists: createMockFunction('exists').mockImplementation(async (path) => {
      return files.has(path);
    }),

    stat: createMockFunction('stat').mockImplementation(async (path) => {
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
}

/**
 * RDF Store Test Double
 * Pure fake implementation
 */
export function createFakeRDFStore() {
  const triples = [];
  const namespaces = new Map([
    ['rdf', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#'],
    ['rdfs', 'http://www.w3.org/2000/01/rdf-schema#'],
    ['owl', 'http://www.w3.org/2002/07/owl#'],
    ['xsd', 'http://www.w3.org/2001/XMLSchema#']
  ]);

  return {
    // SPARQL query execution
    query: createMockFunction('query').mockImplementation(async (sparql) => {
      return {
        bindings: [
          {
            name: { type: 'literal', value: 'John' },
            email: { type: 'literal', value: 'john@example.com' }
          }
        ]
      };
    }),

    // Triple manipulation
    add: createMockFunction('add').mockImplementation((subject, predicate, object) => {
      triples.push({ subject, predicate, object });
    }),

    remove: createMockFunction('remove').mockImplementation((subject, predicate, object) => {
      const index = triples.findIndex(t =>
        t.subject === subject &&
        t.predicate === predicate &&
        t.object === object
      );
      if (index > -1) triples.splice(index, 1);
    }),

    // Graph operations
    size: createMockFunction('size').mockImplementation(() => triples.length),
    clear: createMockFunction('clear').mockImplementation(() => {
      triples.length = 0;
    }),

    // Test helpers
    addTriple: (s, p, o) => triples.push({ subject: s, predicate: p, object: o }),
    getTriples: () => [...triples],
    getTripleCount: () => triples.length
  };
}

/**
 * Template Engine Mock
 * Pure mock implementation
 */
export function createMockTemplateEngine() {
  const templates = new Map();
  const filters = new Map();

  return {
    render: createMockFunction('render').mockImplementation(async (templateName, context = {}) => {
      if (!templates.has(templateName)) {
        throw new Error(`Template not found: ${templateName}`);
      }

      const template = templates.get(templateName);
      return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, path) => {
        const keys = path.split('.');
        let value = context;
        for (const key of keys) {
          value = value?.[key];
        }
        return value !== undefined ? value : match;
      });
    }),

    renderString: createMockFunction('renderString').mockImplementation(async (templateString, context = {}) => {
      return templateString.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, path) => {
        const keys = path.split('.');
        let value = context;
        for (const key of keys) {
          value = value?.[key];
        }
        return value !== undefined ? value : match;
      });
    }),

    addFilter: createMockFunction('addFilter').mockImplementation((name, filterFn) => {
      filters.set(name, filterFn);
    }),

    // Test helpers
    addTemplate: (name, content) => templates.set(name, content),
    clearTemplates: () => templates.clear(),
    getTemplates: () => Array.from(templates.keys())
  };
}

/**
 * SHACL Validator Mock
 * Pure implementation
 */
export function createSHACLValidatorMock() {
  const validationReports = [];

  const validator = {
    validate: createMockFunction('validate').mockImplementation(async (dataGraph, shapesGraph) => {
      return {
        conforms: true,
        results: validationReports,
        text: validationReports.length === 0 ? 'Validation passed' : 'Validation failed'
      };
    }),

    // Test configuration helpers
    setValidationResult: (conforms, results = []) => {
      validator.validate.mockResolvedValue({
        conforms,
        results,
        text: conforms ? 'Validation passed' : 'Validation failed'
      });
    },

    clearReports: () => {
      validationReports.length = 0;
    }
  };

  return validator;
}

/**
 * Create all mocks factory
 */
export function createAllMocks() {
  return {
    fileSystem: createFileSystemStub(),
    rdfStore: createFakeRDFStore(),
    templateEngine: createMockTemplateEngine(),
    shaclValidator: createSHACLValidatorMock()
  };
}

/**
 * Pure Mock Verification Helpers
 */
export const MockVerification = {
  calledTimes: (mock, times) => {
    return mock.toHaveBeenCalledTimes(times);
  },

  calledWith: (mock, ...args) => {
    return mock.toHaveBeenCalledWith(...args);
  },

  called: (mock) => {
    return mock.toHaveBeenCalled();
  },

  resetAll: (...mocks) => {
    mocks.forEach(mock => {
      if (mock && mock.mockReset) {
        mock.mockReset();
      }
      if (mock && typeof mock === 'object') {
        Object.values(mock).forEach(submock => {
          if (submock && submock.mockReset) {
            submock.mockReset();
          }
        });
      }
    });
  }
};

/**
 * Test Contracts
 */
export const TestContracts = {
  TemplateEngine: {
    render: { params: ['templateName', 'context'], returns: 'string' },
    renderString: { params: ['templateString', 'context'], returns: 'string' }
  },

  RDFStore: {
    query: { params: ['sparql'], returns: 'object' },
    add: { params: ['subject', 'predicate', 'object'], returns: 'void' }
  },

  FileSystem: {
    readFile: { params: ['path', 'encoding'], returns: 'string' },
    writeFile: { params: ['path', 'content'], returns: 'void' }
  }
};

export default {
  createFileSystemStub,
  createFakeRDFStore,
  createMockTemplateEngine,
  createSHACLValidatorMock,
  createAllMocks,
  MockVerification,
  TestContracts
};