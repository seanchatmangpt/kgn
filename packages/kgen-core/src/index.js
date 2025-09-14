/**
 * KGEN Core Module - Main Entry Point
 *
 * This module provides the core functionality for KGEN including:
 * - Dependency Injection System
 * - Content-Addressed Storage (CAS)
 * - RDF graph operations
 * - Canonical layer for deterministic output
 * - Caching and performance optimization
 */

// Main factory function - Primary entry point
export { makeKgen, makeKgenForTesting } from './di/factory.js';

// Export DI system
export * from './di/index.js';

// Export CAS functionality
export * from './cas/index.js';

// Export RDF functionality
export * from './rdf/graph-operations.js';

// Export canonical layer functionality
export { CanonicalLayer } from './canonical/index.js';
export { URDNA2015Canonicalizer } from './canonical/rdf-canonicalizer.js';
export { StableJSONStringify } from './canonical/json-canonicalizer.js';
export { DeterministicTarPacker } from './canonical/tar-canonicalizer.js';
export { MetadataNormalizer } from './canonical/metadata-normalizer.js';
export { CanonicalValidator } from './canonical/validator.js';

// Export ports functionality
export * from './ports/index.js';

// Default export for convenience
export { default as CASManager } from './cas/manager.js';
export { default as GraphOperations } from './rdf/graph-operations.js';

// Version info
export const VERSION = '1.0.0';
export const NAME = '@kgen/core';