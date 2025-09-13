import { createBaseConfig } from '../../vitest.config.base.js'
import { defineConfig as defineCucumberConfig } from '@amiceli/vitest-cucumber'
import { defineConfig, mergeConfig } from 'vitest/config'
import { resolve } from 'path'

/**
 * Vitest configuration for kgen-templates package
 * Extends base configuration with template engine-specific settings
 */
const baseConfig = createBaseConfig({
  packageDir: process.cwd(),
  packageName: 'kgen-templates',
  testIncludes: [
    'src/**/*.{test,spec}.{js,ts}',
    'tests/**/*.{test,spec}.{js,ts}',
    '__tests__/**/*.{test,spec}.{js,ts}',
    '**/*.feature'
  ],
  additionalAliases: {
    '@kgen/templates': resolve(process.cwd(), 'src')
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
        '../../tests/features/**/templates*.feature'
      ],
      step_definitions: [
        'tests/**/*.steps.{js,ts}',
        'src/**/*.steps.{js,ts}',
        '../../tests/features/**/*templates*.steps.{js,ts}'
      ]
    })
  ],
  test: {
    // Template engine specific settings
    testTimeout: 15000, // Template processing may take longer
    hookTimeout: 8000,
    // Enable templates-specific environment
    env: {
      KGEN_TEMPLATES_TEST_MODE: 'true',
      KGEN_TEMPLATES_LOG_LEVEL: 'silent'
    }
  }
})

export default mergeConfig(baseConfig, cucumberConfig)