import { createBaseConfig } from '../../vitest.config.base.js'
import { defineConfig as defineCucumberConfig } from '@amiceli/vitest-cucumber'
import { defineConfig, mergeConfig } from 'vitest/config'
import { resolve } from 'path'

/**
 * Vitest configuration for kgen-rules package
 * Extends base configuration with N3.js rules-specific settings
 */
const baseConfig = createBaseConfig({
  packageDir: process.cwd(),
  packageName: 'kgen-rules',
  testIncludes: [
    'src/**/*.{test,spec}.{js,ts}',
    'tests/**/*.{test,spec}.{js,ts}',
    '__tests__/**/*.{test,spec}.{js,ts}',
    '**/*.feature'
  ],
  additionalAliases: {
    '@kgen/rules': resolve(process.cwd(), 'src')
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
        '../../tests/features/**/rules*.feature'
      ],
      step_definitions: [
        'tests/**/*.steps.{js,ts}',
        'src/**/*.steps.{js,ts}',
        '../../tests/features/**/*rules*.steps.{js,ts}'
      ]
    })
  ],
  test: {
    // Rules engine specific settings
    testTimeout: 25000, // N3.js rule processing may take longer
    hookTimeout: 12000,
    // Enable rules-specific environment
    env: {
      KGEN_RULES_TEST_MODE: 'true',
      KGEN_RULES_LOG_LEVEL: 'silent'
    }
  }
})

export default mergeConfig(baseConfig, cucumberConfig)