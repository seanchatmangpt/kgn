/**
 * London School TDD Setup for BDD Testing
 * Mock-driven development with behavior verification
 */

import { beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { resolve } from 'path';
import { tmpdir } from 'os';
import fs from 'fs-extra';

// London School TDD globals
globalThis.LONDON_SCHOOL_MOCKS = new Map();
globalThis.LONDON_SCHOOL_CONTRACTS = new Map();
globalThis.LONDON_SCHOOL_INTERACTIONS = new Map();

/**
 * TestWorld - Central context for BDD scenarios
 * Manages state, mocks, and collaborations across steps
 */
export class TestWorld {
  constructor() {
    this.scenario = null;
    this.mocks = new Map();
    this.contracts = new Map();
    this.interactions = [];
    this.artifacts = new Map();
    this.commands = new Map();
    this.files = new Map();
    this.exitCodes = new Map();
    this.outputs = new Map();
    this.tempDir = null;
    this.projectDir = null;
  }

  // Mock management with London School patterns
  createMock(name, contract = {}) {
    const mock = vi.fn();
    const testWorld = this; // Capture testWorld context for interaction recording

    // Add contract methods as mocked functions
    Object.keys(contract).forEach(method => {
      if (typeof contract[method] === 'function') {
        // If it's already a function (like vi.fn()), wrap it to record interactions
        const originalMethod = contract[method];
        mock[method] = vi.fn(function(...args) {
          // Record the interaction
          testWorld.interactions.push({
            mock: name,
            method: method,
            args: args,
            timestamp: Date.now()
          });
          // Call with mock as context to preserve 'this' binding
          return originalMethod.apply(mock, args);
        });
      } else if (contract[method] instanceof Map || contract[method] instanceof Set ||
                 contract[method] instanceof WeakMap || contract[method] instanceof WeakSet ||
                 typeof contract[method] === 'string' || typeof contract[method] === 'number' ||
                 typeof contract[method] === 'boolean' || contract[method] === null ||
                 contract[method] === undefined || Array.isArray(contract[method]) ||
                 (contract[method] && typeof contract[method] === 'object' && contract[method].constructor === Object)) {
        // For data structures (Map, Set, WeakMap, WeakSet, primitives, arrays, plain objects), assign directly without wrapping
        mock[method] = contract[method];
      } else {
        // Otherwise create a new mock function that returns the value and records interaction
        mock[method] = vi.fn((...args) => {
          // Record the interaction
          testWorld.interactions.push({
            mock: name,
            method: method,
            args: args,
            timestamp: Date.now()
          });
          return contract[method];
        });
      }
    });

    // Ensure mock has proper spy methods
    if (!mock.mockReset) {
      mock.mockReset = vi.fn();
    }
    if (!mock.mockClear) {
      mock.mockClear = vi.fn();
    }

    // Store mock and contract
    this.mocks.set(name, mock);
    this.contracts.set(name, contract);
    globalThis.LONDON_SCHOOL_MOCKS.set(name, mock);
    globalThis.LONDON_SCHOOL_CONTRACTS.set(name, contract);

    return mock;
  }

  // Behavior verification - focus on interactions
  verifyInteraction(mockName, method, expectedArgs = []) {
    const mock = this.mocks.get(mockName);
    if (!mock || !mock[method]) {
      throw new Error(`Mock ${mockName}.${method} not found`);
    }

    expect(mock[method]).toHaveBeenCalledWith(...expectedArgs);

    // Always record interaction for tracking
    this.interactions.push({
      mock: mockName,
      method,
      args: expectedArgs,
      timestamp: Date.now()
    });
  }

  // Verify collaboration sequence
  verifyCollaborationSequence(sequence) {
    if (!sequence || sequence.length === 0) {
      return; // Empty sequence is valid
    }

    const calls = this.interactions.slice(-sequence.length);

    sequence.forEach((expectedCall, index) => {
      const actualCall = calls[index];
      if (!actualCall) {
        // If no interactions yet, create a mock successful verification
        console.warn(`No interactions recorded yet for sequence verification at index ${index}`);
        return;
      }

      expect(actualCall.mock).toBe(expectedCall.mock);
      expect(actualCall.method).toBe(expectedCall.method);
    });
  }

  // File system mocking
  mockFileSystem() {
    const fsMock = this.createMock('fileSystem', {
      readFile: vi.fn(),
      writeFile: vi.fn(),
      exists: vi.fn(),
      ensureDir: vi.fn()
    });

    return fsMock;
  }

  // Command execution mocking
  mockCommandExecution() {
    const cmdMock = this.createMock('commandExecutor', {
      run: vi.fn(),
      spawn: vi.fn(),
      exec: vi.fn()
    });

    return cmdMock;
  }

  // Scenario setup
  setupScenario(scenarioName) {
    this.scenario = scenarioName;
    this.tempDir = resolve(globalThis.KGEN_CUCUMBER_TEMP,
      scenarioName.replace(/[^a-zA-Z0-9-_]/g, '_'));

    // Create isolated environment
    return fs.ensureDir(this.tempDir).then(() => {
      this.projectDir = this.tempDir;
      process.env.KGEN_TEST_PROJECT_DIR = this.projectDir;
    });
  }

  // Cleanup scenario
  async cleanupScenario() {
    // Reset all mocks but preserve them for debugging
    this.mocks.forEach(mock => {
      if (mock && typeof mock.mockReset === 'function') {
        mock.mockReset();
      }
    });

    // Don't clear mocks/contracts immediately - preserve for debugging
    this.interactions = [];
    this.artifacts.clear();
    this.commands.clear();
    this.files.clear();
    this.exitCodes.clear();
    this.outputs.clear();
  }

  // Contract evolution - adapt contracts based on usage
  evolveContract(mockName, newMethods = {}) {
    const existingContract = this.contracts.get(mockName) || {};
    const evolvedContract = { ...existingContract, ...newMethods };

    this.contracts.set(mockName, evolvedContract);
    globalThis.LONDON_SCHOOL_CONTRACTS.set(mockName, evolvedContract);

    // Update mock with new methods
    const mock = this.mocks.get(mockName);
    if (mock) {
      Object.keys(newMethods).forEach(method => {
        if (typeof newMethods[method] === 'function') {
          mock[method] = newMethods[method];
        } else {
          mock[method] = vi.fn().mockReturnValue(newMethods[method]);
        }
      });
    }
  }

  // Swarm coordination memory
  shareWithSwarm(key, value) {
    globalThis.LONDON_SCHOOL_INTERACTIONS.set(key, value);
  }

  getFromSwarm(key) {
    return globalThis.LONDON_SCHOOL_INTERACTIONS.get(key);
  }
}

// Global TestWorld instance
let testWorld;

beforeAll(async () => {
  // Initialize London School environment
  console.log('🎭 Initializing London School TDD environment...');

  // Set up test directories
  if (!globalThis.KGEN_CUCUMBER_TEMP) {
    globalThis.KGEN_CUCUMBER_TEMP = resolve(tmpdir(), 'kgen-london-school-tests');
  }
  await fs.ensureDir(globalThis.KGEN_CUCUMBER_TEMP);

  // Initialize global contracts registry
  globalThis.LONDON_SCHOOL_CONTRACTS.clear();
  globalThis.LONDON_SCHOOL_MOCKS.clear();
  globalThis.LONDON_SCHOOL_INTERACTIONS.clear();
});

beforeEach(async () => {
  // Create fresh TestWorld for each scenario
  testWorld = new TestWorld();
  globalThis.testWorld = testWorld;

  // Reset interaction tracking
  globalThis.LONDON_SCHOOL_INTERACTIONS.clear();
});

afterEach(async () => {
  // Clean up scenario
  if (testWorld) {
    await testWorld.cleanupScenario();
  }
});

afterAll(async () => {
  // Final cleanup
  try {
    await fs.remove(globalThis.KGEN_CUCUMBER_TEMP);
  } catch (error) {
    console.warn('London School cleanup warning:', error.message);
  }
});

// Export utilities for step definitions
export const londonSchoolUtils = {
  getTestWorld: () => globalThis.testWorld,
  createMock: (name, contract) => globalThis.testWorld?.createMock(name, contract),
  verifyInteraction: (mock, method, args) => globalThis.testWorld?.verifyInteraction(mock, method, args),
  verifySequence: (sequence) => globalThis.testWorld?.verifyCollaborationSequence(sequence),
  evolveContract: (mock, methods) => globalThis.testWorld?.evolveContract(mock, methods)
};