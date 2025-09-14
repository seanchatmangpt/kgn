/**
 * KGEN Hexagonal Architecture - Port Interface Definitions
 *
 * These interfaces define the contracts between the functional core
 * and the imperative shell. All adapters must implement these ports.
 *
 * Design Principles:
 * - All methods return {data, meta, proof} structure
 * - All operations are deterministic and side-effect free
 * - Proof chain enables end-to-end verification
 * - Adapters are thin wrappers over libraries
 */

// =============================================================================
// CORE DATA STRUCTURES
// =============================================================================

/**
 * Standard result structure for all port operations
 * @template T - The data type being returned
 */
export const PortResult = {
  /** @type {T} The actual result data */
  data: null,
  /** @type {object} Operation metadata */
  meta: {},
  /** @type {object} Cryptographic proof of operation integrity */
  proof: {}
}

/**
 * Knowledge Graph representation
 */
export const KnowledgeGraph = {
  /** @type {Array} RDF triples in N3 format */
  triples: [],
  /** @type {object} Graph metadata (prefixes, base URI, etc.) */
  metadata: {},
  /** @type {object} Provenance information */
  provenance: {}
}

/**
 * Template representation
 */
export const Template = {
  /** @type {string} Template source code */
  source: '',
  /** @type {object} Template variables and types */
  variables: {},
  /** @type {object} Template inheritance chain */
  inheritance: {},
  /** @type {object} Template attestation */
  attestation: {}
}

/**
 * Generated Artifact
 */
export const Artifact = {
  /** @type {Buffer|string} Generated content */
  content: null,
  /** @type {string} Content format (text, binary, etc.) */
  format: '',
  /** @type {object} Artifact metadata */
  metadata: {},
  /** @type {object} Generation provenance */
  provenance: {}
}

// =============================================================================
// PORT INTERFACES
// =============================================================================

/**
 * RdfPort - RDF Graph Operations
 *
 * Handles all RDF graph loading, querying, and manipulation.
 * Must be deterministic and produce identical outputs.
 */
export const RdfPort = {
  /**
   * Load RDF graph from various sources
   * @param {string|Buffer|Stream} source - RDF data source
   * @param {object} options - Loading options
   * @returns {Promise<{data: KnowledgeGraph, meta: object, proof: object}>}
   */
  async loadGraph(source, options = {}) {
    throw new Error('RdfPort.loadGraph must be implemented by adapter')
  },

  /**
   * Normalize graph to canonical form
   * @param {KnowledgeGraph} graph - Input graph
   * @param {object} options - Normalization options
   * @returns {{data: KnowledgeGraph, meta: object, proof: object}}
   */
  normalizeGraph(graph, options = {}) {
    throw new Error('RdfPort.normalizeGraph must be implemented by adapter')
  },

  /**
   * Execute SPARQL query against graph
   * @param {KnowledgeGraph} graph - Target graph
   * @param {string} sparql - SPARQL query string
   * @param {object} options - Query options
   * @returns {{data: Array, meta: object, proof: object}}
   */
  executeQuery(graph, sparql, options = {}) {
    throw new Error('RdfPort.executeQuery must be implemented by adapter')
  },

  /**
   * Serialize graph to specified format
   * @param {KnowledgeGraph} graph - Graph to serialize
   * @param {string} format - Output format (turtle, n3, json-ld, etc.)
   * @param {object} options - Serialization options
   * @returns {{data: string, meta: object, proof: object}}
   */
  serialize(graph, format, options = {}) {
    throw new Error('RdfPort.serialize must be implemented by adapter')
  },

  /**
   * Compute graph hash for integrity checking
   * @param {KnowledgeGraph} graph - Graph to hash
   * @returns {{data: string, meta: object, proof: object}}
   */
  computeHash(graph) {
    throw new Error('RdfPort.computeHash must be implemented by adapter')
  }
}

/**
 * ShaclPort - SHACL Validation
 *
 * Provides SHACL shape validation and constraint checking.
 */
