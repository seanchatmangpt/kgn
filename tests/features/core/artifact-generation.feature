@artifacts @generation @templates
Feature: KGEN Artifact Generation
  As a KGEN user,
  I need to generate various types of artifacts from knowledge graphs,
  So that I can create code, documentation, and configuration files systematically.

  Background:
    Given a KGEN project with configured templates
    And valid knowledge graph data is available
    And output directories are configured

  @basic @generation
  Scenario: Basic artifact generation
    Given a knowledge graph "knowledge/project.ttl"
    And a template "templates/readme.njk"
    When I run "kgen artifact generate --graph knowledge/project.ttl --template readme"
    Then an artifact should be generated
    And the artifact should contain content based on the knowledge graph
    And the generation should complete without errors

  @multi-file @batch
  Scenario: Multiple artifact generation from single graph
    Given a comprehensive knowledge graph
    And multiple templates for different artifact types
    When I run "kgen artifact generate --graph knowledge/full-project.ttl --template-dir templates/"
    Then multiple artifacts should be generated simultaneously
    And each artifact should be correctly formatted for its type
    And all generations should maintain consistency

  @context @variables
  Scenario: Context variable resolution in templates
    Given a knowledge graph with nested data structures
    And a template that references various context variables
    When artifact generation is performed
    Then all template variables should be resolved correctly
    And nested properties should be accessible
    And undefined variables should be handled gracefully

  @output @paths
  Scenario Outline: Configurable output paths
    Given a template with frontmatter specifying "<OutputConfig>"
    When artifact generation runs
    Then the artifact should be written to the "<ExpectedPath>"

    Examples:
      | OutputConfig                | ExpectedPath                |
      | "output: 'custom/path.txt'" | "custom/path.txt"           |
      | "output: '{{ name }}.js'"   | "project-name.js"           |
      | "dir: 'build'"              | "build/template-name.ext"   |

  @formats @types
  Scenario Outline: Multiple output format support
    Given a knowledge graph with project data
    And a template designed for "<Format>" output
    When I generate an artifact
    Then the output should be valid "<Format>" format
    And format-specific features should work correctly

    Examples:
      | Format     |
      | "JSON"     |
      | "YAML"     |
      | "XML"      |
      | "HTML"     |
      | "Markdown" |
      | "CSV"      |

  @office @documents
  Scenario Outline: Office document generation
    Given a knowledge graph with document content
    And an Office template for "<DocumentType>"
    When I generate the office document
    Then a valid "<Extension>" file should be created
    And the document should open correctly in appropriate applications

    Examples:
      | DocumentType | Extension |
      | "Word"       | ".docx"   |
      | "Excel"      | ".xlsx"   |
      | "PowerPoint" | ".pptx"   |

  @latex @academic
  Scenario: LaTeX document generation
    Given a knowledge graph with academic paper data
    And a LaTeX template with proper formatting
    When I generate the LaTeX document
    Then a valid ".tex" file should be created
    And the LaTeX should compile without errors
    And the PDF output should be properly formatted

  @code @programming
  Scenario Outline: Programming language code generation
    Given a knowledge graph with API specifications
    And a template for "<Language>" code generation
    When I generate code artifacts
    Then valid "<Language>" source code should be produced
    And the code should follow language conventions
    And generated code should be syntactically correct

    Examples:
      | Language   |
      | "Python"   |
      | "JavaScript"|
      | "Java"     |
      | "TypeScript"|
      | "Go"       |
      | "Rust"     |

  @incremental @updates
  Scenario: Incremental artifact updates
    Given previously generated artifacts
    And a knowledge graph with minor modifications
    When I run incremental generation
    Then only affected artifacts should be regenerated
    And unchanged artifacts should remain intact
    And the process should be efficient

  @validation @post-generation
  Scenario: Post-generation validation
    Given generated artifacts with validation rules
    When generation completes
    Then artifacts should be automatically validated
    And validation errors should be reported
    And invalid artifacts should be flagged for review

  @metadata @provenance
  Scenario: Artifact metadata and provenance tracking
    Given artifact generation with provenance enabled
    When artifacts are generated
    Then metadata about generation should be recorded
    And source graph references should be maintained
    And generation timestamps should be captured
    And template version information should be stored