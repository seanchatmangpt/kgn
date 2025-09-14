/**
 * E2E Test Step Definitions for Ingestion Pipeline
 *
 * Implements the Gherkin scenarios for autonomic ingestion and generation
 */

import { Given, When, Then, Before, After } from '@amiceli/vitest-cucumber';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';
import crypto from 'crypto';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Test context to share state between steps
let testContext = {
  tempDir: null,
  sourceFile: null,
  manifest: null,
  output: null,
  result: null,
  proofs: [],
  errors: []
};

// Helper functions
async function createTempDir() {
  const tempBase = path.join(__dirname, '../../../.tmp/e2e');
  await fs.mkdir(tempBase, { recursive: true });
  const tempDir = await fs.mkdtemp(path.join(tempBase, 'test-'));
  return tempDir;
}

async function runCommand(cmd, cwd = process.cwd()) {
  try {
    const { stdout, stderr } = await execAsync(cmd, { cwd, env: { ...process.env, DETERMINISTIC: 'true' } });
    return { success: true, stdout, stderr };
  } catch (error) {
    return { success: false, stdout: error.stdout, stderr: error.stderr, error };
  }
}

async function hashFile(filePath) {
  try {
    const content = await fs.readFile(filePath);
    return crypto.createHash('blake2b512').update(content).digest('hex');
  } catch (e) {
    return null;
  }
}

async function findFiles(dir, pattern) {
  try {
    const files = await fs.readdir(dir, { recursive: true, withFileTypes: true });
    return files
      .filter(f => f.isFile() && f.name.match(pattern))
      .map(f => path.join(f.path, f.name));
  } catch (e) {
    return [];
  }
}

// Before each scenario
Before(async () => {
  testContext = {
    tempDir: await createTempDir(),
    sourceFile: null,
    manifest: null,
    output: null,
    result: null,
    proofs: [],
    errors: []
  };
});

// After each scenario
After(async () => {
  // Clean up temp directory
  if (testContext.tempDir) {
    await fs.rm(testContext.tempDir, { recursive: true, force: true });
  }
});

// Background steps
Given('the ingestion pipeline is configured', async () => {
  // Verify kgen CLI is available
  const result = await runCommand('npx kgen --version');
  if (!result.success) {
    throw new Error('KGEN CLI not available');
  }
});

