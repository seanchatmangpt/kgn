/**
 * Simple Cucumber Test Setup for KGEN
 * 
 * This file provides basic setup for vitest-cucumber integration
 * without requiring complex test worlds or database initialization.
 */

import { vi, beforeEach, afterEach } from 'vitest'

/**
 * Setup fresh state for each test
 */
beforeEach(async () => {
  // Clear all mocks before each test
  vi.clearAllMocks()
  
  // Reset any global state if needed
  process.env.NODE_ENV = 'test'
})

/**
 * Cleanup after each test
 */
afterEach(async () => {
  // Reset environment variables
  delete process.env.KGEN_TEST_MODE
})

// Export configuration for cucumber tests
export const cucumberConfig = {
  timeout: 30000, // 30 second timeout for cucumber tests
  retries: 1,     // Retry failed tests once
  parallel: false, // Disable parallel for now to avoid conflicts
}