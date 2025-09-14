# KGEN Strict SHACL Validation API

## Overview

The KGEN Strict SHACL Validation system implements the 80/20 principle, focusing on the essential SHACL features that provide 80% of validation value:

- **Closed shapes** (`sh:closed true`) - No unauthorized properties
- **Cardinality constraints** (`sh:minCount`, `sh:maxCount`) - Enforce property counts
- **Datatype constraints** (`sh:datatype`) - Type safety
- **Class constraints** (`sh:class`) - Relationship validation
- **Pattern constraints** (`sh:pattern`) - Format validation
- **Template-shape co-location** - Ensure every template has validation
- **Drift detection** - Fail CI/CD on semantic drift

## Quick Start

```javascript
import { createSHACLSystem, validateStrictSHACL } from '@kgen/core/shacl';

// Quick validation
const result = await validateStrictSHACL('data.ttl', 'shapes.ttl');
console.log('Valid:', result.conforms);

// Full system
const system = createSHACLSystem();
const projectReport = await system.validateProject('/path/to/project');
```

## Core Validator API

### StrictSHACLValidator

The main validation engine with fail-closed semantics.

```javascript
import { StrictSHACLValidator } from '@kgen/core/shacl';

const validator = new StrictSHACLValidator();

// Validate RDF graphs
const report = await validator.validateStrict(dataGraph, shapesGraph);

// Validate files
const report = await validator.validateFiles('data.ttl', 'shapes.ttl');
```

#### Validation Report Format

```javascript
{
  conforms: true,           // Overall validation result
  results: [],              // Array of violations (empty if valid)
  duration: 45.2,           // Validation time in milliseconds
  timestamp: '2024-01-15T10:30:00.000Z',
  resultCount: 0,           // Total violation count
  violationCount: 0,        // Error-level violations
  warningCount: 0           // Warning-level violations
}
```

#### Violation Object Format

```javascript
{
  id: 'violation-1',
  type: 'ClosedShapeViolation',
  focusNode: 'ex:person1',
  shape: 'ex:PersonShape',
  message: 'Closed shape violation: unauthorized properties [ex:unauthorized]',
  severity: 'Violation',
  timestamp: '2024-01-15T10:30:00.000Z',
  // Type-specific fields
  unauthorizedProperties: ['ex:unauthorized']
}
```

### Validation Error Types

#### ClosedShapeViolation
Occurs when a closed shape (`sh:closed true`) has unauthorized properties.

```turtle
ex:PersonShape
  a sh:NodeShape ;
  sh:targetClass ex:Person ;
  sh:closed true ;
  sh:ignoredProperties ( rdf:type ) ;
  sh:property [
    sh:path ex:name ;
    sh:datatype xsd:string ;
  ] .
```

#### MinCountConstraintViolation / MaxCountConstraintViolation
Property cardinality violations.

```turtle
ex:PropertyShape
  sh:path ex:stakeholder ;
  sh:class ex:Person ;
  sh:minCount 2 ;           # Must have at least 2
  sh:maxCount 5 ;           # Must have at most 5
  sh:message "Project must have 2-5 stakeholders" ;
```

#### DatatypeConstraintViolation
Value doesn't match required datatype.

```turtle
ex:PropertyShape
  sh:path ex:age ;
  sh:datatype xsd:integer ; # Must be integer
```

#### ClassConstraintViolation
Value is not an instance of required class.

```turtle
ex:PropertyShape
  sh:path ex:manager ;
  sh:class ex:Person ;      # Must be a Person
```

#### PatternConstraintViolation
String doesn't match regex pattern.

```turtle
ex:PropertyShape
  sh:path ex:email ;
  sh:pattern "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$" ;
```

## Template-Shape Co-location API

### TemplateShapeColocator

Ensures every template has a corresponding SHACL shape file.

```javascript
import { TemplateShapeColocator } from '@kgen/core/shacl';

const colocator = new TemplateShapeColocator({
  templateExtensions: ['.hbs', '.handlebars', '.mustache'],
  shapeExtension: '.shape.ttl',
  strictMode: true  // Fail if templates lack shapes
});

// Discover template-shape pairs
const discovery = await colocator.discoverTemplatePairs('/templates');
console.log(`Coverage: ${discovery.coveragePercent}%`);

// Validate all pairs
const validation = await colocator.validateAllPairs('/templates', '/test-data');
```

#### Discovery Report Format

```javascript
{
  pairs: [
    {
      template: '/templates/user-form.hbs',
      shape: '/templates/user-form.shape.ttl',
      templateName: 'user-form',
      status: 'paired'
    }
  ],
  orphanedTemplates: [],     // Templates without shapes
  orphanedShapes: [],        // Shapes without templates
  totalTemplates: 10,
  pairedCount: 9,
  coveragePercent: 90.0
}
```

### Naming Convention

Templates and shapes follow this co-location pattern:

```
templates/
├── user-profile.hbs          # Template
├── user-profile.shape.ttl    # Corresponding shape
├── api-endpoint.mustache     # Template
├── api-endpoint.shape.ttl    # Corresponding shape
```

## Drift Detection API

### DriftDetector

Detects semantic drift in knowledge graphs between builds.

```javascript
import { DriftDetector } from '@kgen/core/shacl';

const detector = new DriftDetector({
  driftThreshold: 0.1,        // 10% drift threshold
  criticalPaths: [            // High-priority files
    'ontologies/core.ttl',
    'shapes/security.ttl'
  ]
});

// Detect drift in project
const report = await detector.detectProjectDrift('/project');

if (report.critical) {
  console.error(`Critical drift: ${report.driftScore}`);
  process.exit(1);
}
```

