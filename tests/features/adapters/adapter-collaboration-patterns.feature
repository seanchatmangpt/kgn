Feature: Adapter Collaboration Patterns with London School TDD
  As a KGEN architect
  I want adapters to collaborate through well-defined patterns
  So that external systems integrate cleanly with hexagonal architecture

  Background:
    Given I have a London School test environment for adapter testing
    And I have mock external systems for adapter collaboration

  Scenario: File System Adapter Collaboration with Template Engine
    Given I have a mock file system adapter
    And I have a mock template engine adapter
    When a template rendering workflow requires file operations
    Then the template engine should collaborate with file system for template loading
    And the file system adapter should provide template content to engine
    And the collaboration should follow the expected interaction sequence
    And file system errors should be handled gracefully by template engine
    And the adapter interaction should be mockable and verifiable

  Scenario: RDF Store Adapter Collaboration with SHACL Validator
    Given I have a mock RDF store adapter
    And I have a mock SHACL validator adapter
    When graph validation requires RDF data access
    Then the SHACL validator should collaborate with RDF store for data retrieval
    And the RDF store should provide graph data in expected format
    And validation results should flow back through collaboration chain
    And the RDF-SHACL collaboration should be deterministic
    And graph validation interactions should be traceable

  Scenario: Cache Adapter Collaboration with CAS Manager
    Given I have a mock cache adapter
    And I have a mock CAS manager
    When content-addressed storage needs caching
    Then the CAS manager should collaborate with cache for storage optimization
    And the cache adapter should provide get/set operations for CAS
    And cache misses should trigger proper CAS storage retrieval
    And cache hits should short-circuit expensive CAS operations
    And CAS-cache collaboration should maintain data integrity

  Scenario: HTTP Client Adapter Collaboration with External Services
    Given I have a mock HTTP client adapter
    And I have mock external service responses
    When KGEN needs to fetch remote resources
    Then the HTTP client should handle external service communication
    And response data should be transformed for internal use
    And network errors should be handled with retry patterns
    And external service contracts should be maintained
    And HTTP interactions should be mockable for testing

  Scenario: Logger Adapter Collaboration Across All Components
    Given I have a mock logger adapter
    And I have multiple system components
    When system operations occur across components
    Then all components should collaborate with logger for observability
    And log messages should provide proper context and correlation
    And logging levels should be respected across collaborations
    And structured logging should maintain consistency
    And logger collaboration should not impact system performance

  Scenario: Clock and RNG Adapter Collaboration for Determinism
    Given I have a mock clock adapter
    And I have a mock RNG adapter
    When deterministic operations require time and randomness
    Then components should collaborate with clock for timestamps
    And components should collaborate with RNG for deterministic randomness
    And time-based operations should be testable through clock mocking
    And random operations should be reproducible through RNG seeding
    And temporal collaboration should support testing and replay

  Scenario: Production Adapter Integration Patterns
    Given I have production adapter implementations
    When switching from mock to production adapters
    Then the collaboration patterns should remain identical
    And interface contracts should be maintained across implementations
    And production adapters should integrate with real external systems
    And adapter switching should not break existing collaborations
    And production integration should maintain testability

  Scenario: Adapter Error Propagation and Recovery
    Given I have adapters that may fail
    When errors occur in adapter collaborations
    Then errors should propagate properly through collaboration chains
    And error context should be preserved across adapter boundaries
    And recovery mechanisms should restore collaboration state
    And error handling should be testable through mock failures
    And adapter resilience should maintain system stability

  Scenario: Adapter Performance and Resource Management
    Given I have resource-intensive adapter operations
    When multiple adapters collaborate under load
    Then resource usage should be optimized across collaborations
    And adapter pooling should be managed efficiently
    And performance bottlenecks should be identifiable
    And resource cleanup should occur properly after collaborations
    And performance characteristics should be verifiable through mocks

  Scenario: Cross-Adapter Contract Evolution
    Given I have established adapter collaboration contracts
    When adapter interfaces need to evolve
    Then contract changes should be backward compatible where possible
    And breaking changes should be clearly identified and versioned
    And adapter collaboration should support gradual migration
    And contract evolution should maintain testing capabilities
    And collaboration patterns should adapt to interface changes

  Scenario: Adapter Orchestration for Complex Workflows
    Given I have multiple adapters for a complex workflow
    When orchestrating multi-step operations across adapters
    Then workflow coordination should follow established patterns
    And adapter sequencing should be deterministic and testable
    And workflow state should be managed properly across adapter calls
    And error recovery should handle partial workflow completion
    And complex orchestrations should be decomposable for testing