/**
 * KGEN London School BDD Testing Framework
 *
 * A comprehensive testing framework following London School TDD principles:
 * - Outside-in development from behavior to implementation
 * - Mock-driven contract definition
 * - Behavior verification over state inspection
 * - Complete isolation of units under test
 *
 * Performance Target: <5 seconds for full test suite execution
 */

import { vi, expect } from 'vitest';
import { performance } from 'perf_hooks';

/**
 * London School Test Context
 * Manages test isolation and mock lifecycle
 */
export class LondonTestContext {
  constructor() {
    this.mocks = new Map();
    this.collaborators = new Map();
    this.contracts = new Map();
    this.startTime = null;
  }

  /**
   * Create a behavior-driven mock with contract enforcement
   */
  createCollaboratorMock(name, contract = null) {
    const mock = vi.fn();
    const mockMethods = {};

    // If contract provided, create method mocks
    if (contract && typeof contract === 'object') {
      Object.keys(contract).forEach(methodName => {
        const methodSpec = contract[methodName];
        mockMethods[methodName] = vi.fn().mockName(`${name}.${methodName}`);

        // Set up default returns if specified
        if (methodSpec.defaultReturn !== undefined) {
          mockMethods[methodName].mockResolvedValue(methodSpec.defaultReturn);
        }
      });
    }

    const collaborator = {
      ...mockMethods,
      // Meta methods for test control
      $name: name,
      $contract: contract,
      $resetMock: () => {
        Object.values(mockMethods).forEach(method => method.mockReset());
      },
      $verifyContract: () => this.verifyContract(name, collaborator)
    };

    this.mocks.set(name, collaborator);
    this.collaborators.set(name, collaborator);

    if (contract) {
      this.contracts.set(name, contract);
    }

    return collaborator;
  }

  /**
   * Verify mock interactions match defined contracts
   */
  verifyContract(mockName, mock) {
    const contract = this.contracts.get(mockName);
    if (!contract) return true;

    const violations = [];

    Object.keys(contract).forEach(methodName => {
      const method = mock[methodName];
      const spec = contract[methodName];

      if (!method) {
        violations.push(`Missing method: ${methodName}`);
        return;
      }

      // Verify call patterns if method was called
      if (method.mock && method.mock.calls.length > 0) {
        method.mock.calls.forEach((call, index) => {
          // Parameter count verification
          if (spec.params && call.length !== spec.params.length) {
            violations.push(
              `${methodName} call ${index + 1}: expected ${spec.params.length} params, got ${call.length}`
            );
          }

          // Parameter type verification (basic)
          if (spec.paramTypes) {
            call.forEach((arg, argIndex) => {
              const expectedType = spec.paramTypes[argIndex];
              const actualType = typeof arg;
              if (expectedType && actualType !== expectedType) {
                violations.push(
                  `${methodName} call ${index + 1}, param ${argIndex + 1}: expected ${expectedType}, got ${actualType}`
                );
              }
            });
          }
        });
      }
    });

    if (violations.length > 0) {
      throw new Error(`Contract violations for ${mockName}:\n${violations.join('\n')}`);
    }

    return true;
  }

  /**
   * Verify interaction order between collaborators
   */
  verifyInteractionOrder(collaboratorA, methodA, collaboratorB, methodB) {
    const mockA = this.mocks.get(collaboratorA)?.[methodA];
    const mockB = this.mocks.get(collaboratorB)?.[methodB];

    if (!mockA || !mockB) {
      throw new Error(`Cannot verify order: missing mock methods`);
    }

    const callsA = mockA.mock?.invocationCallOrder || [];
    const callsB = mockB.mock?.invocationCallOrder || [];

    if (callsA.length === 0 || callsB.length === 0) {
      throw new Error(`Cannot verify order: one or both methods were not called`);
    }

    const lastA = Math.max(...callsA);
    const firstB = Math.min(...callsB);

    if (lastA >= firstB) {
      throw new Error(
        `Expected ${collaboratorA}.${methodA} to be called before ${collaboratorB}.${methodB}`
      );
    }

    return true;
  }

