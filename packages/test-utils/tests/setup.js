/**
 * Test setup for test-utils package
 * Configures the testing utilities test environment
 */

import { beforeAll, afterAll } from 'vitest'

beforeAll(async () => {
  // Test-utils specific environment variables
  process.env.KGEN_TEST_UTILS_MODE = 'true'
  process.env.KGEN_TEST_UTILS_LOG_LEVEL = 'silent'
})

afterAll(async () => {
  // Cleanup if needed
})

// Export test-utils test utilities
export const testUtilsTestUtils = {
  // Utility for testing test utilities
  createMockTest: (name, assertion) => ({
    name,
    assertion,
    run: () => assertion()
  })
}