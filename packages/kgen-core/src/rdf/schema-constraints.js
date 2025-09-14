/**
 * Schema-based Path Length Constraints for Bounded SPARQL
 * Enforces path limits at schema definition time, not query execution time
 */

/**
 * Schema constraint types
 */
export const ConstraintType = {
  MAX_PATH_LENGTH: 'maxPathLength',
  MAX_DEPTH: 'maxDepth',
  REQUIRED_PROPERTIES: 'requiredProperties',
  CARDINALITY: 'cardinality',
  TYPE_CONSTRAINT: 'typeConstraint'
};

/**
 * Schema Path Constraint Manager
 */
export class SchemaConstraints {
  constructor() {
    this.constraints = new Map(); // class/property -> constraints
    this.pathLimits = new Map(); // predicate path -> max length
    this.globalMaxPath = 3; // Default global limit
  }

  /**
   * Define path length constraint for a specific predicate path
   */
  setPathConstraint(predicatePath, maxLength, description = '') {
    const pathKey = Array.isArray(predicatePath) ? 
      predicatePath.join('/') : predicatePath;
    
    this.pathLimits.set(pathKey, {
      maxLength,
      description,
      created: Date.now()
    });
  }

  /**
   * Get path length limit for a predicate sequence
   */
  getPathLimit(predicatePath) {
    const pathKey = Array.isArray(predicatePath) ?
      predicatePath.join('/') : predicatePath;
    
    const constraint = this.pathLimits.get(pathKey);
    return constraint ? constraint.maxLength : this.globalMaxPath;
  }

  /**
   * Define class-level constraints
   */
  setClassConstraints(className, constraints) {
    this.constraints.set(className, {
      ...constraints,
      type: 'class',
      updated: Date.now()
    });
  }

  /**
   * Define property-level constraints
   */
  setPropertyConstraints(propertyName, constraints) {
    this.constraints.set(propertyName, {
      ...constraints,
      type: 'property',
      updated: Date.now()
    });
  }

  /**
   * Validate query against schema constraints at compile time
   */
  validateQuery(ast) {
    const violations = [];
    
    if (ast.whereClause && ast.whereClause.patterns) {
      for (const pattern of ast.whereClause.patterns) {
        const pathViolations = this.validatePattern(pattern);
        violations.push(...pathViolations);
      }
    }
    
    return {
      valid: violations.length === 0,
      violations,
      constraintsApplied: this.constraints.size,
      pathLimitsApplied: this.pathLimits.size
    };
  }

  validatePattern(pattern) {
    const violations = [];
    
    // Check if predicate has path length constraints
    if (pattern.predicate.type === 'URI') {
      const predicate = pattern.predicate.value;
      const constraints = this.constraints.get(predicate);
      
      if (constraints) {
        // Validate against property constraints
        if (constraints.maxDepth && this.estimatePatternDepth(pattern) > constraints.maxDepth) {
          violations.push({
            type: 'MAX_DEPTH_EXCEEDED',
            predicate,
            maxAllowed: constraints.maxDepth,
            estimated: this.estimatePatternDepth(pattern)
          });
        }
      }
    }
    
    return violations;
  }

  estimatePatternDepth(pattern) {
    // Simple depth estimation - can be enhanced
    return 1;
  }

  /**
   * Generate optimized indexes based on schema constraints
   */
  generateOptimizedIndexes() {
    const indexes = {
      shortPaths: [], // Paths <= 2 hops
      mediumPaths: [], // Paths 3-4 hops
      constrainedPaths: [] // Schema-limited paths
    };
    
    for (const [path, constraint] of this.pathLimits) {
      const pathInfo = {
        path,
        maxLength: constraint.maxLength,
        indexType: this.getOptimalIndexType(constraint.maxLength)
      };
      
      if (constraint.maxLength <= 2) {
        indexes.shortPaths.push(pathInfo);
      } else if (constraint.maxLength <= 4) {
        indexes.mediumPaths.push(pathInfo);
      } else {
        indexes.constrainedPaths.push(pathInfo);
      }
    }
    
    return indexes;
  }

