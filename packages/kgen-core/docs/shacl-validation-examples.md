# SHACL Validation Examples for KGEN

## Quick Reference Examples

This document provides practical, copy-paste examples for implementing SHACL validation in KGEN templating workflows.

## Basic Injection Validation

### Example 1: Simple Injection Validation

```typescript
import { SHACLIntegrationValidator } from '../src/shacl/integration-validator.js';

// Create validator
const validator = new SHACLIntegrationValidator({
  mode: 'strict',
  shapesPath: './ontologies/shacl'
});

// Validate injection operation
const injectionContext = {
  operation: {
    mode: 'after',
    target: 'export class UserService',
    content: '  // Auto-generated method\n  async getUsers() { return []; }'
  },
  template: templateContent,
  metadata: { generator: 'typescript-service' }
};

const result = await validator.validateInjectionOperation(injectionContext);

if (result.conforms) {
  console.log('✅ Injection validation passed');
} else {
  console.error('❌ Validation failed:', result.results[0].message);
}
```

### Example 2: Batch Injection Validation

```typescript
// Validate multiple injections
const injections = [
  { mode: 'before', target: 'class UserController', content: 'import { validate } from "class-validator";' },
  { mode: 'after', target: 'constructor(', content: '  this.logger = new Logger();' },
  { mode: 'replace', target: '// TODO: implement', content: 'return this.userService.findAll();' }
];

const results = await Promise.all(
  injections.map(injection =>
    validator.validateInjectionOperation({ operation: injection, template, metadata })
  )
);

const allValid = results.every(result => result.conforms);
console.log(`Batch validation: ${allValid ? '✅ All passed' : '❌ Some failed'}`);
```

## Template Inheritance Validation

### Example 3: Inheritance Chain Validation

```typescript
// Validate template inheritance
const inheritanceContext = {
  childTemplate: 'src/templates/user-service.njk',
  parentTemplate: 'src/templates/base-service.njk',
  inheritanceChain: ['user-service', 'crud-service', 'base-service'],
  blocks: {
    imports: ['lodash', 'class-validator'],
    methods: ['create', 'update', 'delete'],
    interfaces: ['IUserService']
  }
};

const result = await validator.validateTemplateInheritance(inheritanceContext);

if (!result.conforms) {
  result.results.forEach(violation => {
    console.error(`❌ ${violation.message}`);
    if (violation.constraint === 'tmpl:circularInheritance') {
      console.log('💡 Suggestion: Check template extends chain for cycles');
    }
  });
}
```

### Example 4: Block Override Validation

```typescript
// Validate block overrides
const blockValidation = {
  parentBlocks: ['header', 'content', 'footer'],
  childBlocks: ['header', 'content', 'sidebar'],  // Missing 'footer', added 'sidebar'
  requiredBlocks: ['content'],
  optionalBlocks: ['header', 'footer', 'sidebar']
};

// Custom validation for block consistency
const hasRequiredBlocks = blockValidation.requiredBlocks.every(
  block => blockValidation.childBlocks.includes(block)
);

if (!hasRequiredBlocks) {
  console.error('❌ Missing required blocks in child template');
}
```

## Generator Configuration Validation

### Example 5: Generator Discovery Validation

```typescript
// Validate discovered generators
const generators = [
  { name: 'typescript-express', version: '1.2.0', templates: ['controller', 'service', 'model'] },
  { name: 'react-component', version: '2.0.1', templates: ['component', 'hook', 'context'] },
  { name: 'INVALID_NAME', version: '1.0.0', templates: [] }  // Will fail validation
];

const generatorContext = {
  discoveredGenerators: generators,
  discoveryPath: './generators',
  selectionCriteria: { framework: 'express', language: 'typescript' }
};

const result = await validator.validateGeneratorConfig(generatorContext);

const validGenerators = generators.filter((gen, index) =>
  result.validatedNodes.includes(`gen:generator-${index}`)
);

console.log(`Found ${validGenerators.length} valid generators`);
```

### Example 6: Template Compatibility Check

```typescript
// Check generator-template compatibility
const compatibility = {
  generator: { name: 'typescript-express', templateVersion: '^1.0.0' },
  template: { name: 'base-service', version: '1.2.0' },
  requiredFeatures: ['injection', 'inheritance', 'validation']
};

// Validate compatibility
const compatibilityResult = await validator.validateCompatibility(compatibility);

if (compatibilityResult.conforms) {
  console.log('✅ Generator and template are compatible');
} else {
  console.error('❌ Compatibility issues:', compatibilityResult.results.map(r => r.message));
}
```

