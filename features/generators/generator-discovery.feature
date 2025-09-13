@generator @discovery @core @kgen
Feature: KGEN Generator Discovery
  As an autonomous agent or developer
  I want to discover available generators in templates directories
  So that I can scaffold deterministic artifacts efficiently from knowledge graphs

  Background:
    Given the KGEN system is initialized with deterministic configuration
    And a templates directory exists at "templates/"
    And the content-addressed cache is available

  @happy-path @json-output
  Scenario: Discover single generator with JSON output
    Given a generator "rdf-component" exists in "templates/rdf-component"
    And the generator has metadata:
      | name        | rdf-component                    |
      | description | RDF-based component generator    |
      | version     | 1.0.0                            |
      | variables   | name, ontology, shacl_shapes     |
    When I run "kgen generators discover"
    Then the output should be valid JSON with:
      | success     | true                             |
      | operation   | generators:discover              |
      | data.count  | 1                                |
    And the data should contain generator "rdf-component"
    And the generator should have deterministic hash fingerprint
    And the exit code should be 0

  @multiple-generators @deterministic-ordering
  Scenario: Discover multiple generators with deterministic ordering
    Given the following generators exist:
      | name           | path                       | version | ontology_deps      |
      | sparql-service | templates/sparql-service   | 2.1.0   | foaf, schema       |
      | rdf-component  | templates/rdf-component    | 1.0.0   | rdfs, owl          |
      | shacl-validator| templates/shacl-validator  | 1.5.0   | shacl, rdfs        |
    When I run "kgen generators discover --format json"
    Then the generators should be listed in deterministic alphabetical order:
      | rdf-component   |
      | shacl-validator |
      | sparql-service  |
    And each generator should include:
      | contentHash    | SHA-256 hash of generator directory |
      | lastModified   | ISO timestamp                       |
      | dependencies   | Array of ontology dependencies      |
      | templates      | Array of template file paths        |

  @nested-generators @hierarchical-discovery
  Scenario: Discover nested generators with hierarchical paths
    Given a generator "knowledge-graph/owl-ontology" exists in "templates/knowledge-graph/owl-ontology"
    And a generator "knowledge-graph/sparql-endpoint" exists in "templates/knowledge-graph/sparql-endpoint"
    And a generator "ui/semantic-browser" exists in "templates/ui/semantic-browser"
    When I run "kgen generators discover --nested"
    Then I should see hierarchical generator paths:
      | knowledge-graph/owl-ontology   |
      | knowledge-graph/sparql-endpoint|
      | ui/semantic-browser            |
    And each generator should have namespace metadata:
      | namespace | knowledge-graph or ui |
      | category  | Based on namespace    |

  @empty-directory @graceful-handling
  Scenario: Handle empty templates directory gracefully
    Given the "templates/" directory is empty
    When I run "kgen generators discover"
    Then the JSON output should contain:
      | success         | true                              |
      | operation       | generators:discover               |
      | data.count      | 0                                 |
      | data.generators | []                                |
      | message         | No generators found in templates/ |
    And I should see suggestions for initializing generators
    And the exit code should be 0

  @missing-directory @error-handling
  Scenario: Handle missing templates directory with recovery suggestions
    Given no "templates/" directory exists
    When I run "kgen generators discover"
    Then the JSON output should contain error information:
      | success    | false                                      |
      | operation  | generators:discover                        |
      | error.code | TEMPLATES_DIR_NOT_FOUND                   |
    And the error should include recovery suggestions:
      | Run 'kgen generators init' to create templates directory |
      | Use --templates-dir to specify alternative path          |
    And the exit code should be 1

  @invalid-generator @validation-filtering
  Scenario: Skip invalid generators with validation reporting
    Given a directory "templates/broken-generator" exists without required metadata
    And a valid generator "rdf-component" exists in "templates/rdf-component"
    And a generator "incomplete" exists without template files
    When I run "kgen generators discover --strict"
    Then I should see only valid generators:
      | rdf-component |
    And the output should include validation warnings:
      | warning | Skipped 'broken-generator': Missing generator.json |
      | warning | Skipped 'incomplete': No template files found     |
    And validation issues should be logged with severity levels

  @custom-templates-path @configuration
  Scenario: Discover generators in custom templates directory
    Given a generator "custom-rdf-service" exists in "custom-templates/custom-rdf-service"
    When I run "kgen generators discover --templates-dir custom-templates"
    Then I should see "custom-rdf-service" in the output
    And the generator path should reflect the custom directory

  @verbose-discovery @detailed-metadata
  Scenario: Verbose discovery with comprehensive metadata
    Given a generator "ontology-mapper" exists in "templates/ontology-mapper"
    And the generator has comprehensive metadata file
    When I run "kgen generators discover --verbose"
    Then I should see detailed information about "ontology-mapper":
      | Template files    | List of .njk files with sizes         |
      | Variables         | Variable definitions with types        |
      | Dependencies      | Ontology and shape dependencies        |
      | Capabilities      | RDF formats, SPARQL features supported |
      | Performance       | Template complexity score              |
      | Determinism       | Deterministic validation status        |

  @caching @performance-optimization
  Scenario: Discovery with content-addressed caching
    Given 50 generators exist in "templates/"
    When I run "kgen generators discover --cache"
    Then the command should use cached generator metadata when available
    And the command should complete within 2 seconds
    And cache hits should be logged in verbose mode
    And only modified generators should be re-scanned

  @filter-by-ontology @semantic-filtering
  Scenario Outline: Filter generators by ontology dependencies
    Given the following generators exist with ontology dependencies:
      | name              | ontologies        |
      | foaf-person       | foaf, rdfs        |
      | schema-product    | schema.org, rdfs  |
      | owl-ontology      | owl, rdfs, rdf    |
      | dcat-catalog      | dcat, dcterms     |
    When I run "kgen generators discover --ontology <ontology>"
    Then I should see generators that depend on "<ontology>":
      | <expected_generators> |

    Examples:
      | ontology   | expected_generators           |
      | rdfs       | foaf-person, schema-product, owl-ontology |
      | foaf       | foaf-person                   |
      | schema.org | schema-product                |
      | owl        | owl-ontology                  |

  @capability-filtering @advanced-search
  Scenario: Filter generators by capabilities and features
    Given generators have capability metadata:
      | name              | capabilities                    |
      | sparql-service    | sparql-query, sparql-update     |
      | rdf-validator     | shacl-validation, owl-reasoning |
      | semantic-ui       | rdfa, jsonld, microdata         |
    When I run "kgen generators discover --capability sparql-query"
    Then I should see generators with "sparql-query" capability:
      | sparql-service |
    And each result should show matched capabilities

  @content-hash-verification @integrity
  Scenario: Verify generator integrity with content hashing
    Given a generator "trusted-ontology" exists with known content hash
    When I run "kgen generators discover --verify-integrity"
    Then each generator should have verified content hash
    And any generators with hash mismatches should be flagged
    And integrity status should be included in output

  @performance-benchmarking @scalability
  Scenario: Performance testing with large generator sets
    Given 1000 generators exist in "templates/"
    When I run "kgen generators discover --benchmark"
    Then the command should complete within 10 seconds
    And memory usage should remain under 100MB
    And performance metrics should be included in output:
      | scan_time_ms      | Time to scan all directories  |
      | parse_time_ms     | Time to parse metadata        |
      | cache_hit_ratio   | Percentage of cache hits      |
      | memory_peak_mb    | Peak memory usage             |

  @concurrent-access @thread-safety
  Scenario: Handle concurrent discovery requests safely
    Given multiple agents attempt generator discovery simultaneously
    When 5 concurrent "kgen generators discover" commands are executed
    Then all commands should complete successfully
    And results should be identical across all requests
    And no file system race conditions should occur
    And cache consistency should be maintained