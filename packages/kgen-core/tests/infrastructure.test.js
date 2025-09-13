/**
 * Infrastructure Test - Verify test setup and utilities
 * 
 * Tests the basic test infrastructure components to ensure
 * they're working correctly before running cucumber tests.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { TestWorld } from './worlds/TestWorld'
import { ProjectBuilder } from './support/builders/project-builder'
import { pathExists } from './support/helpers/filesystem'

describe('Test Infrastructure', () => {
  let world

  beforeEach(async () => {
    world = new TestWorld()
    await world.reset()
  })

  afterEach(async () => {
    if (world) {
      await world.cleanup()
    }
  })

  describe('TestWorld', () => {
    it('should initialize properly', () => {
      expect(world).toBeDefined()
      expect(world.tempDir).toBeDefined()
      expect(world.generatedArtifacts).toBeDefined()
      expect(world.context).toBeDefined()
    })

    it('should create and write files', async () => {
      const filePath = await world.writeFile('test.txt', 'Hello World')
      expect(filePath).toBeDefined()
      
      const content = await world.readFile('test.txt')
      expect(content).toBe('Hello World')
    })

    it('should calculate file hashes', async () => {
      await world.writeFile('hash-test.txt', 'test content')
      const filePath = world.tempDir + '/hash-test.txt'
      
      const hash1 = await world.calculateFileHash(filePath)
      const hash2 = await world.calculateFileHash(filePath)
      
      expect(hash1).toBe(hash2)
      expect(hash1).toMatch(/^[a-f0-9]{64}$/) // SHA256 format
    })
  })

  describe('ProjectBuilder', () => {
    it('should build a basic project', async () => {
      const project = await new ProjectBuilder()
        .withName('test-project')
        .withDescription('A test project')
        .build(world.tempDir)
      
      expect(project.name).toBe('test-project')
      expect(project.path).toContain('test-project')
      
      // Verify files were created
      const configExists = await pathExists(project.configPath)
      expect(configExists).toBe(true)
    })

    it('should build a minimal project', async () => {
      const project = await new ProjectBuilder()
        .withName('minimal-project')
        .minimal()
        .build(world.tempDir)
      
      expect(project.name).toBe('minimal-project')
      
      // Config should still exist for minimal projects
      const configExists = await pathExists(project.configPath)
      expect(configExists).toBe(true)
    })
  })

  describe('File System Helpers', () => {
    it('should check if paths exist', async () => {
      const nonExistent = await pathExists('/nonexistent/path')
      expect(nonExistent).toBe(false)
      
      await world.writeFile('existing.txt', 'content')
      const existing = await pathExists(world.tempDir + '/existing.txt')
      expect(existing).toBe(true)
    })
  })

  describe('Context Management', () => {
    it('should store and retrieve context', () => {
      world.setContext('testKey', 'testValue')
      const value = world.getContext('testKey')
      
      expect(value).toBe('testValue')
    })

    it('should handle undefined context keys', () => {
      const value = world.getContext('nonexistent')
      expect(value).toBeUndefined()
    })
  })
})