## Performance Validation Examples

### Example 7: Large Dataset Streaming Validation

```typescript
// Configure for large dataset validation
const performanceValidator = new SHACLIntegrationValidator({
  mode: 'soft',
  streamingMode: true,
  chunkSize: 50000,
  parallelWorkers: 4,
  reportingLevel: 'summary'
});

// Generate large test dataset (1M triples)
const generateLargeDataset = (size: number) => {
  const triples = [];
  for (let i = 0; i < size; i++) {
    triples.push({
      subject: `ex:Entity${i}`,
      predicate: 'rdf:type',
      object: 'ex:TestClass'
    });
  }
  return triples;
};

// Validate with performance monitoring
const largeDataset = generateLargeDataset(1000000);
const startTime = performance.now();

const result = await performanceValidator.validateLargeDataset(largeDataset);

const duration = performance.now() - startTime;
const throughput = largeDataset.length / (duration / 1000);

console.log(`📊 Validation completed:
  - Duration: ${(duration / 1000).toFixed(2)}s
  - Throughput: ${throughput.toFixed(0)} triples/sec
  - Memory usage: ${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2)}MB
  - Violations: ${result.results.length}`);
```

### Example 8: Parallel Validation

```typescript
// Parallel validation of different feature types
const parallelValidations = [
  { type: 'injection', data: injectionData },
  { type: 'inheritance', data: inheritanceData },
  { type: 'generator', data: generatorData }
];

const startTime = performance.now();

// Execute validations in parallel
const results = await Promise.all(
  parallelValidations.map(async ({ type, data }) => {
    const worker = new Worker('./validation-worker.js', {
      workerData: { type, data, shapes: './ontologies/shacl' }
    });

    return new Promise((resolve, reject) => {
      worker.on('message', resolve);
      worker.on('error', reject);
    });
  })
);

const parallelDuration = performance.now() - startTime;
console.log(`⚡ Parallel validation completed in ${parallelDuration.toFixed(2)}ms`);
```

## Error Handling Examples

### Example 9: Comprehensive Error Handling

```typescript
// Advanced error handling with recovery
class ValidationErrorHandler {
  async handleValidationResult(result: ValidationResult, context: ValidationContext) {
    if (result.conforms) {
      return { success: true, artifacts: context.artifacts };
    }

    // Group violations by severity
    const errors = result.results.filter(r => r.severity === 'Violation');
    const warnings = result.results.filter(r => r.severity === 'Warning');

    // Handle errors based on validation mode
    if (context.mode === 'strict' && errors.length > 0) {
      throw new StrictValidationError({
        message: 'Validation failed in strict mode',
        violations: errors,
        context: context
      });
    }

    // Attempt recovery for common issues
    const recoveryResults = await Promise.all(
      errors.map(error => this.attemptRecovery(error, context))
    );

    const recoveredErrors = recoveryResults.filter(r => r.recovered);
    const unrecoverableErrors = errors.filter(
      (_, index) => !recoveryResults[index].recovered
    );

    return {
      success: unrecoverableErrors.length === 0,
      artifacts: context.artifacts,
      warnings: warnings.length,
      recovered: recoveredErrors.length,
      unrecoverable: unrecoverableErrors.length,
      suggestions: recoveryResults
        .filter(r => r.suggestion)
        .map(r => r.suggestion)
    };
  }

  private async attemptRecovery(error: ValidationViolation, context: ValidationContext) {
    switch (error.constraint) {
      case 'inject:invalidTarget':
        // Try to find similar valid targets
        const similarTargets = await this.findSimilarTargets(error.focusNode, context);
        if (similarTargets.length > 0) {
          return {
            recovered: true,
            suggestion: `Consider using: ${similarTargets[0]}`
          };
        }
        break;

      case 'tmpl:circularInheritance':
        // Suggest breaking the cycle
        const cycle = this.detectInheritanceCycle(context.inheritanceChain);
        return {
          recovered: false,
          suggestion: `Break cycle by removing: ${cycle.problematicLink}`
        };

      case 'gen:incompatibleVersion':
        // Suggest version upgrade
        return {
          recovered: false,
          suggestion: 'Upgrade generator to compatible version'
        };
    }

    return { recovered: false };
  }
}

// Usage
const errorHandler = new ValidationErrorHandler();
const result = await validator.validateAll(context);
const handledResult = await errorHandler.handleValidationResult(result, context);

if (handledResult.success) {
  console.log('✅ Validation completed successfully');
} else {
  console.log(`⚠️ Completed with ${handledResult.warnings} warnings, ${handledResult.recovered} recovered errors`);
}
```

