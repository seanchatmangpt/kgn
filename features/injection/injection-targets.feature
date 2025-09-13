Feature: KGEN Injection Targets
  As a developer using KGEN
  I want to find and modify specific target files for injection with deterministic behavior
  So that I can update the correct files with precise control and reproducible results

  Background:
    Given I have a KGEN project with deterministic injection enabled
    And I have multiple files in my project structure:
      """
      src/
        components/
          Button.tsx
          Input.tsx
          index.ts
        services/
          UserService.ts
          ProductService.ts
          index.ts
        utils/
          helpers.ts
          constants.ts
        app.ts
        routes.ts
      """

  Scenario: Target specific file by absolute path with validation
    Given I have a KGEN template "route.ts.kgen" with frontmatter:
      """
      ---
      to: src/routes.ts
      inject: true
      mode: before
      target: "export default"
      validatePath: true
      ---
      router.{{method}}('{{path}}', {{handler}});
      """
    When I run "kgen generate route --method get --path /users --handler getUsers"
    Then the file "src/routes.ts" should be targeted exactly
    And the path should be validated before injection
    And other files should remain unchanged
    And the operation should be deterministic

  Scenario: Target files using deterministic glob patterns
    Given I have a KGEN template "export.ts.kgen" with frontmatter:
      """
      ---
      to: "src/*/index.ts"
      inject: true
      mode: append
      sortResults: true
      ---
      export { {{name}} } from './{{name}}';
      """
    When I run "kgen generate export --name NewComponent"
    Then all index.ts files should be processed in sorted order
    And each file should receive the injection deterministically
    And I should see "Injected into 2 files (sorted order)"

  Scenario: Target files based on content matching with deterministic search
    Given I have a KGEN template "import.ts.kgen" with frontmatter:
      """
      ---
      to: "src/**/*.ts"
      inject: true
      mode: prepend
      targetIf: "class.*Service"
      regexFlags: "gm"
      sortMatches: true
      ---
      import { Logger } from '../utils/logger';
      """
    When I run "kgen generate import"
    Then only files containing service classes should be targeted
    And files should be processed in deterministic order
    And regex matching should be consistent across runs

  Scenario: Target creation with deterministic directory structure
    Given I have a KGEN template "model.ts.kgen" with frontmatter:
      """
      ---
      to: src/models/{{name}}.ts
      inject: true
      mode: create
      createIfMissing: true
      createDirectories: true
      setPermissions: "644"
      ---
      export interface {{name}} {
        id: string;
        createdAt: Date;
      }
      """
    When I run "kgen generate model --name User"
    Then the file "src/models/User.ts" should be created
    And the directory "src/models" should be created with proper permissions
    And file permissions should be set deterministically

  Scenario: Target validation prevents binary file injection
    Given I have a KGEN template targeting any file
    When the target file is binary (e.g., image, executable)
    Then I should see "Target file is binary - text injection not supported"
    And the injection should be aborted safely
    And no corruption should occur

  Scenario: Target backup with deterministic naming
    Given I have a KGEN template with backup enabled:
      """
      ---
      to: src/important.ts
      inject: true
      backup: true
      backupSuffix: ".kgen-backup-{{timestamp}}"
      ---
      // Injected content
      """
    When I run the injection command
    Then a backup should be created with deterministic naming
    And the backup should preserve original content exactly
    And backup timestamps should be consistent within the same run

  Scenario: Target multiple files with atomic transaction
    Given I have a KGEN template "feature.ts.kgen" with multiple targets:
      """
      ---
      targets:
        - to: src/routes.ts
          inject: true
          mode: before
          target: "export default"
        - to: src/services/{{name}}Service.ts
          inject: true
          mode: create
          createIfMissing: true
      atomicTransaction: true
      ---
      // Content for both targets
      """
    When I run "kgen generate feature --name User"
    Then both target files should be processed atomically
    And if one fails, all changes should be rolled back
    And the final state should be consistent

  Scenario: Target exclusion with deterministic pattern matching
    Given I have a KGEN template with frontmatter:
      """
      ---
      to: "src/**/*.ts"
      inject: true
      mode: append
      exclude:
        - "**/*.test.ts"
        - "**/*.spec.ts"
        - "**/node_modules/**"
      sortExclusions: true
      ---
      // Auto-generated comment
      """
    When I run the generation command
    Then test files should be excluded deterministically
    And exclusion patterns should be applied consistently
    And only matching non-test files should be modified

  Scenario: Target resolution with deterministic variable substitution
    Given I have a KGEN template with frontmatter:
      """
      ---
      to: src/{{category}}/{{name}}/index.ts
      inject: true
      mode: create
      createDirectories: true
      validateVariables: true
      ---
      export * from './{{name}}';
      """
    When I run "kgen generate module --category services --name UserManager"
    Then variables should be substituted deterministically
    And the path should resolve to "src/services/UserManager/index.ts"
    And directory creation should follow deterministic rules

  Scenario: Target file encoding detection and preservation
    Given I have files with different encodings (UTF-8, UTF-16)
    When I inject content into these files
    Then the original encoding should be detected accurately
    And the same encoding should be preserved after injection
    And encoding detection should be deterministic

  Scenario: Target file with read-only permissions
    Given I have a read-only target file
    When I attempt to inject content
    Then I should see "Cannot modify read-only file: {{filename}}"
    And permission details should be shown
    And the operation should fail gracefully without corruption

  Scenario: Target file locked by another process
    Given a target file is locked by another process
    When I attempt injection
    Then I should see "File is currently locked: {{filename}}"
    And I should see retry suggestions
    And the lock detection should be reliable

  Scenario: Target path traversal security validation
    Given I have a KGEN template with a potentially dangerous path
    When I try to target files outside the project boundary
    Then the operation should be blocked for security
    And I should see "Path traversal blocked: {{sanitizedPath}}"
    And security validation should be comprehensive

  Scenario: Target file size limits with clear reporting
    Given I have configured maximum file size for injection targets (1MB)
    When I attempt to inject into a file exceeding the limit
    Then I should see "Target file exceeds size limit: {{actualSize}} > {{limit}}"
    And the size checking should be accurate
    And limits should be configurable

  Scenario: Target symlink resolution with security checks
    Given I have symlinks in my project structure
    When targeting files through symlinks
    Then symlinks should be resolved safely
    And circular references should be detected
    And symlink resolution should be deterministic

  Scenario: Target rollback on partial failure with full recovery
    Given I have multiple target files for injection
    When injection fails on one target after others succeed
    Then all successful injections should be rolled back
    And I should see detailed rollback information
    And the project state should be fully restored

  Scenario: Target validation with custom rules and deterministic evaluation
    Given I have custom target validation rules configured
    When targeting files for injection
    Then custom validation should be applied consistently
    And validation results should be deterministic
    And error messages should be clear and actionable

  Scenario: Target pattern matching with deterministic ordering
    Given I have complex glob patterns for target selection
    When multiple files match the patterns
    Then files should be processed in sorted order
    And the ordering should be consistent across runs
    And pattern matching should be platform-independent