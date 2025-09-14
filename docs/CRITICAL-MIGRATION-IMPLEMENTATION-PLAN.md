# CRITICAL Migration Implementation Plan
## Focus: Anti-Pattern Replacements & Clean Code Templates

**Date:** 2025-09-13
**Author:** CODER Agent (Hive Mind Swarm)
**Purpose:** Implementation templates for the CRITICAL 20% migration from unjucks patterns

---

## 🎯 MISSION: Replace The Big 4 Anti-Patterns

Based on the migration analysis, these are the **CRITICAL 20%** of patterns that need immediate replacement:

1. **Kitchen Sink Orchestrator** → Dependency Injection
2. **Direct Module Exports** → Explicit API Surfaces
3. **Missing Deterministic Rendering** → Pure, Mockable Renderer
4. **Complex Object Creation** → Factory Patterns

---

## 🛠️ PATTERN 1: Kitchen Sink Orchestrator → Dependency Injection

### ❌ ANTI-PATTERN (Current unjucks/src/kgen/index.js)
```javascript
// ANTI-PATTERN: Everything in one constructor
class KGenEngine extends EventEmitter {
  constructor(options = {}) {
    super();
    this.config = {...config, ...options};
    this.templateEngine = new TemplateEngine();
    this.filterManager = new FilterManager();
    this.rdfProcessor = new RDFProcessor();
    this.casManager = new CASManager();
    this.validator = new Validator();
    // 15+ more subsystems...
    this.healthChecks = new Map();
    this.subsystems = new Map();
  }
}
```

### ✅ CLEAN REPLACEMENT (kgen-core/src/engine/factory.js)
```javascript
/**
 * Dependency injection factory for KGEN engine
 * Follows London BDD principles - everything is mockable
 */
export function createKGenEngine(dependencies) {
  const {
    templateRenderer,
    filterRegistry,
    rdfProcessor,
    casManager,
    validator,
    logger = console
  } = dependencies;

  // Validate all required dependencies
  const required = ['templateRenderer', 'filterRegistry', 'rdfProcessor'];
  const missing = required.filter(dep => !dependencies[dep]);
  if (missing.length > 0) {
    throw new Error(`Missing required dependencies: ${missing.join(', ')}`);
  }

  return {
    async render(template, data, options = {}) {
      logger.debug('Starting template render', { template: template.name });

      // Apply filters first
      const processedData = await filterRegistry.applyFilters(data, template.filters);

      // Render with processed data
      const rendered = await templateRenderer.render(template, processedData, options);

      // Generate CAS attestation if requested
      if (options.attestation) {
        const attestation = await casManager.createAttestation(rendered);
        return { content: rendered, attestation };
      }

      return { content: rendered };
    },

    async validate(data, schema) {
      return validator.validate(data, schema);
    },

    async processRDF(query, options = {}) {
      return rdfProcessor.execute(query, options);
    }
  };
}

/**
 * Default production configuration
 */
export function createProductionEngine() {
  return createKGenEngine({
    templateRenderer: createTemplateRenderer(),
    filterRegistry: createFilterRegistry(),
    rdfProcessor: createRDFProcessor(),
    casManager: createCASManager(),
    validator: createValidator()
  });
}

/**
 * Test configuration with full mocks
 */
export function createMockEngine(mocks = {}) {
  const defaultMocks = {
    templateRenderer: {
      render: jest.fn().mockResolvedValue('<mocked>'),
    },
    filterRegistry: {
      applyFilters: jest.fn().mockResolvedValue({}),
    },
    rdfProcessor: {
      execute: jest.fn().mockResolvedValue([]),
    },
    casManager: {
      createAttestation: jest.fn().mockResolvedValue({ hash: 'mock-hash' }),
    },
    validator: {
      validate: jest.fn().mockResolvedValue({ valid: true }),
    }
  };

  return createKGenEngine({ ...defaultMocks, ...mocks });
}
```

---

## 🛠️ PATTERN 2: Direct Module Exports → Explicit API Surfaces

### ❌ ANTI-PATTERN (Current kgen-templates/src/index.js)
```javascript
// ANTI-PATTERN: Re-exporting everything
export * from './engine/template-engine.js';
export * from './filters/index.js';
export * from './parser/frontmatter.js';
export * from './renderer/deterministic.js';
export * from './injection/system.js';
// ... 20+ more exports with no clear contract
```

