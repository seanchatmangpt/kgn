/**
 * KGEN Core Module - Main Entry Point
 * 
 * This module provides the core functionality for KGEN including:
 * - Content-Addressed Storage (CAS)
 * - RDF graph operations
 * - Caching and performance optimization
 */

// Export CAS functionality
export * from './cas/index.js';

// Export RDF functionality
export * from './rdf/graph-operations.js';

// Default export for convenience
export { default as CASManager } from './cas/manager.js';
export { default as GraphOperations } from './rdf/graph-operations.js';

// Version info
export const VERSION = '1.0.0';
export const NAME = '@kgen/kgen-core';