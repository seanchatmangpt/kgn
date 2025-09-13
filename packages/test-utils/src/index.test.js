/**
 * Tests for test-utils package
 * Validates that shared testing utilities work correctly
 */

import { describe, it, expect } from 'vitest'
import { testUtils } from './index.js'

describe('Test Utils', () => {
  it('should export test utilities', () => {
    expect(testUtils).toBeDefined()
    expect(typeof testUtils).toBe('object')
  })

  it('should provide fixture creation utilities', () => {
    expect(testUtils.createFixture).toBeDefined()
    expect(typeof testUtils.createFixture).toBe('function')
  })

  it('should provide helper functions', () => {
    expect(testUtils.helpers).toBeDefined()
    expect(typeof testUtils.helpers).toBe('object')
  })

  it('should provide matchers', () => {
    expect(testUtils.matchers).toBeDefined()
    expect(typeof testUtils.matchers).toBe('object')
  })
})