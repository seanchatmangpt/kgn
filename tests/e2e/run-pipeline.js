#!/usr/bin/env node

/**
 * E2E Pipeline Runner
 *
 * Executes the complete ingestion and generation pipeline for testing
 */

import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';
import crypto from 'crypto';
import consola from 'consola';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const config = {
  deterministic: process.env.DETERMINISTIC === 'true',
  debug: process.env.DEBUG === 'true',
  outputDir: process.env.OUTPUT_DIR || path.join(__dirname, '../../.tmp/e2e-output'),
  fixturesDir: path.join(__dirname, 'fixtures')
};

// Logger
const logger = consola.create({
  level: config.debug ? 4 : 3
});

/**
 * Run a shell command
 */
async function runCommand(cmd, options = {}) {
  logger.debug(`Running: ${cmd}`);

  try {
    const { stdout, stderr } = await execAsync(cmd, {
      cwd: options.cwd || process.cwd(),
      env: {
        ...process.env,
        DETERMINISTIC: 'true',
        TZ: 'UTC',
        LC_ALL: 'C.UTF-8'
      }
    });

    if (config.debug && stderr) {
      logger.warn('STDERR:', stderr);
    }

    return { success: true, stdout, stderr };
  } catch (error) {
    logger.error(`Command failed: ${cmd}`);
    logger.error(error.message);
    return { success: false, error, stdout: error.stdout, stderr: error.stderr };
  }
}

/**
 * Create test fixtures
 */
