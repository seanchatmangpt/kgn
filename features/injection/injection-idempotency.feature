Feature: KGEN Injection Idempotency
  As a developer using KGEN
  I want idempotent injection operations using skipIf conditions
  So that I can run generators multiple times safely without duplicate content

  Background:
    Given I have a KGEN project with deterministic injection enabled
    And I have an existing file "src/config.ts" with content:
      """
      export const config = {
        port: 3000,
        host: 'localhost'
      };
      """

  Scenario: Skip injection when content already exists
    Given I have a KGEN template "config-item.ts.kgen" with frontmatter:
      """
      ---
      to: src/config.ts
      inject: true
      mode: before
      target: "};"
      skipIf: "database:"
      ---
        database: '{{dbUrl}}'
      """
    When I run "kgen generate config --dbUrl mongodb://localhost:27017"
    Then the file should contain the database configuration
    When I run the same command again
    Then the database configuration should not be duplicated
    And I should see "Skipped injection: content already exists"
    And the operation should be idempotent

  Scenario: Skip injection with deterministic regex pattern matching
    Given I have a KGEN template "import.ts.kgen" with frontmatter:
      """
      ---
      to: src/app.ts
      inject: true
      mode: prepend
      skipIf: "/import.*{{package}}/"
      sortImports: true
      ---
      import {{name}} from '{{package}}';
      """
    And I have an existing file "src/app.ts" with:
      """
      import express from 'express';
      import cors from 'cors';
      """
    When I run "kgen generate import --name helmet --package helmet"
    Then the import should be added deterministically
    When I run "kgen generate import --name cors --package cors"
    Then the cors import should be skipped
    And I should see "Skipped injection: pattern already exists"

  Scenario: Skip injection with multiple skipIf conditions (AND logic)
    Given I have a KGEN template "route.ts.kgen" with frontmatter:
      """
      ---
      to: src/routes.ts
      inject: true
      mode: before
      target: "export default"
      skipIf:
        - "{{path}}"
        - "{{handler}}"
      skipIfLogic: "AND"
      ---
      router.{{method}}('{{path}}', {{handler}});
      """
    When both path and handler already exist in the file
    Then the injection should be skipped
    And I should see "Skipped: both conditions matched (AND logic)"

  Scenario: Skip injection with multiple skipIf conditions (OR logic)
    Given I have a KGEN template "route.ts.kgen" with frontmatter:
      """
      ---
      to: src/routes.ts
      inject: true
      mode: before
      target: "export default"
      skipIf:
        - "{{path}}"
        - "{{handler}}"
      skipIfLogic: "OR"
      ---
      router.{{method}}('{{path}}', {{handler}});
      """
    When either path or handler exists in the file
    Then the injection should be skipped
    And I should see "Skipped: condition matched (OR logic)"

  Scenario: Force injection overriding skipIf conditions
    Given I have a KGEN template with skipIf conditions
    And the skipIf condition would normally prevent injection
    When I run "kgen generate route --method get --path /users --handler getUsers --force"
    Then the skipIf conditions should be ignored
    And the injection should proceed
    And I should see "Force mode: ignoring skipIf conditions"

  Scenario: SkipIf with file existence check
    Given I have a KGEN template "model.ts.kgen" with frontmatter:
      """
      ---
      to: src/models/{{name}}.ts
      inject: true
      mode: create
      skipIf: "file_exists"
      createIfMissing: true
      ---
      export interface {{name}} {
        id: string;
      }
      """
    When the target file already exists
    Then the injection should be skipped
    And I should see "Skipped: target file already exists"
    And the existing file should remain unchanged

  Scenario: SkipIf with content length validation
    Given I have a KGEN template with frontmatter:
      """
      ---
      to: src/utils.ts
      inject: true
      mode: append
      skipIf: "file_size > 1000"
      ---
      export const {{utilName}} = {{implementation}};
      """
    When the target file exceeds the specified size
    Then the injection should be skipped
    And I should see "Skipped: file size exceeds limit ({{actualSize}} > 1000 bytes)"

  Scenario: SkipIf with line count validation
    Given I have a KGEN template with frontmatter:
      """
      ---
      to: src/constants.ts
      inject: true
      mode: before
      target: "export"
      skipIf: "line_count > 50"
      ---
      export const {{constantName}} = '{{value}}';
      """
    When the target file has more than 50 lines
    Then the injection should be skipped
    And I should see "Skipped: file has too many lines ({{actualLines}} > 50)"

  Scenario: SkipIf with deterministic hash checking
    Given I have a KGEN template with content hash validation
    When the same content would be injected again
    Then the hash-based skipIf should prevent duplication
    And I should see "Skipped: content hash already exists"
    And the hash computation should be deterministic

  Scenario: Idempotent injection with template variable interpolation
    Given I have a KGEN template where skipIf uses template variables
    When the variables are substituted in the skipIf condition
    Then the condition should be evaluated with rendered values
    And the evaluation should be deterministic
    And the skip decision should be reproducible

  Scenario: SkipIf dry run shows deterministic decision making
    Given I have multiple KGEN templates with various skipIf conditions
    When I run with --dry-run flag
    Then I should see which injections would be skipped
    And I should see which would proceed
    And the dry run results should be deterministic
    And reasons for each decision should be clear

  Scenario: Complex skipIf with JSON structure validation
    Given I have a KGEN template injecting into JSON configuration
    And the skipIf condition checks for existing JSON keys
    When the key already exists in the JSON structure
    Then the injection should be skipped
    And the JSON structure should remain valid
    And validation should be deterministic

  Scenario: SkipIf with custom validation functions
    Given I have a KGEN template with custom skipIf validation
    When the custom validation function is executed
    Then the function should receive deterministic inputs
    And the validation result should be consistent
    And custom error messages should be clear

  Scenario: Atomic skipIf evaluation with rollback protection
    Given I have multiple related injections with skipIf conditions
    When some injections are skipped and others proceed
    Then the evaluation should be atomic
    And partial states should be avoided
    And the final result should be deterministic