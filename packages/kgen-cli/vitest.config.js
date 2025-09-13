import { createBaseConfig } from '../../vitest.config.base.js'
import { defineConfig as defineCucumberConfig } from '@amiceli/vitest-cucumber'
import { defineConfig, mergeConfig } from 'vitest/config'
import { resolve } from 'path'

/**
 * Vitest configuration for kgen-cli package
 * Extends base configuration with CLI-specific settings and cucumber support
 */
const baseConfig = createBaseConfig({
  packageDir: process.cwd(),
  packageName: 'kgen-cli',
  testIncludes: [
    'src/**/*.{test,spec}.{js,ts}',
    'tests/**/*.{test,spec}.{js,ts}',
    '__tests__/**/*.{test,spec}.{js,ts}',
    '**/*.feature'
  ],
  additionalAliases: {
    '@kgen/cli': resolve(process.cwd(), 'src')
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
        '../../tests/features/**/cli*.feature'
      ],
      step_definitions: [
        'tests/**/*.steps.{js,ts}',
        'src/**/*.steps.{js,ts}',
        '../../tests/features/**/*cli*.steps.{js,ts}'
      ]
    })
  ],
  test: {
    // CLI-specific test settings
    testTimeout: 30000, // CLI operations may take longer
    hookTimeout: 15000,
    // Enable CLI-specific environment
    env: {
      KGEN_CLI_TEST_MODE: 'true',
      KGEN_CLI_LOG_LEVEL: 'silent'
    }
  }
})

export default mergeConfig(baseConfig, cucumberConfig)