### Example 10: Custom Validation Rules

```typescript
// Define custom validation rules
class CustomValidationRules {
  // Custom rule for TypeScript-specific validation
  validateTypeScriptInjection(content: string, target: string): ValidationResult {
    const issues = [];

    // Check for TypeScript-specific patterns
    if (target.includes('interface') && !content.includes('export')) {
      issues.push({
        message: 'Interface injections should typically be exported',
        severity: 'Warning',
        suggestion: 'Add export keyword'
      });
    }

    // Check for async/await patterns
    if (content.includes('await') && !target.includes('async')) {
      issues.push({
        message: 'Await used in non-async context',
        severity: 'Violation',
        suggestion: 'Add async keyword to target function'
      });
    }

    return {
      conforms: issues.filter(i => i.severity === 'Violation').length === 0,
      results: issues
    };
  }

  // Custom rule for React component validation
  validateReactComponent(template: string, props: any[]): ValidationResult {
    const issues = [];

    // Check for proper prop types
    if (props.some(prop => !prop.type)) {
      issues.push({
        message: 'All props should have explicit types',
        severity: 'Warning',
        suggestion: 'Add TypeScript prop interfaces'
      });
    }

    // Check for React hooks rules
    const hasUseEffect = template.includes('useEffect');
    const hasDependencyArray = template.includes('useEffect(') && template.includes(', [');

    if (hasUseEffect && !hasDependencyArray) {
      issues.push({
        message: 'useEffect should have dependency array',
        severity: 'Violation',
        suggestion: 'Add dependency array to useEffect'
      });
    }

    return {
      conforms: issues.filter(i => i.severity === 'Violation').length === 0,
      results: issues
    };
  }
}

// Usage with custom rules
const customRules = new CustomValidationRules();
const validator = new SHACLIntegrationValidator({
  mode: 'soft',
  customRules: [
    customRules.validateTypeScriptInjection,
    customRules.validateReactComponent
  ]
});
```

## Testing Examples

### Example 11: BDD-Style Validation Tests

```typescript
// Feature: SHACL validation integration
describe('SHACL Validation Integration', () => {
  let validator: SHACLIntegrationValidator;

  beforeEach(() => {
    validator = new SHACLIntegrationValidator({
      mode: 'strict',
      shapesPath: './test-shapes'
    });
  });

  describe('Given injection operations', () => {
    it('should validate when injection target is valid TypeScript construct', async () => {
      // Given
      const validInjection = {
        mode: 'after',
        target: 'export class UserService {',
        content: '  private logger = new Logger();'
      };

      // When
      const result = await validator.validateInjectionOperation({
        operation: validInjection,
        template: 'class template',
        metadata: { language: 'typescript' }
      });

      // Then
      expect(result.conforms).toBe(true);
      expect(result.results).toHaveLength(0);
    });

    it('should fail when injection would break syntax', async () => {
      // Given
      const invalidInjection = {
        mode: 'replace',
        target: 'constructor(',
        content: 'invalid syntax here'  // Will break constructor
      };

      // When
      const result = await validator.validateInjectionOperation({
        operation: invalidInjection,
        template: 'class template',
        metadata: { language: 'typescript' }
      });

      // Then
      expect(result.conforms).toBe(false);
      expect(result.results[0].constraint).toBe('inject:syntaxViolation');
    });
  });

  describe('Given template inheritance', () => {
    it('should detect circular inheritance', async () => {
      // Given
      const circularInheritance = {
        childTemplate: 'child.njk',
        parentTemplate: 'parent.njk',
        inheritanceChain: ['child', 'parent', 'grandparent', 'child'] // Circular!
      };

      // When
      const result = await validator.validateTemplateInheritance(circularInheritance);

      // Then
      expect(result.conforms).toBe(false);
      expect(result.results[0].constraint).toBe('tmpl:circularInheritance');
      expect(result.results[0].message).toContain('circular inheritance detected');
    });
  });

  describe('Given performance requirements', () => {
    it('should handle 100k triples within 10 seconds', async () => {
      // Given
      const largeDataset = generateTriples(100000);
      const maxDuration = 10000; // 10 seconds

      // When
      const startTime = performance.now();
      const result = await validator.validateLargeDataset(largeDataset);
      const duration = performance.now() - startTime;

      // Then
      expect(duration).toBeLessThan(maxDuration);
      expect(result.throughput).toBeGreaterThan(10000); // > 10k triples/sec
    });
  });
});
```