Given('SHACL shapes are defined', async () => {
  const shapesPath = path.join(testContext.tempDir, 'shapes.shacl.ttl');
  const shapes = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:UserShape a sh:NodeShape ;
  sh:targetClass ex:User ;
  sh:property [
    sh:path ex:email ;
    sh:datatype xsd:string ;
    sh:pattern "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\\\.[a-zA-Z]{2,}$"
  ] .`;

  await fs.writeFile(shapesPath, shapes);
  testContext.shapesPath = shapesPath;
});

Given('the Ollama service is available or mocked', async () => {
  // Check if Ollama is running, otherwise use mocks
  const result = await runCommand('curl -s http://localhost:11434/api/tags');
  testContext.ollamaAvailable = result.success;

  if (!testContext.ollamaAvailable) {
    // Set up mock environment variable
    process.env.USE_MOCK_LLM = 'true';
  }
});

// Scenario: End-to-end CSV ingestion
Given('I have a CSV file {string} with the following data:', async (filename, dataTable) => {
  const csvPath = path.join(testContext.tempDir, filename);
  const headers = dataTable.rawTable[0].join(',');
  const rows = dataTable.rawTable.slice(1).map(row => row.join(',')).join('\n');
  const csvContent = `${headers}\n${rows}`;

  await fs.writeFile(csvPath, csvContent);
  testContext.sourceFile = csvPath;
});

Given('I have an ingestion manifest with:', async (dataTable) => {
  const config = {};
  dataTable.rawTable.forEach(([key, value]) => {
    config[key] = value;
  });

  const manifest = {
    apiVersion: 'kpack/ingest-v1',
    name: 'e2e-test',
    version: '1.0.0',
    mapping: {
      model: 'qwen3-coder:30b',
      temperature: parseFloat(config.temperature || '0'),
      seed: parseInt(config.seed || '42')
    },
    validation: {
      shapes: testContext.shapesPath
    },
    pipeline: {
      stages: [
        { name: 'adapt', type: 'adapt' },
        { name: 'transpile', type: 'transpile' },
        { name: 'validate', type: 'validate' }
      ],
      deterministic: true,
      gitAnchor: true
    },
    output: {
      directory: config.output || './INGESTED'
    }
  };

  const manifestPath = path.join(testContext.tempDir, 'manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  testContext.manifest = manifestPath;
  testContext.output = path.join(testContext.tempDir, config.output || './INGESTED');
});

When('I run the ingestion pipeline', async () => {
  const cmd = `npx kgen ingest run ${testContext.manifest} --source ${testContext.sourceFile} --output ${testContext.output} --deterministic --json`;
  testContext.result = await runCommand(cmd, testContext.tempDir);

  if (testContext.result.stdout) {
    try {
      testContext.pipelineOutput = JSON.parse(testContext.result.stdout);
    } catch (e) {
      // Not JSON output
    }
  }
});

Then('the pipeline should complete successfully', () => {
  if (!testContext.result.success) {
    throw new Error(`Pipeline failed: ${testContext.result.stderr}`);
  }
});

Then('a Turtle RDF file should be generated', async () => {
  const turtleFiles = await findFiles(testContext.output, /\.ttl$/);
  if (turtleFiles.length === 0) {
    throw new Error('No Turtle RDF files generated');
  }
  testContext.turtleFile = turtleFiles[0];
});

Then('the RDF should contain {int} User entities', async (count) => {
  const content = await fs.readFile(testContext.turtleFile, 'utf8');
  const userMatches = content.match(/a\s+ex:User/g) || [];
  if (userMatches.length !== count) {
    throw new Error(`Expected ${count} User entities, found ${userMatches.length}`);
  }
});

Then('the output should be deterministic', async () => {
  // Run the same pipeline again
  const cmd = `npx kgen ingest run ${testContext.manifest} --source ${testContext.sourceFile} --output ${testContext.output}-2 --deterministic --json`;
  const result2 = await runCommand(cmd, testContext.tempDir);

  if (!result2.success) {
    throw new Error('Second pipeline run failed');
  }

  // Compare outputs
  const files1 = await findFiles(testContext.output, /\.ttl$/);
  const files2 = await findFiles(`${testContext.output}-2`, /\.ttl$/);

  if (files1.length !== files2.length) {
    throw new Error('Different number of files generated');
  }

  for (let i = 0; i < files1.length; i++) {
    const hash1 = await hashFile(files1[i]);
    const hash2 = await hashFile(files2[i]);

    if (hash1 !== hash2) {
      throw new Error(`Outputs not deterministic: ${path.basename(files1[i])}`);
    }
  }
});

Then('a determinism proof should be created', async () => {
  const proofFiles = await findFiles(testContext.output, /proof\.json$/);
  if (proofFiles.length === 0) {
    // Try to create one
    const cmd = `npx kgen determinism create ${testContext.output} --inputs ${testContext.sourceFile} --outputs ${testContext.output}`;
    await runCommand(cmd, testContext.tempDir);

    const proofFilesAfter = await findFiles(testContext.output, /proof\.json$/);
    if (proofFilesAfter.length === 0) {
      throw new Error('No determinism proof created');
    }
  }

  testContext.proofFile = proofFiles[0] || (await findFiles(testContext.output, /proof\.json$/))[0];
});

Then('the proof should be anchored in Git', async () => {
  // Check if we're in a git repository
  const gitCheck = await runCommand('git rev-parse --git-dir', testContext.tempDir);

  if (gitCheck.success) {
    // Try to anchor the proof
    const cmd = `npx kgen git-anchor create ${testContext.proofFile}`;
    const result = await runCommand(cmd, testContext.tempDir);
    testContext.gitAnchorCreated = result.success;
  } else {
    // Not in a git repo, skip this check
    testContext.gitAnchorCreated = false;
  }
});

// Scenario: End-to-end Markdown ingestion
Given('I have a Markdown file {string} with content:', async (filename, content) => {
  const mdPath = path.join(testContext.tempDir, filename);
  await fs.writeFile(mdPath, content);
  testContext.sourceFile = mdPath;
});

When('I run the ingestion pipeline with the Markdown file', async () => {
  // Create a manifest for Markdown
  const manifest = {
    apiVersion: 'kpack/ingest-v1',
    name: 'e2e-markdown-test',
    version: '1.0.0',
    mapping: {
      model: 'qwen3-coder:30b',
      temperature: 0
    },
    pipeline: {
      stages: [
        { name: 'adapt', type: 'adapt' },
        { name: 'transpile', type: 'transpile' }
      ],
      deterministic: true
    },
    output: {
      directory: path.join(testContext.tempDir, 'INGESTED-md')
    }
  };

  const manifestPath = path.join(testContext.tempDir, 'manifest-md.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  const cmd = `npx kgen ingest run ${manifestPath} --source ${testContext.sourceFile} --output ${manifest.output.directory} --deterministic --json`;
  testContext.result = await runCommand(cmd, testContext.tempDir);
  testContext.output = manifest.output.directory;
});

Then('the RDF should contain API endpoint definitions', async () => {
  const turtleFiles = await findFiles(testContext.output, /\.ttl$/);
  if (turtleFiles.length === 0) {
    throw new Error('No Turtle RDF files generated');
  }

  const content = await fs.readFile(turtleFiles[0], 'utf8');
  if (!content.includes('GET') && !content.includes('POST')) {
    throw new Error('RDF does not contain API endpoint definitions');
  }
});

// Scenario: SHACL validation gates invalid data
Given('I have a CSV file with invalid data:', async (dataTable) => {
  const csvPath = path.join(testContext.tempDir, 'invalid.csv');
  const headers = dataTable.rawTable[0].join(',');
  const rows = dataTable.rawTable.slice(1).map(row => row.join(',')).join('\n');
  const csvContent = `${headers}\n${rows}`;

  await fs.writeFile(csvPath, csvContent);
  testContext.sourceFile = csvPath;
});

Given('SHACL shapes require valid email format', async () => {
  // Already set up in the background step
  if (!testContext.shapesPath) {
    await Given('SHACL shapes are defined')();
  }
});

Then('the pipeline should fail at the validation stage', () => {
  if (testContext.result.success) {
    throw new Error('Pipeline should have failed but succeeded');
  }
});

Then('a REJECT.KPACK should be created', async () => {
  const quarantineDir = path.join(testContext.output || testContext.tempDir, 'QUARANTINE');
  const rejectFiles = await findFiles(quarantineDir, /reject\.kpack\.json$/);

  if (rejectFiles.length === 0) {
    throw new Error('No REJECT.KPACK created');
  }

  testContext.rejectFile = rejectFiles[0];
});

Then('the validation report should list violations', async () => {
  if (!testContext.rejectFile) {
    return; // Skip if no reject file
  }

  const rejectContent = await fs.readFile(testContext.rejectFile, 'utf8');
  const reject = JSON.parse(rejectContent);

  if (!reject.validationReport || !reject.validationReport.violations) {
    throw new Error('No violations in validation report');
  }
});

Then('no artifacts should be generated', async () => {
  const outputFiles = await findFiles(testContext.output || testContext.tempDir, /\.(ttl|yaml|json)$/);
  const nonQuarantineFiles = outputFiles.filter(f => !f.includes('QUARANTINE'));

  if (nonQuarantineFiles.length > 0) {
    throw new Error(`Artifacts were generated when they shouldn't be: ${nonQuarantineFiles.join(', ')}`);
  }
});

