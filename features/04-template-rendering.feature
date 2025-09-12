Feature: Template Rendering and Processing
  As a KGEN user
  I want to render templates with dynamic data from RDF graphs
  So that I can generate customized code based on knowledge graphs

  Background:
    Given I have a KGEN CLI available
    And I have templates directory structure

  @templates @nunjucks @requires-templates
  Scenario: Render basic Nunjucks template
    Given I have a simple Nunjucks template
    And I have template variables from RDF data
    When I run KGEN template rendering
    Then the template should be rendered with variables
    And the output should contain interpolated values

  @templates @filters @requires-templates
  Scenario: Use Nunjucks filters in templates
    Given I have a template using Nunjucks filters
    And I have string data from RDF graph
    When I run KGEN template rendering
    Then the filters should be applied correctly
    And the output should show filtered values

  @templates @conditionals @requires-templates
  Scenario: Handle conditional template logic
    Given I have a template with if-then-else conditions
    And I have boolean data from RDF graph
    When I run KGEN template rendering
    Then the conditional logic should be evaluated
    And only matching content should be rendered

  @templates @loops @requires-templates
  Scenario: Process template loops
    Given I have a template with for-loop syntax
    And I have array data from RDF graph
    When I run KGEN template rendering
    Then the loop should iterate over all items
    And each item should be rendered correctly

  @templates @inheritance @requires-templates
  Scenario: Use template inheritance
    Given I have a base template with blocks
    And I have a child template extending the base
    When I run KGEN template rendering
    Then the template inheritance should work
    And blocks should be overridden correctly

  @templates @macros @requires-templates
  Scenario: Define and use template macros
    Given I have templates with macro definitions
    And I have templates calling the macros
    When I run KGEN template rendering
    Then the macros should be expanded correctly
    And the output should show macro content

  @templates @frontmatter @requires-templates
  Scenario: Process template frontmatter
    Given I have templates with YAML frontmatter
    When I run KGEN template processing
    Then the frontmatter should be parsed
    And the frontmatter variables should be available