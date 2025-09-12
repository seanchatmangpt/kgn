// Main exports for @kgen/rules package
export { RuleEngine } from './engine/index.js';
export { RuleValidator } from './engine/validator.js';
export { ConflictDetector } from './engine/conflict-detector.js';

// Convenience exports for rule categories
export { loadComplianceRules, loadGovernanceRules } from './loader.js';
export { ComplianceReporter } from './reporting/compliance.js';
export { GovernanceReporter } from './reporting/governance.js';

// Rule constants and utilities
export const RULE_CATEGORIES = {
  COMPLIANCE: 'compliance',
  GOVERNANCE: 'governance'
};

export const COMPLIANCE_STANDARDS = {
  SOX: 'sox',
  GDPR: 'gdpr', 
  HIPAA: 'hipaa'
};

export const GOVERNANCE_FRAMEWORKS = {
  ROBERTS_RULES: 'ronr',
  SCRUM_AT_SCALE: 'scrum-at-scale'
};

export const SEVERITY_LEVELS = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM', 
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL'
};

/**
 * Factory function to create a configured rule engine
 * @param {Object} options - Configuration options
 */
export async function createRuleEngine(options = {}) {
  const {
    loadCompliance = true,
    loadGovernance = true,
    autoValidate = true
  } = options;

  const engine = new RuleEngine();
  
  if (loadCompliance) {
    await engine.loadComplianceRules();
  }
  
  if (loadGovernance) {
    await engine.loadGovernanceRules();
  }

  if (autoValidate) {
    // Run basic validation on loaded rules
    const validator = new RuleValidator();
    // Validation would be implemented based on loaded rulesets
  }

  return engine;
}

/**
 * Utility function to run compliance check
 * @param {Array} artifacts - Artifacts to check
 * @param {Array} standards - Standards to apply ['sox', 'gdpr', 'hipaa']
 */
export async function runComplianceCheck(artifacts, standards = ['sox', 'gdpr', 'hipaa']) {
  const engine = await createRuleEngine({
    loadCompliance: true,
    loadGovernance: false
  });

  // Convert artifacts to RDF facts
  const facts = artifacts.map(artifact => ({
    subject: `<${artifact.id}>`,
    predicate: 'kgen:type',
    object: `"${artifact.type}"`
  }));

  engine.addFacts(facts);
  
  const results = await engine.execute({
    filterSeverity: null,
    maxIterations: 50
  });

  return results;
}

/**
 * Utility function to run governance check  
 * @param {Array} processes - Processes to check
 * @param {Array} frameworks - Frameworks to apply ['ronr', 'scrum-at-scale']
 */
export async function runGovernanceCheck(processes, frameworks = ['ronr', 'scrum-at-scale']) {
  const engine = await createRuleEngine({
    loadCompliance: false,
    loadGovernance: true
  });

  const facts = processes.map(process => ({
    subject: `<${process.id}>`,
    predicate: 'kgen:processType', 
    object: `"${process.type}"`
  }));

  engine.addFacts(facts);
  
  const results = await engine.execute({
    filterSeverity: null,
    maxIterations: 50
  });

  return results;
}

export default {
  RuleEngine,
  RuleValidator,
  ConflictDetector,
  createRuleEngine,
  runComplianceCheck,
  runGovernanceCheck,
  RULE_CATEGORIES,
  COMPLIANCE_STANDARDS,
  GOVERNANCE_FRAMEWORKS,
  SEVERITY_LEVELS
};