  /**
   * Verify no unexpected collaborator interactions
   */
  verifyNoUnexpectedInteractions(...excludeMethods) {
    const excludeSet = new Set(excludeMethods);
    const unexpectedCalls = [];

    this.mocks.forEach((mock, name) => {
      Object.keys(mock).forEach(methodName => {
        if (methodName.startsWith('$')) return; // Skip meta methods

        const fullMethodName = `${name}.${methodName}`;
        if (excludeSet.has(fullMethodName)) return;

        const method = mock[methodName];
        if (method.mock && method.mock.calls.length > 0) {
          unexpectedCalls.push(fullMethodName);
        }
      });
    });

    if (unexpectedCalls.length > 0) {
      throw new Error(`Unexpected interactions: ${unexpectedCalls.join(', ')}`);
    }

    return true;
  }

  /**
   * Start performance timing
   */
  startTimer() {
    this.startTime = performance.now();
  }

  /**
   * Check if test execution is within performance budget
   */
  checkPerformanceBudget(maxMs = 5000) {
    if (!this.startTime) {
      console.warn('Performance timer not started');
      return true;
    }

    const elapsed = performance.now() - this.startTime;
    if (elapsed > maxMs) {
      console.warn(`Test exceeded performance budget: ${elapsed.toFixed(2)}ms > ${maxMs}ms`);
      return false;
    }

    return true;
  }

  /**
   * Reset all mocks and clean up
   */
  reset() {
    this.mocks.forEach(mock => {
      if (mock.$resetMock) {
        mock.$resetMock();
      }
    });
    this.startTime = null;
  }

  /**
   * Get comprehensive test report
   */
  getTestReport() {
    const report = {
      collaborators: Array.from(this.mocks.keys()),
      interactions: {},
      performanceMs: this.startTime ? performance.now() - this.startTime : 0
    };

    this.mocks.forEach((mock, name) => {
      report.interactions[name] = {};
      Object.keys(mock).forEach(methodName => {
        if (methodName.startsWith('$')) return;

        const method = mock[methodName];
        if (method.mock) {
          report.interactions[name][methodName] = {
            callCount: method.mock.calls.length,
            calls: method.mock.calls
          };
        }
      });
    });

    return report;
  }
}

/**
 * KGEN Port Contracts
 * Define expected interfaces for all 7 identified ports
 */
export const KGEN_PORT_CONTRACTS = {
  // 1. Content-Addressed Storage Port
  CASPort: {
    store: {
      params: ['key', 'content', 'metadata'],
      paramTypes: ['string', 'any', 'object'],
      defaultReturn: { hash: 'abc123', existed: false }
    },
    retrieve: {
      params: ['keyOrHash'],
      paramTypes: ['string'],
      defaultReturn: { content: '', metadata: {} }
    },
    has: {
      params: ['keyOrHash'],
      paramTypes: ['string'],
      defaultReturn: false
    },
    remove: {
      params: ['keyOrHash'],
      paramTypes: ['string'],
      defaultReturn: true
    }
  },

  // 2. RDF Graph Operations Port
  RDFPort: {
    query: {
      params: ['sparql'],
      paramTypes: ['string'],
      defaultReturn: { bindings: [] }
    },
    add: {
      params: ['subject', 'predicate', 'object'],
      paramTypes: ['string', 'string', 'string'],
      defaultReturn: undefined
    },
    remove: {
      params: ['subject', 'predicate', 'object'],
      paramTypes: ['string', 'string', 'string'],
      defaultReturn: undefined
    },
    size: {
      params: [],
      paramTypes: [],
      defaultReturn: 0
    }
  },

  // 3. Template Engine Port
  TemplatePort: {
    render: {
      params: ['templateName', 'context'],
      paramTypes: ['string', 'object'],
      defaultReturn: ''
    },
    renderString: {
      params: ['templateString', 'context'],
      paramTypes: ['string', 'object'],
      defaultReturn: ''
    },
    addFilter: {
      params: ['name', 'filterFn'],
      paramTypes: ['string', 'function'],
      defaultReturn: undefined
    }
  },

  // 4. File System Port
  FileSystemPort: {
    readFile: {
      params: ['path', 'encoding'],
      paramTypes: ['string', 'string'],
      defaultReturn: ''
    },
    writeFile: {
      params: ['path', 'content'],
      paramTypes: ['string', 'string'],
      defaultReturn: undefined
    },
    exists: {
      params: ['path'],
      paramTypes: ['string'],
      defaultReturn: false
    },
    stat: {
      params: ['path'],
      paramTypes: ['string'],
      defaultReturn: { size: 0, mtime: new Date() }
    }
  },

  // 5. SHACL Validation Port
  ValidationPort: {
    validate: {
      params: ['dataGraph', 'shapesGraph'],
      paramTypes: ['object', 'object'],
      defaultReturn: { conforms: true, results: [] }
    },
    validateTurtle: {
      params: ['turtle'],
      paramTypes: ['string'],
      defaultReturn: { conforms: true, results: [] }
    }
  },

  // 6. CLI Command Port
  CLIPort: {
    parse: {
      params: ['args'],
      paramTypes: ['object'],
      defaultReturn: { command: '', options: {} }
    },
    execute: {
      params: ['command', 'options'],
      paramTypes: ['string', 'object'],
      defaultReturn: { success: true }
    },
    output: {
      params: ['message', 'level'],
      paramTypes: ['string', 'string'],
      defaultReturn: undefined
    }
  },

  // 7. Configuration Port
  ConfigPort: {
    load: {
      params: ['configPath'],
      paramTypes: ['string'],
      defaultReturn: {}
    },
    save: {
      params: ['config', 'configPath'],
      paramTypes: ['object', 'string'],
      defaultReturn: undefined
    },
    get: {
      params: ['key', 'defaultValue'],
      paramTypes: ['string', 'any'],
      defaultReturn: null
    },
    set: {
      params: ['key', 'value'],
      paramTypes: ['string', 'any'],
      defaultReturn: undefined
    }
  }
};

