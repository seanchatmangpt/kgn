/**
 * KGEN SHACL Validation Module
 * 
 * Exports the main SHACL validation components for use throughout KGEN.
 * This module provides fast, deterministic SHACL validation with dependency fixes.
 */

export { 
  SHACLValidationEngine, 
  SHACLValidationCodes,
  type SHACLValidationOptions,
  type SHACLValidationReport,
  type SHACLViolation,
  type PerformanceMetrics
} from './validation-engine.js';

export {
  SHACLValidator,
  SHACL,
  type SHACLValidatorConfig,
  type Shape,
  type ConstraintConfig,
  type ConstraintHandler,
  type ValidationContext,
  type ValidationResult,
  type ValidationReport,
  type ValidatorMetrics
} from './validator.js';

// Default export is the main validation engine
export { SHACLValidationEngine as default } from './validation-engine.js';