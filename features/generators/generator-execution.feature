@generator @execution @variables @core @kgen
Feature: KGEN Generator Execution with Deterministic Output
  As an autonomous agent or developer
  I want to execute generators with variables and produce deterministic artifacts
  So that I can scaffold knowledge graph-based code with reproducible results

  Background:
    Given the KGEN system is initialized with deterministic configuration
    And the content-addressed cache is available
    And the following generators exist in "templates/":
      | name                | templates                             | variables                      | ontologies  |
      | rdf-component       | component.tsx.njk, index.ts.njk     | name, ontologyUri, properties  | rdfs, owl   |
      | sparql-service      | service.js.njk, queries.sparql.njk  | endpoint, prefixes, operations | sparql      |
      | owl-ontology        | ontology.ttl.njk, shapes.ttl.njk    | namespace, classes, properties | owl, shacl  |
      | jsonld-context     | context.jsonld.njk                   | baseUri, terms, types          | jsonld      |

  @basic-execution @deterministic-output
  Scenario: Execute generator with required variables producing deterministic output
    When I run "kgen generators execute rdf-component --name UserProfile --ontologyUri 'http://schema.org/Person' --properties 'name,email,age'"
    Then the generator should execute successfully with JSON response:
      | success              | true                           |
      | operation            | generators:execute             |
      | data.generator       | rdf-component                  |
      | data.filesGenerated  | 2                              |
    And the following files should be created with deterministic content:
      | src/components/UserProfile.tsx | Deterministic React component |
      | src/components/index.ts        | Deterministic export file     |
    And each file should have a content hash in the response:
      | data.artifacts[0].contentHash | SHA-256 hash |
      | data.artifacts[0].path        | Full path    |
    And the exit code should be 0

  @variable-validation @type-checking
  Scenario: Validate variable inputs with semantic validation
    Given "rdf-component" has variable validation rules:
      | Variable      | Type   | Validation Rule                      |
      | name          | string | PascalCase, max 50 chars             |
      | ontologyUri   | uri    | Valid HTTP URI                       |
      | properties    | array  | Comma-separated, valid property names|
    When I run "kgen generators execute rdf-component --name 'invalid-name' --ontologyUri 'not-a-uri' --properties ''"
    Then the JSON should contain validation errors:
      | success                     | false                           |
      | operation                   | generators:execute              |
      | error.code                  | VARIABLE_VALIDATION_FAILED     |
      | error.validationErrors[0].variable | name                     |
      | error.validationErrors[0].message  | Must be PascalCase       |
    And the generator should not execute
    And the exit code should be 1

  @interactive-variable-prompts @agent-friendly
  Scenario: Handle missing variables with structured prompts for agents
    When I run "kgen generators execute rdf-component --interactive"
    Then the JSON should contain variable prompts:
      | success              | false                     |
      | operation            | generators:execute        |
      | error.code           | VARIABLES_REQUIRED        |
      | data.requiredVariables[0].name | name            |
      | data.requiredVariables[0].type | string          |
      | data.requiredVariables[0].description | Component name in PascalCase |
    When agents provide variables via "--variables-json '{"name":"UserProfile","ontologyUri":"http://schema.org/Person"}'"
    Then execution should proceed with the provided variables

  @default-values @configuration
  Scenario: Use default values and configuration overrides
    Given "rdf-component" has default values in generator.json:
      | Variable        | Default                    |
      | ontologyUri     | http://schema.org/         |
      | generateTests   | true                       |
      | styleFramework  | tailwindcss                |
    When I run "kgen generators execute rdf-component --name UserCard"
    Then the generator should execute with default values
    And the JSON should reflect defaults used:
      | data.variablesUsed.ontologyUri     | http://schema.org/    |
      | data.variablesUsed.generateTests   | true                  |
      | data.defaultsApplied              | 3                     |

  @variable-transformation @semantic-processing
  Scenario: Transform variables with semantic processing
    Given "rdf-component" has variable transformations:
      | Variable | Input Transform               | Output Transform              |
      | name     | PascalCase -> kebab-case files| PascalCase -> camelCase export|
      | ontologyUri | Validate URI -> extract namespace | Generate prefixes       |
    When I run "kgen generators execute rdf-component --name UserProfileCard --ontologyUri 'http://schema.org/Person'"
    Then files should be created with transformed names:
      | src/components/user-profile-card.tsx | Component file      |
      | src/components/index.ts              | Export file         |
    And content should use transformed values:
      | Component name: UserProfileCard (original casing)    |
      | Export name: userProfileCard (camelCase)             |
      | Namespace prefix: schema (extracted from URI)        |

  @conditional-templates @ontology-driven
  Scenario: Conditionally include templates based on ontology features
    Given "owl-ontology" has conditional templates:
      | Template              | Condition                        |
      | ontology.ttl.njk     | always                           |
      | shapes.ttl.njk       | hasValidation: true              |
      | reasoning.rules.njk  | enableReasoning: true            |
      | imports.ttl.njk      | importedOntologies.length > 0    |
    When I run "kgen generators execute owl-ontology --namespace 'http://example.org/ont/' --hasValidation true --enableReasoning false"
    Then the following files should be created:
      | ontologies/example.ttl        | Always created         |
      | ontologies/shapes.ttl         | Created (validation enabled) |
    And the following files should NOT be created:
      | ontologies/reasoning.rules    | Not created (reasoning disabled) |
      | ontologies/imports.ttl        | Not created (no imports)         |

  @deterministic-rendering @reproducible-output
  Scenario: Ensure deterministic rendering across multiple executions
    Given deterministic mode is enabled in KGEN configuration
    When I run "kgen generators execute jsonld-context --baseUri 'http://example.org/' --terms 'name,email' --deterministic"
    And I capture the generated content hash
    When I run the same command again 10 times
    Then all executions should produce identical content hashes
    And the JSON should confirm deterministic mode:
      | data.deterministicMode | true               |
      | data.reproducibility   | verified           |
      | metadata.renderingMode | deterministic      |

  @content-addressed-storage @artifact-tracking
  Scenario: Store artifacts in content-addressed storage with provenance
    When I run "kgen generators execute sparql-service --endpoint 'http://localhost:3030/ds' --operations 'query,update' --store-cas"
    Then artifacts should be stored in content-addressed storage:
      | data.casStorage.enabled    | true                    |
      | data.casStorage.artifacts[0].hash | SHA-256 content hash |
      | data.casStorage.artifacts[0].refs | CAS reference        |
    And provenance information should be recorded:
      | data.provenance.generator    | sparql-service          |
      | data.provenance.timestamp    | ISO timestamp           |
      | data.provenance.variables    | Input variable values   |
      | data.provenance.kgenVersion  | KGEN version used       |

  @dry-run-execution @preview-mode
  Scenario: Dry run execution to preview changes without file creation
    When I run "kgen generators execute owl-ontology --namespace 'http://example.org/ont/' --dry-run"
    Then the JSON should show preview information:
      | success              | true                       |
      | operation            | generators:execute         |
      | data.dryRun          | true                       |
      | data.wouldCreate[0].path | ontologies/example.ttl  |
      | data.wouldCreate[0].size | Content size in bytes    |
    And no actual files should be created
    And I should see rendered content previews:
      | data.previews[0].filename | example.ttl              |
      | data.previews[0].content  | First 500 chars of output|

  @force-overwrite @file-management
  Scenario: Force overwrite existing files with confirmation
    Given the file "src/components/UserProfile.tsx" already exists
    When I run "kgen generators execute rdf-component --name UserProfile --ontologyUri 'http://schema.org/Person' --force"
    Then the existing file should be overwritten
    And the JSON should indicate overwrite occurred:
      | data.filesOverwritten[0].path | src/components/UserProfile.tsx |
      | data.filesOverwritten[0].backup | Backup file path created     |
    And a backup should be created automatically:
      | data.backups[0].original    | Original file path       |
      | data.backups[0].backup      | Backup file path         |

  @safe-execution @collision-detection
  Scenario: Protect against accidental overwrites with collision detection
    Given the file "src/components/UserProfile.tsx" already exists with different content
    When I run "kgen generators execute rdf-component --name UserProfile --ontologyUri 'http://schema.org/Person'"
    Then the JSON should show collision detected:
      | success       | false                              |
      | error.code    | FILE_COLLISION_DETECTED           |
      | error.conflicts[0].path | src/components/UserProfile.tsx |
      | error.conflicts[0].action | overwrite-required           |
    And no files should be modified
    And recovery options should be provided:
      | data.recoveryOptions | ["--force", "--backup", "--rename"] |

  @parallel-execution @performance
  Scenario: Execute generator with parallel template processing
    Given "owl-ontology" has multiple independent templates
    When I run "kgen generators execute owl-ontology --namespace 'http://example.org/ont/' --parallel"
    Then templates should be processed in parallel
    And the JSON should include performance metrics:
      | metadata.performance.parallelProcessing | true           |
      | metadata.performance.templatesProcessed | 4              |
      | metadata.performance.executionTime      | < 2 seconds    |
      | metadata.performance.maxConcurrency     | Number of CPUs |

  @variable-files @bulk-configuration
  Scenario: Execute generator with variables from JSON configuration file
    Given a variables file "config/user-profile-vars.json":
      """
      {
        "name": "UserProfile",
        "ontologyUri": "http://schema.org/Person",
        "properties": ["name", "email", "birthDate", "address"],
        "generateTests": true,
        "includeDocumentation": true
      }
      """
    When I run "kgen generators execute rdf-component --variables-file config/user-profile-vars.json"
    Then the generator should process all variables from the file
    And the JSON should confirm file-based configuration:
      | data.variableSource    | file                              |
      | data.variablesFile     | config/user-profile-vars.json    |
      | data.variablesCount    | 5                                 |

  @nested-variables @complex-data
  Scenario: Handle nested variable objects for complex ontological structures
    Given "owl-ontology" accepts nested ontology definition:
      """
      {
        "namespace": "http://example.org/ont/",
        "classes": [
          {
            "name": "Person",
            "properties": ["name", "email"],
            "subClassOf": "http://schema.org/Person"
          },
          {
            "name": "Organization",
            "properties": ["name", "url"],
            "subClassOf": "http://schema.org/Organization"
          }
        ],
        "objectProperties": [
          {
            "name": "worksFor",
            "domain": "Person",
            "range": "Organization"
          }
        ]
      }
      """
    When I run "kgen generators execute owl-ontology --variables-json '{...nested JSON...}'"
    Then the generator should process nested structures correctly
    And the generated ontology should include all classes and properties
    And the JSON should reflect complex variable processing:
      | data.variableComplexity | high                    |
      | data.nestedLevels       | 3                       |

  @execution-hooks @lifecycle-events
  Scenario: Execute pre and post generation hooks with semantic validation
    Given hooks are configured in kgen.config.js:
      | Hook             | Command                           |
      | pre-generate     | kgen validate graph --input data |
      | post-generate    | kgen validate artifacts --output |
      | post-success     | kgen artifact drift --update     |
    When I run "kgen generators execute rdf-component --name UserProfile --hooks"
    Then hooks should execute in correct order:
      | 1. pre-generate  | Before template processing   |
      | 2. generate      | Main template processing     |
      | 3. post-generate | After file creation          |
      | 4. post-success  | After successful completion  |
    And hook results should be included in JSON:
      | data.hooks.executed[0].name   | pre-generate    |
      | data.hooks.executed[0].success| true            |
      | data.hooks.executed[0].output | Hook output     |

  @rollback-on-failure @atomic-operations
  Scenario: Rollback on generation failure with atomic operations
    Given generation fails due to template error after creating 2 of 4 files
    When I run "kgen generators execute owl-ontology --namespace 'http://example.org/ont/' --atomic"
    And template processing fails on the third file
    Then all partially created files should be cleaned up automatically
    And the JSON should show rollback information:
      | success                  | false                    |
      | error.code               | GENERATION_FAILED       |
      | data.rollback.performed  | true                     |
      | data.rollback.filesRemoved| 2                       |
    And the workspace should be left in the original state

  @execution-metrics @performance-monitoring
  Scenario: Collect and report comprehensive execution metrics
    When I run "kgen generators execute rdf-component --name UserProfile --ontologyUri 'http://schema.org/Person' --metrics"
    Then detailed execution metrics should be included:
      | metadata.metrics.templateProcessingTime | milliseconds        |
      | metadata.metrics.variableResolutionTime| milliseconds        |
      | metadata.metrics.fileWriteTime         | milliseconds        |
      | metadata.metrics.totalExecutionTime    | milliseconds        |
      | metadata.metrics.memoryUsage.peak     | bytes               |
      | metadata.metrics.filesGenerated       | count               |
      | metadata.metrics.bytesGenerated       | total bytes written |
    And performance warnings should be flagged for slow operations