async function createFixtures() {
  logger.info('Creating test fixtures...');

  await fs.mkdir(config.fixturesDir, { recursive: true });

  // Create CSV test data
  const csvData = `id,name,email,role,created
001,Alice Johnson,alice@example.com,admin,2024-01-15
002,Bob Smith,bob@example.com,user,2024-01-16
003,Charlie Brown,charlie@example.com,user,2024-01-17
004,Diana Prince,diana@example.com,moderator,2024-01-18
005,Eve Anderson,eve@example.com,user,2024-01-19`;

  await fs.writeFile(path.join(config.fixturesDir, 'users.csv'), csvData);

  // Create Markdown API specification
  const mdData = `# API Specification

## Overview
RESTful API for user management system.

## Endpoints

### User Service
- **GET /api/v1/users** - List all users
  - Query params: page, limit, sort
  - Returns: Array of User objects

- **GET /api/v1/users/{id}** - Get user by ID
  - Path params: id (UUID)
  - Returns: User object

- **POST /api/v1/users** - Create new user
  - Body: User object (without id)
  - Returns: Created User object

- **PUT /api/v1/users/{id}** - Update user
  - Path params: id (UUID)
  - Body: Partial User object
  - Returns: Updated User object

- **DELETE /api/v1/users/{id}** - Delete user
  - Path params: id (UUID)
  - Returns: 204 No Content

## Data Models

### User
\`\`\`yaml
type: object
required:
  - id
  - name
  - email
properties:
  id:
    type: string
    format: uuid
  name:
    type: string
    minLength: 1
    maxLength: 100
  email:
    type: string
    format: email
  role:
    type: string
    enum: [admin, user, moderator]
  created:
    type: string
    format: date-time
\`\`\``;

  await fs.writeFile(path.join(config.fixturesDir, 'api-spec.md'), mdData);

  // Create JSON test data
  const jsonData = {
    entities: [
      {
        id: '006',
        name: 'Frank Miller',
        email: 'frank@example.com',
        role: 'admin',
        metadata: {
          department: 'Engineering',
          location: 'New York'
        }
      },
      {
        id: '007',
        name: 'Grace Hopper',
        email: 'grace@example.com',
        role: 'user',
        metadata: {
          department: 'Research',
          location: 'Boston'
        }
      }
    ],
    version: '1.0.0',
    timestamp: '2024-01-20T10:00:00Z'
  };

  await fs.writeFile(
    path.join(config.fixturesDir, 'entities.json'),
    JSON.stringify(jsonData, null, 2)
  );

  // Create ontology
  const ontology = `@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix ex: <http://example.org/> .

# Classes
ex:User a owl:Class ;
  rdfs:label "User" ;
  rdfs:comment "A system user with authentication credentials" .

ex:Role a owl:Class ;
  rdfs:label "Role" ;
  rdfs:comment "User role for authorization" .

ex:APIEndpoint a owl:Class ;
  rdfs:label "API Endpoint" ;
  rdfs:comment "REST API endpoint definition" .

# Properties
ex:id a owl:DatatypeProperty ;
  rdfs:domain ex:User ;
  rdfs:range xsd:string ;
  rdfs:comment "Unique identifier" .

ex:name a owl:DatatypeProperty ;
  rdfs:domain ex:User ;
  rdfs:range xsd:string ;
  rdfs:comment "User's full name" .

ex:email a owl:DatatypeProperty ;
  rdfs:domain ex:User ;
  rdfs:range xsd:string ;
  rdfs:comment "User's email address" .

ex:hasRole a owl:ObjectProperty ;
  rdfs:domain ex:User ;
  rdfs:range ex:Role ;
  rdfs:comment "User's assigned role" .

ex:created a owl:DatatypeProperty ;
  rdfs:domain ex:User ;
  rdfs:range xsd:dateTime ;
  rdfs:comment "Account creation timestamp" .`;

  await fs.writeFile(path.join(config.fixturesDir, 'ontology.ttl'), ontology);

  // Create SHACL shapes
  const shapes = `@prefix sh: <http://www.w3.org/ns/shacl#> .
@prefix ex: <http://example.org/> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .

ex:UserShape a sh:NodeShape ;
  sh:targetClass ex:User ;
  sh:property [
    sh:path ex:id ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:maxCount 1 ;
    sh:pattern "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$|^[0-9]{3}$"
  ] ;
  sh:property [
    sh:path ex:name ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:minLength 1 ;
    sh:maxLength 100
  ] ;
  sh:property [
    sh:path ex:email ;
    sh:datatype xsd:string ;
    sh:minCount 1 ;
    sh:pattern "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\\\.[a-zA-Z]{2,}$"
  ] ;
  sh:property [
    sh:path ex:hasRole ;
    sh:class ex:Role ;
    sh:minCount 0 ;
    sh:maxCount 1
  ] .

ex:RoleShape a sh:NodeShape ;
  sh:targetClass ex:Role ;
  sh:property [
    sh:path rdfs:label ;
    sh:datatype xsd:string ;
    sh:in ("admin" "user" "moderator")
  ] .`;

  await fs.writeFile(path.join(config.fixturesDir, 'shapes.shacl.ttl'), shapes);

  // Create ingestion manifest
  const manifest = {
    apiVersion: 'kpack/ingest-v1',
    name: 'e2e-pipeline-test',
    version: '1.0.0',
    description: 'End-to-end pipeline test configuration',

    adapters: {
      csv: {
        delimiter: ',',
        headers: true,
        encoding: 'utf8'
      },
      json: {
        normalize: true
      }
    },

    mapping: {
      ontology: './fixtures/ontology.ttl',
      model: 'qwen3-coder:30b',
      temperature: 0,
      seed: 42,
      maxRetries: 3
    },

    validation: {
      shapes: './fixtures/shapes.shacl.ttl',
      severity: 'Violation',
      quarantine: true
    },

    precompute: {
      queries: [
        {
          name: 'user-count',
          query: 'SELECT (COUNT(?user) as ?count) WHERE { ?user a ex:User }',
          output: 'json'
        },
        {
          name: 'role-distribution',
          query: `SELECT ?role (COUNT(?user) as ?count)
                  WHERE { ?user ex:hasRole ?role }
                  GROUP BY ?role`,
          output: 'json'
        }
      ]
    },

    pipeline: {
      stages: [
        { name: 'adapt', type: 'adapt' },
        { name: 'transpile', type: 'transpile' },
        { name: 'validate', type: 'validate' },
        { name: 'precompute', type: 'precompute' }
      ],
      deterministic: true,
      gitAnchor: true,
      errorHandling: 'quarantine'
    },

    output: {
      directory: './INGESTED',
      format: 'kpack',
      compress: false
    }
  };

  await fs.writeFile(
    path.join(config.fixturesDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2)
  );

  logger.success('Test fixtures created');
}

/**
 * Run ingestion pipeline
 */
async function runIngestion(sourceFile, outputName) {
  logger.info(`Running ingestion for ${sourceFile}...`);

  const outputDir = path.join(config.outputDir, outputName);
  const manifestPath = path.join(config.fixturesDir, 'manifest.json');
  const sourcePath = path.join(config.fixturesDir, sourceFile);

  const cmd = `npx kgen ingest run ${manifestPath} ` +
    `--source ${sourcePath} ` +
    `--output ${outputDir} ` +
    `--deterministic ` +
    `--anchor ` +
    `--json`;

  const result = await runCommand(cmd);

  if (result.success) {
    logger.success(`✓ Ingestion completed for ${sourceFile}`);

    // Parse and display results
    try {
      const output = JSON.parse(result.stdout);
      logger.info(`  KPack ID: ${output.kpack?.id || 'N/A'}`);
      logger.info(`  Stages: ${output.stages?.length || 0}`);
      logger.info(`  Determinism: ${output.determinism ? '✓' : '✗'}`);
    } catch (e) {
      // Not JSON output
    }
  } else {
    logger.error(`✗ Ingestion failed for ${sourceFile}`);
  }

  return result;
}

