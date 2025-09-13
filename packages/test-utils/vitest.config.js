import { createBaseConfig } from '../../vitest.config.base.js'
import { resolve } from 'path'

/**
 * Vitest configuration for test-utils package
 * Extends base configuration for testing utilities
 */
export default createBaseConfig({
  packageDir: process.cwd(),
  packageName: 'test-utils',
  testIncludes: [
    'src/**/*.{test,spec}.{js,ts}',
    'tests/**/*.{test,spec}.{js,ts}',
    '__tests__/**/*.{test,spec}.{js,ts}'
  ],
  additionalAliases: {
    '@kgen/test-utils': resolve(process.cwd(), 'src')
  },
  setupFiles: [
    resolve(process.cwd(), 'tests/setup.js')
  ]
})