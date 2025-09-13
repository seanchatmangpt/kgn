@generator @selection @cli @interactive @kgen
Feature: KGEN Generator Selection with Autonomous Agent Support
  As an autonomous agent or developer
  I want to select generators via CLI commands with JSON interfaces and semantic matching
  So that I can efficiently choose the right generator for knowledge graph compilation tasks

  Background:
    Given the KGEN system is initialized with deterministic configuration
    And the following generators exist in "templates/":
      | name                | description                          | ontologies      | capabilities        | version | complexity |
      | rdf-component       | RDF-based React component           | rdfs, owl       | ui, rdf-display     | 1.2.0   | low        |
      | sparql-service      | SPARQL endpoint service generator    | sparql          | query, update       | 2.1.0   | medium     |
      | owl-ontology        | OWL ontology structure generator     | owl, rdfs, rdf  | reasoning, inference| 1.0.0   | high       |
      | shacl-validator     | SHACL validation service             | shacl, rdfs     | validation, shapes  | 1.5.0   | medium     |
      | jsonld-transformer  | JSON-LD transformation utilities     | jsonld          | transform, context  | 0.9.0   | low        |

  @direct-selection @exact-match
  Scenario: Select generator by exact name with JSON response
    When I run "kgen generators select rdf-component"
    Then the JSON output should contain:
      | success              | true                           |
      | operation            | generators:select              |
      | data.selected        | rdf-component                  |
      | data.selectionMethod | exact-name-match               |
    And I should receive variable definitions:
      | data.variables[0].name     | name                     |
      | data.variables[0].type     | string                   |
      | data.variables[0].required | true                     |
    And the exit code should be 0

  @case-insensitive @fuzzy-matching
  Scenario: Select generator with case-insensitive and fuzzy matching
    When I run "kgen generators select RDF-COMPONENT"
    Then the "rdf-component" generator should be selected
    And the JSON should indicate fuzzy matching was used:
      | data.selectionMethod | case-insensitive-match |
    When I run "kgen generators select rdf-comp"
    Then the "rdf-component" generator should be selected
    And the JSON should indicate partial matching:
      | data.selectionMethod | partial-name-match     |
      | data.matchScore      | numeric confidence     |

  @semantic-selection @ontology-based
  Scenario: Select generator by ontology requirements
    When I run "kgen generators select --ontology owl"
    Then I should see generators that support OWL ontologies:
      | rdf-component |
      | owl-ontology  |
    And the JSON should contain selection criteria:
      | data.selectionCriteria.type  | ontology          |
      | data.selectionCriteria.value | owl               |
      | data.candidates.length       | 2                 |
    When multiple candidates exist, I should see an interactive selection interface

  @capability-based-selection @functional-matching
  Scenario: Select generator by required capabilities
    When I run "kgen generators select --capability validation"
    Then the "shacl-validator" generator should be auto-selected
    And the JSON should show capability matching:
      | data.selectionMethod       | capability-match    |
      | data.matchedCapabilities   | ["validation"]      |
    When I run "kgen generators select --capability 'query,update'"
    Then the "sparql-service" generator should be selected
    And multiple capabilities should be validated

  @ambiguous-selection @disambiguation
  Scenario: Handle ambiguous selections with agent-friendly disambiguation
    Given generators with similar names exist:
      | name                |
      | owl-ontology        |
      | owl-reasoner        |
      | owl-validator       |
    When I run "kgen generators select owl"
    Then the JSON should contain disambiguation options:
      | success                    | true                        |
      | operation                  | generators:select           |
      | data.disambiguationNeeded  | true                        |
      | data.candidates[0].name    | owl-ontology                |
      | data.candidates[0].score   | numeric relevance score     |
    And candidates should be ranked by relevance
    When I specify "--auto-select-best"
    Then the highest-scoring candidate should be automatically selected

  @interactive-selection @menu-interface
  Scenario: Interactive generator selection with JSON metadata
    When I run "kgen generators select --interactive"
    Then I should see a JSON response with interactive options:
      | success             | true                     |
      | operation           | generators:select        |
      | data.interactiveMode| true                     |
      | data.generators     | Array of all generators  |
    And each generator option should include:
      | name         | Generator identifier        |
      | description  | Human-readable description  |
      | score        | Relevance score             |
      | metadata     | Selection helper metadata   |
    When agents make selection via "--selection-id <id>"
    Then the specified generator should be selected

  @context-aware-selection @project-analysis
  Scenario: Context-aware generator suggestions based on project analysis
    Given the current project contains "package.json" with React dependencies
    And the project has RDF data files in "data/" directory
    When I run "kgen generators select --context-aware"
    Then React-related generators should be prioritized:
      | data.contextualRecommendations[0].name   | rdf-component     |
      | data.contextualRecommendations[0].reason | react-project-detected |
      | data.contextualRecommendations[0].score  | > 0.8             |
    And the JSON should include context analysis:
      | data.projectContext.type        | react-rdf-project    |
      | data.projectContext.confidence  | numeric value        |

  @version-compatibility @semantic-versioning
  Scenario: Select generator with version compatibility requirements
    When I run "kgen generators select --min-version 1.5.0"
    Then only generators with version >= 1.5.0 should be available:
      | sparql-service  | 2.1.0 |
      | shacl-validator | 1.5.0 |
    When I run "kgen generators select rdf-component --version '^1.0.0'"
    Then the generator should be validated for version compatibility:
      | data.versionCompatible | true      |
      | data.requestedVersion  | ^1.0.0    |
      | data.actualVersion     | 1.2.0     |

  @invalid-generator-handling @error-recovery
  Scenario: Handle invalid generator selection with helpful suggestions
    When I run "kgen generators select non-existent-generator"
    Then the JSON should contain error information with recovery options:
      | success       | false                           |
      | operation     | generators:select               |
      | error.code    | GENERATOR_NOT_FOUND            |
      | error.message | Generator 'non-existent-generator' not found |
    And suggestions should be provided:
      | data.suggestions[0].name   | rdf-component        |
      | data.suggestions[0].score  | similarity score     |
      | data.suggestions[0].reason | name similarity      |
    And recovery commands should be suggested:
      | data.recoveryCommands | ["kgen generators list", "kgen generators discover"] |

  @selection-history @usage-tracking
  Scenario: Track and leverage generator selection history
    Given I have previously selected generators:
      | name              | timestamp           | success_rate |
      | rdf-component     | 2024-01-15T10:00:00Z| 0.95         |
      | sparql-service    | 2024-01-14T15:30:00Z| 0.88         |
    When I run "kgen generators select --show-history"
    Then recent selections should be prioritized:
      | data.recentSelections[0].name        | rdf-component     |
      | data.recentSelections[0].lastUsed    | ISO timestamp     |
      | data.recentSelections[0].successRate | 0.95              |
    When I run "kgen generators select --prefer-recent"
    Then recently used generators should have higher selection scores

  @complexity-based-selection @skill-matching
  Scenario: Select generator based on complexity requirements
    When I run "kgen generators select --max-complexity low"
    Then only low-complexity generators should be available:
      | rdf-component       |
      | jsonld-transformer  |
    When I run "kgen generators select --min-complexity medium"
    Then medium and high complexity generators should be available:
      | sparql-service  |
      | shacl-validator |
      | owl-ontology    |
    And complexity metadata should be included:
      | data.complexityFilter | applied filter criteria |

  @batch-selection @multi-generator
  Scenario: Select multiple generators for coordinated generation
    When I run "kgen generators select --multi 'rdf-component,sparql-service'"
    Then both generators should be selected:
      | data.selectedGenerators.length | 2                |
      | data.selectedGenerators[0].name| rdf-component    |
      | data.selectedGenerators[1].name| sparql-service   |
    And dependency analysis should be performed:
      | data.dependencies.conflicts     | Array of conflicts   |
      | data.dependencies.order        | Execution order      |
    When generators have conflicting requirements
    Then conflicts should be reported with resolution suggestions

  @dependency-resolution @prerequisite-handling
  Scenario: Handle generators with prerequisites and dependencies
    Given "rdf-component" depends on "base-component-library"
    When I run "kgen generators select rdf-component --resolve-dependencies"
    Then dependencies should be included in selection:
      | data.dependencies.required[0].name | base-component-library |
      | data.dependencies.required[0].type | prerequisite           |
    And the JSON should indicate dependency resolution:
      | data.dependencyResolution | automatic    |
      | data.executionOrder       | Array of IDs |
    When dependencies are missing, appropriate errors should be provided

  @performance-optimization @caching
  Scenario: Optimize selection performance with intelligent caching
    Given generator metadata is cached from previous operations
    When I run "kgen generators select --cached"
    Then selection should use cached metadata when possible
    And performance metrics should be included:
      | metadata.performance.cacheHit     | true/false        |
      | metadata.performance.selectionTime| milliseconds      |
    When I run "kgen generators select --no-cache"
    Then fresh metadata should be loaded
    And cache bypass should be logged

  @validation-integration @pre-selection-checks
  Scenario: Validate generator compatibility before selection
    When I run "kgen generators select owl-ontology --validate"
    Then pre-selection validation should be performed:
      | data.validation.templateIntegrity | passed/failed     |
      | data.validation.dependencies      | satisfied/missing |
      | data.validation.systemRequirements| met/unmet        |
    And any validation failures should prevent selection:
      | success | false (if validation fails) |
      | error.code | VALIDATION_FAILED        |
    When validation passes, selection should proceed normally

  @selection-with-constraints @requirement-matching
  Scenario: Select generator with multiple constraints and requirements
    When I run "kgen generators select --ontology rdfs --capability ui --max-complexity medium --min-version 1.0.0"
    Then generators should be filtered by all constraints:
      | Applied filters: ontology=rdfs, capability=ui, complexity≤medium, version≥1.0.0 |
    And the "rdf-component" generator should match all criteria:
      | data.selectedGenerator.constraintMatches.ontology    | true |
      | data.selectedGenerator.constraintMatches.capability  | true |
      | data.selectedGenerator.constraintMatches.complexity  | true |
      | data.selectedGenerator.constraintMatches.version     | true |
    When no generators match all constraints, suggestions should be provided