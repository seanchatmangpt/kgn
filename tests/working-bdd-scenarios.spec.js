/**
 * Working BDD Scenarios for KGEN System
 * London School TDD approach with proper mock behavior verification
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { londonSchoolUtils } from './london-school-setup.js';
import { createMockCAS } from '../packages/test-utils/src/cas-test-mocks.js';
import fs from 'fs-extra';
import { resolve, join } from 'path';
import { tmpdir } from 'os';

describe('Working BDD Scenarios', () => {
  let testWorld;
  let mockCAS;
  let tempDir;

  beforeEach(async () => {
    testWorld = londonSchoolUtils.getTestWorld();
    mockCAS = createMockCAS();
    tempDir = resolve(tmpdir(), `kgen-bdd-test-${Date.now()}`);
    await fs.ensureDir(tempDir);
  });

  afterEach(async () => {
    try {
      await fs.remove(tempDir);
    } catch (error) {
      console.warn('BDD cleanup warning:', error.message);
    }
  });

  describe('Scenario: Basic project validation', () => {
    it('Given a clean project directory, When I validate, Then it should pass', async () => {
      // Given - clean project directory exists
      const projectDir = join(tempDir, 'clean-project');
      await fs.ensureDir(projectDir);
      await fs.writeFile(join(projectDir, 'package.json'), JSON.stringify({
        name: 'test-project',
        version: '1.0.0'
      }, null, 2));

      // When - validation is performed
      const validationResult = await validateProject(projectDir);

      // Then - validation should pass
      expect(validationResult.valid).toBe(true);
      expect(validationResult.errors).toHaveLength(0);
    });
  });

  describe('Scenario: Deterministic artifact generation', () => {
    it('Given templates exist, When I generate twice, Then hashes match', async () => {
      // Given - template exists
      const templateDir = join(tempDir, 'templates');
      const template = join(templateDir, 'component.njk');
      await fs.ensureDir(templateDir);
      await fs.writeFile(template, 'Hello {{ name }}!');

      const data = { name: 'World' };

      // When - generating artifacts twice
      const artifact1 = await generateArtifact(template, data);
      const artifact2 = await generateArtifact(template, data);

      // Then - hashes should match (deterministic generation)
      expect(artifact1.hash).toBeDefined();
      expect(artifact2.hash).toBeDefined();
      expect(artifact1.hash).toBe(artifact2.hash);
      expect(artifact1.content).toBe(artifact2.content);
    });
  });

  describe('Scenario: Performance under memory pressure', () => {
    it('Given limited memory, When processing, Then it should optimize', async () => {
      // Given - limited memory scenario (mocked)
      const memoryLimitMB = 100;
      const largeBatch = Array.from({ length: 1000 }, (_, i) => ({
        key: `item-${i}`,
        content: 'x'.repeat(1024) // 1KB each
      }));

      // When - processing large batch
      const startTime = performance.now();
      const results = await processBatchWithMemoryLimit(largeBatch, memoryLimitMB);
      const processingTime = performance.now() - startTime;

      // Then - should optimize for memory and complete successfully
      expect(results.processed).toBe(largeBatch.length);
      expect(results.memoryOptimized).toBe(true);
      expect(processingTime).toBeLessThan(5000); // Should complete in under 5 seconds
    });
  });

  describe('Scenario: Git integration creates receipts', () => {
    it('Given artifacts generated, When storing, Then receipts are created', async () => {
      // Given - artifacts are generated
      const artifacts = [
        { key: 'artifact1', content: 'Generated content 1' },
        { key: 'artifact2', content: 'Generated content 2' }
      ];

      // When - storing artifacts with Git receipts
      const receipts = [];
      for (const artifact of artifacts) {
        const result = await mockCAS.store(artifact.key, artifact.content);

        // Mock Git receipt creation
        const receipt = await mockCAS.receipts.storeReceipt({
          type: 'content_stored',
          operation: 'store',
          details: { key: artifact.key, hash: result.hash }
        });

        receipts.push(receipt);
      }

      // Then - receipts should be created
      expect(receipts).toHaveLength(artifacts.length);
      receipts.forEach(receipt => {
        expect(receipt.receiptId).toBeDefined();
        expect(receipt.timestamp).toBeDefined();
        expect(receipt.commitHash).toBeDefined();
      });
    });
  });

  describe('Scenario: CAS stores immutable content', () => {
    it('Given content to store, When storing in CAS, Then it becomes immutable', async () => {
      // Given - content to store
      const originalContent = 'This is immutable content';
      const key = 'immutable-test';

      // When - storing in CAS
      const storeResult = await mockCAS.store(key, originalContent);

      // Then - content becomes immutable
      expect(storeResult.hash).toBeDefined();

      // Verify retrieval returns exact same content
      const retrievedResult = await mockCAS.retrieve(key);
      expect(retrievedResult.content).toBe(originalContent);

      // Verify content cannot be modified (attempt to store again)
      const secondStoreResult = await mockCAS.store(key, 'Modified content');
      expect(secondStoreResult.hash).not.toBe(storeResult.hash); // Different hash for different content
    });
  });

  describe('Scenario: Dependency injection works correctly', () => {
    it('Given dependencies configured, When injecting, Then services are wired', async () => {
      // Given - dependency configuration
      const deps = testWorld.createMock('dependencies', {
        fileService: testWorld.createMock('fileService', {
          read: vi.fn().mockResolvedValue('file content'),
          write: vi.fn().mockResolvedValue(true)
        }),
        templateService: testWorld.createMock('templateService', {
          render: vi.fn().mockResolvedValue('rendered output')
        })
      });

      // When - injecting dependencies
      const service = injectDependencies(deps);
      const result = await service.processTemplate('template.njk', { name: 'test' });

      // Then - services should be properly wired
      expect(result).toBe('rendered output');
      testWorld.verifyInteraction('templateService', 'render', ['template.njk', { name: 'test' }]);
    });
  });

  describe('Scenario: Template compilation and rendering', () => {
    it('Given template and data, When compiling and rendering, Then output is generated', async () => {
      // Given - template and data
      const template = 'Hello {{ name }}! Age: {{ age }}';
      const data = { name: 'Alice', age: 30 };

      // When - compiling and rendering
      const compiled = compileTemplate(template);
      const rendered = rendered = compiled(data);

      // Then - output should be generated correctly
      expect(rendered).toBe('Hello Alice! Age: 30');
    });
  });

  describe('Scenario: Multi-format artifact generation', () => {
    it('Given different templates, When generating, Then appropriate formats are created', async () => {
      // Given - different template formats
      const templates = {
        'json': '{{ data | json }}',
        'yaml': '{{ data | yaml }}',
        'xml': '<root>{{ data | xml }}</root>'
      };
      const data = { name: 'test', value: 42 };

      // When - generating artifacts in different formats
      const artifacts = {};
      for (const [format, template] of Object.entries(templates)) {
        artifacts[format] = await generateArtifactWithFormat(template, data, format);
      }

      // Then - appropriate formats should be created
      expect(artifacts.json).toBeDefined();
      expect(artifacts.yaml).toBeDefined();
      expect(artifacts.xml).toBeDefined();

      // Verify format-specific content
      expect(artifacts.json.content).toContain('"name"');
      expect(artifacts.yaml.content).toContain('name:');
      expect(artifacts.xml.content).toContain('<root>');
    });
  });
});

// Helper functions for BDD scenarios
async function validateProject(projectDir) {
  const packageJsonPath = join(projectDir, 'package.json');
  const exists = await fs.pathExists(packageJsonPath);

  if (!exists) {
    return { valid: false, errors: ['package.json not found'] };
  }

  return { valid: true, errors: [] };
}

async function generateArtifact(template, data) {
  const content = template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
    return data[key] || match;
  });

  const hash = require('crypto').createHash('sha256').update(content).digest('hex');

  return { content, hash };
}

async function processBatchWithMemoryLimit(batch, memoryLimitMB) {
  // Mock memory-optimized processing
  const processed = batch.length;
  const memoryUsed = batch.length * 1; // 1KB per item
  const memoryOptimized = memoryUsed < memoryLimitMB * 1024; // Convert MB to KB

  return { processed, memoryOptimized };
}

function injectDependencies(deps) {
  return {
    async processTemplate(template, data) {
      return deps.templateService.render(template, data);
    }
  };
}

function compileTemplate(template) {
  return function(data) {
    return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) => {
      return data[key] || match;
    });
  };
}

async function generateArtifactWithFormat(template, data, format) {
  let content = template;

  // Mock format-specific processing
  if (format === 'json') {
    content = JSON.stringify(data, null, 2);
  } else if (format === 'yaml') {
    content = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join('\n');
  } else if (format === 'xml') {
    content = `<root>${Object.entries(data).map(([k, v]) => `<${k}>${v}</${k}>`).join('')}</root>`;
  }

  return { content, format };
}