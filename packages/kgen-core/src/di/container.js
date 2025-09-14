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
 * Dependency query optimizer for faster resolution
 */
class DependencyQueryOptimizer {
  constructor() {
    this.dependencyGraph = new Map(); // name -> Set<dependents>
    this.resolutionOrder = new Map(); // name -> resolution priority
  }

  /**
   * Optimize dependency array for faster resolution
   */
  optimizeDependencies(dependencies) {
    // Sort dependencies by resolution cost (lighter dependencies first)
    return [...dependencies].sort((a, b) => {
      const costA = this.getResolutionCost(a);
      const costB = this.getResolutionCost(b);
      return costA - costB;
    });
  }

  /**
   * Estimate resolution cost for a dependency
   */
  getResolutionCost(name) {
    // Simple heuristic: dependencies with fewer dependents resolve faster
    const dependentCount = this.dependencyGraph.get(name)?.size || 0;
    const priority = this.resolutionOrder.get(name) || 0;
    return dependentCount + priority;
  }

  /**
   * Update dependency graph
   */
  updateGraph(name, dependencies) {
    for (const dep of dependencies) {
      if (!this.dependencyGraph.has(dep)) {
        this.dependencyGraph.set(dep, new Set());
      }
      this.dependencyGraph.get(dep).add(name);
    }
  }

  /**
   * Set resolution priority for a dependency
   */
  setPriority(name, priority) {
    this.resolutionOrder.set(name, priority);
  }
}

/**
 * Simple dependency injection container with query optimization
 */
