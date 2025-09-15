Feature: Deterministic Template Rendering with London School TDD
  As a KGEN developer
  I want template rendering to be completely deterministic
  So that generated artifacts are reproducible and verifiable

  Background:
    Given I have a London School test environment for template rendering
    And I have mock collaborators for template rendering workflow

  Scenario: Template Engine Collaboration for Deterministic Rendering
    Given I have a mock template engine that renders deterministically
    And I have a mock RDF store with stable data
    And I have a deterministic clock and RNG
    When I render the same template with identical context multiple times
    Then the template engine should collaborate with RDF store consistently
    And each render operation should produce identical output
    And the rendering interactions should be reproducible
    And template engine calls should follow expected patterns

  Scenario: Context Building Determinism with Mock Dependencies
    Given I have mock dependencies for context building
    When I build template context from RDF data
    Then context building should interact with dependencies predictably
    And the built context should have deterministic property ordering
    And utility functions should behave consistently
    And context metadata should include deterministic timestamps
    And repeated context builds should produce identical results

  Scenario: Template Compilation Determinism
    Given I have a mock template compiler
    And I have template source with variables and loops
    When I compile the template multiple times
    Then the compiler should interact with file system mock consistently
    And compiled template structure should be identical across runs
    And template dependency resolution should be deterministic
    And compilation interactions should be traceable

  Scenario: Multi-Format Template Rendering Determinism
    Given I have templates for different output formats
    And I have mock formatters for each output type
    When I render the same data to multiple formats
    Then each formatter should collaborate with template engine consistently
    And format-specific rendering should be deterministic
    And cross-format consistency should be maintained
    And format selection interactions should be verifiable

  Scenario: Template Caching Collaboration Patterns
    Given I have a mock cache for template operations
    And I have templates that should be cached
    When I render templates with caching enabled
    Then the template engine should collaborate with cache properly
    And cache hits should short-circuit template processing
    And cache misses should trigger full template compilation
    And caching interactions should maintain determinism

  Scenario: Template Error Handling Determinism
    Given I have templates that may cause errors
    And I have mock error handlers
    When template rendering encounters errors
    Then error handling should collaborate with logging consistently
    And error recovery should be deterministic
    And error context should be preserved across interactions
    And error reporting should follow established patterns

  Scenario: Template Inheritance and Include Determinism
    Given I have templates with inheritance and includes
    And I have mock file system with template hierarchy
    When I render templates with complex dependencies
    Then template resolution should follow deterministic patterns
    And include processing should collaborate with file system predictably
    And inheritance chains should be resolved consistently
    And dependency loading interactions should be traceable

  Scenario: Template Data Transformation Determinism
    Given I have templates with data transformation functions
    And I have mock data transformers
    When I apply transformations during rendering
    Then data transformers should collaborate with template engine properly
    And transformation results should be deterministic
    And transformation sequences should be reproducible
    And data pipeline interactions should be verifiable

  Scenario: Template Partial Rendering Determinism
    Given I have templates with partial rendering capabilities
    And I have mock partial renderers
    When I render templates in sections
    Then partial rendering should collaborate with main renderer consistently
    And section boundaries should be respected deterministically
    And partial assembly should produce consistent results
    And progressive rendering interactions should be traceable

  Scenario: Template Performance Optimization Interactions
    Given I have performance-optimized template rendering
    And I have mock performance monitors
    When I render templates under performance constraints
    Then optimization strategies should collaborate with monitors properly
    And performance measurements should be deterministic
    And optimization decisions should be reproducible
    And performance interaction patterns should be verifiable