/**
 * BDD Test Builder for London School
 * Fluent API for behavior-driven test construction
 */
export class LondonBDDBuilder {
  constructor() {
    this.context = new LondonTestContext();
    this.scenario = '';
    this.given = [];
    this.when = [];
    this.then = [];
    this.collaborators = [];
  }

  /**
   * Define test scenario
   */
  describe(scenario) {
    this.scenario = scenario;
    return this;
  }

  /**
   * Set up initial state and collaborator expectations
   */
  givenCollaborator(name, contract = null) {
    const mock = this.context.createCollaboratorMock(name, contract);
    this.collaborators.push(name);
    this.given.push(`collaborator ${name} is available`);
    return {
      ...mock,
      willReturn: (method, value) => {
        if (mock[method]) {
          mock[method].mockResolvedValue(value);
        }
        return mock;
      },
      willThrow: (method, error) => {
        if (mock[method]) {
          mock[method].mockRejectedValue(error);
        }
        return mock;
      }
    };
  }

  /**
   * Define system behavior being tested
   */
  whenAction(description, actionFn) {
    this.when.push(description);
    this.actionFn = actionFn;
    return this;
  }

  /**
   * Verify expected collaborator interactions
   */
  thenCollaborator(name) {
    const mock = this.context.mocks.get(name);
    if (!mock) {
      throw new Error(`Collaborator ${name} not found`);
    }

    return {
      wasCalledWith: (method, ...args) => {
        expect(mock[method]).toHaveBeenCalledWith(...args);
        return this;
      },
      wasCalledTimes: (method, times) => {
        expect(mock[method]).toHaveBeenCalledTimes(times);
        return this;
      },
      wasNotCalled: (method) => {
        expect(mock[method]).not.toHaveBeenCalled();
        return this;
      },
      wasCalledBefore: (method, otherCollaborator, otherMethod) => {
        this.context.verifyInteractionOrder(name, method, otherCollaborator, otherMethod);
        return this;
      }
    };
  }

  /**
   * Verify system output/result
   */
  thenResult(verificationFn) {
    this.then.push('result meets expectations');
    this.resultVerificationFn = verificationFn;
    return this;
  }

  /**
   * Execute the complete BDD scenario
   */
  async execute() {
    this.context.startTimer();

    try {
      // Execute the action with collaborators
      const result = await this.actionFn(this.context);

      // Verify result if specified
      if (this.resultVerificationFn) {
        this.resultVerificationFn(result);
      }

      // Verify all contracts
      this.context.mocks.forEach((mock, name) => {
        mock.$verifyContract();
      });

      // Check performance budget
      this.context.checkPerformanceBudget();

      return {
        success: true,
        scenario: this.scenario,
        result,
        report: this.context.getTestReport()
      };
    } finally {
      this.context.reset();
    }
  }
}

