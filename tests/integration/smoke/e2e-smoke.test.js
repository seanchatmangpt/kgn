// KGEN v1.0 End-to-End Smoke Tests - Integration Test Suite
// Agent #9: Integration Test Strategist
//
// Complete workflow smoke tests that validate the entire KGEN pipeline
// Status: 🟢 Ready to run

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';

// Import KGEN components for full workflow testing
import { KgenCore } from '../../../packages/kgen-core/src/index.js';

describe('🚨 SMOKE: End-to-End Workflow Gates', () => {
  let tempDir;
  let kgenCore;

  beforeAll(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-e2e-smoke-'));
    kgenCore = new KgenCore();
  });

  afterAll(async () => {
    if (tempDir && await fs.pathExists(tempDir)) {
      await fs.remove(tempDir);
    }
  });

  it('should complete full generation workflow with real filesystem', async () => {
    // Create complete project structure
    const projectDir = path.join(tempDir, 'full-workflow-test');
    await fs.ensureDir(projectDir);

    // Set up project directories
    const dirs = [
      'knowledge',
      '_templates',
      '_templates/code',
      '_templates/docs',
      'generated',
      'ontologies',
      'rules'
    ];

    for (const dir of dirs) {
      await fs.ensureDir(path.join(projectDir, dir));
    }

    // Copy test knowledge graph
    await fs.copy(
      path.join(process.cwd(), 'tests/test-data/sample-project.ttl'),
      path.join(projectDir, 'knowledge/project.ttl')
    );

    // Copy SHACL rules
    if (await fs.pathExists(path.join(process.cwd(), 'tests/test-data/sample-shacl.ttl'))) {
      await fs.copy(
        path.join(process.cwd(), 'tests/test-data/sample-shacl.ttl'),
        path.join(projectDir, 'rules/validation.ttl')
      );
    }

    // Copy templates
    await fs.copy(
      path.join(process.cwd(), 'tests/test-data/sample-templates'),
      path.join(projectDir, '_templates')
    );

    // Create project configuration
    const config = {
      version: '1.0.0',
      name: 'e2e-smoke-test',
      knowledge: {
        graphs: ['knowledge/**/*.ttl'],
        rules: ['rules/**/*.ttl']
      },
      templates: {
        root: '_templates',
        include: ['**/*.njk']
      },
      output: {
        directory: 'generated',
        clean: true
      },
      validation: {
        shacl: true,
        provenance: true
      }
    };

    await fs.writeJSON(path.join(projectDir, 'kgen.config.json'), config, { spaces: 2 });

    // Execute full workflow
    const workflowResult = await executeFullWorkflow(projectDir);

    // Verify workflow success
    expect(workflowResult.success).toBe(true);
    expect(workflowResult.errors).toHaveLength(0);

    // Verify generated artifacts exist
    const generatedDir = path.join(projectDir, 'generated');
    expect(await fs.pathExists(generatedDir)).toBe(true);

    const generatedFiles = await fs.readdir(generatedDir);
    expect(generatedFiles.length).toBeGreaterThan(0);

    // Verify at least one artifact has content
    for (const file of generatedFiles) {
      const filePath = path.join(generatedDir, file);
      const stats = await fs.stat(filePath);

      if (stats.isFile()) {
        const content = await fs.readFile(filePath, 'utf8');
        expect(content.length).toBeGreaterThan(0);
        break;
      }
    }
  });

  it('should validate provenance and attestation in full workflow', async () => {
    // Create project with attestation enabled
    const projectDir = path.join(tempDir, 'provenance-test');
    await fs.ensureDir(projectDir);

    // Set up minimal project
    await setupMinimalProject(projectDir, { attestation: true });

    // Run workflow with provenance tracking
    const result = await kgenCore.generateWithProvenance({
      projectDir,
      attestation: true
    });

    expect(result.success).toBe(true);

    // Verify provenance files exist
    const provenanceFiles = await fs.readdir(path.join(projectDir, 'generated'));
    const attestationFiles = provenanceFiles.filter(f => f.endsWith('.attest.json'));

    expect(attestationFiles.length).toBeGreaterThan(0);

    // Verify attestation content
    const attestationPath = path.join(projectDir, 'generated', attestationFiles[0]);
    const attestation = await fs.readJSON(attestationPath);

    expect(attestation).toHaveProperty('generation');
    expect(attestation).toHaveProperty('artifact');
    expect(attestation.generation).toHaveProperty('timestamp');
    expect(attestation.artifact).toHaveProperty('hash');
  });

  it('should handle multi-format generation in single workflow', async () => {
    // Create project with multiple template formats
    const projectDir = path.join(tempDir, 'multi-format-test');
    await fs.ensureDir(projectDir);

    await setupMinimalProject(projectDir);

    // Add various template types
    const templateTypes = [
      { name: 'code.js.njk', content: 'const {{ name }} = "{{ value }}";' },
      { name: 'docs.md.njk', content: '# {{ title }}\n\n{{ description }}' },
      { name: 'config.json.njk', content: '{\n  "{{ key }}": "{{ value }}"\n}' }
    ];

    for (const template of templateTypes) {
      await fs.writeFile(
        path.join(projectDir, '_templates', template.name),
        template.content
      );
    }

    // Execute generation
    const result = await kgenCore.generateAllTemplates(projectDir);

    expect(result.success).toBe(true);

    // Verify different format outputs
    const generatedFiles = await fs.readdir(path.join(projectDir, 'generated'));

    // Should have at least one file per template type
    const jsFiles = generatedFiles.filter(f => f.endsWith('.js'));
    const mdFiles = generatedFiles.filter(f => f.endsWith('.md'));
    const jsonFiles = generatedFiles.filter(f => f.endsWith('.json'));

    expect(jsFiles.length).toBeGreaterThan(0);
    expect(mdFiles.length).toBeGreaterThan(0);
    expect(jsonFiles.length).toBeGreaterThan(0);
  });

  it('should detect and prevent semantic drift in workflow', async () => {
    // Create project
    const projectDir = path.join(tempDir, 'drift-prevention-test');
    await fs.ensureDir(projectDir);

    await setupMinimalProject(projectDir);

    // Initial generation
    const initialResult = await kgenCore.generateWithLockfile(projectDir);
    expect(initialResult.success).toBe(true);

    // Verify lockfile created
    const lockfilePath = path.join(projectDir, '.kgen-lock.json');
    expect(await fs.pathExists(lockfilePath)).toBe(true);

    // Modify knowledge graph
    const graphPath = path.join(projectDir, 'knowledge/project.ttl');
    const originalGraph = await fs.readFile(graphPath, 'utf8');
    await fs.writeFile(graphPath, originalGraph + '\n# Semantic change');

    // Detect drift
    const driftResult = await kgenCore.detectDrift(projectDir);

    expect(driftResult.driftDetected).toBe(true);
    expect(driftResult.affectedFiles).toBeDefined();
    expect(driftResult.affectedFiles.length).toBeGreaterThan(0);

    // Verify drift can be resolved by regeneration
    const regenerateResult = await kgenCore.regenerateAffected(projectDir, driftResult);
    expect(regenerateResult.success).toBe(true);
  });
});