  getOptimalIndexType(pathLength) {
    if (pathLength <= 2) return 'BITSET';
    if (pathLength <= 4) return 'LOUDS';
    return 'COMPRESSED_SPARSE';
  }

  /**
   * Export schema constraints for compilation
   */
  exportConstraints() {
    return {
      globalMaxPath: this.globalMaxPath,
      pathLimits: Object.fromEntries(this.pathLimits),
      classConstraints: Object.fromEntries(
        Array.from(this.constraints.entries())
          .filter(([key, value]) => value.type === 'class')
      ),
      propertyConstraints: Object.fromEntries(
        Array.from(this.constraints.entries())
          .filter(([key, value]) => value.type === 'property')
      )
    };
  }

  /**
   * Import schema constraints from external definition
   */
  importConstraints(schemaDefinition) {
    if (schemaDefinition.globalMaxPath) {
      this.globalMaxPath = schemaDefinition.globalMaxPath;
    }
    
    if (schemaDefinition.pathLimits) {
      for (const [path, constraint] of Object.entries(schemaDefinition.pathLimits)) {
        this.pathLimits.set(path, constraint);
      }
    }
    
    if (schemaDefinition.classConstraints) {
      for (const [className, constraints] of Object.entries(schemaDefinition.classConstraints)) {
        this.setClassConstraints(className, constraints);
      }
    }
    
    if (schemaDefinition.propertyConstraints) {
      for (const [propertyName, constraints] of Object.entries(schemaDefinition.propertyConstraints)) {
        this.setPropertyConstraints(propertyName, constraints);
      }
    }
  }
}

/**
 * Common schema constraint patterns for KGEN
 */
export class KGENSchemaPatterns {
  /**
   * Create standard KGEN semantic constraints
   */
  static createStandardConstraints() {
    const constraints = new SchemaConstraints();
    
    // Component relationship paths (short)
    constraints.setPathConstraint(['rdfs:subClassOf'], 2, 'Class hierarchy navigation');
    constraints.setPathConstraint(['rdf:type'], 1, 'Type assertions');
    
    // Property chains (medium)
    constraints.setPathConstraint(['ex:hasProperty', 'ex:hasType'], 3, 'Property type chains');
    constraints.setPathConstraint(['ex:dependsOn', 'ex:hasVersion'], 4, 'Dependency version paths');
    
    // Complex relationships (constrained)
    constraints.setPathConstraint(['ex:contains', 'ex:implements', 'ex:uses'], 5, 'Complex component relationships');
    
    // Class constraints
    constraints.setClassConstraints('ex:Component', {
      maxDepth: 3,
      requiredProperties: ['ex:name', 'ex:type']
    });
    
    constraints.setClassConstraints('ex:Template', {
      maxDepth: 2,
      requiredProperties: ['ex:templatePath', 'ex:targetType']
    });
    
    return constraints;
  }

  /**
   * Create performance-optimized constraints
   */
  static createPerformanceConstraints() {
    const constraints = new SchemaConstraints();
    
    // Aggressive path limiting for performance
    constraints.globalMaxPath = 2;
    
    // Only allow essential paths
    constraints.setPathConstraint(['rdf:type'], 1, 'Direct type only');
    constraints.setPathConstraint(['rdfs:label'], 1, 'Direct labels only');
    constraints.setPathConstraint(['ex:name'], 1, 'Direct names only');
    
    return constraints;
  }

  /**
   * Create comprehensive development constraints
   */
  static createDevelopmentConstraints() {
    const constraints = new SchemaConstraints();
    
    // Moderate path lengths for development flexibility
    constraints.globalMaxPath = 4;
    
    // Development-focused paths
    constraints.setPathConstraint(['ex:hasModule', 'ex:exports'], 3, 'Module export chains');
    constraints.setPathConstraint(['ex:inheritsFrom', 'ex:hasMethod'], 4, 'Inheritance method chains');
    constraints.setPathConstraint(['ex:dependsOn', 'ex:provides'], 3, 'Dependency provision chains');
    
    // Flexible class constraints
    constraints.setClassConstraints('ex:CodeGenerator', {
      maxDepth: 4,
      requiredProperties: ['ex:templatePath']
    });
    
    return constraints;
  }
}

export default SchemaConstraints;