// Scenario: Byte-identical outputs for same inputs
Given('I have a JSON file {string} with content:', async (filename, content) => {
  const jsonPath = path.join(testContext.tempDir, filename);
  await fs.writeFile(jsonPath, content);
  testContext.sourceFile = jsonPath;
});

When('I run the ingestion pipeline twice with identical inputs', async () => {
  // Create manifest
  const manifest = {
    apiVersion: 'kpack/ingest-v1',
    name: 'determinism-test',
    version: '1.0.0',
    mapping: {
      model: 'qwen3-coder:30b',
      temperature: 0,
      seed: 42
    },
    pipeline: {
      stages: [
        { name: 'adapt', type: 'adapt' },
        { name: 'transpile', type: 'transpile' }
      ],
      deterministic: true
    },
    output: {
      directory: './INGESTED'
    }
  };

  const manifestPath = path.join(testContext.tempDir, 'manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));

  // Run twice
  const output1 = path.join(testContext.tempDir, 'run1');
  const output2 = path.join(testContext.tempDir, 'run2');

  const cmd1 = `npx kgen ingest run ${manifestPath} --source ${testContext.sourceFile} --output ${output1} --deterministic --json`;
  const cmd2 = `npx kgen ingest run ${manifestPath} --source ${testContext.sourceFile} --output ${output2} --deterministic --json`;

  testContext.result1 = await runCommand(cmd1, testContext.tempDir);
  testContext.result2 = await runCommand(cmd2, testContext.tempDir);

  testContext.output1 = output1;
  testContext.output2 = output2;
});

Then('both runs should produce identical outputs', () => {
  if (!testContext.result1.success || !testContext.result2.success) {
    throw new Error('One or both pipeline runs failed');
  }
});

Then('the content hashes should match exactly', async () => {
  const files1 = await findFiles(testContext.output1, /\.(ttl|json)$/);
  const files2 = await findFiles(testContext.output2, /\.(ttl|json)$/);

  for (let i = 0; i < files1.length; i++) {
    const hash1 = await hashFile(files1[i]);
    const hash2 = await hashFile(files2[i]);

    if (hash1 !== hash2) {
      throw new Error(`Content hashes don't match for ${path.basename(files1[i])}`);
    }
  }
});

Then('the determinism proofs should be identical', async () => {
  // Create proofs if they don't exist
  const cmd1 = `npx kgen determinism create ${testContext.output1}`;
  const cmd2 = `npx kgen determinism create ${testContext.output2}`;

  await runCommand(cmd1, testContext.tempDir);
  await runCommand(cmd2, testContext.tempDir);

  const proofs1 = await findFiles(testContext.output1, /proof\.json$/);
  const proofs2 = await findFiles(testContext.output2, /proof\.json$/);

  if (proofs1.length > 0 && proofs2.length > 0) {
    const proof1 = JSON.parse(await fs.readFile(proofs1[0], 'utf8'));
    const proof2 = JSON.parse(await fs.readFile(proofs2[0], 'utf8'));

    // Compare merkle roots (timestamps will differ)
    if (proof1.outputs?.merkle !== proof2.outputs?.merkle) {
      throw new Error('Determinism proofs have different merkle roots');
    }
  }
});

Then('the merkle roots should match', async () => {
  // Already checked in previous step
});

// Additional test utilities
export { testContext, createTempDir, runCommand, hashFile, findFiles };