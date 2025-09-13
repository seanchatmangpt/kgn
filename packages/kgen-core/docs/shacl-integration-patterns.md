# SHACL Integration Patterns for KGEN Templating Features

## Overview

This document provides comprehensive guidance on integrating SHACL (Shapes Constraint Language) validation with KGEN's templating features: injection operations, template inheritance, and generator discovery/execution. These patterns ensure data integrity, semantic correctness, and performance optimization across the knowledge graph-based code generation pipeline.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Injection Operation Validation](#injection-operation-validation)
3. [Template Inheritance Validation](#template-inheritance-validation)
4. [Generator Validation](#generator-validation)
5. [Validation Mode Patterns](#validation-mode-patterns)
6. [Performance Optimization Patterns](#performance-optimization-patterns)
7. [Error Handling and Reporting](#error-handling-and-reporting)
8. [Best Practices](#best-practices)

## Architecture Overview

The SHACL integration follows a layered validation architecture:

```
┌─────────────────────────────────────────┐
│           Application Layer             │
│    (Templates, Generators, Injection)  │
├─────────────────────────────────────────┤
│        Integration Validator            │
│   (SHACLIntegrationValidator.ts)       │
├─────────────────────────────────────────┤
│           Core SHACL Engine            │
│      (BaseValidator + N3.js)          │
├─────────────────────────────────────────┤
│            RDF Knowledge Base          │
│     (Triple Store + SHACL Shapes)     │
└─────────────────────────────────────────┘
```

### Key Components

- **Integration Validator**: Bridges SHACL validation with templating features
- **SHACL Shapes**: Ontology definitions for validation constraints
- **Validation Context**: Runtime state and metadata for validation operations
- **Violation Reporter**: Enhanced reporting with contextual information

## Injection Operation Validation

### Pattern: Pre-Injection Validation

Validate injection targets and content before performing injection operations:

```typescript
// 1. Validate injection context
const injectionContext: InjectionValidationContext = {
  operation: {
    mode: 'after',
    target: 'function myFunction()',
    content: 'console.log("injected");',
    position: { line: 15, column: 0 }
  },
  template: templateContent,
  metadata: { generator: 'typescript-service' }
};

// 2. Pre-validation check
const validationResult = await validator.validateInjectionOperation(injectionContext);

if (!validationResult.conforms && validator.config.mode === 'strict') {
  throw new ValidationError('Injection operation failed validation');
}
```

### Pattern: Injection Target Validation

Use SHACL shapes to validate injection targets:

```turtle
# injection-shapes.ttl
inject:InjectionTargetShape a sh:NodeShape ;
  sh:targetClass inject:InjectionTarget ;
  sh:property [
    sh:path inject:targetPattern ;
    sh:datatype xsd:string ;
    sh:minLength 1 ;
    sh:pattern "^(function|class|interface|type)\\s+" ;
    sh:message "Injection target must be a valid code construct"
  ] .
```

### Pattern: Content Validation

Validate injected content against semantic constraints:

```typescript
// Content validation with SHACL
const contentValidation = await validator.validateNode(
  contentTriples,
  'inject:InjectionContentShape'
);

// Check for forbidden patterns
const hasForbiddenContent = contentValidation.results.some(
  result => result.severity === 'Violation' &&
           result.constraint === 'inject:forbiddenPattern'
);
```

### Pattern: Atomicity Validation

Ensure injection operations maintain template integrity:

```turtle
inject:AtomicityShape a sh:NodeShape ;
  sh:targetClass inject:InjectionOperation ;
  sh:sparql [
    sh:message "Injection would break template structure" ;
    sh:select """
      SELECT ?this WHERE {
        ?this inject:wouldBreakStructure true .
      }
    """
  ] .
```

## Template Inheritance Validation

### Pattern: Inheritance Chain Validation

Validate template inheritance hierarchies for correctness:

```typescript
// Validate inheritance chain
const inheritanceContext: InheritanceValidationContext = {
  childTemplate: 'child-template.njk',
  parentTemplate: 'base-template.njk',
  inheritanceChain: ['child', 'intermediate', 'base'],
  blocks: ['content', 'scripts', 'styles']
};

const result = await validator.validateTemplateInheritance(inheritanceContext);
```

### Pattern: Circular Inheritance Detection

Use SPARQL-based SHACL constraints to detect circular dependencies:

```turtle
tmpl:CircularInheritanceShape a sh:NodeShape ;
  sh:targetClass tmpl:Template ;
  sh:sparql [
    sh:message "Circular inheritance detected in template chain" ;
    sh:select """
      SELECT ?this WHERE {
        ?this tmpl:extends+ ?this .
      }
    """
  ] .
```

### Pattern: Block Override Validation

Validate that child templates properly override parent blocks:

```typescript
// Block validation pattern
const blockValidation = {
  requiredBlocks: ['main', 'head'],
  optionalBlocks: ['scripts', 'styles'],
  inheritedBlocks: parentTemplate.blocks,
  overriddenBlocks: childTemplate.blocks
};

// SHACL validation for block consistency
await validator.validateBlocks(blockValidation);
```

## Generator Validation

### Pattern: Generator Configuration Validation

Validate generator configurations against SHACL shapes:

```turtle
gen:GeneratorConfigShape a sh:NodeShape ;
  sh:targetClass gen:GeneratorConfig ;
  sh:property [
    sh:path gen:name ;
    sh:datatype xsd:string ;
    sh:pattern "^[a-z][a-z0-9-]*$" ;
    sh:message "Generator name must be lowercase kebab-case"
  ] ;
  sh:property [
    sh:path gen:templatesDir ;
    sh:datatype xsd:string ;
    sh:minLength 1 ;
    sh:message "Templates directory must be specified"
  ] .
```

### Pattern: Generator Discovery Validation

Validate discovered generators before execution:

```typescript
// Generator discovery validation
const generatorContext: GeneratorValidationContext = {
  discoveredGenerators: generators,
  discoveryPath: './templates',
  selectionCriteria: { type: 'typescript', framework: 'express' }
};

const discoveryValidation = await validator.validateGeneratorConfig(generatorContext);

// Filter valid generators
const validGenerators = generators.filter(gen =>
  discoveryValidation.validatedNodes.includes(gen.id)
);
```

### Pattern: Template Compatibility Validation

Ensure generators and templates are compatible:

```turtle
gen:TemplateCompatibilityShape a sh:NodeShape ;
  sh:targetClass gen:Generator ;
  sh:property [
    sh:path gen:compatibleTemplateVersion ;
    sh:datatype xsd:string ;
    sh:pattern "^\\d+\\.\\d+\\.\\d+$" ;
    sh:message "Generator must specify compatible template version"
  ] .
```

## Validation Mode Patterns

### Strict Mode Pattern

Fast-fail validation for production environments:

```typescript
// Strict mode configuration
const strictValidator = new SHACLIntegrationValidator({
  mode: 'strict',
  failFast: true,
  reportingLevel: 'error-only',
  performanceMode: 'optimized'
});

// Usage pattern
try {
  const result = await strictValidator.validateAll(context);
  if (!result.conforms) {
    throw new StrictValidationError(result.results[0]);
  }
  // Proceed with operation
} catch (error) {
  // Handle validation failure
  logger.error('Strict validation failed:', error.message);
  return null;
}
```

### Soft Mode Pattern

Comprehensive validation with detailed reporting:

```typescript
// Soft mode configuration
const softValidator = new SHACLIntegrationValidator({
  mode: 'soft',
  failFast: false,
  reportingLevel: 'comprehensive',
  collectMetrics: true
});

// Usage pattern
const result = await softValidator.validateAll(context);

if (!result.conforms) {
  // Log violations but continue processing
  result.results.forEach(violation => {
    logger.warn('Validation violation:', {
      message: violation.message,
      severity: violation.severity,
      focusNode: violation.focusNode,
      context: violation.context
    });
  });

  // Tag output with validation warnings
  return {
    artifacts: processedArtifacts,
    metadata: {
      validationWarnings: result.results.length,
      validationReport: result
    }
  };
}
```

## Performance Optimization Patterns

### Pattern: Streaming Validation

For large datasets (>1M triples):

```typescript
// Streaming validation pattern
const streamingValidator = new SHACLIntegrationValidator({
  streamingMode: true,
  chunkSize: 10000,
  parallelWorkers: 4
});

// Process large datasets in chunks
const stream = createTripleStream(largeDataset);
const validationResults = [];

for await (const chunk of stream.chunk(10000)) {
  const chunkResult = await streamingValidator.validateChunk(chunk);
  validationResults.push(chunkResult);

  // Early termination for strict mode
  if (!chunkResult.conforms && validator.config.mode === 'strict') {
    break;
  }
}
```

### Pattern: Parallel Validation

Distribute validation across multiple workers:

```typescript
// Parallel validation setup
const parallelValidator = new SHACLIntegrationValidator({
  parallelMode: true,
  maxWorkers: Math.min(8, os.cpus().length),
  loadBalancing: 'round-robin'
});

// Distribute validation tasks
const validationTasks = [
  { type: 'injection', context: injectionContext },
  { type: 'inheritance', context: inheritanceContext },
  { type: 'generator', context: generatorContext }
];

const results = await Promise.all(
  validationTasks.map(task =>
    parallelValidator.validateParallel(task.type, task.context)
  )
);
```

### Pattern: Caching and Memoization

Cache validation results for repeated operations:

```typescript
// Validation caching pattern
class CachedSHACLValidator {
  private cache = new Map<string, ValidationResult>();

  async validateWithCache(context: ValidationContext): Promise<ValidationResult> {
    const cacheKey = this.generateCacheKey(context);

    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    const result = await this.performValidation(context);
    this.cache.set(cacheKey, result);

    return result;
  }

  private generateCacheKey(context: ValidationContext): string {
    // Generate deterministic key based on content hash
    return crypto.createHash('sha256')
      .update(JSON.stringify(context))
      .digest('hex');
  }
}
```

## Error Handling and Reporting

### Pattern: Contextual Error Reporting

Provide detailed context for validation violations:

```typescript
// Enhanced violation reporting
interface EnhancedValidationViolation extends ValidationViolation {
  context: {
    templatePath?: string;
    injectionLine?: number;
    generatorName?: string;
    inheritanceChain?: string[];
    relatedArtifacts?: string[];
  };
  suggestions?: string[];
  severity: 'error' | 'warning' | 'info';
  recoverable: boolean;
}

// Usage in violation handler
const enhancedViolation: EnhancedValidationViolation = {
  ...baseViolation,
  context: {
    templatePath: context.templatePath,
    injectionLine: context.operation.position?.line,
    generatorName: context.metadata?.generator
  },
  suggestions: [
    'Check injection target syntax',
    'Verify template inheritance chain',
    'Validate generator configuration'
  ],
  severity: 'error',
  recoverable: false
};
```

### Pattern: Violation Recovery

Implement automatic recovery strategies:

```typescript
// Violation recovery pattern
class ValidationRecoveryService {
  async attemptRecovery(
    violation: EnhancedValidationViolation,
    context: ValidationContext
  ): Promise<RecoveryResult> {

    switch (violation.constraint) {
      case 'inject:invalidTarget':
        return this.recoverInvalidTarget(violation, context);

      case 'tmpl:circularInheritance':
        return this.recoverCircularInheritance(violation, context);

      case 'gen:invalidConfig':
        return this.recoverInvalidConfig(violation, context);

      default:
        return { recovered: false, message: 'No recovery strategy available' };
    }
  }

  private async recoverInvalidTarget(
    violation: EnhancedValidationViolation,
    context: ValidationContext
  ): Promise<RecoveryResult> {
    // Attempt to find similar valid targets
    const suggestions = await this.findSimilarTargets(
      violation.focusNode,
      context.template
    );

    if (suggestions.length > 0) {
      return {
        recovered: true,
        suggestedFix: suggestions[0],
        message: `Suggested alternative target: ${suggestions[0]}`
      };
    }

    return { recovered: false, message: 'No similar targets found' };
  }
}
```

## Best Practices

### 1. Shape Design Principles

- **Granular Shapes**: Create specific shapes for each validation concern
- **Reusable Components**: Design shapes that can be composed and extended
- **Clear Messages**: Provide actionable error messages
- **Performance Conscious**: Optimize SPARQL queries in shapes

```turtle
# Good: Granular and reusable shape
inject:InjectionModeShape a sh:NodeShape ;
  sh:targetClass inject:InjectionOperation ;
  sh:property [
    sh:path inject:mode ;
    sh:in ( "before" "after" "replace" "append" "prepend" "lineAt" ) ;
    sh:message "Injection mode must be one of: before, after, replace, append, prepend, lineAt"
  ] .

# Reuse in other shapes
inject:ComplexInjectionShape a sh:NodeShape ;
  sh:targetClass inject:ComplexInjection ;
  sh:node inject:InjectionModeShape ;  # Reuse existing shape
  # Additional constraints...
```

### 2. Validation Strategy Selection

Choose validation strategies based on context:

```typescript
// Strategy selection pattern
function selectValidationStrategy(context: ValidationContext): ValidationStrategy {
  // Production: strict mode for critical operations
  if (context.environment === 'production' && context.critical) {
    return 'strict-fast-fail';
  }

  // Development: comprehensive reporting
  if (context.environment === 'development') {
    return 'soft-comprehensive';
  }

  // Large datasets: streaming validation
  if (context.dataSize > 1000000) {
    return 'streaming-parallel';
  }

  // Default: balanced approach
  return 'balanced';
}
```

### 3. Integration Points

Define clear integration points between validation and templating:

```typescript
// Integration middleware pattern
class ValidationMiddleware {
  async beforeInjection(context: InjectionContext): Promise<void> {
    await this.validator.validateInjectionOperation(context);
  }

  async beforeInheritance(context: InheritanceContext): Promise<void> {
    await this.validator.validateTemplateInheritance(context);
  }

  async beforeGeneration(context: GeneratorContext): Promise<void> {
    await this.validator.validateGeneratorConfig(context);
  }

  async afterValidation(result: ValidationResult): Promise<void> {
    // Post-validation hooks
    await this.metricsCollector.recordValidation(result);
    await this.reportGenerator.generateReport(result);
  }
}
```

### 4. Testing Patterns

Implement comprehensive testing strategies:

```typescript
// Validation testing pattern
describe('SHACL Integration Patterns', () => {
  let validator: SHACLIntegrationValidator;

  beforeEach(() => {
    validator = new SHACLIntegrationValidator({
      mode: 'strict',
      shapes: loadTestShapes()
    });
  });

  describe('Injection Validation', () => {
    it('should validate valid injection operations', async () => {
      const context = createValidInjectionContext();
      const result = await validator.validateInjectionOperation(context);
      expect(result.conforms).toBe(true);
    });

    it('should reject invalid injection targets', async () => {
      const context = createInvalidInjectionContext();
      const result = await validator.validateInjectionOperation(context);
      expect(result.conforms).toBe(false);
      expect(result.results[0].constraint).toBe('inject:invalidTarget');
    });
  });

  // Performance testing
  describe('Performance Validation', () => {
    it('should handle 1M+ triples within performance targets', async () => {
      const largeDataset = generateLargeDataset(1000000);
      const startTime = performance.now();

      const result = await validator.validateLargeDataset(largeDataset);

      const duration = performance.now() - startTime;
      expect(duration).toBeLessThan(60000); // < 60 seconds
      expect(result.throughput).toBeGreaterThan(50000); // > 50k triples/sec
    });
  });
});
```

### 5. Monitoring and Metrics

Implement comprehensive monitoring:

```typescript
// Metrics collection pattern
class ValidationMetrics {
  private metrics = {
    validationCount: 0,
    validationTime: [],
    violationCounts: {},
    throughput: []
  };

  recordValidation(result: ValidationResult, duration: number): void {
    this.metrics.validationCount++;
    this.metrics.validationTime.push(duration);

    result.results.forEach(violation => {
      const constraint = violation.constraint;
      this.metrics.violationCounts[constraint] =
        (this.metrics.violationCounts[constraint] || 0) + 1;
    });

    if (result.throughput) {
      this.metrics.throughput.push(result.throughput);
    }
  }

  getPerformanceReport(): PerformanceReport {
    return {
      avgValidationTime: this.calculateAverage(this.metrics.validationTime),
      totalValidations: this.metrics.validationCount,
      mostCommonViolations: this.getMostCommonViolations(),
      avgThroughput: this.calculateAverage(this.metrics.throughput)
    };
  }
}
```

## Conclusion

The SHACL integration patterns provide a comprehensive framework for validating KGEN's templating features while maintaining high performance and semantic correctness. Key takeaways:

1. **Layered Architecture**: Separate concerns between application logic and validation logic
2. **Mode-Based Validation**: Choose appropriate validation strategies for different contexts
3. **Performance Optimization**: Use streaming and parallel validation for large datasets
4. **Comprehensive Reporting**: Provide actionable feedback with contextual information
5. **Recovery Strategies**: Implement automatic recovery where possible
6. **Testing and Monitoring**: Ensure validation system reliability through comprehensive testing

These patterns enable robust, scalable, and maintainable SHACL validation integration across all KGEN templating features.