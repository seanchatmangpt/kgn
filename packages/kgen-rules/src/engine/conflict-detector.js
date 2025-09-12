import { Store, Parser } from 'n3';

/**
 * Rule conflict detection system
 * Identifies contradictory rules and logical inconsistencies
 */
export class ConflictDetector {
  constructor() {
    this.store = new Store();
    this.parser = new Parser();
    this.conflicts = [];
    this.ruleSources = new Map();
  }

  /**
   * Add rules from a source with tracking
   * @param {Array} quads - RDF quads from rule file
   * @param {string} source - Source identifier (e.g., 'SOX', 'GDPR')
   */
  addRules(quads, source) {
    this.store.addQuads(quads);
    
    for (const quad of quads) {
      const ruleKey = `${quad.subject.value}:${quad.predicate.value}:${quad.object.value}`;
      
      if (!this.ruleSources.has(ruleKey)) {
        this.ruleSources.set(ruleKey, new Set());
      }
      this.ruleSources.get(ruleKey).add(source);
    }
  }

  /**
   * Detect conflicts between loaded rules
   * @param {Object} options - Detection options
   */
  detectConflicts(options = {}) {
    const {
      checkContradictions = true,
      checkOverlaps = true,
      checkCircularDeps = true,
      checkSeverityConflicts = true
    } = options;

    this.conflicts = [];

    if (checkContradictions) {
      this.detectContradictions();
    }

    if (checkOverlaps) {
      this.detectOverlappingRules();
    }

    if (checkCircularDeps) {
      this.detectCircularDependencies();
    }

    if (checkSeverityConflicts) {
      this.detectSeverityConflicts();
    }

    return {
      conflictCount: this.conflicts.length,
      conflicts: this.conflicts,
      severity: this.assessOverallSeverity(),
      recommendations: this.generateRecommendations()
    };
  }

  /**
   * Detect contradictory rule conclusions
   */
  detectContradictions() {
    const conclusions = new Map();

    // Group conclusions by subject-predicate pairs
    for (const quad of this.store) {
      if (this.isConclusion(quad)) {
        const key = `${quad.subject.value}:${quad.predicate.value}`;
        
        if (!conclusions.has(key)) {
          conclusions.set(key, []);
        }
        
        conclusions.get(key).push({
          value: quad.object.value,
          sources: this.getSourcesForQuad(quad)
        });
      }
    }

    // Check for contradictions
    for (const [key, values] of conclusions.entries()) {
      if (values.length > 1) {
        const uniqueValues = new Set(values.map(v => v.value));
        
        if (uniqueValues.size > 1) {
          this.conflicts.push({
            type: 'contradiction',
            severity: 'HIGH',
            description: `Contradictory conclusions for ${key}`,
            details: {
              subject: key.split(':')[0],
              predicate: key.split(':')[1],
              conflictingValues: values,
              affectedSources: this.getAllSources(values)
            }
          });
        }
      }
    }
  }

  /**
   * Detect overlapping rule conditions
   */
  detectOverlappingRules() {
    const conditions = new Map();

    // Extract rule conditions
    for (const quad of this.store) {
      if (this.isRuleCondition(quad)) {
        const condition = this.extractConditionPattern(quad);
        
        if (condition) {
          if (!conditions.has(condition)) {
            conditions.set(condition, []);
          }
          
          conditions.get(condition).push({
            quad,
            sources: this.getSourcesForQuad(quad)
          });
        }
      }
    }

    // Check for overlaps
    for (const [condition, rules] of conditions.entries()) {
      if (rules.length > 1) {
        const sources = this.getAllSources(rules);
        
        if (sources.length > 1) {
          this.conflicts.push({
            type: 'overlap',
            severity: 'MEDIUM',
            description: `Multiple rules match condition: ${condition}`,
            details: {
              condition,
              ruleCount: rules.length,
              affectedSources: sources,
              potentialAmbiguity: true
            }
          });
        }
      }
    }
  }

  /**
   * Detect circular rule dependencies
   */
  detectCircularDependencies() {
    const dependencies = this.buildDependencyGraph();
    const visited = new Set();
    const recursionStack = new Set();

    for (const node of dependencies.keys()) {
      if (this.hasCycleDFS(node, dependencies, visited, recursionStack)) {
        const cycle = this.extractCycle(node, dependencies);
        
        this.conflicts.push({
          type: 'circular_dependency',
          severity: 'HIGH',
          description: `Circular dependency detected in rule chain`,
          details: {
            cycle,
            affectedRules: cycle.length,
            riskLevel: 'infinite_reasoning_loop'
          }
        });
      }
    }
  }

