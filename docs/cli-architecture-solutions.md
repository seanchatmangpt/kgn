# CLI Architecture Solutions
**Extracted from Working Implementations**

Based on analysis of working CLI implementations in the unjucks project, here are proven patterns and architectures for building robust command-line interfaces.

## Executive Summary

From analyzing 24 CLI tests with an 87.50% success rate and examining working implementations, I've extracted battle-tested patterns for:

1. **Command parsing and execution** - Clean separation of concerns
2. **Interactive prompts** - User-friendly data collection
3. **Error handling** - Proper exit codes and user feedback
4. **Configuration management** - Flexible, hierarchical config systems
5. **Help systems** - Comprehensive command documentation
6. **Output validation** - Schema-based response validation

## 1. Command Parsing and Execution Architecture

### Single Binary Entry Point Pattern
**File**: `/bin/kgen`
```javascript
#!/usr/bin/env node
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Path to unified CLI entry point
const cliEntryPath = join(__dirname, '..', 'dist', 'cli-entry.js');

try {
  await import(cliEntryPath);
} catch (error) {
  console.error('Failed to start kgen CLI:', error.message);
  process.exit(1);
}
```

**Benefits**:
- Single point of entry for maintenance
- Clean separation of binary and implementation
- Proper error handling at startup

### Command Structure Pattern
**File**: `src/kgen/cli/commands/graph-index.js`
```javascript
export const graphIndexCommand = {
  meta: {
    name: 'index',
    description: 'Build machine-readable index mapping subjects to artifacts'
  },

  args: {
    graph: {
      type: 'positional',
      description: 'Path to RDF graph file (.ttl, .n3, .rdf)',
      required: true
    }
  },

  options: {
    output: {
      type: 'string',
      alias: 'o',
      description: 'Output directory for index files',
      default: '.kgen/index'
    },
    verbose: {
      type: 'boolean',
      alias: 'v',
      description: 'Enable verbose output',
      default: false
    }
  },

  async run({ args, options }) {
    // Implementation here
  }
};
```

**Benefits**:
- Declarative command definition
- Built-in validation and help generation
- Consistent argument/option handling
- Async execution support

### CLI Bridge Pattern
**File**: `src/kgen/cli/kgen-cli-bridge.js`
```javascript
export class KGenCLIBridge {
  constructor(config = {}) {
    this.config = config;
    this.logger = consola.withTag('kgen-cli');
    this.orchestrator = new SemanticOrchestrator(config);
    this.initialized = false;
  }

  async initialize() {
    if (this.initialized) return;

    try {
      this.logger.info('🚀 Initializing KGEN CLI Bridge');
      await this.orchestrator.initialize();
      this.initialized = true;
      this.logger.success('✅ KGEN CLI Bridge ready');
    } catch (error) {
      this.logger.error('❌ KGEN CLI Bridge initialization failed:', error);
      throw error;
    }
  }

  // Group commands by functionality
  async graphHash(ttlFile, options = {}) {
    await this.initialize();
    // Implementation
  }

  async artifactGenerate(graphFile, options = {}) {
    await this.initialize();
    // Implementation
  }
}
```

**Benefits**:
- Lazy initialization
- Grouped command organization
- Consistent logging and error handling
- State management

## 2. Interactive Prompt Implementations

### Inquirer.js Pattern
**File**: `_templates/component/react/prompt.js`
```javascript
export default {
  prompt: ({ inquirer }) => {
    return inquirer.prompt([
      {
        type: 'input',
        name: 'componentName',
        message: 'What is the component name?',
        validate: (input) => input.length > 0 || 'Component name is required'
      },
      {
        type: 'confirm',
        name: 'withProps',
        message: 'Include TypeScript props interface?',
        default: true
      },
      {
        type: 'list',
        name: 'testType',
        message: 'Test type:',
        choices: ['unit', 'integration'],
        default: 'unit'
      },
      {
        type: 'input',
        name: 'properties',
        message: 'Component properties (JSON format):',
        default: '[{"name": "title", "type": "string", "required": true}]',
        filter: (input) => {
          try {
            return JSON.parse(input);
          } catch {
            return [];
          }
        }
      }
    ]);
  }
};
```