export class DIContainer {
  constructor() {
    this.registrations = new Map();
    this.resolving = new Set(); // Circular dependency detection
    this.resolutionCache = new Map(); // Cached resolution results
    this.queryOptimizer = new DependencyQueryOptimizer();
    this.singletonInstances = new Map(); // Track singleton instances for lifecycle management
    this.previousMetrics = null; // Backup of previous metrics
    this.metrics = {
      resolutions: 0,
      cacheHits: 0,
      circularDetected: 0,
      totalResolutionTime: 0,
      successfulResolutions: 0,
      resolutionErrors: 0,
      slowResolutions: 0,
      errorsByType: {}
    };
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

    // Optimize dependency order
    const optimizedDeps = this.queryOptimizer.optimizeDependencies(dependencies);

    this.registrations.set(name, new Registration(name, factory, lifecycle, optimizedDeps));

    // Update dependency graph
    this.queryOptimizer.updateGraph(name, optimizedDeps);

    // Clear resolution cache when new registrations are added
    this.resolutionCache.clear();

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
   * Resolve a dependency by name with enhanced error handling and lifecycle management
   * @param {string} name - Dependency name
   * @param {Object} context - Resolution context for debugging
   * @returns {*} Resolved instance
   */
  resolve(name, context = {}) {
    const startTime = performance.now();
    this.metrics.resolutions++;
    const resolutionId = `${name}-${Date.now()}-${Math.random()}`;

    try {
      // Validate input
      if (typeof name !== 'string' || name.trim() === '') {
        throw new Error('Dependency name must be a non-empty string');
      }

      // Check resolution cache first (for transient dependencies)
      const cacheKey = `${name}-${this.resolving.size}`;
      if (this.resolutionCache.has(cacheKey)) {
        this.metrics.cacheHits++;
        return this.resolutionCache.get(cacheKey);
      }

      // Enhanced circular dependency detection with path tracking
      if (this.resolving.has(name)) {
        this.metrics.circularDetected++;
        const dependencyPath = Array.from(this.resolving).join(' -> ');
        const error = new Error(
          `Circular dependency detected: ${dependencyPath} -> ${name}\n` +
          `Resolution context: ${JSON.stringify(context, null, 2)}`
        );
        error.type = 'CIRCULAR_DEPENDENCY';
        error.dependencyPath = [...this.resolving, name];
        throw error;
      }

      const registration = this.registrations.get(name);
      if (!registration) {
        const availableDeps = Array.from(this.registrations.keys()).slice(0, 10);
        const error = new Error(
          `Dependency '${name}' not registered.\n` +
          `Available dependencies: ${availableDeps.join(', ')}${this.registrations.size > 10 ? '...' : ''}`
        );
        error.type = 'DEPENDENCY_NOT_FOUND';
        error.requestedName = name;
        error.availableDependencies = Array.from(this.registrations.keys());
        throw error;
      }

      // Return existing singleton instance with validation
      if (registration.lifecycle === Lifecycle.SINGLETON && registration.instance !== null) {
        this.metrics.cacheHits++;
        // Validate singleton instance is still valid
        if (this.isValidInstance(registration.instance)) {
          return registration.instance;
        } else {
          // Invalid singleton, clear it and recreate
          registration.instance = null;
        }
      }

      // Mark as resolving with enhanced tracking
      this.resolving.add(name);
      const resolutionContext = {
        ...context,
        resolutionId,
        name,
        lifecycle: registration.lifecycle,
        dependencyCount: registration.dependencies.length,
        resolutionPath: Array.from(this.resolving)
      };

      try {
        // Resolve dependencies in optimized order with error context
        const dependencies = registration.dependencies.map((dep, index) => {
          try {
            return this.resolve(dep, {
              parent: name,
              parentIndex: index,
              ...resolutionContext
            });
          } catch (depError) {
            const error = new Error(
              `Failed to resolve dependency '${dep}' for '${name}': ${depError.message}`
            );
            error.type = 'DEPENDENCY_RESOLUTION_FAILED';
            error.parent = name;
            error.dependency = dep;
            error.originalError = depError;
            throw error;
          }
        });

        // Call factory with dependencies and enhanced error handling
        let instance;
        try {
          instance = registration.factory(...dependencies);
        } catch (factoryError) {
          const error = new Error(
            `Factory function failed for '${name}': ${factoryError.message}`
          );
          error.type = 'FACTORY_EXECUTION_FAILED';
          error.dependencyName = name;
          error.originalError = factoryError;
          error.factoryArgs = dependencies.length;
          throw error;
        }

        // Validate factory result
        if (instance === undefined) {
          throw new Error(
            `Factory for '${name}' returned undefined. ` +
            'Factories must return a value (use null if intentional).'
          );
        }

        // Store singleton instance with lifecycle management
        if (registration.lifecycle === Lifecycle.SINGLETON) {
          registration.instance = instance;
          // Track singleton creation for lifecycle management
          if (!this.singletonInstances) {
            this.singletonInstances = new Map();
          }
          this.singletonInstances.set(name, {
            instance,
            created: Date.now(),
            resolutions: 1
          });
        }

        // Cache result for complex dependency chains
        if (registration.dependencies.length > 2) {
          this.resolutionCache.set(cacheKey, instance);
        }

        // Track successful resolution
        this.metrics.successfulResolutions = (this.metrics.successfulResolutions || 0) + 1;

        return instance;

      } finally {
        // Clean up resolving marker
        this.resolving.delete(name);
      }

    } catch (error) {
      // Enhanced error tracking
      this.metrics.resolutionErrors = (this.metrics.resolutionErrors || 0) + 1;
      this.metrics.errorsByType = this.metrics.errorsByType || {};
      this.metrics.errorsByType[error.type || 'UNKNOWN'] =
        (this.metrics.errorsByType[error.type || 'UNKNOWN'] || 0) + 1;

      // Add resolution context to error
      if (!error.resolutionContext) {
        error.resolutionContext = {
          requestedDependency: name,
          resolutionPath: Array.from(this.resolving),
          containerState: {
            registeredDependencies: this.registrations.size,
            cacheSize: this.resolutionCache.size,
            activeResolutions: this.resolving.size
          }
        };
      }

      throw error;

    } finally {
      const duration = performance.now() - startTime;
      this.metrics.totalResolutionTime += duration;

      // Track slow resolutions
      if (duration > 100) { // 100ms threshold
        this.metrics.slowResolutions = (this.metrics.slowResolutions || 0) + 1;
      }
    }
  }

  /**
   * Validate if an instance is still valid (not disposed/null/undefined)
   */
  isValidInstance(instance) {
    if (instance === null || instance === undefined) {
      return false;
    }

    // Check if instance has a dispose method that indicates it's been disposed
    if (typeof instance.dispose === 'function' && instance.disposed === true) {
      return false;
    }

    return true;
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
   * Clear all registrations with proper lifecycle cleanup
   */
  clear() {
    // Dispose singleton instances that have dispose methods
    if (this.singletonInstances) {
      for (const [name, singletonInfo] of this.singletonInstances) {
        try {
          const { instance } = singletonInfo;
          if (instance && typeof instance.dispose === 'function') {
            instance.dispose();
          }
        } catch (error) {
          console.warn(`Error disposing singleton '${name}':`, error.message);
        }
      }
      this.singletonInstances.clear();
    }

    // Clear all registrations and their instances
    for (const registration of this.registrations.values()) {
      if (registration.instance && typeof registration.instance.dispose === 'function') {
        try {
          registration.instance.dispose();
        } catch (error) {
          console.warn(`Error disposing instance '${registration.name}':`, error.message);
        }
      }
      registration.instance = null;
    }

    this.registrations.clear();
    this.resolving.clear();
    this.resolutionCache.clear();
    this.queryOptimizer = new DependencyQueryOptimizer();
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

  /**
   * Get comprehensive performance metrics for the container
   */
  getMetrics() {
    const avgResolutionTime = this.metrics.resolutions > 0 ?
      this.metrics.totalResolutionTime / this.metrics.resolutions :
      0;

    const cacheHitRate = this.metrics.resolutions > 0 ?
      (this.metrics.cacheHits / this.metrics.resolutions) * 100 :
      0;

    const errorRate = this.metrics.resolutions > 0 ?
      ((this.metrics.resolutionErrors || 0) / this.metrics.resolutions) * 100 :
      0;

    const successRate = this.metrics.resolutions > 0 ?
      ((this.metrics.successfulResolutions || 0) / this.metrics.resolutions) * 100 :
      0;

    return {
      // Core metrics
      ...this.metrics,

      // Calculated metrics
      averageResolutionTime: Number(avgResolutionTime.toFixed(2)),
      cacheHitRate: Number(cacheHitRate.toFixed(2)),
      errorRate: Number(errorRate.toFixed(2)),
      successRate: Number(successRate.toFixed(2)),

      // Container state
      registeredServices: this.registrations.size,
      cachedResults: this.resolutionCache.size,
      activeResolutions: this.resolving.size,
      singletonCount: this.singletonInstances ? this.singletonInstances.size : 0,

      // Dependency graph analysis
      dependencyGraph: {
        nodes: this.queryOptimizer.dependencyGraph.size,
        totalEdges: Array.from(this.queryOptimizer.dependencyGraph.values())
          .reduce((sum, set) => sum + set.size, 0),
        complexity: this.calculateGraphComplexity()
      },

      // Performance health indicators
      health: {
        status: this.getHealthStatus(),
        slowResolutions: this.metrics.slowResolutions || 0,
        circularDependencies: this.metrics.circularDetected,
        memoryUsage: this.estimateMemoryUsage()
      },

      // Error breakdown
      errorsByType: this.metrics.errorsByType || {},

      // Lifecycle information
      lifecycleDistribution: this.getLifecycleDistribution()
    };
  }

  /**
   * Calculate dependency graph complexity
   */
  calculateGraphComplexity() {
    const nodes = this.queryOptimizer.dependencyGraph.size;
    const edges = Array.from(this.queryOptimizer.dependencyGraph.values())
      .reduce((sum, set) => sum + set.size, 0);

    if (nodes === 0) return 0;

    // Complexity is the ratio of edges to possible edges
    const maxPossibleEdges = nodes * (nodes - 1);
    return maxPossibleEdges > 0 ? (edges / maxPossibleEdges) : 0;
  }

  /**
   * Get container health status
   */
  getHealthStatus() {
    const errorRate = this.metrics.resolutions > 0 ?
      ((this.metrics.resolutionErrors || 0) / this.metrics.resolutions) * 100 :
      0;

    const circularDependencyRate = this.metrics.resolutions > 0 ?
      (this.metrics.circularDetected / this.metrics.resolutions) * 100 :
      0;

    if (errorRate > 10 || circularDependencyRate > 1) {
      return 'unhealthy';
    } else if (errorRate > 5 || this.metrics.slowResolutions > 10) {
      return 'degraded';
    } else {
      return 'healthy';
    }
  }

  /**
   * Estimate memory usage of the container
   */
  estimateMemoryUsage() {
    let estimatedBytes = 0;

    // Estimate registration overhead
    estimatedBytes += this.registrations.size * 500; // ~500 bytes per registration

    // Estimate cache overhead
    estimatedBytes += this.resolutionCache.size * 200; // ~200 bytes per cache entry

    // Estimate singleton instances (rough approximation)
    if (this.singletonInstances) {
      estimatedBytes += this.singletonInstances.size * 1000; // ~1KB per singleton
    }

    return {
      estimated: true,
      bytes: estimatedBytes,
      humanReadable: this.formatBytes(estimatedBytes)
    };
  }

  /**
   * Get lifecycle distribution of registered services
   */
  getLifecycleDistribution() {
    const distribution = { singleton: 0, transient: 0 };

    for (const registration of this.registrations.values()) {
      distribution[registration.lifecycle] =
        (distribution[registration.lifecycle] || 0) + 1;
    }

    return distribution;
  }

  /**
   * Format bytes to human-readable string
   */
  formatBytes(bytes) {
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round(bytes / Math.pow(1024, i) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Clear performance metrics with optional backup
   */
  clearMetrics(backup = false) {
    if (backup) {
      this.previousMetrics = { ...this.metrics };
    }

    this.metrics = {
      resolutions: 0,
      cacheHits: 0,
      circularDetected: 0,
      totalResolutionTime: 0,
      successfulResolutions: 0,
      resolutionErrors: 0,
      slowResolutions: 0,
      errorsByType: {}
    };
  }

  /**
   * Dispose the container and all its resources
   */
  async dispose() {
    try {
      // Clear all registrations (this will dispose singletons)
      this.clear();

      // Clear metrics
      this.clearMetrics(false);

      // Reset optimizer
      this.queryOptimizer = new DependencyQueryOptimizer();

      return { disposed: true, error: null };

    } catch (error) {
      return { disposed: false, error: error.message };
    }
  }
}

/**
 * Default container instance with enhanced initialization
 */
export const defaultContainer = new DIContainer();

// Initialize singleton tracking
defaultContainer.singletonInstances = new Map();

// Add container self-registration for dependency injection scenarios
defaultContainer.register('container', () => defaultContainer, Lifecycle.SINGLETON);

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