// KGEN v1.0 Core Smoke Tests - Integration Test Suite
// Agent #9: Integration Test Strategist
//
// These are the MINIMAL tests that MUST pass for v1.0 release
// Status: 🟢 Ready to run

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';

// Import KGEN packages for real integration testing
import { KgenCore } from '../../../packages/kgen-core/src/index.js';
import { validateGraph } from '../../../packages/kgen-core/src/validation/shacl-validator.js';
import { generateArtifact } from '../../../packages/kgen-core/src/artifacts/generator.js';

describe('🚨 SMOKE: Core Functionality Gates', () => {
  let tempDir;
  let kgenCore;

  beforeAll(async () => {
    // Create temporary directory for real filesystem operations
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-smoke-'));
    kgenCore = new KgenCore();

    // Ensure test data exists
    const testDataDir = path.join(process.cwd(), 'tests/test-data');
    if (!(await fs.pathExists(testDataDir))) {
      throw new Error(`Test data directory not found: ${testDataDir}`);
    }
  });

  afterAll(async () => {
    // Clean up temporary directory
    if (tempDir && await fs.pathExists(tempDir)) {
      await fs.remove(tempDir);
    }
  });

  it('should load and validate sample RDF graph against real filesystem', async () => {
    const sampleGraphPath = path.join(process.cwd(), 'tests/test-data/sample-project.ttl');

    // Verify test file exists on real filesystem
    expect(await fs.pathExists(sampleGraphPath)).toBe(true);

    // Load and validate RDF graph - NO MOCKS
    const result = await validateGraph(sampleGraphPath);

    // Verify validation result structure
    expect(result).toBeDefined();
    expect(typeof result.valid).toBe('boolean');

    if (!result.valid && result.errors) {
      console.warn('SHACL validation errors:', result.errors);
    }
  });

  it('should generate artifact from real template with real filesystem operations', async () => {
    const graphPath = path.join(process.cwd(), 'tests/test-data/sample-project.ttl');
    const templatePath = path.join(process.cwd(), 'tests/test-data/sample-templates/component.njk');
    const outputPath = path.join(tempDir, 'generated-artifact.js');

    // Verify inputs exist on real filesystem
    expect(await fs.pathExists(graphPath)).toBe(true);
    expect(await fs.pathExists(templatePath)).toBe(true);

    // Generate artifact using real file operations
    const result = await generateArtifact({
      graphPath,
      templatePath,
      outputPath,
      // Real generation context - no mocks
      context: {
        timestamp: new Date().toISOString(),
        version: '1.0.0'
      }
    });

    // Verify generation succeeded
    expect(result).toBeDefined();
    expect(result.success).toBe(true);

    // Verify artifact was actually created on filesystem
    expect(await fs.pathExists(outputPath)).toBe(true);

    // Verify artifact has content
    const artifactContent = await fs.readFile(outputPath, 'utf8');
    expect(artifactContent.length).toBeGreaterThan(0);
    expect(artifactContent.trim()).not.toBe('');
  });

  it('should detect semantic drift in real filesystem', async () => {
    // Create test project structure in temp directory
    const projectDir = path.join(tempDir, 'drift-test-project');
    await fs.ensureDir(projectDir);
    await fs.ensureDir(path.join(projectDir, 'generated'));

    // Copy test data to project
    await fs.copy(
      path.join(process.cwd(), 'tests/test-data/sample-project.ttl'),
      path.join(projectDir, 'knowledge.ttl')
    );

    // Generate initial artifacts
    const initialResult = await generateArtifact({
      graphPath: path.join(projectDir, 'knowledge.ttl'),
      templatePath: path.join(process.cwd(), 'tests/test-data/sample-templates/component.njk'),
      outputPath: path.join(projectDir, 'generated/component.js')
    });

    expect(initialResult.success).toBe(true);

    // Create lockfile for drift detection
    const lockfilePath = path.join(projectDir, '.kgen-lock.json');
    const lockfileData = {
      version: '1.0.0',
      generated: [{
        path: 'generated/component.js',
        hash: await generateFileHash(path.join(projectDir, 'generated/component.js')),
        sourceHash: await generateFileHash(path.join(projectDir, 'knowledge.ttl'))
      }]
    };
    await fs.writeJSON(lockfilePath, lockfileData, { spaces: 2 });

    // Modify knowledge graph to create drift
    const modifiedGraph = (await fs.readFile(path.join(projectDir, 'knowledge.ttl'), 'utf8')) +
      '\n# Modified to create drift';
    await fs.writeFile(path.join(projectDir, 'knowledge.ttl'), modifiedGraph);

    // Test drift detection - this should detect changes
    const driftResult = await kgenCore.detectDrift(projectDir);

    expect(driftResult).toBeDefined();
    expect(driftResult.driftDetected).toBe(true);
    expect(driftResult.affectedFiles).toBeDefined();
    expect(Array.isArray(driftResult.affectedFiles)).toBe(true);
  });

  it('should validate deterministic generation produces identical outputs', async () => {
    const graphPath = path.join(process.cwd(), 'tests/test-data/sample-project.ttl');
    const templatePath = path.join(process.cwd(), 'tests/test-data/sample-templates/component.njk');

    // Generate first artifact
    const output1Path = path.join(tempDir, 'artifact-1.js');
    const result1 = await generateArtifact({
      graphPath,
      templatePath,
      outputPath: output1Path
    });

    expect(result1.success).toBe(true);

    // Generate second artifact with same inputs
    const output2Path = path.join(tempDir, 'artifact-2.js');
    const result2 = await generateArtifact({
      graphPath,
      templatePath,
      outputPath: output2Path
    });

    expect(result2.success).toBe(true);

    // Compare file contents - must be identical for deterministic generation
    const content1 = await fs.readFile(output1Path, 'utf8');
    const content2 = await fs.readFile(output2Path, 'utf8');

    expect(content1).toBe(content2);

    // Compare file hashes
    const hash1 = await generateFileHash(output1Path);
    const hash2 = await generateFileHash(output2Path);

    expect(hash1).toBe(hash2);
  });
});

// Utility function for file hash generation
async function generateFileHash(filePath) {
  const crypto = await import('crypto');
  const content = await fs.readFile(filePath);
  return crypto.createHash('sha256').update(content).digest('hex');
}