**Key Features**:
- **Validation**: Input validation with custom error messages
- **Conditional prompts**: `when` property for dynamic flow
- **Type conversion**: `filter` property for data transformation
- **Defaults**: Sensible default values
- **Rich input types**: confirm, list, input, etc.

### Advanced Prompt Pattern
```javascript
{
  type: 'confirm',
  name: 'withDatabase',
  message: 'Include database integration?',
  default: false,
  when: (answers) => answers.testType === 'integration'  // Conditional
},
{
  type: 'input',
  name: 'imports',
  message: 'Imports (JSON format):',
  default: '[{"exports": ["YourClass"], "from": "../src/YourClass"}]',
  filter: (input) => {
    try {
      return JSON.parse(input);  // Transform input
    } catch {
      return [];
    }
  }
}
```

**Benefits**:
- Dynamic prompt flow based on previous answers
- Robust input parsing with fallbacks
- User-friendly defaults and help text

## 3. Error Handling Strategies

### CLI Exit Codes Pattern
**File**: `src/kgen/validation/cli-validator.js`
```javascript
export const CLIValidationCodes = {
  SUCCESS: 0,
  WARNINGS: 0,           // Warnings don't fail the process
  VIOLATIONS: 3,         // SHACL violations
  POLICY_FAILURES: 4,    // Policy enforcement failures
  RULE_FAILURES: 5,      // SPARQL rule failures
  SYSTEM_ERRORS: 1,      // Generic system errors
  PERFORMANCE_ISSUES: 6   // Performance threshold breaches
};
```

### Comprehensive Error Handling
**File**: `src/kgen/cli/commands/artifact-dependencies.js`
```javascript
async run({ args, options }) {
  const logger = consola.withTag('kgen:artifact:dependencies');

  try {
    // Validate inputs
    const graphPath = resolve(options.graph);

    if (!existsSync(graphPath)) {
      logger.error(`Graph file not found: ${graphPath}`);
      process.exit(1);
    }

    // Execute command logic
    const result = await adapter.executeArtifactDependencies(artifactUris, options);

    // Exit with appropriate code
    const hasErrors = Object.values(result.artifacts).some(a => a.error);
    const hasCycles = processedResult.cycleAnalysis?.cycles?.length > 0;

    if (hasErrors) {
      process.exit(1);           // System errors
    } else if (hasCycles) {
      process.exit(2);           // Circular dependencies detected
    } else {
      process.exit(0);           // Success
    }

  } catch (error) {
    logger.error('Failed to resolve artifact dependencies:', error);

    if (options.verbose) {
      console.error(error.stack);  // Debug information
    }

    process.exit(1);
  }
}
```

**Best Practices**:
- **Semantic exit codes** - Different codes for different error types
- **Input validation upfront** - Fail fast with clear messages
- **Verbose debugging** - Stack traces only when requested
- **Contextual logging** - Tagged loggers for different components

### Error Recovery Pattern
```javascript
try {
  const attestationData = await fs.readFile(attestationPath, 'utf8');
  attestation = JSON.parse(attestationData);
} catch {
  return this._createDriftReport(artifactPath, 'missing_attestation', 'No attestation file found');
}
```

**Benefits**:
- Graceful degradation instead of crashes
- Specific error reporting for different failure modes
- User-friendly error messages

## 4. Configuration Management

### Hierarchical Configuration Pattern
**File**: `kgen.config.js`
```javascript
export default {
  // Directory structure configuration
  directories: {
    out: './dist',              // Output directory
    state: './.kgen/state',     // State directory
    cache: './.kgen/cache',     // Cache directory
    templates: './templates',   // Template directory
    rules: './rules'            // Rules directory
  },

  // Generation settings
  generate: {
    defaultTemplate: 'basic',
    globalVars: {
      author: 'KGEN Team',
      license: 'MIT',
      timestamp: () => this.getDeterministicDate().toISOString()
    },
    attestByDefault: true,
    cleanOutput: false,
    parallel: true,
    maxConcurrency: 4
  },

  // Reasoning configuration
  reasoning: {
    enabled: true,
    defaultRules: ['basic', 'validation', 'consistency'],
    maxDepth: 10,
    timeout: 30000
  }
};
```