#### Drift Report Format

```javascript
{
  timestamp: '2024-01-15T10:30:00.000Z',
  duration: 1250.5,
  projectDir: '/project',
  driftScore: 0.075,          // Overall drift score (0-1)
  critical: false,            // Exceeds threshold?
  threshold: 0.1,

  ontologyDrift: {
    isFirstRun: false,
    filesChanged: ['core.ttl'],
    filesAdded: [],
    filesRemoved: [],
    driftScore: 0.1
  },

  shapeDrift: {
    constraintsChanged: [{
      file: 'person.shape.ttl',
      oldCount: 5,
      newCount: 6
    }],
    driftScore: 0.2
  },

  templateDrift: {
    driftDetected: true,
    orphanedTemplates: ['new-feature.hbs']
  },

  dataDrift: {
    dataFilesChanged: ['sample.ttl'],
    driftScore: 0.05
  },

  recommendations: [
    {
      type: 'VALIDATION_UPDATE',
      priority: 'HIGH',
      message: 'SHACL constraints changed. Update validation tests.'
    }
  ]
}
```

#### CI/CD Integration

```bash
# Exit with code 1 if critical drift detected
node -e "
import { checkDriftForCI } from '@kgen/core/shacl';
await checkDriftForCI(process.cwd());
"
```

## Performance Benchmarks API

### SHACLBenchmarks

Performance testing and optimization analysis.

```javascript
import { createBenchmarks } from '@kgen/core/shacl/performance-benchmarks';

const benchmarks = createBenchmarks();
const results = await benchmarks.runAll();

console.log('Benchmark Results:', results.summary);
```

#### Benchmark Categories

1. **Validation Speed**: Instances per second by dataset size
2. **Memory Usage**: Peak memory consumption patterns
3. **Cache Effectiveness**: Cache hit rates and speedup
4. **Drift Detection**: File processing throughput
5. **Co-location**: Template discovery performance

#### Performance Targets

- **Validation Speed**: >1000 instances/second for typical shapes
- **Memory Efficiency**: <10MB per 1K instances
- **Cache Speedup**: >2x on repeated validations
- **Drift Detection**: >100 files/second processing
- **Co-location**: >500 templates/second discovery

## Complete System Integration

### validateProject()

Validates entire KGEN project with all checks.

```javascript
import { validateProject } from '@kgen/core/shacl';

const report = await validateProject('/path/to/kgen/project', {
  driftThreshold: 0.1,
  strictMode: true
});

console.log('Project Valid:', report.overall.conforms);
console.log('Issues:', report.overall.issues);
console.log('Drift Score:', report.overall.driftScore);
```

#### Project Validation Flow

1. **Template-Shape Pairs**: Discover and validate all pairs
2. **Shape Syntax**: Validate SHACL syntax for all shapes
3. **Sample Data**: Validate test data against shapes
4. **Drift Detection**: Compare with previous build baseline
5. **Overall Assessment**: Combined conformance decision

## Error Handling

### SHACLValidationError

Thrown on validation system errors (not validation failures).

```javascript
import { SHACLValidationError } from '@kgen/core/shacl';

try {
  await validator.validateFiles('invalid.ttl', 'broken.shape.ttl');
} catch (error) {
  if (error instanceof SHACLValidationError) {
    console.error('Validation system error:', error.message);
    console.error('Caused by:', error.cause);
  }
}
```

### Common Error Scenarios

- **Invalid RDF/SHACL syntax**: Parse errors in input files
- **Missing files**: Referenced files don't exist
- **Permission errors**: Cannot read/write cache files
- **Memory exhaustion**: Dataset too large for available memory

## Best Practices

### Shape Design

1. **Use closed shapes** for strict validation
2. **Provide meaningful error messages** with `sh:message`
3. **Keep shapes focused** - one concept per shape
4. **Use appropriate cardinalities** - avoid over-constraining

### Template Co-location

1. **Follow naming conventions** exactly
2. **Create shapes alongside templates**
3. **Test with representative data**
4. **Maintain 100% coverage** in strict mode

### Performance Optimization

1. **Cache validation results** for repeated runs
2. **Use batch validation** for multiple files
3. **Monitor memory usage** with large datasets
4. **Profile critical paths** with benchmarks

### CI/CD Integration

1. **Set appropriate drift thresholds** (5-15% typical)
2. **Monitor baseline file sizes** to prevent bloat
3. **Review drift reports** before releases
4. **Update documentation** when shapes change

## Version Compatibility

- **SHACL Version**: W3C Recommendation (2017)
- **N3.js Version**: ^1.17.2
- **Node.js**: >=18.0.0
- **KGEN Core**: 1.0.0+

## Supported SHACL Features

✅ **Implemented (80/20 Focus)**:
- `sh:NodeShape` with `sh:targetClass`
- `sh:property` with `sh:path`
- `sh:minCount`, `sh:maxCount`
- `sh:datatype`, `sh:class`
- `sh:pattern` (regex)
- `sh:closed` with `sh:ignoredProperties`
- `sh:message` (custom error messages)

❌ **Not Implemented (Outside 80/20)**:
- `sh:or`, `sh:and`, `sh:not` (logical operators)
- `sh:qualifiedValueShape` (qualified cardinality)
- `sh:sparql` (SPARQL-based constraints)
- `sh:js` (JavaScript-based constraints)
- Complex path expressions beyond simple properties
- SHACL-AF (Advanced Features)

This focused approach provides robust validation for 90%+ of real-world use cases while maintaining high performance and reliability.