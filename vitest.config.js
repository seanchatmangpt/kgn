import { createBaseConfig } from './vitest.config.base.js'
import { resolve } from 'path'

/**
 * Root-level Vitest configuration for KGEN monorepo
 * Extends base configuration with monorepo-specific settings
 */
export default createBaseConfig({
  packageDir: process.cwd(),
  packageName: 'root',
  testIncludes: [
    // Include all package tests when running from root
    'packages/**/*.{test,spec}.{js,ts}',
    'tests/**/*.{test,spec}.{js,ts}'
  ],
  additionalExcludes: [
    // Exclude vendor packages and temporary files
    '**/vendors/**',
    '**/.lh/**',
    '**/node_modules/**'
  ],
  setupFiles: [
    // Additional root-level setup files
    resolve(process.cwd(), 'tests/monorepo-setup.js')
  ]
})