### ✅ CLEAN REPLACEMENT (kgen-templates/src/api.js)
```javascript
/**
 * Explicit API surface for kgen-templates package
 * Only exposes what clients actually need
 */

import { createTemplateRenderer } from './renderer/factory.js';
import { createFilterRegistry } from './filters/registry.js';
import { createTemplateParser } from './parser/factory.js';
import { createInjectionSystem } from './injection/factory.js';

// Primary API - what most users need
export const TemplateAPI = {
  createRenderer: createTemplateRenderer,
  createFilterRegistry: createFilterRegistry,
  createParser: createTemplateParser,
  createInjectionSystem: createInjectionSystem,
};

// Advanced API - for power users and testing
export const AdvancedAPI = {
  // Deterministic rendering utilities
  createDeterministicEnvironment: () => import('./renderer/deterministic.js'),

  // Custom filter development
  FilterBase: () => import('./filters/base.js'),

  // Template analysis tools
  TemplateAnalyzer: () => import('./analyzer/template.js'),

  // Mock factories for testing
  createMockRenderer: () => import('./testing/mocks.js').then(m => m.createMockRenderer),
  createMockFilters: () => import('./testing/mocks.js').then(m => m.createMockFilters),
};

// Package metadata and validation
export const PackageInfo = {
  version: '1.0.0',
  apiVersion: 'v1',
  supportedFeatures: ['deterministic-rendering', 'injection-system', 'london-bdd'],

  validateEnvironment() {
    // Validate that all required dependencies are available
    const required = ['node:fs', 'node:path'];
    const missing = required.filter(dep => {
      try {
        require.resolve(dep);
        return false;
      } catch {
        return true;
      }
    });

    if (missing.length > 0) {
      throw new Error(`Missing required Node.js modules: ${missing.join(', ')}`);
    }

    return true;
  }
};

// Default export for simple usage
export default TemplateAPI;
```

### Module Structure for kgen-templates Package
```javascript
// kgen-templates/src/structure.js
export const ModuleStructure = {
  'api.js': 'Public API surface with explicit contracts',
  'renderer/': {
    'factory.js': 'Template renderer factory with DI',
    'deterministic.js': 'Deterministic rendering engine',
    'base.js': 'Base renderer interface',
  },
  'filters/': {
    'registry.js': 'Filter registry with plugin system',
    'base.js': 'Base filter interface',
    'built-in/': 'Core filters (text, data, formatting)',
  },
  'parser/': {
    'factory.js': 'Template parser factory',
    'frontmatter.js': 'Front matter parsing',
    'variables.js': 'Variable extraction',
  },
  'injection/': {
    'factory.js': 'Injection system factory',
    'atomic.js': 'Atomic injection operations',
    'markers.js': 'Marker detection and processing',
  },
  'testing/': {
    'mocks.js': 'Pre-built mocks for London BDD',
    'fixtures.js': 'Test data and fixtures',
  }
};
```

---

## 🛠️ PATTERN 3: Deterministic Renderer Implementation

### ✅ CLEAN IMPLEMENTATION (kgen-templates/src/renderer/deterministic.js)
```javascript
/**
 * Deterministic Template Renderer
 * All non-deterministic operations are injected dependencies
 */

export function createDeterministicRenderer(environment = {}) {
  const {
    timeProvider = () => new Date().toISOString(),
    randomProvider = Math.random,
    uuidProvider = () => crypto.randomUUID(),
    hashProvider = (content) => crypto.createHash('sha256').update(content).digest('hex'),
  } = environment;

  return {
    async render(template, data, options = {}) {
      // Create deterministic context
      const context = {
        ...data,
        __kgen: {
          timestamp: timeProvider(),
          renderUuid: uuidProvider(),
          templateHash: hashProvider(template.content),
          deterministic: true,
        }
      };

      // Ensure deterministic filter order
      const sortedFilters = [...(template.filters || [])].sort();

      // Apply filters in deterministic order
      let processed = context;
      for (const filterName of sortedFilters) {
        processed = await this.applyFilter(filterName, processed, context);
      }

      // Render template with processed data
      const rendered = await this.renderTemplate(template.content, processed);

      // Return with metadata for attestation
      return {
        content: rendered,
        metadata: {
          templateHash: context.__kgen.templateHash,
          renderTimestamp: context.__kgen.timestamp,
          renderUuid: context.__kgen.renderUuid,
          filtersApplied: sortedFilters,
        }
      };
    },

    async applyFilter(filterName, data, context) {
      // Filter application with deterministic behavior
      const filter = await this.getFilter(filterName);
      return filter.apply(data, context);
    },

    async renderTemplate(content, data) {
      // Template rendering implementation
      // This would integrate with the actual template engine
      return content.replace(/\{\{\s*([^}]+)\s*\}\}/g, (match, key) => {
        const value = this.getNestedValue(data, key.trim());
        return value !== undefined ? String(value) : match;
      });
    },

    getNestedValue(obj, path) {
      return path.split('.').reduce((current, key) => current?.[key], obj);
    },

    async getFilter(name) {
      // Filter lookup - would be injected in real implementation
      throw new Error(`Filter '${name}' not implemented - inject filter registry`);
    }
  };
}

/**
 * Mock environment for testing
 */
export function createMockDeterministicEnvironment() {
  return {
    timeProvider: () => '2024-01-01T00:00:00.000Z',
    randomProvider: () => 0.5,
    uuidProvider: () => 'deterministic-uuid-00000000-0000-0000-0000-000000000000',
    hashProvider: (content) => `sha256-${content.length.toString(16).padStart(8, '0')}`,
  };
}

/**
 * Test doubles for London BDD
 */
export function createMockRenderer() {
  return {
    render: jest.fn().mockImplementation(async (template, data) => ({
      content: `<mocked-render:${template.name}>`,
      metadata: {
        templateHash: 'mock-hash',
        renderTimestamp: '2024-01-01T00:00:00.000Z',
        renderUuid: 'mock-uuid',
        filtersApplied: [],
      }
    })),
    applyFilter: jest.fn().mockResolvedValue({}),
    renderTemplate: jest.fn().mockResolvedValue('<mocked-template>'),
  };
}
```

