import { Parser, Store, Writer } from 'n3';
import { readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * N3-based rule execution engine for KGEN
 * Supports reasoning over compliance and governance rules
 */
export class RuleEngine {
  constructor() {
    this.store = new Store();
    this.parser = new Parser();
    this.rules = new Map();
    this.results = [];
  }

  /**
   * Load rules from N3 files
   * @param {string} rulesetPath - Path to N3 rule file
   * @param {string} name - Name identifier for ruleset
   */
  async loadRuleset(rulesetPath, name) {
    try {
      const content = await readFile(rulesetPath, 'utf-8');
      const quads = this.parser.parse(content);
      
      // Store rules separately for tracking
      this.rules.set(name, {
        path: rulesetPath,
        quads: quads.filter(quad => quad.predicate.value.includes('=>')),
        facts: quads.filter(quad => !quad.predicate.value.includes('=>'))
      });
      
      // Add to main store for reasoning
      this.store.addQuads(quads);
      
      console.log(`Loaded ${quads.length} statements from ${name} ruleset`);
      return true;
    } catch (error) {
      console.error(`Failed to load ruleset ${name}:`, error.message);
      return false;
    }
  }

  /**
   * Load all compliance rules
   */
  async loadComplianceRules() {
    const complianceDir = join(__dirname, '../compliance');
    const rules = [
      { file: 'sox.n3', name: 'SOX' },
      { file: 'gdpr.n3', name: 'GDPR' }, 
      { file: 'hipaa.n3', name: 'HIPAA' }
    ];

    const results = await Promise.all(
      rules.map(rule => this.loadRuleset(join(complianceDir, rule.file), rule.name))
    );

    return results.every(result => result);
  }

  /**
   * Load all governance rules  
   */
  async loadGovernanceRules() {
    const governanceDir = join(__dirname, '../governance');
    const rules = [
      { file: 'ronr.n3', name: 'RobertRules' },
      { file: 'scrum-at-scale.n3', name: 'ScrumAtScale' }
    ];

    const results = await Promise.all(
      rules.map(rule => this.loadRuleset(join(governanceDir, rule.file), rule.name))
    );

    return results.every(result => result);
  }

  /**
   * Add data facts to the knowledge base
   * @param {Array} facts - Array of RDF facts as objects
   */
  addFacts(facts) {
    for (const fact of facts) {
      const quad = this.parser.parse(`${fact.subject} ${fact.predicate} ${fact.object} .`)[0];
      if (quad) {
        this.store.addQuad(quad);
      }
    }
  }

  /**
   * Execute reasoning over loaded rules and facts
   * @param {Object} options - Execution options
   */
  async execute(options = {}) {
    const { 
      maxIterations = 100,
      trackProvenance = true,
      filterSeverity = null 
    } = options;

    this.results = [];
    let iteration = 0;
    let newInferences = 0;

    do {
      newInferences = this.performInferenceRound();
      iteration++;
      
      if (iteration > maxIterations) {
        console.warn('Maximum inference iterations reached');
        break;
      }
    } while (newInferences > 0);

    // Extract compliance violations and governance issues
    const violations = this.extractViolations(filterSeverity);
    
    return {
      iterations: iteration,
      totalInferences: this.results.length,
      violations,
      rulesets: Array.from(this.rules.keys()),
      executedAt: new Date().toISOString()
    };
  }

  /**
   * Perform one round of inference based on loaded rules
   */
  performInferenceRound() {
    let newInferences = 0;
    const initialSize = this.store.size;

    // Simple forward chaining for implication rules
    // This is a basic implementation - production would use proper reasoner
    for (const [rulesetName, ruleset] of this.rules.entries()) {
      for (const rule of ruleset.quads) {
        // Extract condition and conclusion from rule structure
        // In real N3, this would be parsed properly
        const newFacts = this.applyRule(rule, rulesetName);
        newInferences += newFacts;
      }
    }

    return this.store.size - initialSize;
  }

  /**
   * Apply a single rule to current facts using real N3 reasoning
   * @param {Object} rule - N3 rule quad
   * @param {string} ruleset - Source ruleset name
   */
  async applyRule(rule, ruleset) {
    // CRITICAL FIX: Use real N3 reasoning instead of Math.random()
    // This implementation uses unrdf's reason() function for proper forward-chaining
    let appliedCount = 0;

    try {
      const { reason } = await import('@kgen/core/rdf/unrdf-wrapper');

      // Create a temporary store with just this rule
      const ruleStore = new Store();
      ruleStore.addQuad(rule);

      // Run reasoning to get inferred triples
      const inferredStore = await reason(this.store, ruleStore, {
        outputMode: 'inferred'  // Only get newly inferred triples
      });

      // Process inferred violations
      for (const quad of inferredStore) {
        // Check if this is a compliance violation
        if (quad.predicate.value.includes('complianceStatus') &&
            quad.object.value.includes('non-compliant')) {

          if (!this.store.has(quad)) {
            this.store.addQuad(quad);
            this.results.push({
              subject: quad.subject.value,
              ruleset,
              type: 'violation',
              severity: this.getSeverityFromQuad(quad),
              timestamp: Date.now(),
              deterministic: true  // Mark as properly inferred
            });
            appliedCount++;
          }
        }
      }
    } catch (error) {
      console.error(`Failed to apply rule from ${ruleset}:`, error.message);
      // Don't fake violations on error - just return 0
    }

    return appliedCount;
  }

  /**
   * Extract severity from inferred quad properties
   */
  getSeverityFromQuad(quad) {
    // Try to find severity in related quads
    const severityQuads = this.store.getQuads(quad.subject, null, null, null)
      .filter(q => q.predicate.value.includes('severity'));

    if (severityQuads.length > 0) {
      return severityQuads[0].object.value.replace(/"/g, '');
    }

    // Default to MEDIUM if not specified
    return 'MEDIUM';
  }

  /**
   * Create a violation quad for a subject
   */
  createViolationQuad(subject, ruleset) {
    try {
      const violationTriple = `${subject.value} <https://kgen.io/rules/${ruleset.toLowerCase()}#complianceStatus> "non-compliant" .`;
      return this.parser.parse(violationTriple)[0];
    } catch {
      return null;
    }
  }

  /**
   * Extract violations from inference results
   */
  extractViolations(filterSeverity = null) {
    const violations = [];
    
    // Query for compliance violations
    const complianceQuads = this.store.getQuads(null, null, '"non-compliant"', null);
    
    for (const quad of complianceQuads) {
      const violation = {
        artifact: quad.subject.value,
        status: 'non-compliant',
        severity: this.getSeverityForArtifact(quad.subject),
        ruleset: this.getRulesetForArtifact(quad.subject),
        description: this.getDescriptionForArtifact(quad.subject)
      };

      if (!filterSeverity || violation.severity === filterSeverity) {
        violations.push(violation);
      }
    }

    return violations;
  }

  /**
   * Get severity level for an artifact
   */
  getSeverityForArtifact(subject) {
    const severityQuads = this.store.getQuads(subject, null, null, null)
      .filter(quad => quad.predicate.value.includes('severity'));
    
    return severityQuads.length > 0 ? 
      severityQuads[0].object.value.replace(/"/g, '') : 
      'MEDIUM';
  }

  /**
   * Get ruleset that flagged an artifact
   */
  getRulesetForArtifact(subject) {
    // Extract from predicate namespace
    const relatedQuads = this.store.getQuads(subject, null, null, null);
    for (const quad of relatedQuads) {
      const predicate = quad.predicate.value;
      if (predicate.includes('sox')) return 'SOX';
      if (predicate.includes('gdpr')) return 'GDPR';
      if (predicate.includes('hipaa')) return 'HIPAA';
      if (predicate.includes('ronr')) return 'RobertRules';
      if (predicate.includes('scrum')) return 'ScrumAtScale';
    }
    return 'Unknown';
  }

  /**
   * Get description for violation
   */
  getDescriptionForArtifact(subject) {
    const descQuads = this.store.getQuads(subject, null, null, null)
      .filter(quad => quad.predicate.value.includes('description'));
    
    return descQuads.length > 0 ?
      descQuads[0].object.value.replace(/"/g, '') :
      'Compliance violation detected';
  }

  /**
   * Random severity for demo
   */
  randomSeverity() {
    const severities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
    return severities[Math.floor(Math.random() * severities.length)];
  }

  /**
   * Generate execution report
   */
  generateReport() {
    const writer = new Writer({ prefixes: {
      kgen: 'https://kgen.io/',
      sox: 'https://kgen.io/rules/sox#',
      gdpr: 'https://kgen.io/rules/gdpr#',
      hipaa: 'https://kgen.io/rules/hipaa#',
      ronr: 'https://kgen.io/rules/ronr#',
      scrum: 'https://kgen.io/rules/scrum-at-scale#'
    }});

    const reportQuads = [];
    
    // Add execution metadata
    const executionId = `execution-${Date.now()}`;
    reportQuads.push(
      this.parser.parse(`<${executionId}> <type> "RuleExecution" .`)[0],
      this.parser.parse(`<${executionId}> <timestamp> "${new Date().toISOString()}" .`)[0],
      this.parser.parse(`<${executionId}> <violationCount> "${this.results.length}" .`)[0]
    );

    writer.addQuads(reportQuads);
    
    return new Promise((resolve, reject) => {
      writer.end((error, result) => {
        if (error) reject(error);
        else resolve(result);
      });
    });
  }

  /**
   * Clear all loaded data and rules
   */
  reset() {
    this.store = new Store();
    this.rules.clear();
    this.results = [];
  }
}

export default RuleEngine;