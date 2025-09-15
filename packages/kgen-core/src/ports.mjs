/**
 * KGEN Port Interfaces
 *
 * These interfaces define the contracts for external dependencies and adapters
 * used by the KGEN core engine. Each port represents a boundary between the
 * core domain logic and external concerns.
 */

/**
 * Content Addressable Storage Port
 * Handles storage and retrieval of content by cryptographic hash
 */
export const CasPort = {
  /**
   * Retrieve content by its hash
   * @param {string} hex - Hexadecimal hash of the content
   * @returns {Uint8Array|Buffer|string} The stored content
   */
  get(hex) {
    throw new Error('CasPort.get() must be implemented by adapter');
  },

  /**
   * Store content and return its hash
   * @param {Uint8Array|Buffer|string} bytes - Content to store
   * @returns {string} Hexadecimal hash of the stored content
   */
  put(bytes) {
    throw new Error('CasPort.put() must be implemented by adapter');
  }
};

/**
 * URI Resolver Port
 * Resolves URIs to their content with metadata
 */
export const UriResolverPort = {
  /**
   * Resolve a URI to its content
   * @param {string} uri - URI to resolve
   * @returns {Promise<{digest: string, bytes: Uint8Array, text: string}>} Resolved content with metadata
   */
  async resolve(uri) {
    throw new Error('UriResolverPort.resolve() must be implemented by adapter');
  }
};

/**
 * RDF Processing Port
 * Handles RDF parsing, validation, and querying
 */
export const RdfPort = {
  /**
   * Parse Turtle RDF into an RDF store
   * @param {string} ttl - Turtle RDF content
   * @returns {Promise<RDFStore>} Parsed RDF store
   */
  async parseTurtle(ttl) {
    throw new Error('RdfPort.parseTurtle() must be implemented by adapter');
  },

  /**
   * Validate RDF data against SHACL shapes
   * @param {RDFStore|string} data - RDF data to validate
   * @param {string} shapesTtl - SHACL shapes in Turtle format
   * @returns {Promise<{conformant: boolean, results?: Array}>} Validation results
   */
  async validateShacl(data, shapesTtl) {
    throw new Error('RdfPort.validateShacl() must be implemented by adapter');
  },

  /**
   * Execute SPARQL query against RDF data
   * @param {string} query - SPARQL query
   * @param {RDFStore} data - RDF data to query
   * @returns {Promise<SelectResult|AskResult>} Query results
   */
  async runSparql(query, data) {
    throw new Error('RdfPort.runSparql() must be implemented by adapter');
  }
};

/**
 * Template Rendering Port
 * Handles template processing and rendering
 */
export const TemplatePort = {
  /**
   * Render a template with given context
   * @param {string} templateText - Template content
   * @param {Object} ctx - Template context/variables
   * @returns {Promise<Uint8Array>} Rendered template as bytes
   */
  async render(templateText, ctx) {
    throw new Error('TemplatePort.render() must be implemented by adapter');
  }
};

/**
 * Git Operations Port
 * Handles Git repository operations and anchoring
 */
export const GitPort = {
  /**
   * Get the current HEAD commit hash
   * @returns {Promise<string>} Current HEAD commit hash
   */
  async head() {
    throw new Error('GitPort.head() must be implemented by adapter');
  },

  /**
   * Anchor a note to the current Git state
   * @param {string} noteBase64 - Base64 encoded note content
   * @returns {Promise<{commit: string, noteBase64: string}>} Anchored note with commit info
   */
  async anchor(noteBase64) {
    throw new Error('GitPort.anchor() must be implemented by adapter');
  }
};

/**
 * Registry Operations Port
 * Handles package publishing and fetching from registries
 */
