Feature: Mock Template Rendering
  As a KGEN developer
  I want to test template rendering with full system isolation
  So that tests are fast, deterministic, and don't depend on external resources

  Background:
    Given all external systems are mocked
    And file system operations are stubbed
    And RDF store is replaced with test doubles

  @unit @rendering @mocked
  Scenario: Template loading with mocked file system
    Given a mock file system with template content "Hello {{ name }}"
    And the file system mock returns template content for "template.njk"
    When I load template "template.njk"
    Then the template content is exactly "Hello {{ name }}"
    And the file system mock was called with path "template.njk"
    And no actual file was read from disk

  @unit @rendering @mocked
  Scenario: RDF data injection with fake triple store
    Given a fake RDF store with predefined triples
    And the RDF store contains triple [:person :name "John"]
    And a mock template renderer
    When I render template with RDF context
    Then the RDF query mock returns exactly {:name: "John"}
    And no actual RDF database was queried
    And the SPARQL mock received the expected query

  @unit @rendering @mocked
  Scenario: Template inheritance with mocked file resolution
    Given a mock file system with base template "base.njk"
    And child template "child.njk" extending "base.njk"
    And file system mock returns both templates
    When I render the child template
    Then both template files are loaded from mocks
    And the inheritance chain is resolved using stubs
    And no actual template files are accessed

  @unit @rendering @mocked
  Scenario: Variable injection from mocked context
    Given a mock context provider
    And context mock returns {"user": "Alice", "role": "admin"}
    And a template "Welcome {{ user }} with role {{ role }}"
    When I render the template with mocked context
    Then the output is exactly "Welcome Alice with role admin"
    And the context mock was called exactly once
    And no actual context resolution occurred

  @unit @rendering @mocked
  Scenario: Macro expansion with stubbed macro loader
    Given a mock macro loader
    And macro "userCard" with parameters "name, email"
    And macro mock returns "<div>{{ name }} - {{ email }}</div>"
    When I render template calling macro userCard("John", "john@example.com")
    Then the output contains exactly "<div>John - john@example.com</div>"
    And the macro loader mock was invoked with correct parameters
    And no actual macro files were processed

  @unit @rendering @mocked
  Scenario: Error handling with mocked failure scenarios
    Given a mock template loader that fails for "missing.njk"
    And the mock throws TemplateNotFoundError
    When I attempt to load "missing.njk"
    Then a TemplateNotFoundError is thrown
    And the error message is exactly "Template not found: missing.njk"
    And the mock failure was triggered correctly
    And no file system access was attempted

  @unit @rendering @mocked
  Scenario: Performance isolation with time mocks
    Given all timing operations are mocked
    And rendering time is fixed to 100ms
    When I render any template
    Then the performance metrics show exactly 100ms
    And no actual time measurement occurred
    And the performance mock was consistent

  @unit @rendering @mocked
  Scenario: Cache behavior with mocked storage
    Given a mock template cache
    And cache mock returns template on second access
    When I load the same template twice
    Then the first call loads from mock loader
    And the second call returns from cache mock
    And only one actual load operation was mocked
    And cache hit ratio is exactly 1.0