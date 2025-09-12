/**
 * Type definitions for @kgen/rules package
 */

import { Quad } from 'n3';

// Core interfaces
export interface RuleFact {
  subject: string;
  predicate: string;
  object: string;
}

export interface RuleSet {
  name: string;
  path: string;
  quads: Quad[];
  ruleCount: number;
  factCount: number;
  loadedAt: string;
}

export interface ExecutionOptions {
  maxIterations?: number;
  trackProvenance?: boolean;
  filterSeverity?: SeverityLevel | null;
}

export interface ExecutionResult {
  iterations: number;
  totalInferences: number;
  violations: ComplianceViolation[];
  rulesets: string[];
  executedAt: string;
}

export interface ComplianceViolation {
  artifact: string;
  status: 'non-compliant' | 'compliant';
  severity: SeverityLevel;
  ruleset: string;
  description: string;
}

// Rule Engine
export interface IRuleEngine {
  loadRuleset(rulesetPath: string, name: string): Promise<boolean>;
  loadComplianceRules(): Promise<boolean>;
  loadGovernanceRules(): Promise<boolean>;
  addFacts(facts: RuleFact[]): void;
  execute(options?: ExecutionOptions): Promise<ExecutionResult>;
  generateReport(): Promise<string>;
  reset(): void;
}

export declare class RuleEngine implements IRuleEngine {
  constructor();
  loadRuleset(rulesetPath: string, name: string): Promise<boolean>;
  loadComplianceRules(): Promise<boolean>;
  loadGovernanceRules(): Promise<boolean>;
  addFacts(facts: RuleFact[]): void;
  execute(options?: ExecutionOptions): Promise<ExecutionResult>;
  generateReport(): Promise<string>;
  reset(): void;
}

// Rule Validator
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  errorCount: number;
  warningCount: number;
  validatedAt: string;
}

export interface ValidationReport {
  summary: {
    totalFiles: number;
    validFiles: number;
    filesWithErrors: number;
    filesWithWarnings: number;
    totalErrors: number;
    totalWarnings: number;
  };
  details: Record<string, ValidationResult>;
  recommendations: string[];
}

export declare class RuleValidator {
  constructor();
  validateRuleFile(filePath: string): Promise<ValidationResult>;
  validateDirectory(dirPath: string, pattern?: string): Promise<{
    files: number;
    validFiles: number;
    totalErrors: number;
    totalWarnings: number;
    results: Record<string, ValidationResult>;
  }>;
  generateReport(validationResults: any): ValidationReport;
}

// Conflict Detector
export interface RuleConflict {
  type: 'contradiction' | 'overlap' | 'circular_dependency' | 'severity_conflict';
  severity: SeverityLevel;
  description: string;
  details: Record<string, any>;
}

export interface ConflictDetectionResult {
  conflictCount: number;
  conflicts: RuleConflict[];
  severity: SeverityLevel;
  recommendations: string[];
}

export declare class ConflictDetector {
  constructor();
  addRules(quads: Quad[], source: string): void;
  detectConflicts(options?: {
    checkContradictions?: boolean;
    checkOverlaps?: boolean;
    checkCircularDeps?: boolean;
    checkSeverityConflicts?: boolean;
  }): ConflictDetectionResult;
  reset(): void;
}

// Constants and Enums
export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type ComplianceStandard = 'sox' | 'gdpr' | 'hipaa';

export type GovernanceFramework = 'ronr' | 'scrum-at-scale';

export type RuleCategory = 'compliance' | 'governance';

export const RULE_CATEGORIES: {
  COMPLIANCE: 'compliance';
  GOVERNANCE: 'governance';
};

export const COMPLIANCE_STANDARDS: {
  SOX: 'sox';
  GDPR: 'gdpr';
  HIPAA: 'hipaa';
};

export const GOVERNANCE_FRAMEWORKS: {
  ROBERTS_RULES: 'ronr';
  SCRUM_AT_SCALE: 'scrum-at-scale';
};

export const SEVERITY_LEVELS: {
  LOW: 'LOW';
  MEDIUM: 'MEDIUM';
  HIGH: 'HIGH';
  CRITICAL: 'CRITICAL';
};

// Factory Functions
export interface RuleEngineOptions {
  loadCompliance?: boolean;
  loadGovernance?: boolean;
  autoValidate?: boolean;
}

export function createRuleEngine(options?: RuleEngineOptions): Promise<RuleEngine>;

// Utility Functions
export function runComplianceCheck(
  artifacts: Array<{ id: string; type: string }>,
  standards?: ComplianceStandard[]
): Promise<ExecutionResult>;

export function runGovernanceCheck(
  processes: Array<{ id: string; type: string }>,
  frameworks?: GovernanceFramework[]
): Promise<ExecutionResult>;

// Rule Loaders
export function loadComplianceRules(standards?: ComplianceStandard[]): Promise<Map<string, RuleSet>>;

export function loadGovernanceRules(frameworks?: GovernanceFramework[]): Promise<Map<string, RuleSet>>;

export function loadCustomRules(directory: string, pattern?: string): Promise<Map<string, RuleSet>>;

// Rule Metadata
export interface RuleMetadata {
  path: string;
  name: string;
  description: string | null;
  version: string | null;
  prefixes: string[];
  estimatedRules: number;
  lastModified: string | null;
}

export function getRuleMetadata(filePath: string): Promise<RuleMetadata | null>;

// Default Export
declare const _default: {
  RuleEngine: typeof RuleEngine;
  RuleValidator: typeof RuleValidator;
  ConflictDetector: typeof ConflictDetector;
  createRuleEngine: typeof createRuleEngine;
  runComplianceCheck: typeof runComplianceCheck;
  runGovernanceCheck: typeof runGovernanceCheck;
  RULE_CATEGORIES: typeof RULE_CATEGORIES;
  COMPLIANCE_STANDARDS: typeof COMPLIANCE_STANDARDS;
  GOVERNANCE_FRAMEWORKS: typeof GOVERNANCE_FRAMEWORKS;
  SEVERITY_LEVELS: typeof SEVERITY_LEVELS;
};

export default _default;