---

## 🛠️ PATTERN 4: Factory Patterns for Complex Object Creation

### ✅ CLEAN IMPLEMENTATION (kgen-templates/src/factory/template-factory.js)
```javascript
/**
 * Template Factory with Builder Pattern
 * Handles complex template object creation with validation
 */

export class TemplateBuilder {
  constructor() {
    this.template = {
      name: null,
      content: '',
      filters: [],
      metadata: {},
      options: {},
    };
  }

  withName(name) {
    if (!name || typeof name !== 'string') {
      throw new Error('Template name must be a non-empty string');
    }
    this.template.name = name;
    return this;
  }

  withContent(content) {
    if (typeof content !== 'string') {
      throw new Error('Template content must be a string');
    }
    this.template.content = content;
    return this;
  }

  withFilters(filters) {
    if (!Array.isArray(filters)) {
      throw new Error('Filters must be an array');
    }
    this.template.filters = [...filters];
    return this;
  }

  withMetadata(metadata) {
    if (typeof metadata !== 'object' || metadata === null) {
      throw new Error('Metadata must be an object');
    }
    this.template.metadata = { ...metadata };
    return this;
  }

  withOptions(options) {
    if (typeof options !== 'object' || options === null) {
      throw new Error('Options must be an object');
    }
    this.template.options = { ...options };
    return this;
  }

  build() {
    // Validation
    if (!this.template.name) {
      throw new Error('Template name is required');
    }

    // Create immutable template
    return Object.freeze({
      ...this.template,
      filters: Object.freeze([...this.template.filters]),
      metadata: Object.freeze({ ...this.template.metadata }),
      options: Object.freeze({ ...this.template.options }),
    });
  }
}

/**
 * Template Factory with common patterns
 */
export const TemplateFactory = {
  /**
   * Create basic template
   */
  createBasic(name, content) {
    return new TemplateBuilder()
      .withName(name)
      .withContent(content)
      .build();
  },

  /**
   * Create template from file content (mockable)
   */
  async createFromFile(filePath, fileReader = fs.readFile) {
    const content = await fileReader(filePath, 'utf-8');
    const name = path.basename(filePath, path.extname(filePath));

    return new TemplateBuilder()
      .withName(name)
      .withContent(content)
      .withMetadata({ sourceFile: filePath })
      .build();
  },

  /**
   * Create template with front matter parsing
   */
  async createWithFrontMatter(content, frontMatterParser) {
    const { data, content: templateContent } = await frontMatterParser.parse(content);

    return new TemplateBuilder()
      .withName(data.name || 'untitled')
      .withContent(templateContent)
      .withFilters(data.filters || [])
      .withMetadata(data.metadata || {})
      .withOptions(data.options || {})
      .build();
  },

  /**
   * Create mock template for testing
   */
  createMock(overrides = {}) {
    const defaults = {
      name: 'mock-template',
      content: 'Mock template content: {{ data }}',
      filters: ['mock-filter'],
      metadata: { mock: true },
      options: { deterministic: true },
    };

    return new TemplateBuilder()
      .withName(overrides.name || defaults.name)
      .withContent(overrides.content || defaults.content)
      .withFilters(overrides.filters || defaults.filters)
      .withMetadata({ ...defaults.metadata, ...(overrides.metadata || {}) })
      .withOptions({ ...defaults.options, ...(overrides.options || {}) })
      .build();
  }
};

/**
 * Abstract Factory for different template types
 */
export class TemplateTypeFactory {
  static createFactory(type) {
    const factories = {
      'code': new CodeTemplateFactory(),
      'documentation': new DocumentationTemplateFactory(),
      'configuration': new ConfigurationTemplateFactory(),
    };

    const factory = factories[type];
    if (!factory) {
      throw new Error(`Unknown template type: ${type}`);
    }

    return factory;
  }
}

/**
 * Code Template Factory
 */
class CodeTemplateFactory {
  create(language, content) {
    return new TemplateBuilder()
      .withContent(content)
      .withMetadata({ type: 'code', language })
      .withFilters(['syntax-highlight', 'format-code'])
      .withOptions({ preserveWhitespace: true })
      .build();
  }
}

/**
 * Mock factory for London BDD testing
 */
export function createMockTemplateFactory() {
  return {
    createBasic: jest.fn().mockImplementation((name, content) =>
      TemplateFactory.createMock({ name, content })
    ),
    createFromFile: jest.fn().mockResolvedValue(
      TemplateFactory.createMock({ name: 'mock-file-template' })
    ),
    createWithFrontMatter: jest.fn().mockResolvedValue(
      TemplateFactory.createMock({ name: 'mock-frontmatter-template' })
    ),
  };
}
```

