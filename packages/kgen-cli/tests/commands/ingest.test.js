/**
 * Ingestion Command Tests
 *
 * Tests for the universal data ingestion pipeline with mocked AI
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createMockProvider,
  createMockOllama,
  createTestData,
  createMockManifest,
  verifyDeterministic,
  createMockShapes,
  createMockOntology
} from '../test-utils/ai-mocks.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Mock the AI provider module
vi.mock('../../src/config/ai-providers.js', () => ({
  DEFAULT_MODEL: 'qwen3-coder:30b',
  DEFAULT_PROVIDER: 'ollama',
  MODEL_CONFIGS: {
    ollama: {
      model: 'qwen3-coder:30b',
      temperature: 0,
      seed: 42
    }
  },
  getAIModel: vi.fn(() => createMockProvider()),
  createTranspilationModel: vi.fn(() => createMockProvider()),
  isOllamaAvailable: vi.fn(async () => true),
  listOllamaModels: vi.fn(async () => [
    { name: 'qwen3-coder:30b', size: '30B' }
  ]),
  ensureModelAvailable: vi.fn(async () => true),
  pullModelIfNeeded: vi.fn(async () => {})
}));

// Import after mocking
const { runIngestion, validateData, generateMapping } = await import('../../src/commands/ingest.js');

describe('Ingestion Pipeline', () => {
  const testDir = path.join(__dirname, '../fixtures/ingestion');
  const outputDir = path.join(testDir, 'output');

  beforeEach(async () => {
    await fs.mkdir(testDir, { recursive: true });
    await fs.mkdir(outputDir, { recursive: true });
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
    vi.clearAllMocks();
  });

  describe('runIngestion', () => {
    it('should run complete ingestion pipeline', async () => {
      // Setup test data
      const csvData = createTestData('csv');
      const csvPath = path.join(testDir, 'test.csv');
      await fs.writeFile(csvPath, csvData);

      // Create manifest
      const manifest = createMockManifest({
        output: { directory: outputDir }
      });
      const manifestPath = path.join(testDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      // Create mock ontology and shapes
      const ontologyPath = path.join(testDir, 'test-ontology.ttl');
      const shapesPath = path.join(testDir, 'test-shapes.shacl.ttl');
      await fs.writeFile(ontologyPath, createMockOntology());
      await fs.writeFile(shapesPath, createMockShapes());

      // Run ingestion
      const result = await runIngestion({
        manifest: manifestPath,
        source: csvPath,
        output: outputDir,
        deterministic: true,
        anchor: false // Disable git anchoring for tests
      });

      expect(result.success).toBe(true);
      expect(result.stages).toBeDefined();
      expect(result.kpack).toBeDefined();

      // Check output files
      const kpackPath = path.join(outputDir, result.kpack.id, 'kpack.json');
      const kpackExists = await fs.access(kpackPath).then(() => true).catch(() => false);
      expect(kpackExists).toBe(true);

      // Verify determinism proof
      expect(result.determinism).toBeDefined();
      expect(result.determinism.inputs).toBeDefined();
      expect(result.determinism.outputs).toBeDefined();
    });

    it('should handle quarantine for invalid data', async () => {
      // Setup invalid test data
      const csvData = 'id,name,age\ninvalid,Missing,not-a-number';
      const csvPath = path.join(testDir, 'invalid.csv');
      await fs.writeFile(csvPath, csvData);

      // Create manifest with strict validation
      const manifest = createMockManifest({
        output: { directory: outputDir },
        validation: {
          shapes: './test-shapes.shacl.ttl',
          severity: 'Violation',
          quarantine: true
        }
      });
      const manifestPath = path.join(testDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      // Mock provider that generates invalid Turtle
      const { createTranspilationModel } = await import('../../src/config/ai-providers.js');
      createTranspilationModel.mockReturnValue(createMockProvider({
        transpile: '@prefix ex: <http://example.org/> .\nex:invalid a ex:BadRecord .'
      }));

      // Create shapes
      const shapesPath = path.join(testDir, 'test-shapes.shacl.ttl');
      await fs.writeFile(shapesPath, createMockShapes());

      // Run ingestion
      const result = await runIngestion({
        manifest: manifestPath,
        source: csvPath,
        output: outputDir,
        deterministic: true,
        anchor: false
      });

      // Should create quarantine package
      expect(result.quarantine).toBe(true);

      const quarantineDir = path.join(outputDir, 'QUARANTINE');
      const quarantineExists = await fs.access(quarantineDir).then(() => true).catch(() => false);
      expect(quarantineExists).toBe(true);
    });

    it('should ensure deterministic output', async () => {
      // Setup test data
      const csvData = createTestData('csv');
      const csvPath = path.join(testDir, 'test.csv');
      await fs.writeFile(csvPath, csvData);

      // Create manifest
      const manifest = createMockManifest({
        output: { directory: outputDir }
      });
      const manifestPath = path.join(testDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      // Run ingestion twice
      const result1 = await runIngestion({
        manifest: manifestPath,
        source: csvPath,
        output: path.join(outputDir, 'run1'),
        deterministic: true,
        anchor: false
      });

      const result2 = await runIngestion({
        manifest: manifestPath,
        source: csvPath,
        output: path.join(outputDir, 'run2'),
        deterministic: true,
        anchor: false
      });

      // Verify deterministic outputs
      expect(result1.determinism.outputs.merkle).toBe(result2.determinism.outputs.merkle);
      expect(verifyDeterministic(result1.kpack, result2.kpack)).toBe(true);
    });
  });

  describe('generateMapping', () => {
    it('should generate SPARQL CONSTRUCT query', async () => {
      // Setup test data
      const csvData = createTestData('csv');
      const csvPath = path.join(testDir, 'test.csv');
      await fs.writeFile(csvPath, csvData);

      // Create ontology
      const ontologyPath = path.join(testDir, 'ontology.ttl');
      await fs.writeFile(ontologyPath, createMockOntology());

      // Generate mapping
      const result = await generateMapping({
        source: csvPath,
        ontology: ontologyPath,
        model: 'qwen3-coder:30b',
        temperature: 0
      });

      expect(result).toContain('CONSTRUCT');
      expect(result).toContain('WHERE');
      expect(result).toContain('ex:DataRecord');
    });

    it('should handle different source formats', async () => {
      // Test with JSON
      const jsonData = createTestData('json');
      const jsonPath = path.join(testDir, 'test.json');
      await fs.writeFile(jsonPath, jsonData);

      const ontologyPath = path.join(testDir, 'ontology.ttl');
      await fs.writeFile(ontologyPath, createMockOntology());

      const result = await generateMapping({
        source: jsonPath,
        ontology: ontologyPath,
        model: 'qwen3-coder:30b',
        temperature: 0
      });

      expect(result).toContain('CONSTRUCT');
      expect(result).toContain('ex:field1');
      expect(result).toContain('ex:field2');
    });
  });

  describe('validateData', () => {
    it('should validate data against manifest', async () => {
      // Setup test data
      const csvData = createTestData('csv');
      const csvPath = path.join(testDir, 'test.csv');
      await fs.writeFile(csvPath, csvData);

      // Create manifest
      const manifest = createMockManifest();
      const manifestPath = path.join(testDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      // Create shapes
      const shapesPath = path.join(testDir, 'test-shapes.shacl.ttl');
      await fs.writeFile(shapesPath, createMockShapes());

      // Run validation
      const result = await validateData({
        source: csvPath,
        manifest: manifestPath,
        verbose: true
      });

      expect(result.valid).toBe(true);
      expect(result.stages).toBeDefined();
      expect(result.report).toBeDefined();
    });

    it('should report validation violations', async () => {
      // Setup invalid data
      const csvData = 'id,name,invalid_field\n001,Alice,BadValue';
      const csvPath = path.join(testDir, 'invalid.csv');
      await fs.writeFile(csvPath, csvData);

      // Create manifest with strict validation
      const manifest = createMockManifest();
      const manifestPath = path.join(testDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      // Mock provider that generates non-conforming data
      const { createTranspilationModel } = await import('../../src/config/ai-providers.js');
      createTranspilationModel.mockReturnValue(createMockProvider({
        transpile: '@prefix ex: <http://example.org/> .\nex:bad a ex:Wrong .'
      }));

      // Create shapes
      const shapesPath = path.join(testDir, 'test-shapes.shacl.ttl');
      await fs.writeFile(shapesPath, createMockShapes());

      // Run validation
      const result = await validateData({
        source: csvPath,
        manifest: manifestPath,
        verbose: true
      });

      expect(result.valid).toBe(false);
      expect(result.violations).toBeDefined();
      expect(result.violations.length).toBeGreaterThan(0);
    });
  });

  describe('Determinism', () => {
    it('should produce identical outputs for same inputs', async () => {
      const csvData = createTestData('csv');
      const csvPath = path.join(testDir, 'test.csv');
      await fs.writeFile(csvPath, csvData);

      const manifest = createMockManifest({
        pipeline: { deterministic: true }
      });
      const manifestPath = path.join(testDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      // Run twice with same inputs
      const run1 = await runIngestion({
        manifest: manifestPath,
        source: csvPath,
        output: path.join(outputDir, 'run1'),
        deterministic: true,
        anchor: false
      });

      const run2 = await runIngestion({
        manifest: manifestPath,
        source: csvPath,
        output: path.join(outputDir, 'run2'),
        deterministic: true,
        anchor: false
      });

      // Hash-based comparison
      expect(run1.determinism.outputs.merkle).toBe(run2.determinism.outputs.merkle);

      // Verify KPack contents are identical
      const kpack1Path = path.join(outputDir, 'run1', run1.kpack.id, 'kpack.json');
      const kpack2Path = path.join(outputDir, 'run2', run2.kpack.id, 'kpack.json');

      const kpack1 = JSON.parse(await fs.readFile(kpack1Path, 'utf8'));
      const kpack2 = JSON.parse(await fs.readFile(kpack2Path, 'utf8'));

      // Remove timestamps for comparison
      delete kpack1.created;
      delete kpack2.created;

      expect(verifyDeterministic(kpack1, kpack2)).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle missing source file gracefully', async () => {
      const manifest = createMockManifest();
      const manifestPath = path.join(testDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      const missingPath = path.join(testDir, 'missing.csv');

      await expect(runIngestion({
        manifest: manifestPath,
        source: missingPath,
        output: outputDir,
        deterministic: true,
        anchor: false
      })).rejects.toThrow();
    });

    it('should handle invalid manifest gracefully', async () => {
      const csvData = createTestData('csv');
      const csvPath = path.join(testDir, 'test.csv');
      await fs.writeFile(csvPath, csvData);

      const invalidManifestPath = path.join(testDir, 'invalid.json');
      await fs.writeFile(invalidManifestPath, '{ invalid json }');

      await expect(runIngestion({
        manifest: invalidManifestPath,
        source: csvPath,
        output: outputDir,
        deterministic: true,
        anchor: false
      })).rejects.toThrow();
    });

    it('should handle LLM failures gracefully', async () => {
      const csvData = createTestData('csv');
      const csvPath = path.join(testDir, 'test.csv');
      await fs.writeFile(csvPath, csvData);

      const manifest = createMockManifest();
      const manifestPath = path.join(testDir, 'manifest.json');
      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

      // Mock LLM failure
      const { createTranspilationModel } = await import('../../src/config/ai-providers.js');
      createTranspilationModel.mockImplementation(() => {
        throw new Error('LLM service unavailable');
      });

      await expect(runIngestion({
        manifest: manifestPath,
        source: csvPath,
        output: outputDir,
        deterministic: true,
        anchor: false
      })).rejects.toThrow('LLM service unavailable');
    });
  });
});