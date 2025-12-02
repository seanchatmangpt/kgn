/**
 * Optimized Test Setup for KGEN
 * Reduces initialization time and prevents timeout issues
 */

import { beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';

// Global test state
const testState = {
  tempDirs: new Set(),
  openHandles: new Set(),
  timeouts: new Set()
};

// Optimize global setup
beforeAll(async () => {
  // Pre-create temp directory for all tests to share
  const baseTempDir = path.join(os.tmpdir(), 'kgen-test-shared');
  await fs.ensureDir(baseTempDir);
  testState.sharedTempDir = baseTempDir;

  // Set shorter timeouts for faster failure detection
  process.env.KGEN_TEST_TIMEOUT = '5000';
  process.env.KGEN_FAST_MODE = 'true';

  // Pre-load commonly used modules to reduce import time
  await Promise.all([
    import('@kgen/core'),
    import('n3'),
    import('fs-extra')
  ]);
}, 30000); // 30 second setup timeout

// Optimize per-test setup
beforeEach(async () => {
  // Clear any hanging timeouts
  testState.timeouts.forEach(clearTimeout);
  testState.timeouts.clear();

  // Set test-specific temp directory
  const testTempDir = path.join(
    testState.sharedTempDir,
    `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  );
  await fs.ensureDir(testTempDir);
  testState.currentTempDir = testTempDir;
  testState.tempDirs.add(testTempDir);
});

// Fast cleanup after each test
afterEach(async () => {
  // Quick cleanup of current test temp directory
  if (testState.currentTempDir) {
    try {
      await fs.remove(testState.currentTempDir);
      testState.tempDirs.delete(testState.currentTempDir);
    } catch (error) {
      // Ignore cleanup errors to prevent test failures
      console.warn(`Cleanup warning: ${error.message}`);
    }
  }

  // Clear any remaining timeouts
  testState.timeouts.forEach(clearTimeout);
  testState.timeouts.clear();
});

// Global cleanup
afterAll(async () => {
  // Clean up all remaining temp directories
  const cleanupPromises = Array.from(testState.tempDirs).map(async (dir) => {
    try {
      await fs.remove(dir);
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  await Promise.allSettled(cleanupPromises);

  // Final cleanup of shared temp directory
  if (testState.sharedTempDir) {
    try {
      await fs.remove(testState.sharedTempDir);
    } catch (error) {
      // Ignore final cleanup errors
    }
  }
}, 10000); // 10 second cleanup timeout

// Export test utilities
export { testState };

// Utility function for tests to create temp files quickly
export async function createTempFile(name, content = '', subdir = '') {
  const filePath = path.join(testState.currentTempDir, subdir, name);
  await fs.ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content);
  return filePath;
}

// Utility function for tests to create temp directories quickly
export async function createTempDir(name = '') {
  const dirPath = path.join(testState.currentTempDir, name || `subdir-${Date.now()}`);
  await fs.ensureDir(dirPath);
  return dirPath;
}

// Utility function to timeout async operations
export function withTimeout(promise, ms = 5000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Operation timed out after ${ms}ms`));
      }, ms);
      testState.timeouts.add(timeout);
    })
  ]);
}

// Mock heavy operations for faster tests
export const mockHeavyOperations = {
  // Mock slow file operations
  slowFileRead: () => Promise.resolve('mocked file content'),
  slowFileWrite: () => Promise.resolve(),

  // Mock slow network operations
  slowNetworkRequest: () => Promise.resolve({ status: 'mocked' }),

  // Mock slow computation
  slowComputation: () => Promise.resolve('mocked result')
};
