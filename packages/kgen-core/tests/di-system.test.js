/**
 * Dependency Injection System Tests
 * London School TDD with comprehensive mocking
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DIContainer, Lifecycle } from '../src/di/container.js';
import { makeKgen, makeKgenForTesting } from '../src/di/factory.js';
import { validatePortInterface } from '../src/di/ports.js';

describe('DIContainer', () => {
  let container;

  beforeEach(() => {
    container = new DIContainer();
  });

  describe('Registration', () => {
    it('should register singleton dependencies', () => {
      const factory = vi.fn(() => ({ value: 'test' }));

      container.singleton('test', factory);

      expect(container.has('test')).toBe(true);
      expect(container.getRegistrations()).toContain('test');
    });

    it('should register transient dependencies', () => {
      const factory = vi.fn(() => ({ value: 'test' }));

      container.transient('test', factory);

      expect(container.has('test')).toBe(true);
    });

    it('should register values as singletons', () => {
      const value = { test: true };

      container.value('test', value);

      expect(container.resolve('test')).toBe(value);
      expect(container.resolve('test')).toBe(value); // Same instance
    });

    it('should throw error for non-function factories', () => {
      expect(() => {
        container.register('test', 'not a function');
      }).toThrow('Factory for \'test\' must be a function');
    });
  });

  describe('Resolution', () => {
    it('should resolve singleton dependencies once', () => {
      const factory = vi.fn(() => ({ value: Math.random() }));
      container.singleton('test', factory);

      const instance1 = container.resolve('test');
      const instance2 = container.resolve('test');

      expect(factory).toHaveBeenCalledTimes(1);
      expect(instance1).toBe(instance2);
    });

    it('should resolve transient dependencies multiple times', () => {
      const factory = vi.fn(() => ({ value: Math.random() }));
      container.transient('test', factory);

      const instance1 = container.resolve('test');
      const instance2 = container.resolve('test');

      expect(factory).toHaveBeenCalledTimes(2);
      expect(instance1).not.toBe(instance2);
    });

    it('should throw error for unregistered dependencies', () => {
      expect(() => {
        container.resolve('nonexistent');
      }).toThrow('Dependency \'nonexistent\' not registered');
    });

    it('should resolve dependencies with dependencies', () => {
      const depFactory = vi.fn(() => 'dependency');
      const mainFactory = vi.fn((dep) => ({ dep }));

      container.singleton('dep', depFactory);
      container.singleton('main', mainFactory, ['dep']);

      const result = container.resolve('main');

      expect(depFactory).toHaveBeenCalledTimes(1);
      expect(mainFactory).toHaveBeenCalledWith('dependency');
      expect(result).toEqual({ dep: 'dependency' });
    });
  });

  describe('Circular Dependency Detection', () => {
    it('should detect circular dependencies', () => {
      container.singleton('a', (b) => ({ b }), ['b']);
      container.singleton('b', (a) => ({ a }), ['a']);

      expect(() => {
        container.resolve('a');
      }).toThrow('Circular dependency detected');
    });
  });

  describe('Validation', () => {
    it('should validate successful container', () => {
      container.singleton('dep', () => 'dep');
      container.singleton('main', (dep) => ({ dep }), ['dep']);

      expect(() => container.validate()).not.toThrow();
      expect(container.validate()).toBe(true);
    });

    it('should detect missing dependencies', () => {
      container.singleton('main', (missing) => ({ missing }), ['missing']);

      expect(() => {
        container.validate();
      }).toThrow('DI container validation failed');
    });
  });

  describe('Container Lifecycle', () => {
    it('should clear all registrations', () => {
      container.singleton('test', () => 'test');
      expect(container.has('test')).toBe(true);

      container.clear();
      expect(container.has('test')).toBe(false);
      expect(container.getRegistrations()).toHaveLength(0);
    });

    it('should create child containers', () => {
      container.singleton('parent', () => 'parent');
      const child = container.createChild();

      expect(child.has('parent')).toBe(true);
      expect(child.resolve('parent')).toBe('parent');
    });
  });
});

describe('makeKgen Factory', () => {
  it('should create KGEN instance with production dependencies', async () => {
    const kgen = makeKgen();

    expect(kgen).toBeDefined();
    expect(kgen.cas).toBeDefined();
    expect(kgen.graph).toBeDefined();
    expect(kgen.templates).toBeDefined();
    expect(kgen.validator).toBeDefined();
    expect(kgen.generator).toBeDefined();
    expect(kgen.logger).toBeDefined();
    expect(kgen.clock).toBeDefined();
    expect(kgen.rng).toBeDefined();
    expect(kgen.container).toBeDefined();

    await kgen.shutdown();
  });

  it('should accept custom ports', async () => {
    const mockLogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    };

    const kgen = makeKgen({
      ports: {
        logger: mockLogger
      }
    });

    expect(kgen.logger).toBe(mockLogger);

    await kgen.shutdown();
  });

  it('should validate port interfaces', () => {
    const invalidPort = {
      // Missing required methods
    };

    expect(() => {
      makeKgen({
        ports: {
          logger: invalidPort
        }
      });
    }).toThrow('Port validation failed');
  });
});

describe('makeKgenForTesting Factory', () => {
  it('should create test-ready KGEN instance', async () => {
    const kgen = makeKgenForTesting();

    expect(kgen).toBeDefined();
    expect(kgen.cas).toBeDefined();
    expect(kgen.graph).toBeDefined();

    // Test that file system is in-memory
    await kgen.graph.store.add('test', 'test', 'test');
    const size = await kgen.graph.store.size();
    expect(size).toBeGreaterThan(0);

    await kgen.shutdown();
  });

  it('should provide deterministic behavior', () => {
    const kgen1 = makeKgenForTesting();
    const kgen2 = makeKgenForTesting();

    const uuid1 = kgen1.rng.uuid();
    const uuid2 = kgen2.rng.uuid();

    // Should be deterministic
    expect(uuid1).toBe(uuid2);
  });

  it('should allow custom test doubles', async () => {
    const mockRng = {
      random: vi.fn(() => 0.5),
      uuid: vi.fn(() => 'test-uuid'),
      seed: vi.fn()
    };

    const kgen = makeKgenForTesting({ rng: mockRng });

    expect(kgen.rng).toBe(mockRng);
    expect(kgen.rng.uuid()).toBe('test-uuid');

    await kgen.shutdown();
  });
});

describe('Port Interface Validation', () => {
  it('should validate complete interfaces', () => {
    const validLogger = {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    };

    expect(() => {
      validatePortInterface(validLogger, 'LoggerPort');
    }).not.toThrow();
  });

  it('should detect missing methods', () => {
    const invalidLogger = {
      info: vi.fn(),
      // Missing debug, warn, error
    };

    expect(() => {
      validatePortInterface(invalidLogger, 'LoggerPort');
    }).toThrow('Port LoggerPort missing methods: debug, warn, error');
  });

  it('should handle unknown interfaces', () => {
    expect(() => {
      validatePortInterface({}, 'UnknownPort');
    }).toThrow('Unknown port interface: UnknownPort');
  });
});

describe('KGEN Instance Extension', () => {
  it('should allow extending with custom services', async () => {
    const kgen = makeKgenForTesting();

    const customService = (logger) => ({
      logger,
      customMethod: () => 'custom result'
    });

    kgen.extend('custom', customService, ['logger']);

    expect(kgen.custom).toBeDefined();
    expect(kgen.custom.customMethod()).toBe('custom result');
    expect(kgen.custom.logger).toBe(kgen.logger);

    await kgen.shutdown();
  });
});

describe('Test Helper Utilities', () => {
  it('should provide memory file system', async () => {
    const kgen = makeKgenForTesting();

    // Add file manually for testing
    const fs = kgen.container.resolve('fileSystem');
    fs.addFile('/test.txt', 'test content');

    const content = await fs.readFile('/test.txt');
    expect(content).toBe('test content');

    const exists = await fs.exists('/test.txt');
    expect(exists).toBe(true);

    await kgen.shutdown();
  });

  it('should provide deterministic clock', () => {
    const kgen = makeKgenForTesting();

    const time1 = kgen.clock.now();
    kgen.clock.advance(1000);
    const time2 = kgen.clock.now();

    expect(time2 - time1).toBe(1000);
  });

  it('should provide seeded RNG', () => {
    const kgen = makeKgenForTesting();

    kgen.rng.seed(12345);
    const random1 = kgen.rng.random();

    kgen.rng.seed(12345);
    const random2 = kgen.rng.random();

    expect(random1).toBe(random2);
  });
});