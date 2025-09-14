/**
 * KGEN SHACL Validation Module
 *
 * Exports the strict SHACL validation system with:
 * - Closed shape validation
 * - Cardinality constraints
 * - Template-shape co-location
 * - Build-time drift detection
 * - Performance-optimized validation (80/20 approach)
 */

import { join } from 'path';

// Core validator
export {
  StrictSHACLValidator,
  SHACLValidationError,
  createStrictValidator,
  validateStrictSHACL
} from './strict-validator.js';

// Template-shape co-location system
export {
  TemplateShapeColocator,
  CoLocationError,
  createTemplateShapeColocator,
  validateTemplateShapes
} from './template-shape-colocator.js';

// Drift detection system
export {
  DriftDetector,
  DriftDetectionError,
  createDriftDetector,
  checkDriftForCI
} from './drift-detector.js';

// Convenience factory for complete SHACL system
export function createSHACLSystem(options = {}) {
  return {
    validator: createStrictValidator(),
    colocator: createTemplateShapeColocator(options),
    driftDetector: createDriftDetector(options)
  };
}

// Quick validation utilities
export async function validateProject(projectDir, options = {}) {
  const system = createSHACLSystem(options);

  // Validate template-shape pairs
  const templatesDir = join(projectDir, 'packages', 'kgen-templates', 'templates');
  const dataDir = join(projectDir, 'tests', 'test-data');

  const templateValidation = await system.colocator.validateAllPairs(templatesDir, dataDir);

  // Detect drift
  const driftReport = await system.driftDetector.detectProjectDrift(projectDir);

  return {
    templateValidation,
    driftReport,
    overall: {
      conforms: templateValidation.conforms && !driftReport.critical,
      issues: templateValidation.summary.invalid + templateValidation.summary.errors,
      driftScore: driftReport.driftScore
    }
  };
}

// Export version info
export const SHACL_VERSION = '1.0.0';
export const SUPPORTED_FEATURES = [
  'closed-shapes',
  'cardinality-constraints',
  'datatype-validation',
  'template-colocaction',
  'drift-detection',
  'build-integration'
];