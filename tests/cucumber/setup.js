import { beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { existsSync, rmSync, mkdirSync } from 'fs';
import { join } from 'path';

// Global test configuration
const TEST_WORKSPACE = './test-workspace';
const TEST_RESULTS = './test-results';

// Global setup - runs once before all tests
beforeAll(() => {
  console.log('🥒 Setting up KGEN CLI Cucumber tests...');
  
  // Ensure test results directory exists
  if (!existsSync(TEST_RESULTS)) {
    mkdirSync(TEST_RESULTS, { recursive: true });
  }
  
  // Verify KGEN CLI is available
  const cliPath = join(process.cwd(), 'packages/kgen-cli/bin/kgen.js');
  if (!existsSync(cliPath)) {
    throw new Error(`KGEN CLI not found at ${cliPath}. Please build the project first.`);
  }
  
  console.log('✅ KGEN CLI Cucumber test environment ready');
});

// Global teardown - runs once after all tests
afterAll(() => {
  console.log('🧹 Cleaning up KGEN CLI Cucumber tests...');
  
  // Clean up test workspace if it exists
  if (existsSync(TEST_WORKSPACE)) {
    try {
      rmSync(TEST_WORKSPACE, { recursive: true, force: true });
      console.log('✅ Test workspace cleaned up');
    } catch (error) {
      console.warn('⚠️  Failed to clean up test workspace:', error.message);
    }
  }
});

// Before each test - runs before each feature/scenario
beforeEach(() => {
  // Clean up any existing test workspace
  if (existsSync(TEST_WORKSPACE)) {
    rmSync(TEST_WORKSPACE, { recursive: true, force: true });
  }
});

// After each test - runs after each feature/scenario
afterEach(() => {
  // Optional: preserve test workspace for debugging
  const preserveWorkspace = process.env.PRESERVE_TEST_WORKSPACE === 'true';
  
  if (!preserveWorkspace && existsSync(TEST_WORKSPACE)) {
    rmSync(TEST_WORKSPACE, { recursive: true, force: true });
  }
});

// Environment variables for tests
process.env.NODE_ENV = 'test';
process.env.KGEN_LOG_LEVEL = process.env.KGEN_LOG_LEVEL || 'error';
process.env.KGEN_TEST_MODE = 'true';

// Extend test timeout for CLI operations
import { vi } from 'vitest';
vi.setConfig({ testTimeout: 30000 });