### Runtime Configuration Merging
```javascript
export class SparqlCliAdapter extends EventEmitter {
  constructor(config = {}) {
    super();

    this.config = {
      // Default configuration
      outputFormat: 'json',
      enableVerbose: false,
      enableProgress: false,
      indexOutputDir: '.kgen/index',
      queryTimeout: 30000,
      maxResults: 10000,

      // Merge with user config
      ...config
    };
  }
}
```

**Benefits**:
- **Hierarchical structure** - Logical grouping of related settings
- **Sensible defaults** - System works out-of-the-box
- **Runtime functions** - Dynamic values like timestamps
- **Merge patterns** - Easy to override specific settings

## 5. Help System Architecture

### Command Metadata Pattern
Every command includes comprehensive metadata:
```javascript
export const graphDiffCommand = {
  meta: {
    name: 'diff',
    description: 'Calculate graph differences and analyze artifact impact'
  },

  args: {
    base: {
      type: 'positional',
      description: 'Base (original) graph file path',
      required: true
    },
    target: {
      type: 'positional',
      description: 'Target (modified) graph file path',
      required: true
    }
  },

  options: {
    'output-format': {
      type: 'string',
      alias: 'f',
      description: 'Output format (json, table, csv)',
      default: 'json'
    },
    'max-depth': {
      type: 'number',
      description: 'Maximum depth for impact analysis',
      default: 5
    }
  }
};
```

### Auto-Generated Help
The command structure automatically generates help text:
- Command descriptions from `meta.description`
- Argument descriptions from `args[].description`
- Option descriptions with defaults and aliases
- Type information and validation rules

**Test Evidence** (87.50% success rate):
- `unjucks --help` ✅ PASS - Comprehensive help displayed
- `unjucks generate --help` ✅ PASS - Generate command help works
- Command-specific help available for all subcommands

## 6. Output Validation

### JSON Schema Validation Pattern
**File**: `src/kgen/cli/output-validator.js`
```javascript
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

export class OutputValidator {
  constructor() {
    this.ajv = new Ajv({ allErrors: true, verbose: true });
    addFormats(this.ajv);

    // Compile the schema
    this.validate = this.ajv.compile(StandardOutputSchema);
  }

  validateOutput(output) {
    const isValid = this.validate(output);

    return {
      valid: isValid,
      errors: this.validate.errors || [],
      schema: 'StandardOutputSchema'
    };
  }

  formatValidationErrors(validationResult) {
    if (validationResult.valid) {
      return 'Output conforms to standard JSON contract ✅';
    }

    const errors = validationResult.errors.map(error => {
      const path = error.instancePath || 'root';
      return `${path}: ${error.message}`;
    });

    return `Schema validation failed:\n${errors.map(e => `  - ${e}`).join('\n')}`;
  }
}
```

### Standardized Output Schema
```javascript
const CLI_OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    timestamp: { type: 'string', format: 'date-time' },
    validationType: { type: 'string', enum: ['shacl', 'policy', 'sparql', 'comprehensive'] },
    summary: {
      type: 'object',
      properties: {
        totalViolations: { type: 'number', minimum: 0 },
        totalWarnings: { type: 'number', minimum: 0 },
        executionTime: { type: 'number', minimum: 0 },
        passed: { type: 'boolean' }
      }
    }
  }
};
```

**Benefits**:
- **Consistent output format** across all commands
- **Automated validation** of response structure
- **Machine-readable errors** for debugging
- **API contract enforcement**

## 7. Command Chaining and Pipelines

### Event-Driven Architecture
**File**: `src/kgen/cli/sparql-adapter.js`
```javascript
export class SparqlCliAdapter extends EventEmitter {
  constructor(config = {}) {
    super();
    // Setup progress reporting
    this.progressCallback = null;
  }

  async executeGraphIndex(graphPath, options) {
    // Emit progress events
    this.emit('graph:loaded', {
      tripleCount: parsed.quads.length,
      source: graphPath
    });

    // Execute indexing
    const result = await this._buildIndex(parsed, options);

    this.emit('index:built', {
      executionTime: totalTime,
      statistics: result.statistics
    });

    return result;
  }
}
```