export const RegistryPort = {
  /**
   * Publish a package to the registry
   * @param {Object} manifest - Package manifest
   * @param {Uint8Array} blob - Package content blob
   * @returns {Promise<string>} Registry URI (kpack://...)
   */
  async publish(manifest, blob) {
    throw new Error('RegistryPort.publish() must be implemented by adapter');
  },

  /**
   * Fetch a package from the registry
   * @param {string} uri - Registry URI to fetch
   * @returns {Promise<Uint8Array>} Package content
   */
  async fetch(uri) {
    throw new Error('RegistryPort.fetch() must be implemented by adapter');
  }
};

/**
 * Digital Signing Port
 * Handles cryptographic signing and verification
 */
export const SigningPort = {
  /**
   * Sign bytes with private key
   * @param {Uint8Array} bytes - Content to sign
   * @returns {Promise<Uint8Array>} Digital signature
   */
  async sign(bytes) {
    throw new Error('SigningPort.sign() must be implemented by adapter');
  },

  /**
   * Verify signature against content
   * @param {Uint8Array} bytes - Original content
   * @param {Uint8Array} sig - Signature to verify
   * @returns {Promise<boolean>} True if signature is valid
   */
  async verify(bytes, sig) {
    throw new Error('SigningPort.verify() must be implemented by adapter');
  }
};

/**
 * Hashing Port
 * Provides cryptographic hashing functions
 */
export const HashPort = {
  /**
   * Generate BLAKE3 hash in hexadecimal format
   * @param {Uint8Array|Buffer|string} bytes - Content to hash
   * @returns {string} BLAKE3 hash in hexadecimal
   */
  b3hex(bytes) {
    throw new Error('HashPort.b3hex() must be implemented by adapter');
  }
};

/**
 * Canonicalization Port
 * Provides canonical formatting for consistent serialization
 */
export const CanonPort = {
  /**
   * Canonicalize JSON object (RFC8785-like stable formatting)
   * @param {Object} obj - JavaScript object to canonicalize
   * @returns {string} Canonical JSON string
   */
  json(obj) {
    throw new Error('CanonPort.json() must be implemented by adapter');
  },

  /**
   * Canonicalize Turtle RDF (stable formatting)
   * @param {string} ttl - Turtle RDF content
   * @returns {Promise<string>} Canonical Turtle string
   */
  async turtle(ttl) {
    throw new Error('CanonPort.turtle() must be implemented by adapter');
  }
};

/**
 * Port Interface Registry
 * Exports all port interfaces for easy importing
 */
export const Ports = {
  CasPort,
  UriResolverPort,
  RdfPort,
  TemplatePort,
  GitPort,
  RegistryPort,
  SigningPort,
  HashPort,
  CanonPort
};

/**
 * Port names for runtime inspection
 */
export const PORT_NAMES = [
  'CasPort',
  'UriResolverPort',
  'RdfPort',
  'TemplatePort',
  'GitPort',
  'RegistryPort',
  'SigningPort',
  'HashPort',
  'CanonPort'
];

/**
 * Validate that an adapter implements a port interface
 * @param {Object} adapter - Adapter to validate
 * @param {Object} portInterface - Port interface to validate against
 * @param {string} portName - Name of the port for error messages
 * @throws {Error} If adapter doesn't implement required methods
 */
export function validatePortAdapter(adapter, portInterface, portName) {
  const requiredMethods = Object.keys(portInterface);

  for (const method of requiredMethods) {
    if (typeof adapter[method] !== 'function') {
      throw new Error(`${portName} adapter must implement ${method}() method`);
    }
  }
}

/**
 * Create a validated port registry from adapters
 * @param {Object} adapters - Map of port names to adapter implementations
 * @returns {Object} Validated port registry
 */
export function createPortRegistry(adapters) {
  const registry = {};

  for (const portName of PORT_NAMES) {
    const adapter = adapters[portName];
    if (!adapter) {
      throw new Error(`Missing adapter for ${portName}`);
    }

    const portInterface = Ports[portName];
    validatePortAdapter(adapter, portInterface, portName);
    registry[portName] = adapter;
  }

  return registry;
}