// Helper function to execute full KGEN workflow
async function executeFullWorkflow(projectDir) {
  try {
    const kgen = new KgenCore();

    // Load configuration
    const config = await fs.readJSON(path.join(projectDir, 'kgen.config.json'));

    // Validate knowledge graphs
    const graphPaths = await globFiles(projectDir, config.knowledge.graphs || []);
    for (const graphPath of graphPaths) {
      const validation = await kgen.validateGraph(graphPath);
      if (!validation.valid) {
        return {
          success: false,
          errors: [`Graph validation failed: ${graphPath}`, ...(validation.errors || [])]
        };
      }
    }

    // Generate artifacts
    const generation = await kgen.generateAll(projectDir, config);

    return {
      success: generation.success,
      errors: generation.errors || [],
      generatedFiles: generation.files || []
    };

  } catch (error) {
    return {
      success: false,
      errors: [error.message]
    };
  }
}

// Helper function to set up minimal test project
async function setupMinimalProject(projectDir, options = {}) {
  // Create directories
  await fs.ensureDir(path.join(projectDir, 'knowledge'));
  await fs.ensureDir(path.join(projectDir, '_templates'));
  await fs.ensureDir(path.join(projectDir, 'generated'));

  // Copy basic knowledge graph
  await fs.copy(
    path.join(process.cwd(), 'tests/test-data/sample-project.ttl'),
    path.join(projectDir, 'knowledge/project.ttl')
  );

  // Copy basic template
  await fs.copy(
    path.join(process.cwd(), 'tests/test-data/sample-templates/component.njk'),
    path.join(projectDir, '_templates/component.njk')
  );

  // Create configuration
  const config = {
    version: '1.0.0',
    name: 'test-project',
    knowledge: ['knowledge/**/*.ttl'],
    templates: '_templates',
    output: 'generated',
    provenance: options.attestation || false
  };

  await fs.writeJSON(path.join(projectDir, 'kgen.config.json'), config, { spaces: 2 });
}

// Helper function for glob pattern matching
async function globFiles(baseDir, patterns) {
  const files = [];

  for (const pattern of patterns) {
    // Simple glob implementation for test
    if (pattern.includes('**')) {
      const dir = pattern.split('**')[0];
      const ext = pattern.split('*').pop();

      const searchDir = path.join(baseDir, dir);
      if (await fs.pathExists(searchDir)) {
        const found = await findFilesRecursive(searchDir, ext);
        files.push(...found);
      }
    }
  }

  return files;
}

// Helper function for recursive file search
async function findFilesRecursive(dir, extension) {
  const files = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      const subFiles = await findFilesRecursive(fullPath, extension);
      files.push(...subFiles);
    } else if (entry.isFile() && entry.name.endsWith(extension)) {
      files.push(fullPath);
    }
  }

  return files;
}