export const ShaclPort = {
  /**
   * Load SHACL shapes from source
   * @param {string|Buffer} source - SHACL shapes source
   * @param {object} options - Loading options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async loadShapes(source, options = {}) {
    throw new Error('ShaclPort.loadShapes must be implemented by adapter')
  },

  /**
   * Validate graph against SHACL shapes
   * @param {KnowledgeGraph} graph - Graph to validate
   * @param {object} shapes - SHACL shapes
   * @param {object} options - Validation options
   * @returns {{data: object, meta: object, proof: object}}
   */
  validateShapes(graph, shapes, options = {}) {
    throw new Error('ShaclPort.validateShapes must be implemented by adapter')
  },

  /**
   * Check specific constraints
   * @param {KnowledgeGraph} graph - Graph to check
   * @param {Array} rules - Constraint rules
   * @param {object} options - Checking options
   * @returns {{data: Array, meta: object, proof: object}}
   */
  checkConstraints(graph, rules, options = {}) {
    throw new Error('ShaclPort.checkConstraints must be implemented by adapter')
  },

  /**
   * Generate validation report
   * @param {object} validationResult - Result from validateShapes
   * @param {object} options - Report options
   * @returns {{data: object, meta: object, proof: object}}
   */
  generateReport(validationResult, options = {}) {
    throw new Error('ShaclPort.generateReport must be implemented by adapter')
  }
}

/**
 * SparqlPort - SPARQL Query Engine
 *
 * Dedicated SPARQL query execution with optimization.
 */
export const SparqlPort = {
  /**
   * Execute SELECT query
   * @param {string} query - SPARQL SELECT query
   * @param {KnowledgeGraph} graph - Target graph
   * @param {object} options - Query options
   * @returns {{data: Array, meta: object, proof: object}}
   */
  executeSelect(query, graph, options = {}) {
    throw new Error('SparqlPort.executeSelect must be implemented by adapter')
  },

  /**
   * Execute CONSTRUCT query
   * @param {string} query - SPARQL CONSTRUCT query
   * @param {KnowledgeGraph} graph - Target graph
   * @param {object} options - Query options
   * @returns {{data: KnowledgeGraph, meta: object, proof: object}}
   */
  executeConstruct(query, graph, options = {}) {
    throw new Error('SparqlPort.executeConstruct must be implemented by adapter')
  },

  /**
   * Execute ASK query
   * @param {string} query - SPARQL ASK query
   * @param {KnowledgeGraph} graph - Target graph
   * @param {object} options - Query options
   * @returns {{data: boolean, meta: object, proof: object}}
   */
  executeAsk(query, graph, options = {}) {
    throw new Error('SparqlPort.executeAsk must be implemented by adapter')
  },

  /**
   * Validate SPARQL query syntax
   * @param {string} query - SPARQL query to validate
   * @param {object} options - Validation options
   * @returns {{data: object, meta: object, proof: object}}
   */
  validateQuery(query, options = {}) {
    throw new Error('SparqlPort.validateQuery must be implemented by adapter')
  },

  /**
   * Optimize query for better performance
   * @param {string} query - SPARQL query to optimize
   * @param {object} options - Optimization options
   * @returns {{data: string, meta: object, proof: object}}
   */
  optimizeQuery(query, options = {}) {
    throw new Error('SparqlPort.optimizeQuery must be implemented by adapter')
  }
}

/**
 * CasPort - Content Addressed Storage
 *
 * Provides high-performance content-addressed storage with garbage collection.
 */
export const CasPort = {
  /**
   * Store content and return address
   * @param {Buffer|string} content - Content to store
   * @param {object} metadata - Content metadata
   * @param {object} options - Storage options
   * @returns {Promise<{data: string, meta: object, proof: object}>}
   */
  async store(content, metadata = {}, options = {}) {
    throw new Error('CasPort.store must be implemented by adapter')
  },

  /**
   * Retrieve content by address
   * @param {string} address - Content address (hash)
   * @param {object} options - Retrieval options
   * @returns {Promise<{data: Buffer|string, meta: object, proof: object}>}
   */
  async retrieve(address, options = {}) {
    throw new Error('CasPort.retrieve must be implemented by adapter')
  },

  /**
   * Check if content exists
   * @param {string} address - Content address to check
   * @param {object} options - Check options
   * @returns {Promise<{data: boolean, meta: object, proof: object}>}
   */
  async exists(address, options = {}) {
    throw new Error('CasPort.exists must be implemented by adapter')
  },

  /**
   * Run garbage collection
   * @param {object} policy - GC policy (age, size, refs)
   * @param {object} options - GC options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async collectGarbage(policy, options = {}) {
    throw new Error('CasPort.collectGarbage must be implemented by adapter')
  },

  /**
   * Get cache statistics
   * @param {object} options - Stats options
   * @returns {{data: object, meta: object, proof: object}}
   */
  getCacheStats(options = {}) {
    throw new Error('CasPort.getCacheStats must be implemented by adapter')
  },

  /**
   * Compute content hash (without storing)
   * @param {Buffer|string} content - Content to hash
   * @param {object} options - Hashing options
   * @returns {{data: string, meta: object, proof: object}}
   */
  computeHash(content, options = {}) {
    throw new Error('CasPort.computeHash must be implemented by adapter')
  }
}

