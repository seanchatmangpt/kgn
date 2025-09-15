/**
 * KGEN Engine Module - Main Export
 *
 * Exports both the advanced createEngine from engine.mjs and a simplified
 * createSimpleEngine for CLI usage that wraps the DI factory.
 */

export { createEngine } from './engine.mjs';

// Re-export the factory for CLI compatibility
import { makeKgen } from '../di/factory.js';
import { createProductionAdapters } from '../di/adapters.js';

/**
 * Create simplified KGEN engine for CLI usage
 * @param {Object} ports - Port implementations (optional)
 * @param {Object} ctx - Context with seed, timezone, toolchain info
 * @returns {Object} KGEN engine instance compatible with CLI
 */
export function createSimpleEngine(ports = {}, ctx = {}) {
  // Use the existing makeKgen factory with some defaults
  const productionAdapters = createProductionAdapters();
  const finalPorts = { ...productionAdapters, ...ports };

  const config = {
    ports: finalPorts,
    clock: finalPorts.clock,
    rng: finalPorts.rng,
    cache: {
      maxSize: 1000,
      enableCaching: true
    },
    logging: {
      level: 'info'
    },
    ...ctx
  };

  const kgen = makeKgen(config);

  // Add some CLI-friendly aliases
  kgen.createEngine = () => kgen; // Self-reference for compatibility
  kgen.context = ctx;

  return kgen;
}