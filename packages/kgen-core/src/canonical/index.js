/**
 * KGEN Canonical Layer - Deterministic Canonicalization System
 *
 * Provides byte-identical output through:
 * - URDNA2015 RDF canonicalization
 * - Stable JSON stringify with deterministic ordering
 * - Deterministic TAR creation with fixed metadata
 * - Timestamp/UID/GID/mode normalization
 *
 * @module canonical
 */

import { URDNA2015Canonicalizer } from './rdf-canonicalizer.js';
import { StableJSONStringify } from './json-canonicalizer.js';
import { DeterministicTarPacker } from './tar-canonicalizer.js';
import { MetadataNormalizer } from './metadata-normalizer.js';
import { CanonicalValidator } from './validator.js';

export { URDNA2015Canonicalizer } from './rdf-canonicalizer.js';
export { StableJSONStringify } from './json-canonicalizer.js';
export { DeterministicTarPacker } from './tar-canonicalizer.js';
export { MetadataNormalizer } from './metadata-normalizer.js';
export { CanonicalValidator } from './validator.js';

// Main canonical interface
export class CanonicalLayer {
  constructor(options = {}) {
    this.rdfCanonicalizer = new URDNA2015Canonicalizer(options.rdf);
    this.jsonCanonicalizer = new StableJSONStringify(options.json);
    this.tarPacker = new DeterministicTarPacker(options.tar);
    this.metadataNormalizer = new MetadataNormalizer(options.metadata);
    this.validator = new CanonicalValidator(options.validation);
  }

  /**
   * Canonicalize RDF data using URDNA2015
   * @param {string|Object} rdfData - RDF data to canonicalize
   * @param {string} format - Input format (turtle, n-triples, etc)
   * @returns {Promise<string>} Canonical N-Quads
   */
  async canonicalizeRDF(rdfData, format = 'turtle') {
    return this.rdfCanonicalizer.canonicalize(rdfData, format);
  }

  /**
   * Canonicalize JSON with stable ordering
   * @param {Object} jsonData - JSON data to canonicalize
   * @returns {string} Canonical JSON string
   */
  canonicalizeJSON(jsonData) {
    return this.jsonCanonicalizer.stringify(jsonData);
  }

  /**
   * Create deterministic TAR archive
   * @param {Array} files - Files to pack [{path, content, stats}]
   * @returns {Promise<Buffer>} Deterministic TAR buffer
   */
  async createDeterministicTar(files) {
    return this.tarPacker.pack(files);
  }

  /**
   * Normalize file metadata for deterministic output
   * @param {Object} metadata - File metadata to normalize
   * @returns {Object} Normalized metadata
   */
  normalizeMetadata(metadata) {
    return this.metadataNormalizer.normalize(metadata);
  }

  /**
   * Validate byte-identical output
   * @param {Buffer|string} output1 - First output
   * @param {Buffer|string} output2 - Second output
   * @returns {boolean} True if byte-identical
   */
  validateByteIdentical(output1, output2) {
    return this.validator.compareByteIdentical(output1, output2);
  }

  /**
   * Create canonical bundle with all formats
   * @param {Object} data - Data to canonicalize {rdf, json, files}
   * @returns {Promise<Object>} Canonical bundle
   */
  async createCanonicalBundle(data) {
    const bundle = {
      timestamp: this.metadataNormalizer.getCanonicalTimestamp(),
      checksums: {}
    };

    if (data.rdf) {
      bundle.rdf = await this.canonicalizeRDF(data.rdf, data.rdfFormat);
      bundle.checksums.rdf = this.validator.calculateChecksum(bundle.rdf);
    }

    if (data.json) {
      bundle.json = this.canonicalizeJSON(data.json);
      bundle.checksums.json = this.validator.calculateChecksum(bundle.json);
    }

    if (data.files) {
      bundle.tar = await this.createDeterministicTar(data.files);
      bundle.checksums.tar = this.validator.calculateChecksum(bundle.tar);
    }

    // Create final canonical representation
    bundle.canonical = this.canonicalizeJSON(bundle);
    bundle.checksums.bundle = this.validator.calculateChecksum(bundle.canonical);

    return bundle;
  }
}