/**
 * GitPort - Git Operations
 *
 * Provides Git repository operations for source control integration.
 */
export const GitPort = {
  /**
   * Clone repository
   * @param {string} url - Repository URL
   * @param {object} options - Clone options (depth, branch, etc.)
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async clone(url, options = {}) {
    throw new Error('GitPort.clone must be implemented by adapter')
  },

  /**
   * Read file from repository
   * @param {object} repo - Repository object
   * @param {string} path - File path
   * @param {string} ref - Git reference (commit, branch, tag)
   * @returns {Promise<{data: Buffer|string, meta: object, proof: object}>}
   */
  async readFile(repo, path, ref = 'HEAD') {
    throw new Error('GitPort.readFile must be implemented by adapter')
  },

  /**
   * Write file to repository
   * @param {object} repo - Repository object
   * @param {string} path - File path
   * @param {Buffer|string} content - File content
   * @param {object} options - Write options
   * @returns {Promise<{data: string, meta: object, proof: object}>}
   */
  async writeFile(repo, path, content, options = {}) {
    throw new Error('GitPort.writeFile must be implemented by adapter')
  },

  /**
   * Commit changes
   * @param {object} repo - Repository object
   * @param {Array} changes - File changes
   * @param {string} message - Commit message
   * @param {object} options - Commit options
   * @returns {Promise<{data: string, meta: object, proof: object}>}
   */
  async commit(repo, changes, message, options = {}) {
    throw new Error('GitPort.commit must be implemented by adapter')
  },

  /**
   * Get commit information
   * @param {object} repo - Repository object
   * @param {string} ref - Git reference
   * @param {object} options - Info options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async getCommitInfo(repo, ref = 'HEAD', options = {}) {
    throw new Error('GitPort.getCommitInfo must be implemented by adapter')
  },

  /**
   * List files in repository
   * @param {object} repo - Repository object
   * @param {string} path - Directory path
   * @param {string} ref - Git reference
   * @returns {Promise<{data: Array, meta: object, proof: object}>}
   */
  async listFiles(repo, path = '.', ref = 'HEAD') {
    throw new Error('GitPort.listFiles must be implemented by adapter')
  }
}

/**
 * PackPort - Package Management
 *
 * Handles package creation, bundling, and integrity verification.
 */
export const PackPort = {
  /**
   * Create package from manifest and files
   * @param {object} manifest - Package manifest
   * @param {Map} files - File map (path → content)
   * @param {object} options - Package options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async createPackage(manifest, files, options = {}) {
    throw new Error('PackPort.createPackage must be implemented by adapter')
  },

  /**
   * Bundle artifacts into package
   * @param {Array} artifacts - Artifacts to bundle
   * @param {object} bundleOptions - Bundle configuration
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async bundle(artifacts, bundleOptions) {
    throw new Error('PackPort.bundle must be implemented by adapter')
  },

  /**
   * Extract package contents
   * @param {object} package - Package to extract
   * @param {object} options - Extraction options
   * @returns {Promise<{data: Map, meta: object, proof: object}>}
   */
  async extract(package, options = {}) {
    throw new Error('PackPort.extract must be implemented by adapter')
  },

  /**
   * Verify package integrity
   * @param {object} package - Package to verify
   * @param {object} options - Verification options
   * @returns {{data: object, meta: object, proof: object}}
   */
  verifyIntegrity(package, options = {}) {
    throw new Error('PackPort.verifyIntegrity must be implemented by adapter')
  },

  /**
   * Generate package manifest
   * @param {Map} files - Files to include
   * @param {object} metadata - Package metadata
   * @returns {{data: object, meta: object, proof: object}}
   */
  generateManifest(files, metadata) {
    throw new Error('PackPort.generateManifest must be implemented by adapter')
  },

  /**
   * Compute package hash
   * @param {object} package - Package to hash
   * @param {object} options - Hashing options
   * @returns {{data: string, meta: object, proof: object}}
   */
  computePackageHash(package, options = {}) {
    throw new Error('PackPort.computePackageHash must be implemented by adapter')
  }
}