### Example 12: Integration Test with Real Templates

```typescript
// Integration test with actual template files
describe('Real Template Integration', () => {
  const templatesPath = './test-fixtures/templates';
  const outputPath = './test-output';

  beforeEach(async () => {
    // Setup test environment
    await fs.ensureDir(outputPath);
    await fs.copy('./test-fixtures', outputPath);
  });

  it('should validate complete template generation workflow', async () => {
    // 1. Discovery phase
    const generators = await discoverGenerators(templatesPath);
    expect(generators).toHaveLength(3);

    // 2. Validation phase
    const validator = new SHACLIntegrationValidator({ mode: 'soft' });

    for (const generator of generators) {
      const validationResult = await validator.validateGeneratorConfig({
        discoveredGenerators: [generator],
        discoveryPath: templatesPath
      });

      expect(validationResult.conforms).toBe(true);
    }

    // 3. Generation phase with injection
    const selectedGenerator = generators.find(g => g.name === 'typescript-service');
    const generationContext = {
      generator: selectedGenerator,
      templateData: { serviceName: 'UserService', entities: ['User', 'Role'] },
      injections: [
        { mode: 'after', target: 'export class', content: '// Generated service' }
      ]
    };

    // 4. Validate injection operations
    for (const injection of generationContext.injections) {
      const injectionResult = await validator.validateInjectionOperation({
        operation: injection,
        template: selectedGenerator.templates['service'],
        metadata: { generator: selectedGenerator.name }
      });

      expect(injectionResult.conforms).toBe(true);
    }

    // 5. Execute generation
    const artifacts = await executeGenerator(selectedGenerator, generationContext);

    // 6. Validate output artifacts
    expect(artifacts).toHaveProperty('UserService.ts');
    expect(artifacts['UserService.ts']).toContain('// Generated service');
    expect(artifacts['UserService.ts']).toContain('export class UserService');
  });
});
```

## Configuration Examples

### Example 13: Environment-Specific Configurations

```typescript
// Development configuration
const devValidator = new SHACLIntegrationValidator({
  mode: 'soft',
  reportingLevel: 'verbose',
  enableMetrics: true,
  logLevel: 'debug',
  shapesPath: './ontologies/shacl',
  customRules: './custom-rules',
  caching: false  // Disable caching for development
});

// Production configuration
const prodValidator = new SHACLIntegrationValidator({
  mode: 'strict',
  reportingLevel: 'error-only',
  enableMetrics: false,
  logLevel: 'error',
  shapesPath: './ontologies/shacl',
  caching: true,
  performance: {
    streamingMode: true,
    parallelWorkers: 4,
    chunkSize: 10000
  }
});

// Testing configuration
const testValidator = new SHACLIntegrationValidator({
  mode: 'strict',
  reportingLevel: 'comprehensive',
  enableMetrics: true,
  logLevel: 'info',
  shapesPath: './test-shapes',
  deterministic: true,  // Ensure reproducible test results
  mockMode: true       // Use mock data for consistent tests
});
```

## Common Patterns Summary

1. **Always validate before operations**: Check injection targets, inheritance chains, and generator configs before execution
2. **Use appropriate validation modes**: Strict for production, soft for development
3. **Implement error recovery**: Provide suggestions and automatic fixes where possible
4. **Monitor performance**: Track validation time and throughput for large datasets
5. **Test comprehensively**: Use BDD-style tests with real template scenarios
6. **Configure per environment**: Different validation strictness for dev/test/prod

These examples provide a solid foundation for implementing SHACL validation in your KGEN templates and generators.