@generator @help @documentation @cli @kgen
Feature: KGEN Generator Help and Documentation System
  As an autonomous agent or developer
  I want comprehensive help and documentation for generators with JSON APIs
  So that I can understand and effectively use KGEN generators for knowledge graph compilation

  Background:
    Given the KGEN system is initialized with deterministic configuration
    And the following generators exist in "templates/":
      | name                | description                          | variables           | ontologies      | examples        |
      | rdf-component       | RDF-based React component           | name, ontologyUri   | rdfs, owl       | UserProfile     |
      | sparql-service      | SPARQL endpoint service generator    | endpoint, operations| sparql          | /api/query      |
      | owl-ontology        | OWL ontology structure generator     | namespace, classes  | owl, rdfs, rdf  | PersonOntology  |
      | jsonld-transformer  | JSON-LD transformation utilities     | baseUri, context    | jsonld          | SchemaTransform |

  @general-help @json-output
  Scenario: Display general KGEN generators help with JSON output
    When I run "kgen generators help"
    Then the JSON output should contain comprehensive help information:
      | success              | true                           |
      | operation            | generators:help                |
      | data.system.name     | KGEN Generator System          |
      | data.system.version  | Current KGEN version           |
    And general usage information should be provided:
      | data.usage.commands[0].name        | discover              |
      | data.usage.commands[0].description | Discover generators   |
      | data.usage.commands[1].name        | list                  |
      | data.usage.commands[1].description | List available generators |
    And global options should be documented:
      | data.globalOptions[0].name        | --templates-dir       |
      | data.globalOptions[0].description | Templates directory   |
    And quick start examples should be included:
      | data.quickStart[0] | kgen generators discover                    |
      | data.quickStart[1] | kgen generators execute rdf-component --help|

  @command-specific-help @detailed-documentation
  Scenario: Display detailed help for specific generator commands
    When I run "kgen generators execute --help"
    Then the JSON should contain detailed command documentation:
      | success                     | true                           |
      | operation                   | generators:help                |
      | data.command.name           | execute                        |
      | data.command.description    | Execute generator with variables|
    And argument specifications should be provided:
      | data.arguments[0].name      | generator                      |
      | data.arguments[0].type      | string                         |
      | data.arguments[0].required  | true                           |
      | data.arguments[0].description| Generator name to execute     |
    And all options should be documented with examples:
      | data.options[0].name        | --variables-json               |
      | data.options[0].type        | string                         |
      | data.options[0].description | JSON string with variables     |
      | data.options[0].example     | '{"name":"UserProfile"}'       |

  @generator-specific-help @comprehensive-metadata
  Scenario: Display comprehensive help for specific generator
    When I run "kgen generators help rdf-component"
    Then the JSON should contain generator-specific documentation:
      | success                    | true                           |
      | operation                  | generators:help                |
      | data.generator.name        | rdf-component                  |
      | data.generator.description | RDF-based React component     |
      | data.generator.version     | Current generator version      |
    And variable documentation should be detailed:
      | data.variables[0].name        | name                          |
      | data.variables[0].type        | string                        |
      | data.variables[0].required    | true                          |
      | data.variables[0].description | Component name in PascalCase  |
      | data.variables[0].validation  | /^[A-Z][a-zA-Z0-9]*$/        |
    And ontology requirements should be specified:
      | data.ontologies[0].uri        | http://www.w3.org/2000/01/rdf-schema# |
      | data.ontologies[0].prefix     | rdfs                                   |
      | data.ontologies[0].required   | true                                   |
    And usage examples should be provided:
      | data.examples[0].command      | kgen generators execute rdf-component --name UserProfile |
      | data.examples[0].description  | Generate basic RDF component                             |

  @interactive-help @searchable-documentation
  Scenario: Interactive help browser with search capabilities
    When I run "kgen generators help --interactive"
    Then the JSON should provide interactive help structure:
      | success                  | true                        |
      | operation                | generators:help             |
      | data.interactiveMode     | true                        |
      | data.sections[0].name    | Getting Started             |
      | data.sections[0].topics  | Array of available topics   |
    And search functionality should be available:
      | data.searchCommands.searchTopics     | Search help topics      |
      | data.searchCommands.searchGenerators | Search generators       |
      | data.searchCommands.searchExamples   | Search usage examples   |
    When I search with "--search ontology"
    Then ontology-related help topics should be returned:
      | data.searchResults[0].type    | generator                  |
      | data.searchResults[0].name    | owl-ontology               |
      | data.searchResults[0].relevance| numerical score           |

  @contextual-help @project-aware
  Scenario: Show contextual help based on current project environment
    Given the current directory contains "package.json" with React dependencies
    And the project has RDF data files in "data/" directory
    When I run "kgen generators help --context-aware"
    Then the JSON should include project-specific recommendations:
      | success                           | true                        |
      | operation                         | generators:help             |
      | data.projectContext.type          | react-rdf-project           |
      | data.projectContext.confidence    | 0.85                        |
    And relevant generators should be highlighted:
      | data.recommendations[0].generator | rdf-component               |
      | data.recommendations[0].reason    | Matches React + RDF project |
      | data.recommendations[0].priority  | high                        |
    And context-specific quick start should be provided:
      | data.contextualQuickStart[0] | kgen generators execute rdf-component --name UserProfile |

  @error-help @troubleshooting
  Scenario: Provide helpful error explanations with recovery suggestions
    When I run "kgen generators execute non-existent-generator"
    And the command fails with "Generator not found" error
    Then the error response should include comprehensive help:
      | success               | false                           |
      | error.code            | GENERATOR_NOT_FOUND            |
      | error.helpAvailable   | true                           |
      | error.help.suggestions[0] | Use 'kgen generators list' to see available generators |
      | error.help.similarGenerators[0].name | rdf-component     |
      | error.help.similarGenerators[0].score| 0.6               |
    And troubleshooting steps should be provided:
      | error.help.troubleshooting[0] | Check templates directory exists |
      | error.help.troubleshooting[1] | Verify generator name spelling   |
      | error.help.troubleshooting[2] | Run discovery to refresh cache   |

  @variable-documentation @semantic-validation
  Scenario: Display detailed variable documentation with semantic validation rules
    When I run "kgen generators help rdf-component --variables"
    Then the JSON should contain comprehensive variable information:
      | success                           | true                        |
      | operation                         | generators:help             |
      | data.focus                        | variables                   |
    And each variable should have detailed documentation:
      | data.variables[0].name            | name                        |
      | data.variables[0].semanticType    | ComponentIdentifier         |
      | data.variables[0].validation.pattern | /^[A-Z][a-zA-Z0-9]*$/   |
      | data.variables[0].validation.minLength| 3                      |
      | data.variables[0].validation.maxLength| 50                     |
    And semantic constraints should be explained:
      | data.variables[1].name            | ontologyUri                 |
      | data.variables[1].semanticType    | OWLOntologyURI              |
      | data.variables[1].validation.format | uri                      |
      | data.variables[1].validation.schemes| ["http", "https", "urn"] |
    And examples should be provided for each variable:
      | data.variables[0].examples[0]     | UserProfile                 |
      | data.variables[0].examples[1]     | ProductCatalog              |

  @template-structure-help @architectural-guidance
  Scenario: Display template structure and architectural guidance
    When I run "kgen generators help owl-ontology --templates"
    Then the JSON should show template structure information:
      | success                          | true                         |
      | operation                        | generators:help              |
      | data.focus                       | templates                    |
      | data.templateStructure[0].file   | ontology.ttl.njk            |
      | data.templateStructure[0].purpose| Main ontology definition     |
    And variable usage in templates should be documented:
      | data.templateVariables.ontology.ttl.njk[0].variable | namespace |
      | data.templateVariables.ontology.ttl.njk[0].usage    | Base URI for ontology |
    And template dependencies should be shown:
      | data.templateDependencies[0].template | shapes.ttl.njk          |
      | data.templateDependencies[0].depends  | ontology.ttl.njk        |
      | data.templateDependencies[0].condition| hasShapes: true         |

  @ontology-documentation @semantic-web-guidance
  Scenario: Display ontology-specific documentation and best practices
    When I run "kgen generators help --ontology owl"
    Then the JSON should contain ontology-specific guidance:
      | success                        | true                          |
      | operation                      | generators:help               |
      | data.ontologyFocus.uri         | http://www.w3.org/2002/07/owl#|
      | data.ontologyFocus.prefix      | owl                           |
    And relevant generators should be listed:
      | data.compatibleGenerators[0].name | owl-ontology               |
      | data.compatibleGenerators[0].features| ["reasoning", "inference"]|
    And ontological best practices should be provided:
      | data.bestPractices[0].category | URI Design                    |
      | data.bestPractices[0].recommendation | Use consistent namespace patterns |
      | data.bestPractices[1].category | Class Hierarchies             |
      | data.bestPractices[1].recommendation | Follow OWL DL restrictions    |

  @capability-documentation @feature-matrix
  Scenario: Document generator capabilities and feature matrix
    When I run "kgen generators help --capabilities"
    Then the JSON should show capability matrix:
      | success                     | true                         |
      | operation                   | generators:help              |
      | data.capabilityMatrix[0].generator | rdf-component          |
      | data.capabilityMatrix[0].capabilities.ui | true              |
      | data.capabilityMatrix[0].capabilities.validation | false     |
    And capability definitions should be provided:
      | data.capabilityDefinitions.ui.name | User Interface Generation |
      | data.capabilityDefinitions.ui.description | Generates UI components |
      | data.capabilityDefinitions.validation.name | Data Validation      |
    And feature compatibility should be documented:
      | data.featureCompatibility.sparql.generators | ["sparql-service"] |
      | data.featureCompatibility.reasoning.generators | ["owl-ontology"]|

  @version-documentation @compatibility-matrix
  Scenario: Display version compatibility and migration guidance
    When I run "kgen generators help --versions"
    Then the JSON should include version information:
      | success                       | true                          |
      | operation                     | generators:help               |
      | data.versionInfo.current      | Current KGEN version          |
      | data.versionInfo.compatibility| Version compatibility matrix  |
    And migration guidance should be provided:
      | data.migrations[0].fromVersion | 0.9.x                        |
      | data.migrations[0].toVersion   | 1.0.x                        |
      | data.migrations[0].breaking[0] | Variable naming changes      |
      | data.migrations[0].steps[0]    | Update variable names        |
    And backward compatibility should be documented:
      | data.backwardCompatibility.supported | ["1.0.x", "0.9.x"]    |
      | data.backwardCompatibility.deprecated| ["0.8.x"]             |

  @performance-documentation @optimization-guidance
  Scenario: Display performance documentation and optimization guidance
    When I run "kgen generators help --performance"
    Then the JSON should contain performance guidance:
      | success                          | true                         |
      | operation                        | generators:help              |
      | data.performanceGuidance[0].category | Template Optimization    |
      | data.performanceGuidance[0].recommendation | Minimize template complexity |
    And benchmark information should be provided:
      | data.benchmarks.rdf-component.avgExecutionTime | 250ms           |
      | data.benchmarks.rdf-component.memoryUsage      | 15MB            |
      | data.benchmarks.owl-ontology.avgExecutionTime  | 1.2s            |
    And optimization suggestions should be included:
      | data.optimizations[0].generator | owl-ontology                |
      | data.optimizations[0].suggestion| Use --parallel for large ontologies |

  @export-documentation @offline-access
  Scenario: Export comprehensive documentation for offline access
    When I run "kgen generators help --export markdown --output docs/"
    Then documentation should be exported in multiple formats:
      | success                    | true                         |
      | operation                  | generators:help              |
      | data.exportedFiles[0].path | docs/generators-overview.md  |
      | data.exportedFiles[0].format| markdown                    |
    And comprehensive documentation should be created:
      | docs/generators/rdf-component.md    | Individual generator docs |
      | docs/ontologies/owl-guide.md        | Ontology-specific guides  |
      | docs/examples/quick-start.md        | Example workflows         |
      | docs/api/json-responses.md          | JSON API documentation    |
    And the export should include search indices:
      | data.searchIndices.generators | Searchable generator index |
      | data.searchIndices.variables  | Variable reference index   |

  @multilingual-help @internationalization
  Scenario: Provide help in multiple languages for global users
    When I run "kgen generators help --lang es"
    Then the JSON should contain localized help:
      | success                    | true                         |
      | operation                  | generators:help              |
      | data.language              | es                           |
      | data.system.name           | Sistema de Generadores KGEN  |
    And all help content should be properly localized:
      | data.usage.commands[0].description | Descubrir generadores     |
      | data.usage.commands[1].description | Listar generadores disponibles |
    When unsupported language is requested:
      | data.fallbackLanguage      | en                           |
      | data.supportedLanguages    | ["en", "es", "fr", "de"]     |

  @accessibility-documentation @inclusive-design
  Scenario: Provide accessibility information for inclusive development
    When I run "kgen generators help rdf-component --accessibility"
    Then the JSON should include accessibility guidance:
      | success                          | true                         |
      | operation                        | generators:help              |
      | data.accessibility.wcagLevel     | AA                           |
      | data.accessibility.features[0]   | Screen reader compatibility  |
    And generated code accessibility should be documented:
      | data.generatedCodeAccessibility.semanticHTML | true            |
      | data.generatedCodeAccessibility.ariaSupport  | true            |
      | data.generatedCodeAccessibility.colorContrast| WCAG AA compliant|