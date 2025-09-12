# KGEN Feature Files for BDD Testing

This directory contains comprehensive Gherkin feature files for testing all aspects of the KGEN system using Behavior-Driven Development (BDD) with vitest-cucumber.

## Directory Structure

```
tests/features/
├── cli/                          # CLI command testing
│   ├── kgen-cli-commands.feature       # Basic CLI commands
│   └── drift-detection.feature         # Drift detection functionality
├── core/                         # Core engine testing
│   ├── kgen-core-functionality.feature # Main functionality from VISTEST-CUCUMBER.md
│   ├── content-addressed-storage.feature # CAS system
│   ├── validation-engine.feature       # SHACL validation
│   ├── artifact-generation.feature     # Artifact generation
│   └── provenance-attestation.feature  # Security and provenance
├── templates/                    # Template engine testing
│   └── template-engine.feature         # Nunjucks templates and rendering
├── rules/                        # Rules engine testing
│   └── compliance-engine.feature       # N3 rules and compliance
└── integration/                  # End-to-end testing
    └── end-to-end-workflows.feature    # Complete workflows
```

## Tag Organization

### Primary Functional Areas
- `@core` - Core KGEN engine functionality
- `@cli` - Command-line interface features
- `@templates` - Template engine and rendering
- `@rules` - Rules engine and compliance
- `@integration` - End-to-end workflows

### Specific Capabilities
- `@artifacts` - Artifact generation and management
- `@validation` - SHACL and other validation
- `@drift` - Drift detection and monitoring
- `@provenance` - Provenance tracking and attestation
- `@cas` - Content-addressed storage
- `@compliance` - Regulatory and governance compliance

### Technical Aspects
- `@deterministic` - Deterministic behavior testing
- `@performance` - Performance and scalability
- `@security` - Security and cryptographic features
- `@shacl` - SHACL-specific validation
- `@n3` - N3 rules and reasoning

### Quality Levels
- `@basic` - Basic functionality tests
- `@advanced` - Advanced feature tests
- `@edge-cases` - Edge case and error handling
- `@regression` - Regression testing scenarios

### Compliance Frameworks
- `@gdpr` - GDPR privacy compliance
- `@hipaa` - HIPAA healthcare compliance
- `@sox` - SOX financial compliance
- `@scrum-at-scale` - Scrum@Scale governance
- `@roberts-rules` - Robert's Rules of Order

### Document Types
- `@office` - Microsoft Office document generation
- `@latex` - LaTeX document generation
- `@multi-format` - Multi-format output support

### Operations
- `@generation` - Artifact generation
- `@semantic` - Semantic processing
- `@cicd` - CI/CD integration
- `@monitoring` - Monitoring and observability

## Running Tests

### Basic Test Execution
```bash
# Run all features
npm test

# Run specific feature area
npm test -- --grep "@cli"
npm test -- --grep "@core"
npm test -- --grep "@templates"

# Run by capability
npm test -- --grep "@artifacts"
npm test -- --grep "@validation"
npm test -- --grep "@drift"
```

### Focused Testing
```bash
# Run deterministic tests only
npm test -- --grep "@deterministic"

# Run performance tests
npm test -- --grep "@performance"

# Run compliance tests
npm test -- --grep "@compliance"

# Run basic functionality tests
npm test -- --grep "@basic"
```

### Integration Testing
```bash
# Run end-to-end workflows
npm test -- --grep "@e2e"

# Run CI/CD integration tests
npm test -- --grep "@cicd"

# Run multi-environment tests
npm test -- --grep "@multi-environment"
```

## Test Implementation Pattern

Each feature file follows this pattern:

1. **Feature Description**: Clear business value statement
2. **Background**: Common setup for all scenarios
3. **Scenarios**: Individual test cases with Given-When-Then structure
4. **Scenario Outlines**: Parameterized tests with examples tables
5. **Tags**: Comprehensive tagging for test organization

## Key Testing Principles

1. **Truth Protocol**: All tests verify actual behavior, not claimed behavior
2. **Deterministic Verification**: Hash-based validation for reproducible results
3. **Comprehensive Coverage**: All KGEN components and workflows
4. **Real-world Scenarios**: Tests based on actual usage patterns
5. **Compliance Focus**: Regulatory and governance requirements

## Example Test Execution

```typescript
import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber'

const feature = await loadFeature('./tests/features/core/kgen-core-functionality.feature')

describeFeature(feature, ({ Scenario, ScenarioOutline }) => {
  Scenario('Deterministic Artifact Generation', ({ Given, When, Then, And }) => {
    Given('the template "_templates/code/component.njk" exists', () => {
      // Setup test template
    })
    
    When('I run the KGEN command {string} and capture the output file path', (command) => {
      // Execute KGEN command
    })
    
    Then('the first hash must be identical to the second hash', () => {
      // Verify deterministic generation
    })
  })
})
```

## Integration with KGEN Development

These feature files are designed to:

1. **Validate Migration**: Ensure all capabilities from 'unjucks' prototype are correctly implemented
2. **Gate CI/CD**: Provide automated testing for continuous integration
3. **Document Behavior**: Serve as living documentation of KGEN capabilities
4. **Support TDD**: Enable test-driven development practices
5. **Ensure Compliance**: Validate regulatory and governance requirements

## Contributing

When adding new features to KGEN:

1. Create corresponding feature file scenarios
2. Use appropriate tags for organization
3. Follow the Given-When-Then pattern
4. Include both positive and negative test cases
5. Add scenario outlines for parameterized testing
6. Update this README with new tags or patterns