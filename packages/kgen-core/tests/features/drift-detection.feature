Feature: SHACL Drift Detection System
  As a KGEN developer
  I want to detect semantic drift in knowledge graphs and templates
  So that I can fail CI/CD builds when critical drift occurs

  Background:
    Given a KGEN project with ontologies and templates
    And the drift detector is initialized
    And a baseline has been established

  Scenario: First-time drift detection (no baseline)
    Given no existing drift baseline
    When I run drift detection
    Then the result should indicate "first build"
    And no drift should be detected
    And a baseline should be created
    And all fingerprints should be saved

  Scenario: Detect ontology drift
    Given an existing baseline
    And I modify an ontology file:
      """
      # Added new class
      ex:NewClass a owl:Class .
      """
    When I run drift detection
    Then ontology drift should be detected
    And the drift score should be greater than 0
    And the changed files should be listed

  Scenario: Detect SHACL shape drift
    Given an existing baseline
    And I modify a SHACL shape file:
      """
      # Added new constraint
      sh:property [
        sh:path ex:newProperty ;
        sh:datatype xsd:string ;
        sh:minCount 1 ;
      ] .
      """
    When I run drift detection
    Then shape drift should be detected
    And constraint changes should be identified
    And the drift score should reflect shape criticality

  Scenario: Detect template drift (new template without shape)
    Given an existing template-shape baseline
    And I add a new template "new-feature.hbs"
    But no corresponding shape file
    When I run drift detection
    Then template drift should be detected
    And orphaned templates should be reported
    And coverage percentage should decrease

  Scenario: Detect data drift (test data changes)
    Given an existing data baseline
    And I modify test data files
    When I run drift detection
    Then data drift should be detected
    And the changed data files should be listed
    And data drift should have lower weight than shape drift

  Scenario: Critical drift threshold exceeded
    Given a drift threshold of 0.1 (10%)
    And significant changes across multiple artifact types:
      | type      | changes | expected_score |
      | ontology  | 5 files | 0.5           |
      | shape     | 3 files | 0.6           |
      | template  | 2 files | 0.4           |
    When I run drift detection
    Then the overall drift score should exceed the threshold
    And the result should be marked as "critical"
    And recommendations should be generated

  Scenario: Drift within acceptable limits
    Given a drift threshold of 0.5 (50%)
    And minor changes:
      | type     | changes | expected_score |
      | data     | 2 files | 0.1           |
      | template | 1 file  | 0.2           |
    When I run drift detection
    Then the drift score should be below the threshold
    And the result should not be critical
    And the build should be allowed to proceed

  Scenario: Generate drift recommendations
    Given detected drift in multiple areas:
      | area      | severity | issue                    |
      | ontology  | HIGH     | Major structural changes |
      | shape     | HIGH     | Constraint modifications |
      | template  | MEDIUM   | Missing shapes           |
    When drift detection completes
    Then recommendations should include:
      | type              | priority | message                          |
      | ONTOLOGY_REVIEW   | HIGH     | Review impact on dependent systems |
      | VALIDATION_UPDATE | HIGH     | Update validation tests          |
      | SHAPE_CREATION    | MEDIUM   | Create corresponding SHACL shapes |

  Scenario: Fingerprint comparison accuracy
    Given two identical files with different timestamps
    When I compare their fingerprints
    Then the content hashes should match
    And no drift should be detected for identical content
    But file metadata should reflect the timestamp difference

  Scenario: Structural element extraction from ontologies
    Given an OWL ontology file:
      """
      @prefix owl: <http://www.w3.org/2002/07/owl#> .
      @prefix ex: <http://example.org/> .
      
      ex:Person a owl:Class .
      ex:Organization a owl:Class .
      ex:worksFor a owl:ObjectProperty ;
        rdfs:domain ex:Person ;
        rdfs:range ex:Organization .
      """
    When I extract structural elements
    Then I should identify:
      | element_type | count | examples                      |
      | classes      | 2     | Person, Organization          |
      | properties   | 1     | worksFor                      |
      | instances    | 0     |                               |

  Scenario: SHACL constraint extraction
    Given a SHACL shape file with constraints:
      """
      @prefix sh: <http://www.w3.org/ns/shacl#> .
      @prefix ex: <http://example.org/> .
      
      ex:PersonShape
        a sh:NodeShape ;
        sh:targetClass ex:Person ;
        sh:property [
          sh:path ex:name ;
          sh:datatype xsd:string ;
          sh:minCount 1 ;
          sh:maxCount 1 ;
        ] ;
        sh:property [
          sh:path ex:age ;
          sh:datatype xsd:integer ;
          sh:maxCount 1 ;
        ] .
      """
    When I extract SHACL constraints
    Then I should identify:
      | property | minCount | maxCount | datatype    |
      | ex:name  | 1        | 1        | xsd:string  |
      | ex:age   | null     | 1        | xsd:integer |

  Scenario: Performance metrics tracking
    Given a large project with many artifacts
    When I run drift detection
    Then the result should include performance metrics:
      | metric   | requirement |
      | duration | < 30 seconds |
      | memory   | < 500 MB    |
    And fingerprinting should be efficient
    And baseline saving should be fast

  Scenario: Drift detection caching
    Given expensive fingerprinting operations
    When I run drift detection multiple times
    Then fingerprints should be cached appropriately
    And subsequent runs should be faster
    And cache invalidation should work correctly

  Scenario: Error handling in drift detection
    Given corrupted baseline files
    When I run drift detection
    Then appropriate errors should be reported
    And the system should attempt recovery
    And new baseline should be created if recovery fails

  Scenario: CI/CD integration with exit codes
    Given critical drift is detected
    When I run drift detection for CI
    Then the process should exit with code 1
    And error messages should be printed to stderr
    And recommendations should be displayed

  Scenario: Baseline management
    Given a successful drift detection run
    When the detection completes
    Then the current state should be saved as new baseline
    And baseline files should include:
      | file                    | content              |
      | ontology-fingerprints   | OWL file hashes      |
      | shape-fingerprints      | SHACL constraint data|
      | data-fingerprints       | Test data hashes     |
      | template-cache          | Template-shape pairs |

  Scenario: Weighted drift scoring
    Given different types of changes:
      | type      | weight | changes | contribution |
      | ontology  | 0.4    | 1       | 0.04        |
      | shape     | 0.3    | 2       | 0.12        |
      | template  | 0.2    | 1       | 0.02        |
      | data      | 0.1    | 3       | 0.03        |
    When I calculate the overall drift score
    Then the weighted score should be 0.21
    And shape changes should have the highest impact after ontology

  Scenario: Critical path monitoring
    Given critical paths are configured:
      | path                    | importance |
      | ontologies/core.ttl     | HIGH       |
      | shapes/security.ttl     | HIGH       |
    And changes occur in critical files
    When I run drift detection
    Then critical path changes should increase drift scores
    And special warnings should be generated
    And the drift should be more likely to exceed thresholds
