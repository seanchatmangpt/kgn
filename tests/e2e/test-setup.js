/**
 * Test setup for e2e tests
 */

import { testUtils } from '@kgen/test-utils';
import { beforeEach, afterEach, beforeAll, afterAll } from 'vitest';

// Global test setup
beforeAll(async () => {
  console.log('Setting up e2e test environment...');

  // Ensure KGEN CLI is available
  const kgenPath = process.env.KGEN_CLI_PATH;
  if (!kgenPath) {
    throw new Error('KGEN_CLI_PATH environment variable not set');
  }

  // Verify the CLI exists
  const fs = await import('fs');
  if (!fs.existsSync(kgenPath)) {
    throw new Error(`KGEN CLI not found at: ${kgenPath}`);
  }

  console.log(`Using KGEN CLI at: ${kgenPath}`);
});

// Setup before each test scenario
beforeEach(async () => {
  // Reset test utilities context
  testUtils.resetContext();

  // Create a fresh test project for each scenario
  testUtils.createTestProject();

  // Set test mode to ensure deterministic behavior
  process.env.KGEN_TEST_MODE = 'true';
  process.env.KGEN_DETERMINISTIC = 'true';
});

// Cleanup after each test scenario
afterEach(async () => {
  try {
    // Clean up any test files and directories
    testUtils.cleanup();
  } catch (error) {
    console.warn('Cleanup warning:', error.message);
  }
});

// Global cleanup
afterAll(async () => {
  console.log('Cleaning up e2e test environment...');

  // Final cleanup
  try {
    testUtils.cleanup();
  } catch (error) {
    console.warn('Final cleanup warning:', error.message);
  }
});

// Export configuration for tests
export const e2eConfig = {
  timeout: {
    test: 60000,
    hook: 30000
  },
  retries: 2, // Retry failed tests up to 2 times
  concurrent: false // Run e2e tests sequentially for stability
};