  /**
   * Detect severity level conflicts
   */
  detectSeverityConflicts() {
    const severityMap = new Map();

    // Collect severity assignments
    for (const quad of this.store) {
      if (quad.predicate.value.includes('severity')) {
        const subject = quad.subject.value;
        const severity = quad.object.value.replace(/"/g, '');
        
        if (!severityMap.has(subject)) {
          severityMap.set(subject, []);
        }
        
        severityMap.get(subject).push({
          severity,
          sources: this.getSourcesForQuad(quad)
        });
      }
    }

    // Check for conflicts
    for (const [subject, severities] of severityMap.entries()) {
      if (severities.length > 1) {
        const uniqueSeverities = new Set(severities.map(s => s.severity));
        
        if (uniqueSeverities.size > 1) {
          this.conflicts.push({
            type: 'severity_conflict',
            severity: 'MEDIUM',
            description: `Conflicting severity levels for ${subject}`,
            details: {
              subject,
              severityLevels: Array.from(uniqueSeverities),
              sources: this.getAllSources(severities),
              recommendedAction: 'establish_priority_order'
            }
          });
        }
      }
    }
  }

  /**
   * Check if a quad represents a rule conclusion
   */
  isConclusion(quad) {
    return quad.predicate.value.includes('Status') ||
           quad.predicate.value.includes('requires') ||
           quad.predicate.value.includes('compliance');
  }

  /**
   * Check if a quad represents a rule condition
   */
  isRuleCondition(quad) {
    return quad.subject.value.includes('{') ||
           quad.object.value.includes('=>');
  }

  /**
   * Extract condition pattern from rule
   */
  extractConditionPattern(quad) {
    const subject = quad.subject.value;
    const match = subject.match(/\{\s*(.+?)\s*\}/);
    
    if (match) {
      // Normalize condition pattern
      return match[1].replace(/\?[a-zA-Z]+/g, '?VAR').trim();
    }
    
    return null;
  }

  /**
   * Build dependency graph from rules
   */
  buildDependencyGraph() {
    const graph = new Map();

    for (const quad of this.store) {
      if (this.isRuleCondition(quad)) {
        const condition = this.extractConditionPattern(quad);
        const conclusion = this.extractConclusionPattern(quad);
        
        if (condition && conclusion) {
          if (!graph.has(condition)) {
            graph.set(condition, new Set());
          }
          graph.get(condition).add(conclusion);
        }
      }
    }

    return graph;
  }

  /**
   * Extract conclusion pattern from rule
   */
  extractConclusionPattern(quad) {
    const object = quad.object.value;
    const match = object.match(/\{\s*(.+?)\s*\}/);
    
    if (match) {
      return match[1].replace(/\?[a-zA-Z]+/g, '?VAR').trim();
    }
    
    return quad.predicate.value;
  }

  /**
   * DFS cycle detection
   */
  hasCycleDFS(node, graph, visited, recursionStack) {
    if (recursionStack.has(node)) return true;
    if (visited.has(node)) return false;

    visited.add(node);
    recursionStack.add(node);

    if (graph.has(node)) {
      for (const neighbor of graph.get(node)) {
        if (this.hasCycleDFS(neighbor, graph, visited, recursionStack)) {
          return true;
        }
      }
    }

    recursionStack.delete(node);
    return false;
  }

  /**
   * Extract cycle path from dependency graph
   */
  extractCycle(startNode, graph) {
    // Simplified cycle extraction
    const path = [startNode];
    let current = startNode;
    
    for (let i = 0; i < 10 && graph.has(current); i++) {
      const neighbors = Array.from(graph.get(current));
      if (neighbors.length > 0) {
        current = neighbors[0];
        path.push(current);
        
        if (current === startNode) break;
      }
    }
    
    return path;
  }

  /**
   * Get sources for a specific quad
   */
  getSourcesForQuad(quad) {
    const ruleKey = `${quad.subject.value}:${quad.predicate.value}:${quad.object.value}`;
    return Array.from(this.ruleSources.get(ruleKey) || []);
  }

  /**
   * Get all sources from array of objects with sources
   */
  getAllSources(items) {
    const allSources = new Set();
    
    for (const item of items) {
      for (const source of item.sources || []) {
        allSources.add(source);
      }
    }
    
    return Array.from(allSources);
  }

  /**
   * Assess overall conflict severity
   */
  assessOverallSeverity() {
    if (this.conflicts.length === 0) return 'NONE';
    
    const severities = this.conflicts.map(c => c.severity);
    
    if (severities.includes('CRITICAL')) return 'CRITICAL';
    if (severities.includes('HIGH')) return 'HIGH'; 
    if (severities.includes('MEDIUM')) return 'MEDIUM';
    return 'LOW';
  }

  /**
   * Generate conflict resolution recommendations
   */
  generateRecommendations() {
    const recommendations = [];

    const contradictions = this.conflicts.filter(c => c.type === 'contradiction');
    if (contradictions.length > 0) {
      recommendations.push('Resolve contradictory rules by establishing precedence order');
      recommendations.push('Consider rule priority mechanisms for multi-standard compliance');
    }

    const overlaps = this.conflicts.filter(c => c.type === 'overlap');
    if (overlaps.length > 0) {
      recommendations.push('Refine rule conditions to eliminate ambiguous overlaps');
      recommendations.push('Implement rule specificity ordering');
    }

    const cycles = this.conflicts.filter(c => c.type === 'circular_dependency');
    if (cycles.length > 0) {
      recommendations.push('CRITICAL: Break circular dependencies to prevent infinite reasoning');
      recommendations.push('Restructure rule interdependencies');
    }

    const severityConflicts = this.conflicts.filter(c => c.type === 'severity_conflict');
    if (severityConflicts.length > 0) {
      recommendations.push('Establish consistent severity levels across rule sources');
      recommendations.push('Create severity mapping for cross-standard compliance');
    }

    return recommendations;
  }

  /**
   * Reset detector state
   */
  reset() {
    this.store = new Store();
    this.conflicts = [];
    this.ruleSources.clear();
  }
}

export default ConflictDetector;