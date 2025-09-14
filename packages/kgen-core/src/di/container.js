/**
 * KGEN Dependency Injection Container
 *
 * Simple, lightweight DI system with:
 * - Port-based architecture for testing
 * - Zero coupling between components
 * - Native JavaScript, no decorators
 * - Singleton and transient lifecycles
 */

/**
 * Lifecycle management types
 */
export const Lifecycle = {
  SINGLETON: 'singleton',
  TRANSIENT: 'transient'
};

/**
 * Dependency registration record
 */
class Registration {
  constructor(name, factory, lifecycle = Lifecycle.SINGLETON, dependencies = []) {
    this.name = name;
    this.factory = factory;
    this.lifecycle = lifecycle;
    this.dependencies = dependencies;
    this.instance = null;
  }
}

/**
 * Simple dependency injection container
 */
export class DIContainer {
  constructor() {
    this.registrations = new Map();
    this.resolving = new Set(); // Circular dependency detection
  }

  /**
   * Register a dependency with factory function
   * @param {string} name - Dependency name
   * @param {Function} factory - Factory function
   * @param {string} lifecycle - Singleton or transient
   * @param {Array} dependencies - Dependency names this factory needs
   */
  register(name, factory, lifecycle = Lifecycle.SINGLETON, dependencies = []) {
    if (typeof factory !== 'function') {
      throw new Error(`Factory for '${name}' must be a function`);
    }

    this.registrations.set(name, new Registration(name, factory, lifecycle, dependencies));
    return this;
  }

  /**
   * Register a singleton dependency
   */
  singleton(name, factory, dependencies = []) {
    return this.register(name, factory, Lifecycle.SINGLETON, dependencies);
  }

  /**
   * Register a transient dependency
   */
  transient(name, factory, dependencies = []) {
    return this.register(name, factory, Lifecycle.TRANSIENT, dependencies);
  }

  /**
   * Register a value (always singleton)
   */
  value(name, value) {
    return this.register(name, () => value, Lifecycle.SINGLETON, []);
  }

  /**
   * Resolve a dependency by name
   * @param {string} name - Dependency name
   * @returns {*} Resolved instance
   */
  resolve(name) {
    // Check for circular dependencies
    if (this.resolving.has(name)) {
      throw new Error(`Circular dependency detected: ${Array.from(this.resolving).join(' -> ')} -> ${name}`);
    }

    const registration = this.registrations.get(name);
    if (!registration) {
      throw new Error(`Dependency '${name}' not registered`);
    }

    // Return existing singleton instance
    if (registration.lifecycle === Lifecycle.SINGLETON && registration.instance !== null) {
      return registration.instance;
    }

    // Mark as resolving
    this.resolving.add(name);

    try {
      // Resolve dependencies
      const dependencies = registration.dependencies.map(dep => this.resolve(dep));

      // Call factory with dependencies
      const instance = registration.factory(...dependencies);

      // Store singleton instance
      if (registration.lifecycle === Lifecycle.SINGLETON) {
        registration.instance = instance;
      }

      return instance;
    } finally {
      // Clean up resolving marker
      this.resolving.delete(name);
    }
  }

  /**
   * Check if dependency is registered
   */
  has(name) {
    return this.registrations.has(name);
  }

  /**
   * Get all registered dependency names
   */
  getRegistrations() {
    return Array.from(this.registrations.keys());
  }

  /**
   * Clear all registrations (useful for testing)
   */
  clear() {
    this.registrations.clear();
    this.resolving.clear();
  }

  /**
   * Create a child container that inherits from this one
   */
  createChild() {
    const child = new DIContainer();

    // Copy parent registrations
    for (const [name, registration] of this.registrations) {
      child.registrations.set(name, new Registration(
        registration.name,
        registration.factory,
        registration.lifecycle,
        registration.dependencies
      ));
    }

    return child;
  }

  /**
   * Validate all registrations can be resolved
   */
  validate() {
    const errors = [];

    for (const [name, registration] of this.registrations) {
      // Check if all dependencies are registered
      for (const dep of registration.dependencies) {
        if (!this.has(dep)) {
          errors.push(`Dependency '${name}' requires '${dep}' which is not registered`);
        }
      }
    }

    if (errors.length > 0) {
      throw new Error(`DI container validation failed:\n${errors.join('\n')}`);
    }

    return true;
  }
}

/**
 * Default container instance
 */
export const defaultContainer = new DIContainer();

/**
 * Convenience functions using default container
 */
export const register = (name, factory, lifecycle, deps) =>
  defaultContainer.register(name, factory, lifecycle, deps);

export const singleton = (name, factory, deps) =>
  defaultContainer.singleton(name, factory, deps);

export const transient = (name, factory, deps) =>
  defaultContainer.transient(name, factory, deps);

export const value = (name, val) =>
  defaultContainer.value(name, val);

export const resolve = (name) =>
  defaultContainer.resolve(name);

export const has = (name) =>
  defaultContainer.has(name);