---

## 🧪 Interface Definitions for London BDD Mocking

### ✅ CLEAN INTERFACES (kgen-templates/src/interfaces/renderer.js)
```javascript
/**
 * Interface definitions for London BDD mocking
 * All interfaces designed to be easily mockable
 */

/**
 * Template Renderer Interface
 */
export const ITemplateRenderer = {
  /**
   * Render a template with data
   * @param {Template} template - Template object
   * @param {Object} data - Data to render
   * @param {Object} options - Rendering options
   * @returns {Promise<RenderResult>} Rendered content with metadata
   */
  async render(template, data, options = {}) {
    throw new Error('Not implemented');
  },

  /**
   * Validate template syntax
   * @param {Template} template - Template to validate
   * @returns {Promise<ValidationResult>} Validation result
   */
  async validate(template) {
    throw new Error('Not implemented');
  }
};

/**
 * Filter Registry Interface
 */
export const IFilterRegistry = {
  /**
   * Apply filters to data
   * @param {Object} data - Data to filter
   * @param {string[]} filterNames - Filter names to apply
   * @returns {Promise<Object>} Filtered data
   */
  async applyFilters(data, filterNames) {
    throw new Error('Not implemented');
  },

  /**
   * Register a new filter
   * @param {string} name - Filter name
   * @param {IFilter} filter - Filter implementation
   */
  registerFilter(name, filter) {
    throw new Error('Not implemented');
  }
};

/**
 * Mock implementations for testing
 */
export const MockImplementations = {
  createMockRenderer() {
    return {
      render: jest.fn().mockImplementation(async (template, data, options) => ({
        content: `<mocked-render:${template.name}>`,
        metadata: {
          templateName: template.name,
          renderTime: '2024-01-01T00:00:00.000Z',
          options: options,
        }
      })),

      validate: jest.fn().mockResolvedValue({
        valid: true,
        errors: [],
      }),
    };
  },

  createMockFilterRegistry() {
    return {
      applyFilters: jest.fn().mockImplementation(async (data, filterNames) => {
        return {
          ...data,
          __filtersApplied: filterNames,
        };
      }),

      registerFilter: jest.fn(),
    };
  }
};
```

---

## 🏗️ Dependency Injection Container

