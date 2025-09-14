/**
 * Unit Test Setup for KGEN
 * Basic setup for non-BDD testing
 */

import { beforeAll, afterAll } from 'vitest';
import { resolve } from 'path';
import fs from 'fs-extra';

// Set up test environment
beforeAll(async () => {
  // Ensure test directories exist
  const testDataDir = resolve(process.cwd(), 'tests/test-data');
  await fs.ensureDir(testDataDir);

  // Set test environment variables
  process.env.KGEN_TEST_MODE = 'unit';
  process.env.KGEN_TEST_DATA_DIR = testDataDir;
  process.env.KGEN_LOG_LEVEL = 'silent';
});

afterAll(async () => {
  // Clean up test artifacts
  try {
    const tempDir = resolve(process.cwd(), 'tests/temp');
    if (await fs.pathExists(tempDir)) {
      await fs.remove(tempDir);
    }
  } catch (error) {
    console.warn('Unit test cleanup warning:', error.message);
  }
});