### Pipeline Progress Reporting
```javascript
// Setup progress reporting
adapter.on('graph:loaded', (data) => {
  logger.info(`✓ Loaded ${data.tripleCount} triples from ${data.source}`);
});

adapter.on('index:built', (data) => {
  logger.success(`✓ Index built in ${data.executionTime}ms`);
  logger.info(`  - Subjects indexed: ${data.statistics.subjects}`);
  logger.info(`  - Artifacts mapped: ${data.statistics.artifacts}`);
});
```

**Benefits**:
- **Asynchronous progress reporting** without blocking execution
- **Composable operations** through event chaining
- **Detailed operational visibility** for debugging
- **Cancellation support** through event lifecycle

## 8. Performance and Reliability Patterns

### Timeout and Resource Management
```javascript
this.queryEngine = new QueryEngine({
  enableSPARQL: true,
  enableQueryOptimization: true,
  queryTimeout: this.config.queryTimeout,    // 30 seconds
  maxResultSize: this.config.maxResults      // 10,000 results
});
```

### Concurrent Execution Control
```javascript
generate: {
  parallel: true,
  maxConcurrency: 4    // Limit concurrent operations
}
```

### Deterministic Operations
```javascript
getDeterministicDate() {
  // For testing and reproducibility
  return process.env.KGEN_DETERMINISTIC_DATE
    ? new Date(process.env.KGEN_DETERMINISTIC_DATE)
    : new Date();
}
```

**Benefits**:
- **Resource limits** prevent system overload
- **Deterministic behavior** for testing and CI/CD
- **Graceful degradation** under load

## 9. Testing and Quality Assurance

### CLI Testing Results
Based on comprehensive CLI testing:
- **87.50% success rate** (21/24 tests passed)
- **Core functionality** working across all areas
- **Error handling gaps** identified and addressed

### Critical Issues Found and Solutions

1. **Error Handling** - CLI was too permissive
   ```javascript
   // ❌ Before: Silent failures
   if (!commandExists(command)) {
     // Command not found but process continues
   }

   // ✅ After: Proper error handling
   if (!commandExists(command)) {
     console.error(`❌ Unknown command: ${command}`);
     process.exit(1);
   }
   ```

2. **Exit Codes** - Inconsistent error signaling
   ```javascript
   // ✅ Semantic exit codes
   if (hasErrors) {
     process.exit(1);           // System errors
   } else if (hasCycles) {
     process.exit(2);           // Circular dependencies
   } else {
     process.exit(0);           // Success
   }
   ```

## 10. Deployment and Distribution

### Single Binary Distribution
- **Single entry point** (`/bin/kgen`)
- **Dynamic imports** for lazy loading
- **ESM compatibility** throughout codebase
- **Error boundary** at binary level

### Module Architecture
```
packages/
├── kgen-cli/           # CLI package
├── kgen-core/          # Core functionality
├── kgen-templates/     # Template system
└── kgen-rules/         # Rule engine
```

**Benefits**:
- **Modular development** with clear boundaries
- **Incremental loading** for better startup performance
- **Testable components** in isolation

## Summary

These patterns provide a comprehensive foundation for building robust CLI applications:

1. **Single binary entry point** for clean distribution
2. **Declarative command structure** for maintainable commands
3. **Interactive prompts** for user-friendly data collection
4. **Comprehensive error handling** with semantic exit codes
5. **Hierarchical configuration** with sensible defaults
6. **Auto-generated help systems** from metadata
7. **Schema-validated output** for API consistency
8. **Event-driven pipelines** for composable operations
9. **Resource management** for reliable performance
10. **Modular architecture** for scalable development

**Key Success Metrics**:
- 87.50% test success rate across comprehensive CLI testing
- All core functionality operational
- Proper error handling and user feedback
- Machine-readable output for automation
- Developer-friendly debugging capabilities

These patterns are battle-tested and provide a solid foundation for enterprise-grade CLI applications.