### ✅ CLEAN IMPLEMENTATION (kgen-core/src/di/container.js)
```javascript
/**
 * Lightweight Dependency Injection Container
 * Supports singletons, factories, and mock injection for testing
 */

export class DIContainer {
  constructor() {
    this.services = new Map();
    this.singletons = new Map();
    this.factories = new Map();
  }

  /**
   * Register a service with lifecycle management
   */
  register(name, implementation, lifecycle = 'transient') {
    const registration = {
      name,
      implementation,
      lifecycle, // 'transient', 'singleton', 'factory'
    };

    this.services.set(name, registration);
    return this;
  }

  /**
   * Register a singleton service
   */
  registerSingleton(name, implementation) {
    return this.register(name, implementation, 'singleton');
  }

  /**
   * Register a factory function
   */
  registerFactory(name, factoryFn) {
    return this.register(name, factoryFn, 'factory');
  }

  /**
   * Resolve a service by name
   */
  resolve(name) {
    const registration = this.services.get(name);
    if (!registration) {
      throw new Error(`Service '${name}' not registered`);
    }

    switch (registration.lifecycle) {
      case 'singleton':
        return this.resolveSingleton(name, registration);
      case 'factory':
        return this.resolveFactory(name, registration);
      case 'transient':
      default:
        return this.resolveTransient(registration);
    }
  }

  /**
   * Resolve singleton instance
   */
  resolveSingleton(name, registration) {
    if (!this.singletons.has(name)) {
      const instance = this.createInstance(registration.implementation);
      this.singletons.set(name, instance);
    }
    return this.singletons.get(name);
  }

  /**
   * Resolve factory instance
   */
  resolveFactory(name, registration) {
    return registration.implementation(this);
  }

  /**
   * Resolve transient instance
   */
  resolveTransient(registration) {
    return this.createInstance(registration.implementation);
  }

  /**
   * Create instance with dependency injection
   */
  createInstance(Constructor) {
    if (typeof Constructor === 'function') {
      // Handle factory functions
      if (Constructor.length === 1) {
        return Constructor(this);
      }
      // Handle class constructors
      return new Constructor();
    }
    // Handle object instances
    return Constructor;
  }

  /**
   * Create child container for scoped services
   */
  createScope() {
    const scope = new DIContainer();
    scope.parent = this;
    return scope;
  }

  /**
   * Clear all registrations (useful for testing)
   */
  clear() {
    this.services.clear();
    this.singletons.clear();
    this.factories.clear();
  }
}

/**
 * Default production container
 */
export function createProductionContainer() {
  const container = new DIContainer();

  // Register core services
  container.registerFactory('templateRenderer', (di) => {
    const { createTemplateRenderer } = require('@kgen/templates');
    return createTemplateRenderer({
      filterRegistry: di.resolve('filterRegistry'),
    });
  });

  container.registerSingleton('filterRegistry', () => {
    const { createFilterRegistry } = require('@kgen/templates');
    return createFilterRegistry();
  });

  return container;
}

/**
 * Mock container for testing
 */
export function createMockContainer(mocks = {}) {
  const container = new DIContainer();

  // Default mocks
  const defaultMocks = {
    templateRenderer: {
      render: jest.fn().mockResolvedValue({ content: '<mocked>' }),
    },
    filterRegistry: {
      applyFilters: jest.fn().mockResolvedValue({}),
    },
  };

  // Register mocks
  Object.entries({ ...defaultMocks, ...mocks }).forEach(([name, mock]) => {
    container.register(name, mock);
  });

  return container;
}
```

---

## 📋 Implementation Checklist

### Pattern 1: Kitchen Sink Orchestrator ✅
- [x] Created dependency injection factory
- [x] Separated concerns into focused modules
- [x] Made all dependencies explicit and mockable
- [x] Added production and test configurations

### Pattern 2: Direct Module Exports ✅
- [x] Created explicit API surface with contracts
- [x] Designed clear module structure
- [x] Added lazy loading for advanced features
- [x] Included environment validation

### Pattern 3: Deterministic Renderer ✅
- [x] Implemented deterministic rendering engine
- [x] Made all non-deterministic operations injectable
- [x] Added mock environment for testing
- [x] Created test doubles for London BDD

### Pattern 4: Factory Patterns ✅
- [x] Created template builder pattern
- [x] Implemented abstract factory for template types
- [x] Added validation and immutability
- [x] Provided mock factories for testing

### Additional Deliverables ✅
- [x] Interface definitions for London BDD mocking
- [x] Dependency injection container
- [x] Module structure for kgen-templates package
- [x] Mock implementations for all components

---

## 🚀 Next Steps

1. **Implement the core renderer** using these templates
2. **Create comprehensive BDD scenarios** for each pattern
3. **Port existing unjucks filters** using the new factory patterns
4. **Set up CI/CD** with deterministic testing
5. **Validate cross-platform** behavior with mocks

**Remember:** Every component must be testable in isolation using London BDD principles. Mock everything external, test behavior not implementation, and keep it deterministic.