/**
 * KGEN Test Setup - Global test configuration and initialization
 * 
 * This file is executed before all tests and sets up the testing environment
 * including vitest-cucumber integration, global utilities, and test hooks.
 */

import { vi } from 'vitest'
import { TestWorld } from './worlds/TestWorld'
import { setupTestEnvironment, cleanupTestEnvironment } from './support/helpers/environment'
import { initializeTestDatabase } from './support/helpers/database'
import { setupMockServices } from './support/mocks'

// Global test configuration
declare global {
  var __KGEN_TEST_WORLD__: TestWorld
  var __KGEN_TEST_CONFIG__: {
    tempDir: string
    testDbPath: string
    mockServices: any
    parallel: boolean
  }
}

/**
 * Setup test environment before all tests
 */
beforeAll(async () => {
  // Initialize test world instance
  global.__KGEN_TEST_WORLD__ = new TestWorld()
  
  // Setup test environment
  const testConfig = await setupTestEnvironment()
  global.__KGEN_TEST_CONFIG__ = testConfig
  
  // Initialize test database
  await initializeTestDatabase(testConfig.testDbPath)
  
  // Setup mock services
  testConfig.mockServices = await setupMockServices()
  
  console.log('>ê KGEN Test Environment Initialized')
})

/**
 * Cleanup after all tests complete
 */
afterAll(async () => {
  await cleanupTestEnvironment(global.__KGEN_TEST_CONFIG__)
  console.log('>ù KGEN Test Environment Cleaned Up')
})

/**
 * Setup fresh state for each test
 */
beforeEach(async () => {
  // Reset test world state
  if (global.__KGEN_TEST_WORLD__) {
    await global.__KGEN_TEST_WORLD__.reset()
  }
  
  // Clear all mocks
  vi.clearAllMocks()
})

/**
 * Cleanup after each test
 */
afterEach(async () => {
  // Cleanup any test artifacts
  if (global.__KGEN_TEST_WORLD__) {
    await global.__KGEN_TEST_WORLD__.cleanup()
  }
})

// Configure vitest for cucumber integration
export const cucumberConfig = {
  timeout: 30000, // 30 second timeout for cucumber tests
  retries: 2,     // Retry failed tests twice
  parallel: true, // Enable parallel execution
}