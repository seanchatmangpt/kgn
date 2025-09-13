import { createBaseConfig } from '../../vitest.config.base.js'
import { defineConfig as defineCucumberConfig } from '@amiceli/vitest-cucumber'
import { defineConfig, mergeConfig } from 'vitest/config'
import { resolve } from 'path'

/**
 * Vitest configuration for kgen-core package
 * Extends base configuration with core engine-specific settings
 */
const baseConfig = createBaseConfig({
  packageDir: process.cwd(),
  packageName: 'kgen-core',
  testIncludes: [
    'src/**/*.{test,spec}.{js,ts}',
    'tests/**/*.{test,spec}.{js,ts}',
    '__tests__/**/*.{test,spec}.{js,ts}',
    '**/*.feature'
  ],
  additionalAliases: {
    '@kgen/core': resolve(process.cwd(), 'src')
  },
  setupFiles: [
    resolve(process.cwd(), 'tests/setup.js')
  ]
})

const cucumberConfig = defineConfig({
  plugins: [
    defineCucumberConfig({
      features: [
        'tests/**/*.feature',
        'src/**/*.feature',
        '../../tests/features/**/core*.feature'
      ],
      step_definitions: [
        'tests/**/*.steps.{js,ts}',
        'src/**/*.steps.{js,ts}',
        '../../tests/features/**/*core*.steps.{js,ts}'
      ]
    })
  ],
  test: {
    // Core engine specific settings
    testTimeout: 20000, // RDF operations may take longer
    hookTimeout: 10000,
    // Enable core-specific environment
    env: {
      KGEN_CORE_TEST_MODE: 'true',
      KGEN_CORE_LOG_LEVEL: 'silent'
    }
  }
})

export default mergeConfig(baseConfig, cucumberConfig)