@templates @engine @rendering
Feature: KGEN Template Engine
  As a KGEN developer,
  I need a robust template engine with deterministic rendering,
  So that artifacts are generated consistently and reliably.

  Background:
    Given the KGEN template engine is initialized
    And template directories are configured

  @nunjucks @syntax
  Scenario: Basic Nunjucks template rendering
    Given a template "basic.njk" with content:
      """
      Hello {{ name }}!
      Project: {{ project.title }}
      """
    And context data:
      """
      {
        "name": "World",
        "project": { "title": "KGEN v1" }
      }
      """
    When I render the template
    Then the output should be:
      """
      Hello World!
      Project: KGEN v1
      """

  @frontmatter @metadata
  Scenario: Frontmatter processing
    Given a template with frontmatter:
      """
      ---
      output: "generated/config.yml"
      format: "yaml"
      ---
      app:
        name: {{ app.name }}
        version: {{ app.version }}
      """
    When I process the template
    Then the frontmatter should be parsed correctly
    And the output path should be set to "generated/config.yml"
    And the format should be detected as "yaml"

  @conditional @skip
  Scenario: Conditional template skipping
    Given a template with conditional frontmatter:
      """
      ---
      skipIf: "environment === 'development'"
      ---
      Production configuration here
      """
    And context with "environment" set to "development"
    When I process the template
    Then the template should be skipped
    And no output file should be generated

  @injection @modification
  Scenario: Content injection into existing files
    Given an existing file "src/config.js" with content:
      """
      const config = {
        // KGEN_INJECT_POINT
      };
      """
    And an injection template:
      """
      ---
      inject: true
      target: "src/config.js"
      marker: "// KGEN_INJECT_POINT"
      ---
      apiUrl: '{{ api.url }}',
      timeout: {{ api.timeout }}
      """
    When I process the injection template
    Then the existing file should be modified
    And the injected content should appear at the marker location

  @deterministic @reproducible
  Scenario: Deterministic rendering across multiple runs
    Given a complex template with loops and conditionals
    And identical input context data
    When I render the template multiple times
    Then all outputs should be byte-for-byte identical
    And the SHA256 hash should remain constant

  @filters @functions
  Scenario Outline: Template filters and functions
    Given a template using the "<Filter>" filter
    And appropriate input data
    When I render the template
    Then the filter should process the data correctly

    Examples:
      | Filter      |
      | "camelCase" |
      | "kebabCase" |
      | "titleCase" |
      | "hash"      |
      | "base64"    |

  @inheritance @includes
  Scenario: Template inheritance and includes
    Given a base template "layout.njk":
      """
      <!DOCTYPE html>
      <html>
      <head><title>{{ title }}</title></head>
      <body>
      {% block content %}{% endblock %}
      </body>
      </html>
      """
    And a child template extending the base:
      """
      {% extends "layout.njk" %}
      {% block content %}
      <h1>{{ heading }}</h1>
      {% endblock %}
      """
    When I render the child template
    Then the base layout should be applied
    And the content block should be populated

  @error @handling
  Scenario: Template error handling
    Given a template with syntax errors
    When I attempt to render the template
    Then a descriptive error should be provided
    And the error should include line and column information

  @variables @resolution
  Scenario: Variable resolution and scoping
    Given nested context data with potential name conflicts
    And templates using various scoping patterns
    When variables are resolved during rendering
    Then the correct values should be used based on scope rules
    And no unexpected variable substitutions should occur

  @performance @optimization
  Scenario: Template rendering performance
    Given a large template with complex logic
    And substantial input data
    When I measure rendering performance
    Then rendering should complete within acceptable time limits
    And memory usage should remain reasonable