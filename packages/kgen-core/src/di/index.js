/**
 * KGEN Dependency Injection Module
 *
 * Exports the complete DI system for KGEN:
 * - makeKgen factory function
 * - Test helpers
 * - DI container
 * - Port abstractions
 */

// Main factory function
export { makeKgen, makeKgenForTesting } from './factory.js';

// DI container
export { DIContainer, Lifecycle, defaultContainer } from './container.js';

// Port abstractions
export {
  FileSystemPort,
  RDFStorePort,
  SHACLValidatorPort,
  TemplateEnginePort,
  CachePort,
  LoggerPort,
  ClockPort,
  RNGPort,
  HTTPClientPort,
  createDefaultPorts,
  PortInterfaces,
  validatePortInterface
} from './ports.js';

// Real adapters
export {
  FileSystemAdapter,
  RDFStoreAdapter,
  SHACLValidatorAdapter,
  TemplateEngineAdapter,
  MemoryCacheAdapter,
  ConsoleLoggerAdapter,
  SystemClockAdapter,
  CryptoRNGAdapter,
  FetchHTTPClientAdapter,
  createProductionAdapters
} from './adapters.js';

// Version and metadata
export const DI_VERSION = '1.0.0';
export const DI_NAME = '@kgen/core/di';