/**
 * Verify determinism
 */
async function verifyDeterminism(outputDir) {
  logger.info('Verifying determinism...');

  const proofPath = path.join(outputDir, 'DETERMINISM/proof.json');

  // Create proof if it doesn't exist
  const createCmd = `npx kgen determinism create ${outputDir} --proof ${proofPath}`;
  await runCommand(createCmd);

  // Verify the proof
  const verifyCmd = `npx kgen determinism verify ${proofPath}`;
  const result = await runCommand(verifyCmd);

  if (result.success) {
    logger.success('✓ Determinism verified');
  } else {
    logger.error('✗ Determinism verification failed');
  }

  return result;
}

/**
 * Compare two pipeline runs for byte-identity
 */
async function compareRuns(dir1, dir2) {
  logger.info('Comparing pipeline runs for byte-identity...');

  async function getAllFiles(dir) {
    const files = [];
    const entries = await fs.readdir(dir, { withFileTypes: true, recursive: true });

    for (const entry of entries) {
      if (entry.isFile() && !entry.name.startsWith('.')) {
        files.push(path.join(entry.path, entry.name));
      }
    }

    return files;
  }

  async function hashFile(filePath) {
    const content = await fs.readFile(filePath);
    return crypto.createHash('blake2b512').update(content).digest('hex');
  }

  const files1 = await getAllFiles(dir1);
  const files2 = await getAllFiles(dir2);

  // Compare file counts
  if (files1.length !== files2.length) {
    logger.error(`File count mismatch: ${files1.length} vs ${files2.length}`);
    return false;
  }

  // Compare each file
  let identical = true;
  for (const file1 of files1) {
    const relPath = path.relative(dir1, file1);
    const file2 = path.join(dir2, relPath);

    try {
      const hash1 = await hashFile(file1);
      const hash2 = await hashFile(file2);

      if (hash1 !== hash2) {
        logger.error(`✗ Hash mismatch: ${relPath}`);
        identical = false;
      } else {
        logger.debug(`✓ ${relPath}`);
      }
    } catch (e) {
      logger.error(`✗ Missing file: ${relPath}`);
      identical = false;
    }
  }

  if (identical) {
    logger.success('✓ Outputs are byte-identical');
  } else {
    logger.error('✗ Outputs are not byte-identical');
  }

  return identical;
}

/**
 * Main pipeline execution
 */
async function main() {
  logger.info('Starting E2E Pipeline Test');
  logger.info(`Output directory: ${config.outputDir}`);

  // Setup
  await fs.mkdir(config.outputDir, { recursive: true });
  await createFixtures();

  // Run ingestion for each format
  const results = {
    csv: await runIngestion('users.csv', 'csv-run1'),
    markdown: await runIngestion('api-spec.md', 'md-run1'),
    json: await runIngestion('entities.json', 'json-run1')
  };

  // Verify determinism for CSV
  if (results.csv.success) {
    await verifyDeterminism(path.join(config.outputDir, 'csv-run1'));

    // Run CSV again and compare
    logger.info('Running second CSV ingestion for determinism check...');
    const csvRun2 = await runIngestion('users.csv', 'csv-run2');

    if (csvRun2.success) {
      await compareRuns(
        path.join(config.outputDir, 'csv-run1'),
        path.join(config.outputDir, 'csv-run2')
      );
    }
  }

  // Summary
  logger.info('\n=== Pipeline Test Summary ===');
  let passed = 0;
  let failed = 0;

  for (const [format, result] of Object.entries(results)) {
    if (result.success) {
      logger.success(`✓ ${format.toUpperCase()} ingestion`);
      passed++;
    } else {
      logger.error(`✗ ${format.toUpperCase()} ingestion`);
      failed++;
    }
  }

  logger.info(`\nPassed: ${passed}/${passed + failed}`);

  // Exit with appropriate code
  process.exit(failed > 0 ? 1 : 0);
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    logger.error('Pipeline test failed:', error);
    process.exit(1);
  });
}

export { runCommand, createFixtures, runIngestion, verifyDeterminism, compareRuns };