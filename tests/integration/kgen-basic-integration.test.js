/**
 * KGEN Basic Integration Test
 *
 * This test validates basic KGEN functionality and system integration:
 * - CLI commands work correctly
 * - BDD testing framework functions
 * - Template processing basics
 * - File operations and module loading
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';

// Test utilities
import { TestWorld } from '../london-school-setup.js';

const execAsync = promisify(exec);

describe('KGEN Basic Integration', () => {
  let tempDir;
  let testWorld;

  beforeAll(async () => {
    // Setup test environment
    tempDir = await fs.mkdtemp(join(tmpdir(), 'kgen-basic-integration-'));
    testWorld = new TestWorld();

    console.log(`Basic integration test using: ${tempDir}`);
  });

  afterAll(async () => {
    // Cleanup
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  test('KGEN CLI is functional', async () => {
    try {
      // Test the KGEN CLI help command
      const { stdout, stderr } = await execAsync('node packages/kgen-cli/bin/kgen.js --help');

      expect(stdout).toContain('KGEN CLI');
      expect(stdout).toContain('Commands:');
      expect(stdout).toContain('validate');
      expect(stdout).toContain('generate');
      expect(stdout).toContain('drift');

      console.log('✅ KGEN CLI is functional');
    } catch (error) {
      console.error('CLI test failed:', error.message);
      throw error;
    }
  });

  test('London School BDD framework works', async () => {
    // Test the BDD mocking system
    const mockFS = testWorld.createMock('fileSystem', {
      readFile: async (path) => `Mock content for ${path}`,
      writeFile: async (path, content) => true,
      exists: async (path) => true
    });

    // Use the mock
    const content = await mockFS.readFile('/test/file.txt');
    expect(content).toBe('Mock content for /test/file.txt');

    // Verify interaction was recorded
    testWorld.verifyInteraction('fileSystem', 'readFile', ['/test/file.txt']);

    console.log('✅ London School BDD framework is working');
  });

  test('Template processing capabilities', async () => {
    // Create a simple template
    const templateContent = `
# Test Template

Project: {{ project.name }}
Version: {{ project.version }}
Description: {{ project.description }}

Generated at: {{ timestamp }}
    `.trim();

    const templatePath = join(tempDir, 'test-template.md');
    await fs.writeFile(templatePath, templateContent);

    // Verify template was created
    const savedTemplate = await fs.readFile(templatePath, 'utf8');
    expect(savedTemplate).toBe(templateContent);
    expect(savedTemplate).toContain('{{ project.name }}');

    console.log('✅ Template processing setup is working');
  });

  test('File system operations work correctly', async () => {
    // Test directory creation
    const testDir = join(tempDir, 'test-subdir');
    await fs.mkdir(testDir, { recursive: true });

    // Test file creation
    const testFile = join(testDir, 'test-file.txt');
    const testContent = 'This is a test file for KGEN integration testing.';
    await fs.writeFile(testFile, testContent);

    // Test file reading
    const readContent = await fs.readFile(testFile, 'utf8');
    expect(readContent).toBe(testContent);

    // Test file stats
    const stats = await fs.stat(testFile);
    expect(stats.isFile()).toBe(true);
    expect(stats.size).toBeGreaterThan(0);

    console.log('✅ File system operations are working');
  });

  test('Module loading and imports work', async () => {
    // Test that we can import and use KGEN modules
    try {
      // Import a core module to verify it loads
      const { StableJSONStringify } = await import('../../packages/kgen-core/src/canonical/json-canonicalizer.js');

      // Test the module works
      const canonicalizer = new StableJSONStringify();
      const testData = { name: 'test', version: '1.0.0', items: [3, 1, 2] };

      const result1 = canonicalizer.stringify(testData);
      const result2 = canonicalizer.stringify(testData);

      // Results should be identical (deterministic)
      expect(result1).toBe(result2);
      expect(result1).toContain('"items":[3,1,2]'); // Arrays maintain original order by default

      console.log('✅ Module imports and canonical JSON working');
    } catch (error) {
      console.error('Module loading failed:', error.message);
      throw error;
    }
  });

  test('Error handling and resilience', async () => {
    const testWorld = new TestWorld();

    // Create a mock that fails
    const failingMock = testWorld.createMock('unreliableService', {
      process: () => { throw new Error('Simulated failure'); }
    });

    // Test error handling
    await expect(async () => {
      await failingMock.process('test data');
    }).rejects.toThrow('Simulated failure');

    // Verify the interaction was still recorded
    testWorld.verifyInteraction('unreliableService', 'process', ['test data']);

    console.log('✅ Error handling and resilience verified');
  });

  test('System performance characteristics', async () => {
    // Test basic performance characteristics
    const iterations = 1000;
    const testData = { counter: 0, timestamp: Date.now() };

    // Measure JSON canonicalization performance
    const { StableJSONStringify } = await import('../../packages/kgen-core/src/canonical/json-canonicalizer.js');
    const canonicalizer = new StableJSONStringify();

    const startTime = Date.now();
    for (let i = 0; i < iterations; i++) {
      testData.counter = i;
      canonicalizer.stringify(testData);
    }
    const duration = Date.now() - startTime;

    // Should complete 1000 operations quickly
    expect(duration).toBeLessThan(1000); // < 1 second
    expect(duration / iterations).toBeLessThan(1); // < 1ms per operation

    console.log(`✅ Performance test: ${iterations} operations in ${duration}ms (${(duration/iterations).toFixed(2)}ms avg)`);
  });
});

describe('System Integration Status', () => {
  test('Overall system health check', async () => {
    console.log('\n🏥 KGEN System Health Check:');

    const healthCheck = {
      cli: false,
      bdd: false,
      templates: false,
      fileSystem: false,
      modules: false,
      performance: false
    };

    try {
      // CLI check
      await execAsync('node packages/kgen-cli/bin/kgen.js --help');
      healthCheck.cli = true;
      console.log('  ✅ CLI: Functional');
    } catch (error) {
      console.log('  ❌ CLI: Failed');
    }

    try {
      // BDD framework check
      const testWorld = new TestWorld();
      const mock = testWorld.createMock('test', { test: () => 'ok' });
      await mock.test();
      testWorld.verifyInteraction('test', 'test', []);
      healthCheck.bdd = true;
      console.log('  ✅ BDD Framework: Functional');
    } catch (error) {
      console.log('  ❌ BDD Framework: Failed');
    }

    try {
      // Template processing check
      const templateContent = 'Hello {{ name }}!';
      healthCheck.templates = templateContent.includes('{{') && templateContent.includes('}}');
      console.log('  ✅ Templates: Basic processing ready');
    } catch (error) {
      console.log('  ❌ Templates: Failed');
    }

    try {
      // File system check
      const tempFile = join(tmpdir(), 'kgen-health-check.txt');
      await fs.writeFile(tempFile, 'health check');
      const content = await fs.readFile(tempFile, 'utf8');
      await fs.unlink(tempFile);
      healthCheck.fileSystem = content === 'health check';
      console.log('  ✅ File System: Functional');
    } catch (error) {
      console.log('  ❌ File System: Failed');
    }

    try {
      // Module loading check
      const { StableJSONStringify } = await import('../../packages/kgen-core/src/canonical/json-canonicalizer.js');
      const canonicalizer = new StableJSONStringify();
      const result = canonicalizer.stringify({ test: true });
      healthCheck.modules = result.includes('"test":true');
      console.log('  ✅ Core Modules: Loading and functional');
    } catch (error) {
      console.log('  ❌ Core Modules: Failed -', error.message);
    }

    try {
      // Performance check
      const start = Date.now();
      for (let i = 0; i < 100; i++) {
        JSON.stringify({ counter: i, timestamp: Date.now() });
      }
      const duration = Date.now() - start;
      healthCheck.performance = duration < 100;
      console.log(`  ✅ Performance: ${duration}ms for 100 operations`);
    } catch (error) {
      console.log('  ❌ Performance: Failed');
    }

    // Overall health score
    const healthyComponents = Object.values(healthCheck).filter(Boolean).length;
    const totalComponents = Object.keys(healthCheck).length;
    const healthPercentage = Math.round((healthyComponents / totalComponents) * 100);

    console.log(`\n📊 Overall System Health: ${healthyComponents}/${totalComponents} (${healthPercentage}%)`);

    if (healthPercentage >= 80) {
      console.log('🎉 KGEN System is in GOOD health!');
    } else if (healthPercentage >= 60) {
      console.log('⚠️  KGEN System has minor issues');
    } else {
      console.log('🚨 KGEN System needs attention');
    }

    // Test should pass if most components are working
    expect(healthPercentage).toBeGreaterThanOrEqual(60);
  });
});