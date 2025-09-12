import { Parser } from 'n3';
import { readFile } from 'fs/promises';

/**
 * Rule validation and testing framework
 * Validates N3 syntax and rule logic consistency
 */
export class RuleValidator {
  constructor() {
    this.parser = new Parser();
    this.errors = [];
    this.warnings = [];
  }

  /**
   * Validate an N3 rule file for syntax and logical consistency
   * @param {string} filePath - Path to N3 rule file
   */
  async validateRuleFile(filePath) {
    this.errors = [];
    this.warnings = [];

    try {
      const content = await readFile(filePath, 'utf-8');
      const quads = this.parser.parse(content);
      
      // Basic syntax validation
      if (quads.length === 0) {
        this.errors.push('File contains no valid RDF statements');
        return this.getValidationResult();
      }

      // Validate rule structure
      this.validateRuleStructure(quads, filePath);
      
      // Validate predicates and namespaces
      this.validatePredicates(quads);
      
      // Check for logical consistency
      this.validateLogicalConsistency(quads);
      
      return this.getValidationResult();
      
    } catch (error) {
      this.errors.push(`Parse error: ${error.message}`);
      return this.getValidationResult();
    }
  }

  /**
   * Validate rule structure and implication syntax
   */
  validateRuleStructure(quads, filePath) {
    const implications = quads.filter(quad => 
      quad.subject.value.includes('{') || 
      quad.object.value.includes('=>')
    );

    if (implications.length === 0) {
      this.warnings.push('No inference rules found - file contains only facts');
    }

    // Check for malformed implications
    for (const quad of implications) {
      if (!this.isValidImplication(quad)) {
        this.errors.push(`Invalid implication structure in: ${quad.subject.value}`);
      }
    }

    // Check required namespaces
    const content = quads.map(q => q.subject.value + q.predicate.value + q.object.value).join(' ');
    const requiredPrefixes = ['kgen:', 'xsd:', 'rdfs:'];
    
    for (const prefix of requiredPrefixes) {
      if (!content.includes(prefix)) {
        this.warnings.push(`Missing recommended prefix: ${prefix}`);
      }
    }
  }

  /**
   * Check if a quad represents a valid N3 implication
   */
  isValidImplication(quad) {
    // Basic structure check for N3 implications
    const subjectStr = quad.subject.value;
    const hasCondition = subjectStr.includes('{') && subjectStr.includes('}');
    const hasImplication = quad.object.value.includes('{') || quad.predicate.value.includes('=>');
    
    return hasCondition || hasImplication;
  }

  /**
   * Validate predicates and namespace usage
   */
  validatePredicates(quads) {
    const predicateStats = new Map();
    const unknownPredicates = new Set();

    // Known predicate patterns
    const knownPatterns = [
      /^https:\/\/kgen\.io\//,
      /^http:\/\/www\.w3\.org\/1999\/02\/22-rdf-syntax-ns#/,
      /^http:\/\/www\.w3\.org\/2000\/01\/rdf-schema#/,
      /^http:\/\/www\.w3\.org\/2001\/XMLSchema#/
    ];

    for (const quad of quads) {
      const predicate = quad.predicate.value;
      
      // Count predicate usage
      predicateStats.set(predicate, (predicateStats.get(predicate) || 0) + 1);
      
      // Check if predicate follows known patterns
      const isKnown = knownPatterns.some(pattern => pattern.test(predicate));
      if (!isKnown && !predicate.includes('math:') && !predicate.includes('=>')) {
        unknownPredicates.add(predicate);
      }
    }

    // Report unknown predicates
    if (unknownPredicates.size > 0) {
      this.warnings.push(`Unknown predicates found: ${Array.from(unknownPredicates).join(', ')}`);
    }

    // Report unused predicates
    const singleUsage = Array.from(predicateStats.entries())
      .filter(([pred, count]) => count === 1 && !pred.includes('=>'))
      .map(([pred]) => pred);
    
    if (singleUsage.length > 3) {
      this.warnings.push(`Many single-use predicates (${singleUsage.length}) - consider consolidation`);
    }
  }

  /**
   * Validate logical consistency of rules
   */
  validateLogicalConsistency(quads) {
    // Check for contradictory rules
    const conclusions = new Map();
    
    for (const quad of quads) {
      if (quad.predicate.value.includes('Status') || quad.predicate.value.includes('severity')) {
        const key = `${quad.subject.value}:${quad.predicate.value}`;
        
        if (conclusions.has(key) && conclusions.get(key) !== quad.object.value) {
          this.errors.push(`Contradictory conclusions for ${quad.subject.value}`);
        }
        
        conclusions.set(key, quad.object.value);
      }
    }

    // Check for circular dependencies in rules
    this.checkCircularDependencies(quads);
    
    // Validate severity values
    this.validateSeverityValues(quads);
  }