/**
 * Convenience factory for London School BDD tests
 */
export function createLondonBDDTest() {
  return new LondonBDDBuilder();
}

/**
 * Performance-optimized mock factory for KGEN ports
 */
export class KGENMockFactory {
  static createCASMock() {
    const context = new LondonTestContext();
    return context.createCollaboratorMock('CAS', KGEN_PORT_CONTRACTS.CASPort);
  }

  static createRDFMock() {
    const context = new LondonTestContext();
    return context.createCollaboratorMock('RDF', KGEN_PORT_CONTRACTS.RDFPort);
  }

  static createTemplateMock() {
    const context = new LondonTestContext();
    return context.createCollaboratorMock('Template', KGEN_PORT_CONTRACTS.TemplatePort);
  }

  static createFileSystemMock() {
    const context = new LondonTestContext();
    return context.createCollaboratorMock('FileSystem', KGEN_PORT_CONTRACTS.FileSystemPort);
  }

  static createValidationMock() {
    const context = new LondonTestContext();
    return context.createCollaboratorMock('Validation', KGEN_PORT_CONTRACTS.ValidationPort);
  }

  static createCLIMock() {
    const context = new LondonTestContext();
    return context.createCollaboratorMock('CLI', KGEN_PORT_CONTRACTS.CLIPort);
  }

  static createConfigMock() {
    const context = new LondonTestContext();
    return context.createCollaboratorMock('Config', KGEN_PORT_CONTRACTS.ConfigPort);
  }

  static createAllPortMocks() {
    const context = new LondonTestContext();
    return {
      cas: context.createCollaboratorMock('CAS', KGEN_PORT_CONTRACTS.CASPort),
      rdf: context.createCollaboratorMock('RDF', KGEN_PORT_CONTRACTS.RDFPort),
      template: context.createCollaboratorMock('Template', KGEN_PORT_CONTRACTS.TemplatePort),
      fileSystem: context.createCollaboratorMock('FileSystem', KGEN_PORT_CONTRACTS.FileSystemPort),
      validation: context.createCollaboratorMock('Validation', KGEN_PORT_CONTRACTS.ValidationPort),
      cli: context.createCollaboratorMock('CLI', KGEN_PORT_CONTRACTS.CLIPort),
      config: context.createCollaboratorMock('Config', KGEN_PORT_CONTRACTS.ConfigPort),
      context
    };
  }
}

/**
 * London School Test Utilities
 */
export const LondonTestUtils = {
  /**
   * Verify mock interaction sequence
   */
  verifySequence(mocks, expectedSequence) {
    const allCalls = [];

    // Collect all calls with timestamps
    Object.entries(mocks).forEach(([mockName, mock]) => {
      Object.entries(mock).forEach(([methodName, method]) => {
        if (method.mock && method.mock.calls.length > 0) {
          method.mock.invocationCallOrder.forEach((callOrder, index) => {
            allCalls.push({
              mockName,
              methodName,
              callOrder,
              args: method.mock.calls[index]
            });
          });
        }
      });
    });

    // Sort by call order
    allCalls.sort((a, b) => a.callOrder - b.callOrder);

    // Verify sequence matches expected
    const actualSequence = allCalls.map(call => `${call.mockName}.${call.methodName}`);
    expect(actualSequence).toEqual(expectedSequence);
  },

  /**
   * Create a spy that tracks interaction patterns
   */
  createInteractionSpy() {
    const interactions = [];
    return {
      record: (mockName, methodName, args) => {
        interactions.push({
          timestamp: performance.now(),
          mockName,
          methodName,
          args: [...args]
        });
      },
      getInteractions: () => [...interactions],
      clear: () => interactions.length = 0
    };
  }
};

export default {
  LondonTestContext,
  LondonBDDBuilder,
  createLondonBDDTest,
  KGENMockFactory,
  KGEN_PORT_CONTRACTS,
  LondonTestUtils
};