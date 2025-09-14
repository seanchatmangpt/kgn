/**
 * Basic Dependency Injection Tests
 * Simple tests to verify the DI system works
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DIContainer, Lifecycle } from '../src/di/container.js';

describe('DIContainer Basic Tests', () => {
  let container;

  beforeEach(() => {
    container = new DIContainer();
  });

  it('should create a container', () => {
    expect(container).toBeDefined();
    expect(container instanceof DIContainer).toBe(true);
  });

  it('should register and resolve a simple value', () => {
    container.value('test', 'hello world');

    const result = container.resolve('test');
    expect(result).toBe('hello world');
  });

  it('should register and resolve a singleton', () => {
    const factory = vi.fn(() => ({ id: Math.random() }));
    container.singleton('service', factory);

    const instance1 = container.resolve('service');
    const instance2 = container.resolve('service');

    expect(factory).toHaveBeenCalledTimes(1);
    expect(instance1).toBe(instance2);
  });

  it('should register and resolve a transient', () => {
    const factory = vi.fn(() => ({ id: Math.random() }));
    container.transient('service', factory);

    const instance1 = container.resolve('service');
    const instance2 = container.resolve('service');

    expect(factory).toHaveBeenCalledTimes(2);
    expect(instance1).not.toBe(instance2);
  });

  it('should resolve dependencies', () => {
    container.value('config', { debug: true });
    container.singleton('logger', (config) => ({ config, log: vi.fn() }), ['config']);

    const logger = container.resolve('logger');

    expect(logger).toBeDefined();
    expect(logger.config).toEqual({ debug: true });
    expect(typeof logger.log).toBe('function');
  });

  it('should detect circular dependencies', () => {
    container.singleton('a', (b) => ({ b }), ['b']);
    container.singleton('b', (a) => ({ a }), ['a']);

    expect(() => {
      container.resolve('a');
    }).toThrow('Circular dependency detected');
  });

  it('should validate missing dependencies', () => {
    container.singleton('service', (missing) => ({ missing }), ['missingDep']);

    expect(() => {
      container.validate();
    }).toThrow('DI container validation failed');
  });
});