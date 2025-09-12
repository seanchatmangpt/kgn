import { defineConfig } from 'vitest/config'
import { defineConfig as defineCucumberConfig } from '@amiceli/vitest-cucumber'

export default defineConfig({
  plugins: [
    defineCucumberConfig({
      features: [
        'tests/**/*.feature',
        'src/**/*.feature'
      ],
      step_definitions: [
        'tests/**/*.steps.{js,ts}',
        'src/**/*.steps.{js,ts}'
      ]
    })
  ],
  test: {
    globals: true,
    environment: 'node',
    testTimeout: 10000,
    include: [
      'src/**/*.{test,spec}.{js,ts}',
      'tests/**/*.{test,spec}.{js,ts}',
      '**/*.feature'
    ],
    exclude: [
      'node_modules/',
      'dist/',
      'coverage/'
    ]
  }
})