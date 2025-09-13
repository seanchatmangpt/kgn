@generator @listing @cli @kgen
Feature: KGEN Generator Listing with JSON Output
  As an autonomous agent or developer
  I want to list available generators with various output formats and semantic filters
  So that I can quickly find and understand generators for knowledge graph compilation

  Background:
    Given the KGEN system is initialized with deterministic configuration
    And the following generators exist in "templates/":
      | name                | description                          | ontologies      | capabilities        | version |
      | rdf-component       | RDF-based React component           | rdfs, owl       | ui, rdf-display     | 1.2.0   |
      | sparql-service      | SPARQL endpoint service generator    | sparql          | query, update       | 2.1.0   |
      | owl-ontology        | OWL ontology structure generator     | owl, rdfs, rdf  | reasoning, inference| 1.0.0   |
      | shacl-validator     | SHACL validation service             | shacl, rdfs     | validation, shapes  | 1.5.0   |
      | jsonld-transformer  | JSON-LD transformation utilities     | jsonld          | transform, context  | 0.9.0   |

  @default-listing @json-output @deterministic-ordering
  Scenario: Default generator listing with deterministic JSON output
    When I run "kgen generators list"
    Then the output should be valid JSON with:
      | success           | true                    |
      | operation         | generators:list         |
      | data.count        | 5                       |
      | data.ordering     | alphabetical            |
    And the generators should be in deterministic alphabetical order:
      | jsonld-transformer |
      | owl-ontology       |
      | rdf-component      |
      | shacl-validator    |
      | sparql-service     |
    And each generator should include essential metadata:
      | name | description | version | contentHash |
    And the exit code should be 0

  @detailed-listing @comprehensive-metadata
  Scenario: Detailed generator listing with comprehensive information
    When I run "kgen generators list --detailed"
    Then the JSON output should include detailed information for each generator:
      | name          | Full generator name                    |
      | description   | Detailed description                   |
      | version       | Semantic version                       |
      | ontologies    | Array of ontology dependencies         |
      | capabilities  | Array of semantic capabilities         |
      | templates     | Array of template files with metadata |
      | variables     | Variable definitions with types        |
      | contentHash   | SHA-256 hash of generator content      |
      | lastModified  | ISO timestamp of last modification     |
      | size          | Total size in bytes                    |
    And variable definitions should include validation rules

  @table-format @human-readable
  Scenario: Table format listing for human readability
    When I run "kgen generators list --format table"
    Then the output should be formatted as a table with headers:
      | Name                | Description                          | Version | Ontologies    | Capabilities     |
      | jsonld-transformer  | JSON-LD transformation utilities     | 0.9.0   | jsonld        | transform, context|
      | owl-ontology        | OWL ontology structure generator     | 1.0.0   | owl, rdfs, rdf| reasoning, inference|
      | rdf-component       | RDF-based React component           | 1.2.0   | rdfs, owl     | ui, rdf-display  |
    And the table should be properly aligned and formatted
    And the output should still include JSON metadata for agents

  @minimal-listing @names-only
  Scenario: Minimal listing for quick reference
    When I run "kgen generators list --minimal"
    Then the JSON output should contain only essential information:
      | success      | true                |
      | operation    | generators:list     |
      | data.names   | Array of names only |
    And the names array should contain:
      | jsonld-transformer |
      | owl-ontology       |
      | rdf-component      |
      | shacl-validator    |
      | sparql-service     |
    And no additional metadata should be included

  @ontology-filtering @semantic-search
  Scenario Outline: Filter generators by ontology dependencies
    When I run "kgen generators list --ontology <ontology>"
    Then I should see only generators that depend on "<ontology>":
      | <expected_generators> |
    And the JSON should indicate the applied filter:
      | data.filter.type  | ontology      |
      | data.filter.value | <ontology>    |

    Examples:
      | ontology | expected_generators                    |
      | rdfs     | owl-ontology, rdf-component, shacl-validator |
      | owl      | owl-ontology, rdf-component            |
      | sparql   | sparql-service                         |
      | jsonld   | jsonld-transformer                     |

  @capability-filtering @feature-search
  Scenario: Filter generators by capabilities
    Given generators have semantic capabilities defined
    When I run "kgen generators list --capability validation"
    Then I should see generators with "validation" capability:
      | shacl-validator |
    And the output should show matched capabilities:
      | data.matches[0].capabilities | ["validation", "shapes"] |
    When I run "kgen generators list --capability ui"
    Then I should see generators with "ui" capability:
      | rdf-component |

  @search-functionality @content-search
  Scenario Outline: Search generators by name, description, or metadata
    When I run "kgen generators list --search <search_term>"
    Then I should see generators matching "<search_term>":
      | <expected_results> |
    And the search should be case-insensitive
    And matched terms should be highlighted in results

    Examples:
      | search_term | expected_results                          |
      | component   | rdf-component                             |
      | service     | sparql-service                            |
      | validation  | shacl-validator                           |
      | owl         | owl-ontology, rdf-component               |
      | transform   | jsonld-transformer                        |

  @version-filtering @semantic-versioning
  Scenario: Filter generators by version ranges
    When I run "kgen generators list --version '>=1.0.0'"
    Then I should see generators with version >= 1.0.0:
      | owl-ontology    | 1.0.0 |
      | rdf-component   | 1.2.0 |
      | shacl-validator | 1.5.0 |
      | sparql-service  | 2.1.0 |
    When I run "kgen generators list --version '^1.0.0'"
    Then I should see generators compatible with version 1.x.x:
      | owl-ontology    |
      | rdf-component   |
      | shacl-validator |

  @sort-options @deterministic-sorting
  Scenario Outline: Sort generators by different criteria deterministically
    When I run "kgen generators list --sort <sort_by>"
    Then the generators should be sorted by "<sort_by>" in deterministic order:
      | <expected_order> |
    And the sort criteria should be included in JSON metadata

    Examples:
      | sort_by     | expected_order                                                            |
      | name        | jsonld-transformer, owl-ontology, rdf-component, shacl-validator, sparql-service |
      | version     | jsonld-transformer, owl-ontology, rdf-component, shacl-validator, sparql-service |
      | version-desc| sparql-service, shacl-validator, rdf-component, owl-ontology, jsonld-transformer |
      | modified    | Most recently modified first (deterministic for same timestamp)           |
      | size        | Smallest to largest (deterministic for same size)                        |

  @pagination @large-datasets
  Scenario: Paginate large generator lists efficiently
    Given 100 generators exist in "templates/"
    When I run "kgen generators list --limit 10"
    Then I should see exactly 10 generators
    And the JSON should include pagination metadata:
      | data.pagination.total    | 100                    |
      | data.pagination.limit    | 10                     |
      | data.pagination.offset   | 0                      |
      | data.pagination.hasNext  | true                   |
    When I run "kgen generators list --limit 10 --offset 20"
    Then I should see generators 21-30
    And pagination metadata should reflect the offset

  @caching @performance
  Scenario: Cached listing for performance optimization
    Given generator metadata is cached from previous discovery
    When I run "kgen generators list --cached"
    Then the response should use cached data when available
    And cache metadata should be included:
      | metadata.cache.hit     | true               |
      | metadata.cache.age     | Age in milliseconds |
      | metadata.cache.expires | Expiration timestamp|
    And response time should be under 100ms for cached data

  @empty-state @graceful-handling
  Scenario: Handle empty generator list gracefully
    Given no generators exist in "templates/"
    When I run "kgen generators list"
    Then the JSON output should contain:
      | success      | true                    |
      | operation    | generators:list         |
      | data.count   | 0                       |
      | data.generators | []                   |
      | message      | No generators found     |
    And I should see actionable suggestions:
      | Run 'kgen generators init' to create sample generators    |
      | Import generators from KGEN template registry            |
      | Visit documentation for generator creation guide         |

  @custom-templates-directory @configuration
  Scenario: List generators from custom templates directory
    Given generators exist in "custom-templates/" directory:
      | name        | description           |
      | custom-rdf  | Custom RDF generator  |
      | custom-owl  | Custom OWL generator  |
    When I run "kgen generators list --templates-dir custom-templates"
    Then I should see generators from the custom directory:
      | custom-owl |
      | custom-rdf |
    And the configuration should be reflected in metadata:
      | metadata.templatesDir | custom-templates |

  @multiple-directories @aggregated-discovery
  Scenario: List generators from multiple templates directories
    Given generators exist in "templates/":
      | rdf-component |
    And generators exist in "shared-templates/":
      | shared-ontology |
    When I run "kgen generators list --templates-dir 'templates,shared-templates'"
    Then I should see generators from both directories:
      | rdf-component   |
      | shared-ontology |
    And each generator should indicate its source directory
    And duplicate names should be handled with directory prefixes

  @integrity-verification @security
  Scenario: List generators with integrity verification
    Given generators have stored content hashes
    When I run "kgen generators list --verify-integrity"
    Then each generator should be verified against its stored hash
    And generators with integrity issues should be flagged:
      | data.generators[].integrity | "verified" or "failed" |
      | data.integrity.verified     | Count of verified      |
      | data.integrity.failed       | Count of failed        |
    And security warnings should be displayed for failed verifications

  @performance-metrics @benchmarking
  Scenario: List generators with performance profiling
    Given 500 generators exist in "templates/"
    When I run "kgen generators list --profile"
    Then the command should complete within 5 seconds
    And performance metrics should be included:
      | metadata.performance.scanTime    | Directory scan time    |
      | metadata.performance.parseTime   | Metadata parse time    |
      | metadata.performance.sortTime    | Sorting time           |
      | metadata.performance.totalTime   | Total execution time   |
      | metadata.performance.memoryPeak  | Peak memory usage      |
    And memory usage should remain reasonable

  @concurrent-safety @thread-safety
  Scenario: Handle concurrent listing requests safely
    Given multiple agents request generator listings simultaneously
    When 10 concurrent "kgen generators list" commands are executed
    Then all commands should return identical results
    And no race conditions should occur in caching
    And file system access should be properly synchronized
    And performance should remain acceptable under load