Feature: Deterministic Template Rendering
  As a KGEN developer
  I want templates to render with 100% deterministic output
  So that generated code is reproducible and consistent

  Background:
    Given I have a deterministic template renderer configured
    And the static build time is set to "2024-01-01T00:00:00.000Z"
    And the maximum include depth is set to 5

  @determinism @core
  Scenario: Identical output for shuffled object data
    Given I have a template "{{ items | jsonify | sort_keys }}"
    And I have data with shuffled object keys:
      | key1 | key2 | key3 |
      | z    | a    | m    |
      | a    | m    | z    |
      | m    | z    | a    |
    When I render the template with each data set
    Then all rendered outputs should be byte-identical
    And the content hash should be the same for all runs
    And the attestation proof should be consistent

  @determinism @arrays
  Scenario: Stable iteration over arrays with objects
    Given I have a template:
      """
      {% for item in items | sort(attribute='id') %}
      - {{ item.name }}: {{ item.value }}
      {% endfor %}
      """
    And I have data with an unsorted array:
      """
      {
        "items": [
          {"id": "2", "name": "Beta", "value": 200},
          {"id": "1", "name": "Alpha", "value": 100},
          {"id": "3", "name": "Gamma", "value": 300}
        ]
      }
      """
    When I render the template 5 times
    Then all outputs should be identical
    And the output should be:
      """
      - Alpha: 100
      - Beta: 200
      - Gamma: 300
      """

  @includes @security
  Scenario: Include resolution with fixed paths only
    Given I have a main template:
      """
      # Main Content
      {% include "components/header.njk" %}
      {{ body }}
      {% include "components/footer.njk" %}
      """
    And I have include templates:
      | path                    | content                           |
      | components/header.njk   | <!-- Header: {{ title }} -->     |
      | components/footer.njk   | <!-- Footer: {{ timestamp }} --> |
    And the allowed includes list contains "components/"
    When I render the main template with data:
      """
      {
        "title": "Test Page",
        "body": "Main content here",
        "timestamp": "2024-01-01T00:00:00.000Z"
      }
      """
    Then the rendering should succeed
    And the output should contain "<!-- Header: Test Page -->"
    And the output should contain "<!-- Footer: 2024-01-01T00:00:00.000Z -->"
    And the include count should be 2

  @includes @security
  Scenario: Reject glob patterns in includes
    Given I have a template with glob pattern:
      """
      {% include "components/*.njk" %}
      """
    When I attempt to render the template
    Then the rendering should fail
    And the error should contain "Include path not allowed"
    And the error should mention glob pattern rejection

  @includes @depth
  Scenario: Enforce maximum include depth
    Given I have nested include templates:
      | path      | content                      |
      | level1.njk| Level 1{% include "level2.njk" %}|
      | level2.njk| Level 2{% include "level3.njk" %}|
      | level3.njk| Level 3{% include "level4.njk" %}|
      | level4.njk| Level 4{% include "level5.njk" %}|
      | level5.njk| Level 5{% include "level6.njk" %}|
      | level6.njk| Level 6 - Too deep!          |
    And the maximum include depth is 5
    When I render a template that includes "level1.njk"
    Then the rendering should fail
    And the error should contain "Include depth limit exceeded"
    And the depth reported should be 5

  @whitespace @normalization
  Scenario: Normalize whitespace consistently
    Given I have a template with mixed whitespace:
      """
      {{ value }}\t  \r\n
      \t{{ other }}  \r\n
      \r\n
      """
    And I have data:
      """
      {
        "value": "test content",
        "other": "more content"
      }
      """
    When I render the template
    Then the line endings should be normalized to LF only
    And trailing whitespace should be removed from all lines
    And the output should end with exactly one newline
    And the transformations should include "line-endings-normalized"
    And the transformations should include "trailing-spaces-trimmed"

  @pipeline @stages
  Scenario: Execute 4-stage deterministic pipeline
    Given I have a simple template "Hello {{ name }}!"
    And I have data "{ \"name\": \"World\" }"
    When I execute the complete pipeline
    Then the PLAN stage should complete successfully
    And the RENDER stage should complete successfully
    And the POST stage should complete successfully
    And the ATTEST stage should complete successfully
    And the pipeline should report 4 completed stages
    And the final output should have a valid attestation
    And the attestation should include a content hash
    And the attestation should include a cryptographic proof

  @pipeline @failure
  Scenario: Handle pipeline stage failure gracefully
    Given I have a template with undefined variable "{{ missing }}"
    And I have empty data "{}"
    And strict mode is enabled
    When I execute the pipeline
    Then the PLAN stage should fail
    And the pipeline should report the failed stage as "plan"
    And the error should mention "missing variable"
    And subsequent stages should not execute
    And no output should be generated

  @validation @reproducibility
  Scenario: Verify reproducibility across multiple runs
    Given I have a template "Generated: {{ items | length }} items"
    And I have data:
      """
      {
        "items": ["apple", "banana", "cherry"]
      }
      """
    When I run determinism verification with 5 iterations
    Then all iterations should succeed
    And all content hashes should be identical
    And the verification confidence should be "HIGH"
    And the verification should report "deterministic: true"

  @batch @processing
  Scenario: Process multiple templates deterministically
    Given I have a batch of templates:
      | template           | data                    | output        |
      | "Count: {{ n }}"   | {"n": 42}              | count.txt     |
      | "Name: {{ name }}" | {"name": "test"}       | name.txt      |
      | "List: {{ items }}"| {"items": [1,2,3]}     | list.txt      |
    When I execute the batch processing
    Then all templates should render successfully
    And the batch should complete with 3 successes
    And each output should have a unique content hash
    And the batch should execute in deterministic order
    And the execution should be reproducible

  @error @handling
  Scenario: Provide detailed error information on failures
    Given I have a template with syntax error "{{ unclosed"
    When I attempt to render the template
    Then the rendering should fail gracefully
    And the error should include the error type
    And the error should include the line number if possible
    And the pipeline should report which stage failed
    And no partial output should be generated

  @performance @monitoring
  Scenario: Track performance metrics during rendering
    Given I have a complex template with 10 includes
    And performance monitoring is enabled
    When I render the template
    Then performance metrics should be collected
    And the execution time should be recorded for each stage
    And the include processing time should be tracked
    And memory usage should be monitored if available
    And the statistics should be available via getStats()

  @attestation @cryptographic
  Scenario: Generate valid cryptographic attestation
    Given I have a template "Attested content: {{ value }}"
    And I have data "{ \"value\": \"secure\" }"
    When I render the template with attestation
    Then the attestation should contain a SHA256 content hash
    And the attestation should contain a cryptographic digest
    And the attestation should include the generation timestamp
    And the attestation should reference all 4 pipeline stages
    And the attestation proof should be verifiable
    And re-rendering should produce the same attestation hash

  @integration @nunjucks
  Scenario: Integrate with existing Nunjucks filters
    Given I have a template with Nunjucks filters:
      """
      {{ name | upper | reverse }}
      {{ date | date('YYYY-MM-DD') }}
      {{ items | join(', ') | truncate(20) }}
      """
    And I have data:
      """
      {
        "name": "kgen",
        "date": "2024-01-01T00:00:00.000Z",
        "items": ["alpha", "beta", "gamma", "delta"]
      }
      """
    When I render the template
    Then the Nunjucks filters should work correctly
    And the output should be deterministic
    And the result should be reproducible
    And the attestation should be valid
