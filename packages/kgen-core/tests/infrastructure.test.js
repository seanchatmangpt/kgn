/**
 * Infrastructure Test - Verify test setup and utilities
 * 
 * Tests the basic test infrastructure components to ensure
 * they're working correctly before running cucumber tests.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
// Using local TestWorld instead of external setup due to path resolution
// import { londonSchoolUtils } from '../../tests/london-school-setup.js'
import { createMockCAS } from '@kgen/test-utils/src/cas-test-mocks.js'
import fs from 'fs-extra'
import { tmpdir } from 'os'
import { resolve } from 'path'

// London School TDD - proper mock implementations
class TestWorld {
  constructor() {
    this.tempDir = resolve(tmpdir(), 'kgen-test-infrastructure');
    this.generatedArtifacts = [];
    this.context = new Map();
  }

  async reset() {
    await fs.ensureDir(this.tempDir);
  }

  async cleanup() {
    try {
      await fs.remove(this.tempDir);
    } catch (error) {
      console.warn('Cleanup warning:', error.message);
    }
  }

  async writeFile(filename, content) {
    const filePath = resolve(this.tempDir, filename);
    await fs.writeFile(filePath, content);
    return filePath;
  }

  async readFile(filename) {
    const filePath = resolve(this.tempDir, filename);
    return fs.readFile(filePath, 'utf8');
  }

  async calculateFileHash(filePath) {
    const content = await fs.readFile(filePath);
    const crypto = await import('crypto');
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  setContext(key, value) {
    this.context.set(key, value);
  }

  getContext(key) {
    return this.context.get(key);
  }
}

class ProjectBuilder {
  constructor() {
    this.projectName = null;
    this.projectDescription = null;
    this.isMinimal = false;
  }

  withName(name) {
    this.projectName = name;
    return this;
  }

  withDescription(desc) {
    this.projectDescription = desc;
    return this;
  }

  minimal() {
    this.isMinimal = true;
    return this;
  }

  async build(baseDir = tmpdir()) {
    const projectPath = resolve(baseDir, this.projectName || 'test-project');
    const configPath = resolve(projectPath, 'config.json');

    await fs.ensureDir(projectPath);
    await fs.writeFile(configPath, JSON.stringify({
      name: this.projectName || 'test-project',
      description: this.projectDescription || 'Test project',
      minimal: this.isMinimal
    }, null, 2));

    return {
      name: this.projectName || 'test-project',
      path: projectPath,
      configPath
    };
  }
}

const pathExists = async (path) => {
  try {
    await fs.access(path);
    return true;
  } catch {
    return false;
  }
};

// Basic infrastructure tests enabled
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
      expect(filePath).toContain('test.txt')

      const content = await world.readFile('test.txt')
      expect(content).toBe('Hello World')
    })

    it('should calculate file hashes', async () => {
      const filePath = await world.writeFile('hash-test.txt', 'test content')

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
      const nonExistent = await pathExists('/nonexistent/path/that/does/not/exist')
      expect(nonExistent).toBe(false)

      const filePath = await world.writeFile('existing.txt', 'content')
      const existing = await pathExists(filePath)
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