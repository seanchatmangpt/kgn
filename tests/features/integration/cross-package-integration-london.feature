Feature: Cross-Package Integration with London School TDD
  As a KGEN system architect
  I want packages to integrate seamlessly through well-defined contracts
  So that the monorepo maintains clean architecture and testable boundaries

  Background:
    Given I have a London School test environment for cross-package integration
    And I have mock packages with defined integration contracts

  Scenario: kgen-core and kgen-cli Integration Patterns
    Given I have a mock kgen-core package
    And I have a mock kgen-cli package
    When the CLI delegates operations to core services
    Then the CLI should collaborate with core through defined interfaces
    And core services should be accessible via proper dependency injection
    And CLI-to-core interactions should follow command patterns
    And error propagation should work across package boundaries
    And integration contracts should be verifiable through mocks

  Scenario: kgen-templates and kgen-core Integration
    Given I have a mock kgen-templates package
    And I have a mock kgen-core with RDF capabilities
    When template processing requires RDF data integration
    Then templates should collaborate with core RDF services
    And template compilation should access core validation services
    And RDF context should flow into template rendering pipeline
    And template-core integration should be deterministic
    And cross-package data flow should be traceable

  Scenario: kgen-rules and kgen-core Integration
    Given I have a mock kgen-rules package
    And I have a mock kgen-core with validation services
    When rule-based validation needs core services
    Then rules should collaborate with core validation infrastructure
    And N3.js rule processing should integrate with RDF store
    And rule execution should access core logging and error handling
    And rules-core integration should maintain performance
    And rule processing interactions should be mockable

  Scenario: test-utils Cross-Package Support
    Given I have mock test-utils package
    And I have other packages that need testing support
    When packages use shared testing utilities
    Then test-utils should provide consistent mocking interfaces
    And shared builders should work across package boundaries
    And test helpers should maintain package isolation
    And cross-package test scenarios should be reproducible
    And testing collaboration should follow London School patterns

  Scenario: Workspace Dependency Management
    Given I have packages with workspace dependencies
    When packages reference each other using workspace protocol
    Then dependency resolution should work correctly in tests
    And mock packages should respect dependency contracts
    And circular dependencies should be detected and handled
    And dependency injection should work across package boundaries
    And workspace integration should be testable through mocks

  Scenario: Cross-Package Event Communication
    Given I have packages that need to communicate through events
    And I have mock event system
    When packages publish and subscribe to events
    Then event publishing should collaborate with event system properly
    And event subscription should receive events from other packages
    And event payload contracts should be maintained across packages
    And event communication should be deterministic and testable
    And cross-package event flows should be traceable

  Scenario: Shared Configuration Management
    Given I have packages that share configuration
    And I have mock configuration provider
    When packages access shared configuration
    Then configuration access should follow consistent patterns
    And configuration changes should propagate properly
    And package-specific overrides should work correctly
    And configuration collaboration should be mockable for testing
    And shared config interactions should be verifiable

  Scenario: Cross-Package Error Handling
    Given I have packages that can generate errors
    And I have mock error handling system
    When errors occur across package boundaries
    Then error context should be preserved during propagation
    And error handling should collaborate with logging consistently
    And package-specific error recovery should work properly
    And cross-package error flows should be testable
    And error integration patterns should be verifiable

  Scenario: Performance Optimization Across Packages
    Given I have packages with performance requirements
    And I have mock performance monitoring
    When optimizing performance across package boundaries
    Then performance metrics should be collected consistently
    And optimization strategies should collaborate across packages
    And resource sharing should be managed efficiently
    And performance integration should be measurable through mocks
    And cross-package optimization should maintain contracts

  Scenario: Package Versioning and Compatibility
    Given I have packages with version dependencies
    And I have mock version management
    When packages evolve and update versions
    Then version compatibility should be maintained
    And breaking changes should be detected through contracts
    And migration paths should be testable through mocks
    And version integration should preserve functionality
    And compatibility verification should follow London School patterns