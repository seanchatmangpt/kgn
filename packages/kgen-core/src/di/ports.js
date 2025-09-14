/**
 * KGEN Port Abstractions
 *
 * Defines all external dependencies as ports that can be
 * swapped with real implementations or test doubles.
 */

/**
 * File System Port
 * Abstracts file system operations
 */
export const FileSystemPort = {
  async readFile(path, encoding = 'utf8') {
    throw new Error('FileSystemPort.readFile not implemented');
  },

  async writeFile(path, content, options = {}) {
    throw new Error('FileSystemPort.writeFile not implemented');
  },

  async exists(path) {
    throw new Error('FileSystemPort.exists not implemented');
  },

  async stat(path) {
    throw new Error('FileSystemPort.stat not implemented');
  },

  async mkdir(path, options = {}) {
    throw new Error('FileSystemPort.mkdir not implemented');
  },

  async rmdir(path, options = {}) {
    throw new Error('FileSystemPort.rmdir not implemented');
  }
};

/**
 * RDF Store Port
 * Abstracts semantic data operations
 */
export const RDFStorePort = {
  async query(sparql) {
    throw new Error('RDFStorePort.query not implemented');
  },

  async add(subject, predicate, object) {
    throw new Error('RDFStorePort.add not implemented');
  },

  async remove(subject, predicate, object) {
    throw new Error('RDFStorePort.remove not implemented');
  },

  async size() {
    throw new Error('RDFStorePort.size not implemented');
  },

  async clear() {
    throw new Error('RDFStorePort.clear not implemented');
  },

  async addNamespace(prefix, uri) {
    throw new Error('RDFStorePort.addNamespace not implemented');
  },

  async getNamespace(prefix) {
    throw new Error('RDFStorePort.getNamespace not implemented');
  }
};

/**
 * SHACL Validator Port
 * Abstracts ontology validation
 */
export const SHACLValidatorPort = {
  async validate(dataGraph, shapesGraph) {
    throw new Error('SHACLValidatorPort.validate not implemented');
  },

  async loadShapes(shapesPath) {
    throw new Error('SHACLValidatorPort.loadShapes not implemented');
  }
};

/**
 * Template Engine Port
 * Abstracts template rendering
 */
export const TemplateEnginePort = {
  async render(templateName, context = {}) {
    throw new Error('TemplateEnginePort.render not implemented');
  },

  async renderString(templateString, context = {}) {
    throw new Error('TemplateEnginePort.renderString not implemented');
  },

  addFilter(name, filterFn) {
    throw new Error('TemplateEnginePort.addFilter not implemented');
  },

  async loadTemplate(path) {
    throw new Error('TemplateEnginePort.loadTemplate not implemented');
  }
};

/**
 * Cache Port
 * Abstracts caching operations
 */
export const CachePort = {
  async get(key) {
    throw new Error('CachePort.get not implemented');
  },

  async set(key, value, ttl = null) {
    throw new Error('CachePort.set not implemented');
  },

  async has(key) {
    throw new Error('CachePort.has not implemented');
  },

  async delete(key) {
    throw new Error('CachePort.delete not implemented');
  },

  async clear() {
    throw new Error('CachePort.clear not implemented');
  },

  async getStats() {
    throw new Error('CachePort.getStats not implemented');
  }
};

/**
 * Logger Port
 * Abstracts logging operations
 */
export const LoggerPort = {
  debug(message, ...args) {
    throw new Error('LoggerPort.debug not implemented');
  },

  info(message, ...args) {
    throw new Error('LoggerPort.info not implemented');
  },

  warn(message, ...args) {
    throw new Error('LoggerPort.warn not implemented');
  },

  error(message, ...args) {
    throw new Error('LoggerPort.error not implemented');
  }
};

/**
 * Clock Port
 * Abstracts time operations (for deterministic testing)
 */
export const ClockPort = {
  now() {
    throw new Error('ClockPort.now not implemented');
  },

  date() {
    throw new Error('ClockPort.date not implemented');
  },

  timestamp() {
    throw new Error('ClockPort.timestamp not implemented');
  }
};

/**
 * Random Number Generator Port
 * Abstracts randomness (for deterministic testing)
 */
export const RNGPort = {
  random() {
    throw new Error('RNGPort.random not implemented');
  },

  uuid() {
    throw new Error('RNGPort.uuid not implemented');
  },

  seed(value) {
    throw new Error('RNGPort.seed not implemented');
  }
};

/**
 * HTTP Client Port
 * Abstracts HTTP requests
 */
export const HTTPClientPort = {
  async get(url, options = {}) {
    throw new Error('HTTPClientPort.get not implemented');
  },

  async post(url, data, options = {}) {
    throw new Error('HTTPClientPort.post not implemented');
  },

  async put(url, data, options = {}) {
    throw new Error('HTTPClientPort.put not implemented');
  },

  async delete(url, options = {}) {
    throw new Error('HTTPClientPort.delete not implemented');
  }
};

/**
 * Create default ports configuration
 */
export function createDefaultPorts() {
  return {
    fileSystem: Object.create(FileSystemPort),
    rdfStore: Object.create(RDFStorePort),
    shaclValidator: Object.create(SHACLValidatorPort),
    templateEngine: Object.create(TemplateEnginePort),
    cache: Object.create(CachePort),
    logger: Object.create(LoggerPort),
    clock: Object.create(ClockPort),
    rng: Object.create(RNGPort),
    httpClient: Object.create(HTTPClientPort)
  };
}

/**
 * Port interface definitions for validation
 */
export const PortInterfaces = {
  FileSystemPort: ['readFile', 'writeFile', 'exists', 'stat', 'mkdir', 'rmdir'],
  RDFStorePort: ['query', 'add', 'remove', 'size', 'clear', 'addNamespace', 'getNamespace'],
  SHACLValidatorPort: ['validate', 'loadShapes'],
  TemplateEnginePort: ['render', 'renderString', 'addFilter', 'loadTemplate'],
  CachePort: ['get', 'set', 'has', 'delete', 'clear', 'getStats'],
  LoggerPort: ['debug', 'info', 'warn', 'error'],
  ClockPort: ['now', 'date', 'timestamp'],
  RNGPort: ['random', 'uuid', 'seed'],
  HTTPClientPort: ['get', 'post', 'put', 'delete']
};

/**
 * Validate that a port implements the required interface
 */
export function validatePortInterface(port, interfaceName) {
  const requiredMethods = PortInterfaces[interfaceName];
  if (!requiredMethods) {
    throw new Error(`Unknown port interface: ${interfaceName}`);
  }

  const missing = [];
  for (const method of requiredMethods) {
    if (typeof port[method] !== 'function') {
      missing.push(method);
    }
  }

  if (missing.length > 0) {
    throw new Error(`Port ${interfaceName} missing methods: ${missing.join(', ')}`);
  }

  return true;
}