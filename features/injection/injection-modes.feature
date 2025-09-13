Feature: KGEN Injection Modes
  As a developer using KGEN
  I want to inject code into existing files using different deterministic modes
  So that I can modify files atomically without completely overwriting them

  Background:
    Given I have a KGEN project with templates package installed
    And I have an existing file "src/routes.ts" with content:
      """
      import { Router } from 'express';

      const router = Router();

      // Existing routes
      router.get('/health', healthCheck);

      export default router;
      """

  Scenario: Inject before a specific line with deterministic ordering
    Given I have a KGEN template "route.ts.kgen" with frontmatter:
      """
      ---
      to: src/routes.ts
      inject: true
      mode: before
      target: "export default router;"
      ---
      router.{{method}}('{{path}}', {{handler}});
      """
    When I run "kgen generate route --method get --path /users --handler getUsers"
    Then the file "src/routes.ts" should contain:
      """
      import { Router } from 'express';

      const router = Router();

      // Existing routes
      router.get('/health', healthCheck);
      router.get('/users', getUsers);

      export default router;
      """
    And the operation should be atomic and deterministic

  Scenario: Inject after a specific line with stable whitespace
    Given I have a KGEN template "route.ts.kgen" with frontmatter:
      """
      ---
      to: src/routes.ts
      inject: true
      mode: after
      target: "// Existing routes"
      preserveIndentation: true
      ---
      router.{{method}}('{{path}}', {{handler}});
      """
    When I run "kgen generate route --method post --path /users --handler createUser"
    Then the file "src/routes.ts" should contain:
      """
      import { Router } from 'express';

      const router = Router();

      // Existing routes
      router.post('/users', createUser);
      router.get('/health', healthCheck);

      export default router;
      """
    And the indentation should be preserved deterministically

  Scenario: Append to end of file with consistent line endings
    Given I have a KGEN template "export.ts.kgen" with frontmatter:
      """
      ---
      to: src/index.ts
      inject: true
      mode: append
      ensureNewline: true
      ---
      export { {{name}} } from './{{path}}';
      """
    And I have an existing file "src/index.ts" with content:
      """
      export { Router } from './router';
      """
    When I run "kgen generate export --name UserService --path services/user"
    Then the file "src/index.ts" should contain:
      """
      export { Router } from './router';
      export { UserService } from './services/user';
      """
    And line endings should be consistent with the original file

  Scenario: Prepend to beginning of file with deterministic ordering
    Given I have a KGEN template "import.ts.kgen" with frontmatter:
      """
      ---
      to: src/app.ts
      inject: true
      mode: prepend
      sortImports: true
      ---
      import { {{name}} } from '{{path}}';
      """
    And I have an existing file "src/app.ts" with content:
      """
      import express from 'express';

      const app = express();
      """
    When I run "kgen generate import --name cors --path cors"
    Then the file "src/app.ts" should contain:
      """
      import { cors } from 'cors';
      import express from 'express';

      const app = express();
      """
    And imports should be sorted deterministically

  Scenario: Replace specific content with exact matching
    Given I have a KGEN template "config.ts.kgen" with frontmatter:
      """
      ---
      to: src/config.ts
      inject: true
      mode: replace
      target: "port: 3000"
      exact: true
      ---
      port: {{port}}
      """
    And I have an existing file "src/config.ts" with content:
      """
      export const config = {
        port: 3000,
        host: 'localhost'
      };
      """
    When I run "kgen generate config --port 8080"
    Then the file should contain "port: 8080"
    And the rest of the file should remain unchanged

  Scenario: Inject at specific line number with validation
    Given I have a KGEN template "middleware.ts.kgen" with frontmatter:
      """
      ---
      to: src/app.ts
      inject: true
      mode: lineAt
      lineNumber: 3
      validateTarget: true
      ---
      app.use({{middleware}}());
      """
    When I run "kgen generate middleware --middleware cors"
    Then the content should be injected at line 3
    And line numbers should be validated before injection
    And the operation should fail if target line doesn't exist

  Scenario: Handle injection target not found with clear error
    Given I have a KGEN template with injection target "NONEXISTENT_PATTERN"
    When I run the generation command
    Then I should see error "Injection target not found: NONEXISTENT_PATTERN"
    And the file should remain unchanged
    And the operation should fail atomically
    And no temporary files should remain

  Scenario: Multiple injections with deterministic ordering
    Given I have multiple KGEN templates targeting the same file
    When I run multiple injection commands
    Then all injections should be applied in deterministic order
    And the final result should be reproducible
    And no race conditions should occur

  Scenario: Injection with regex patterns and deterministic matching
    Given I have a KGEN template with regex pattern matching
    When I inject content using regex targets
    Then the first match should be used consistently
    And the matching should be deterministic across runs
    And regex flags should be explicitly specified

  Scenario: Binary content detection and prevention
    Given I have a template that might generate binary-like content
    When I attempt to inject into a text file
    Then binary content should be detected and rejected
    And I should see a clear error message
    And file integrity should be preserved