  /**
   * Check for circular rule dependencies
   */
  checkCircularDependencies(quads) {
    const dependencies = new Map();
    
    // Build dependency graph (simplified)
    for (const quad of quads) {
      if (this.isValidImplication(quad)) {
        const condition = this.extractCondition(quad);
        const conclusion = this.extractConclusion(quad);
        
        if (condition && conclusion) {
          if (!dependencies.has(condition)) {
            dependencies.set(condition, new Set());
          }
          dependencies.get(condition).add(conclusion);
        }
      }
    }

    // Simple cycle detection
    for (const [node, deps] of dependencies.entries()) {
      if (this.hasCycle(node, dependencies, new Set())) {
        this.warnings.push(`Potential circular dependency involving: ${node}`);
      }
    }
  }

  /**
   * Simple cycle detection helper
   */
  hasCycle(node, graph, visited) {
    if (visited.has(node)) return true;
    if (!graph.has(node)) return false;
    
    visited.add(node);
    
    for (const neighbor of graph.get(node)) {
      if (this.hasCycle(neighbor, graph, visited)) {
        return true;
      }
    }
    
    visited.delete(node);
    return false;
  }

  /**
   * Extract condition from rule quad (simplified)
   */
  extractCondition(quad) {
    const subject = quad.subject.value;
    const match = subject.match(/\{\s*(.+?)\s*\}/);
    return match ? match[1] : null;
  }

  /**
   * Extract conclusion from rule quad (simplified)
   */
  extractConclusion(quad) {
    const object = quad.object.value;
    const match = object.match(/\{\s*(.+?)\s*\}/);
    return match ? match[1] : null;
  }

  /**
   * Validate severity value consistency
   */
  validateSeverityValues(quads) {
    const validSeverities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
    const foundSeverities = new Set();
    
    for (const quad of quads) {
      if (quad.predicate.value.includes('severity')) {
        const severity = quad.object.value.replace(/"/g, '');
        foundSeverities.add(severity);
        
        if (!validSeverities.includes(severity)) {
          this.errors.push(`Invalid severity value: ${severity}`);
        }
      }
    }

    // Check if all severity levels are used (for completeness)
    const missingSeverities = validSeverities.filter(s => !foundSeverities.has(s));
    if (missingSeverities.length > 0 && foundSeverities.size > 0) {
      this.warnings.push(`Unused severity levels: ${missingSeverities.join(', ')}`);
    }
  }

  /**
   * Get validation result summary
   */
  getValidationResult() {
    return {
      isValid: this.errors.length === 0,
      errors: [...this.errors],
      warnings: [...this.warnings],
      errorCount: this.errors.length,
      warningCount: this.warnings.length,
      validatedAt: new Date().toISOString()
    };
  }

  /**
   * Validate all rules in a directory
   */
  async validateDirectory(dirPath, pattern = '*.n3') {
    const { glob } = await import('glob');
    const files = await glob(`${dirPath}/${pattern}`);
    
    const results = new Map();
    
    for (const file of files) {
      const result = await this.validateRuleFile(file);
      results.set(file, result);
    }
    
    return {
      files: results.size,
      validFiles: Array.from(results.values()).filter(r => r.isValid).length,
      totalErrors: Array.from(results.values()).reduce((sum, r) => sum + r.errorCount, 0),
      totalWarnings: Array.from(results.values()).reduce((sum, r) => sum + r.warningCount, 0),
      results: Object.fromEntries(results)
    };
  }

  /**
   * Generate validation report
   */
  generateReport(validationResults) {
    const report = {
      summary: {
        totalFiles: Object.keys(validationResults.results).length,
        validFiles: Object.values(validationResults.results).filter(r => r.isValid).length,
        filesWithErrors: Object.values(validationResults.results).filter(r => r.errorCount > 0).length,
        filesWithWarnings: Object.values(validationResults.results).filter(r => r.warningCount > 0).length,
        totalErrors: validationResults.totalErrors,
        totalWarnings: validationResults.totalWarnings
      },
      details: validationResults.results,
      recommendations: this.generateRecommendations(validationResults.results)
    };

    return report;
  }

  /**
   * Generate recommendations based on validation results
   */
  generateRecommendations(results) {
    const recommendations = [];
    
    const filesWithErrors = Object.entries(results).filter(([_, r]) => r.errorCount > 0);
    if (filesWithErrors.length > 0) {
      recommendations.push('Fix syntax errors before deploying rules to production');
    }

    const filesWithManyWarnings = Object.entries(results)
      .filter(([_, r]) => r.warningCount > 5);
    if (filesWithManyWarnings.length > 0) {
      recommendations.push('Review files with many warnings for potential improvements');
    }

    return recommendations;
  }
}

export default RuleValidator;