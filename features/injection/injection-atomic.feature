Feature: KGEN Injection Atomic Operations
  As a developer using KGEN
  I want atomic write operations for all injections
  So that my files are never left in a corrupted or partial state

  Background:
    Given I have a KGEN project with atomic injection enabled
    And I have an existing file "src/config.ts" with content:
      """
      export const config = {
        port: 3000,
        host: 'localhost',
        database: {
          url: 'mongodb://localhost:27017',
          name: 'myapp'
        }
      };
      """

  Scenario: Atomic injection with deterministic temporary file creation
    Given I have a KGEN template with injection configuration
    When I run the injection command
    Then a temporary file should be created with deterministic naming
    And the complete operation should be performed on the temporary file
    And the temporary file should replace the original atomically
    And no intermediate corrupt states should be visible to other processes

  Scenario: Atomic rollback on injection failure with complete cleanup
    Given I have a KGEN template that will fail during content validation
    When the injection process encounters an error
    Then the original file should remain completely unchanged
    And all temporary files should be cleaned up automatically
    And I should see "Injection failed - no changes made (atomic guarantee)"
    And file integrity should be fully preserved

  Scenario: Atomic injection with deterministic file locking
    Given I have a KGEN template with injection enabled
    When I run the injection command
    Then the target file should be locked using deterministic mechanisms
    And concurrent access should be prevented reliably
    And the lock should be released after completion automatically
    And lock timeouts should be configurable and deterministic

  Scenario: Atomic injection with backup and deterministic restore
    Given I have backup enabled for injections with deterministic naming
    When I run an injection that fails after backup creation
    Then the backup should be automatically restored
    And the file should be in exactly its original state
    And I should see "Restored from backup due to failure (atomic operation)"
    And backup cleanup should be deterministic

  Scenario: Atomic multi-file injection with full transaction semantics
    Given I have a KGEN template that injects into multiple files:
      """
      ---
      targets:
        - to: src/routes.ts
          inject: true
          mode: before
          target: "export default"
        - to: src/services/UserService.ts
          inject: true
          mode: append
        - to: src/types/User.ts
          inject: true
          mode: create
          createIfMissing: true
      atomicTransaction: true
      transactionTimeout: 30
      ---
      // Multi-file content injection
      """
    When I run the generation command
    Then all file operations should be prepared in a transaction
    And all files should be modified atomically together
    And if any file fails, all changes should be rolled back completely
    And I should see "Transaction committed: 3 files updated atomically"

  Scenario: Atomic injection with deterministic validation checksum
    Given I have a KGEN template with post-injection validation:
      """
      ---
      to: src/validated.ts
      inject: true
      mode: before
      target: "export"
      validateChecksum: true
      checksumAlgorithm: "sha256"
      ---
      export const {{name}} = {{value}};
      """
    When the injection completes
    Then the file content should be validated with deterministic checksum
    And if validation fails, changes should be reverted atomically
    And I should see checksum validation results

  Scenario: Atomic injection preserving file metadata deterministically
    Given I have a target file with specific metadata (permissions, timestamps, owner)
    When I perform an atomic injection
    Then original file permissions should be preserved exactly
    And modification times should be updated deterministically
    And file ownership should remain unchanged
    And only content should be modified atomically

  Scenario: Atomic injection with deterministic concurrent access handling
    Given multiple KGEN processes attempt to inject into the same file simultaneously
    When I run my injection command
    Then the atomic operation should handle concurrency safely
    And file corruption should be completely prevented
    And each process should complete successfully or fail cleanly
    And concurrency resolution should be deterministic

  Scenario: Atomic injection with deterministic disk space validation
    Given the injection would require additional disk space
    When I run the injection command with space checking enabled
    Then available disk space should be validated upfront
    And the operation should fail early if space is insufficient
    And no partial files or temporary artifacts should remain
    And I should see "Insufficient disk space: {{required}} needed, {{available}} available"

  Scenario: Atomic injection with deterministic interrupted operation recovery
    Given an atomic injection is interrupted (simulated power loss, kill signal)
    When the system recovers and I re-run the command
    Then incomplete temporary files should be detected automatically
    And the system should offer deterministic recovery options
    And original files should be completely intact
    And I should see clear recovery status and options

  Scenario: Atomic injection with deterministic content verification
    Given I have a KGEN template with strict content validation:
      """
      ---
      to: src/validated.ts
      inject: true
      mode: before
      target: "export"
      validate:
        syntax: "typescript"
        semantics: true
        conflicts: true
      ---
      export const {{name}}: {{type}} = {{value}};
      """
    When the injection process completes
    Then syntax validation should be performed deterministically
    And semantic validation should check for naming conflicts
    And any validation failures should trigger atomic rollback
    And I should see detailed validation results

  Scenario: Atomic injection with deterministic dependency tracking
    Given I have injections with explicit dependencies:
      """
      ---
      dependencies:
        - src/types/User.ts
        - src/services/BaseService.ts
      targets:
        - to: src/services/UserService.ts
          inject: true
          dependsOn: ["types", "baseService"]
      atomicDependencies: true
      ---
      // Content that depends on other injections
      """
    When I run multiple related injections
    Then dependencies should be resolved in deterministic order
    And dependency failures should prevent dependent injections
    And the complete dependency graph should be maintained for rollback

  Scenario: Atomic injection with deterministic conflict detection and resolution
    Given I have simultaneous injections targeting the same location
    When content conflicts would occur
    Then conflicts should be detected before any writes
    And I should see detailed conflict analysis
    And resolution strategies should be deterministic
    And no partial writes should occur during conflict resolution

  Scenario: Atomic injection with deterministic undo capability
    Given I have completed an atomic injection successfully
    And undo tracking is enabled
    When I run "kgen undo injection --target src/config.ts"
    Then the file should be restored to its exact pre-injection state
    And multiple levels of undo should be supported with deterministic ordering
    And undo metadata should be maintained consistently
    And I should see "Injection undone successfully (atomic operation)"

  Scenario: Atomic injection with deterministic streaming for large files
    Given I have a very large target file (>10MB) for injection
    When I perform the injection with streaming enabled
    Then the file should be processed in deterministic chunks
    And memory usage should remain within configured limits
    And the atomic guarantee should be maintained for large files
    And progress should be reported deterministically

  Scenario: Atomic injection with deterministic encoding preservation
    Given I have files with specific character encodings (UTF-8, UTF-16, Latin1)
    When I perform atomic injection
    Then original encoding should be detected deterministically
    And the same encoding should be preserved throughout
    And injected content should be properly encoded
    And encoding errors should be detected and prevent corruption

  Scenario: Atomic injection with deterministic line ending preservation
    Given I have files with different line ending conventions (CRLF, LF, CR)
    When I perform atomic injection
    Then original line endings should be detected consistently
    And the same convention should be used for injected content
    And mixed line endings should be avoided deterministically
    And file consistency should be maintained across platforms

  Scenario: Atomic injection with deterministic ACL and permission preservation
    Given I have files with complex access control lists and extended attributes
    When I perform atomic injection
    Then original ACL should be preserved exactly
    And extended file attributes should be maintained
    And security contexts should remain intact
    And permission preservation should be cross-platform compatible

  Scenario: Atomic injection comprehensive failure cleanup with audit trail
    Given an atomic injection fails at any stage of the process
    When the failure occurs
    Then all temporary files should be cleaned up completely
    And all locks should be released automatically
    And system resources should be freed deterministically
    And a detailed audit trail should be maintained
    And cleanup should be verified and logged

  Scenario: Atomic injection with deterministic performance monitoring and optimization
    Given I have performance monitoring enabled for atomic operations
    When I perform atomic injections
    Then operation times should be measured accurately
    And resource usage should be tracked deterministically
    And performance metrics should be collected consistently
    And bottlenecks should be identified and reported
    And optimization recommendations should be deterministic