/**
 * SigningPort - Cryptographic Attestation
 *
 * Provides digital signatures and attestation for artifacts.
 */
export const SigningPort = {
  /**
   * Sign artifact with private key
   * @param {Artifact} artifact - Artifact to sign
   * @param {object} privateKey - Private signing key
   * @param {object} options - Signing options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async signArtifact(artifact, privateKey, options = {}) {
    throw new Error('SigningPort.signArtifact must be implemented by adapter')
  },

  /**
   * Verify artifact signature
   * @param {Artifact} artifact - Signed artifact
   * @param {object} signature - Digital signature
   * @param {object} publicKey - Public verification key
   * @param {object} options - Verification options
   * @returns {{data: boolean, meta: object, proof: object}}
   */
  verifySignature(artifact, signature, publicKey, options = {}) {
    throw new Error('SigningPort.verifySignature must be implemented by adapter')
  },

  /**
   * Create attestation for artifact
   * @param {Artifact} artifact - Artifact to attest
   * @param {object} claims - Attestation claims
   * @param {object} options - Attestation options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async createAttestation(artifact, claims, options = {}) {
    throw new Error('SigningPort.createAttestation must be implemented by adapter')
  },

  /**
   * Verify attestation
   * @param {object} attestation - Attestation to verify
   * @param {object} options - Verification options
   * @returns {{data: object, meta: object, proof: object}}
   */
  verifyAttestation(attestation, options = {}) {
    throw new Error('SigningPort.verifyAttestation must be implemented by adapter')
  },

  /**
   * Generate key pair for signing
   * @param {object} options - Key generation options
   * @returns {Promise<{data: object, meta: object, proof: object}>}
   */
  async generateKeyPair(options = {}) {
    throw new Error('SigningPort.generateKeyPair must be implemented by adapter')
  },

  /**
   * Create proof chain for multi-step process
   * @param {Array} steps - Process steps with proofs
   * @param {object} options - Chain options
   * @returns {{data: object, meta: object, proof: object}}
   */
  createProofChain(steps, options = {}) {
    throw new Error('SigningPort.createProofChain must be implemented by adapter')
  }
}

// =============================================================================
// PORT REGISTRY
// =============================================================================

/**
 * Central registry for all ports
 * Used by dependency injection system
 */
export const PortRegistry = {
  RdfPort,
  ShaclPort,
  SparqlPort,
  CasPort,
  GitPort,
  PackPort,
  SigningPort
}

/**
 * Port configuration schema
 */
export const PortConfig = {
  /** @type {string} Adapter implementation to use */
  adapter: '',
  /** @type {object} Adapter-specific configuration */
  config: {},
  /** @type {boolean} Enable caching for this port */
  enableCaching: true,
  /** @type {object} Caching configuration */
  cacheConfig: {},
  /** @type {boolean} Enable metrics collection */
  enableMetrics: true
}

/**
 * Validates port implementation against interface
 * @param {object} implementation - Port implementation to validate
 * @param {object} portInterface - Expected port interface
 * @returns {{valid: boolean, errors: Array}}
 */
export function validatePortImplementation(implementation, portInterface) {
  const errors = []

  for (const [methodName, method] of Object.entries(portInterface)) {
    if (typeof method === 'function') {
      if (!implementation[methodName]) {
        errors.push(`Missing method: ${methodName}`)
      } else if (typeof implementation[methodName] !== 'function') {
        errors.push(`${methodName} is not a function`)
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Creates mock implementation for testing
 * @param {object} portInterface - Port interface to mock
 * @returns {object} Mock implementation
 */
export function createPortMock(portInterface) {
  const mock = {}

  for (const [methodName, method] of Object.entries(portInterface)) {
    if (typeof method === 'function') {
      mock[methodName] = async (...args) => ({
        data: null,
        meta: { mocked: true, method: methodName, args },
        proof: { mock: true, timestamp: Date.now() }
      })
    }
  }

  return mock
}