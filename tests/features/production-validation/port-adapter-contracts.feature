Feature: Port/Adapter Contract Validation
  As a system architect
  I want all port implementations to correctly implement their contracts
  So that the system maintains architectural integrity and reliability

  Background:
    Given all adapters are properly instantiated
    And no mock implementations are used in production validation
    And real data and interfaces are available for testing

  @production @contracts @critical
  Scenario: CasPort contract compliance validation
    Given I have a FsCasAdapter configured with test directory
    When I test the put operation with test content
    Then it should return a valid 64-character hex hash
    When I test the get operation with the returned hash
    Then it should return the exact original content
    When I put identical content again
    Then it should return the same hash (content addressing)
    And the adapter should handle binary and text content correctly

  @production @contracts @critical
  Scenario: RdfPort contract compliance validation
    Given I have an N3RdfAdapter instance
    And I have valid Turtle RDF content:
      """
      @prefix ex: <http://example.org/> .
      ex:test a ex:Class ;
              ex:label "Test Class" .
      """
    When I call parseTurtle with the content
    Then it should return a valid RDF store
    And the store should contain the expected triples
    When I execute a SPARQL SELECT query
    Then it should return results with correct structure
    And the result should have type "select", head array, and rows array

  @production @contracts @critical
  Scenario: TemplatePort contract compliance validation
    Given I have a NunjucksTemplateAdapter instance
    And I have a template: "Hello {{ name | upper }}!"
    And I have context: { "name": "world" }
    When I call render with template and context
    Then it should return deterministic output
    When I call render again with identical inputs
    Then the output should be byte-for-byte identical
    And the rendered content should be "Hello WORLD!"

  @production @contracts @critical
  Scenario: HashPort contract compliance validation
    Given I have a Blake3HashAdapter instance
    When I hash the string "test content"
    Then it should return a 64-character hex string
    When I hash the same content again
    Then it should return the identical hash
    When I hash different content
    Then it should return a different hash
    And all hashes should be valid BLAKE3 format

  @production @contracts @critical
  Scenario: UriResolverPort contract compliance validation
    Given I have a UriResolverAdapter instance
    And I have a content-addressed URI: "content://blake3-256:abc123..."
    When I call resolve with the URI
    Then it should return an object with digest, bytes, and text
    And the digest should match the URI hash
    And the bytes should be valid content
    And the text should be the UTF-8 representation of bytes

  @production @contracts @high
  Scenario: GitPort contract compliance validation
    Given I have an IsomorphicGitAdapter instance
    And I have a git repository initialized
    When I call head()
    Then it should return the current commit hash
    When I call anchor with base64 note
    Then it should return commit hash and note
    And the git operation should be properly recorded

  @production @contracts @high
  Scenario: RegistryPort contract compliance validation
    Given I have a PacoteRegistryAdapter instance
    When I attempt to publish a test package
    Then it should return a kpack:// URI
    When I attempt to fetch the published package
    Then it should return the original package data
    And the round-trip should preserve data integrity

  @production @contracts @high
  Scenario: SigningPort contract compliance validation
    Given I have a SigstoreAdapter instance
    When I sign test content with the adapter
    Then it should return a valid signature
    When I verify the signature with original content
    Then verification should return true
    When I verify with different content
    Then verification should return false

  @production @contracts @medium
  Scenario: CanonPort contract compliance validation
    Given I have a CanonAdapter instance
    When I canonicalize a JavaScript object
    Then it should return stable JSON representation
    When I canonicalize the same object again
    Then it should return identical JSON
    When I canonicalize Turtle content
    Then it should return consistently formatted output

  @production @integration @high
  Scenario: All ports work together in engine context
    Given I have all adapters properly configured
    And I have the Engine created with all ports
    When I run a complete workflow through the engine
    Then all port interactions should work correctly
    And no interface contract violations should occur
    And the system should maintain data integrity throughout