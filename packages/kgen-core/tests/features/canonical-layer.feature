Feature: Canonical Layer - Deterministic Canonicalization

  As a KGEN developer
  I want deterministic canonicalization of all data formats
  So that I can ensure byte-identical outputs across environments and runs

  Background:
    Given I have a canonical layer instance
    And I have test data in multiple formats

  Scenario: RDF Canonicalization with URDNA2015
    Given I have RDF data with blank nodes:
      """
      @prefix ex: <http://example.org/> .
      _:b1 ex:knows _:b2 .
      _:b2 ex:name "Alice" .
      _:b1 ex:name "Bob" .
      """
    When I canonicalize the RDF data using URDNA2015
    Then the output should be deterministic N-Quads
    And blank nodes should follow c14n naming convention
    And the result should be byte-identical on repeated runs

  Scenario: JSON Canonicalization with Stable Ordering
    Given I have JSON data with unordered keys:
      """
      {
        "zebra": 1,
        "alpha": 2,
        "beta": {
          "gamma": 3,
          "delta": 4
        }
      }
      """
    When I canonicalize the JSON data
    Then object keys should be sorted lexicographically
    And nested objects should also be sorted
    And the result should be byte-identical on repeated runs

  Scenario: TAR Archive Deterministic Creation
    Given I have files with varying metadata:
      | path         | content      | uid  | gid  | mtime     | mode |
      | README.md    | # Project    | 1000 | 1000 | 123456789 | 0644 |
      | src/main.js  | console.log  | 501  | 20   | 987654321 | 0755 |
      | package.json | {"name":"x"} | 0    | 0    | 555555555 | 0600 |
    When I create a deterministic TAR archive
    Then all timestamps should be normalized to epoch 0
    And all ownership should be normalized to root:root (0:0)
    And all file modes should be normalized
    And files should be sorted lexicographically
    And the result should be byte-identical on repeated runs

  Scenario: Metadata Normalization
    Given I have file metadata with system-specific values:
      | field       | original_value | expected_normalized |
      | mtime       | 1640995200     | 0                  |
      | uid         | 1000           | 0                  |
      | gid         | 1000           | 0                  |
      | uname       | alice          | root               |
      | gname       | staff          | root               |
      | mode        | 0755           | 0644               |
    When I normalize the metadata
    Then each field should match the expected normalized value
    And system-specific fields should be removed
    And the result should be deterministic

  Scenario: Byte-Identical Validation
    Given I have two outputs that should be identical
    When I compare them for byte-identical equality
    Then the validator should return true if they match
    And should return false if they differ
    And should provide detailed difference information when they differ

  Scenario: Multiple Format Bundle Creation
    Given I have data in multiple formats:
      | format | data                                    |
      | rdf    | @prefix ex: <http://example.org/> . ex:Alice ex:knows ex:Bob . |
      | json   | {"users": [{"name": "Alice"}, {"name": "Bob"}]}                 |
      | files  | [{"path": "test.txt", "content": "test"}]                       |
    When I create a canonical bundle
    Then each format should be canonicalized
    And each should have a consistent checksum
    And the bundle itself should be canonically formatted
    And the result should be byte-identical on repeated runs

  Scenario: Cross-Run Reproducibility
    Given I have the same input data
    When I canonicalize it multiple times across different runs
    Then all outputs should be byte-identical
    And all checksums should match
    And no temporal or environmental factors should affect output

  Scenario: Error Handling in Canonicalization
    Given I have invalid data in various formats:
      | format | invalid_data        |
      | rdf    | @invalid syntax     |
      | json   | {invalid: json}     |
      | tar    | corrupted binary    |
    When I attempt to canonicalize the invalid data
    Then clear error messages should be provided
    And the system should not crash
    And partial results should not be generated

  Scenario: Performance with Large Datasets
    Given I have large datasets:
      | format | size_description |
      | rdf    | 10,000 triples   |
      | json   | 50MB object      |
      | tar    | 100 files        |
    When I canonicalize the large datasets
    Then processing should complete within reasonable time
    And memory usage should be bounded
    And results should still be deterministic

  Scenario: Canonical Form Validation
    Given I have canonically formatted data
    When I validate the canonical properties
    Then RDF should have sorted N-Quads with c14n blank nodes
    And JSON should have lexicographically sorted keys
    And TAR should have normalized metadata and sorted entries
    And all formats should pass byte-identical validation

  Scenario: Interoperability Between Components
    Given I use different canonicalizer components together
    When I process data through the complete canonical pipeline
    Then each component should work seamlessly with others
    And metadata normalization should be consistent across formats
    And the final output should validate as fully canonical