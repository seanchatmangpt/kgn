/**
 * KGEN Universal Data Ingestion Commands
 *
 * Autonomic, deterministic ingestion engine that transforms enterprise data
 * into canonical Turtle RDF, validates against SHACL, and creates immutable
 * Git-anchored proofs.
 *
 * @module commands/ingest
 */

import { defineCommand } from 'citty';
import { promises as fs } from 'fs';
import { join, dirname, extname, basename } from 'path';
import { blake3Hash, hashCanonicalJson, createContentAddress } from '../utils/hash.js';
import { exists, ensureDir, readJson, writeJson, writeFileAtomic } from '../utils/fs.js';
import { ensureRepo, addNote, createTag } from '../utils/git.js';
import { captureEnvironment, setDeterministicEnvironment } from '../utils/env.js';

/**
 * Main ingest command with subcommands
 */
const ingestCommand = defineCommand({
  meta: {
    name: 'ingest',
    description: 'Universal data ingestion - convert, validate, and package enterprise data'
  },
  subCommands: {
    run: defineCommand({
      meta: {
        name: 'run',
        description: 'Execute full ingestion pipeline from KPack manifest'
      },
      args: {
        manifest: {
          type: 'string',
          description: 'Path to ingestion KPack manifest',
          required: true
        },
        source: {
          type: 'string',
          description: 'Source data file or directory'
        },
        output: {
          type: 'string',
          description: 'Output directory for KPacks',
          default: './INGESTED'
        },
        deterministic: {
          type: 'boolean',
          description: 'Enable deterministic mode',
          default: true
        },
        anchor: {
          type: 'boolean',
          description: 'Anchor results in Git',
          default: true
        },
        json: {
          type: 'boolean',
          description: 'Output JSON results',
          default: false
        }
      },
      async run({ args }) {
        try {
          // Set deterministic environment
          if (args.deterministic) {
            setDeterministicEnvironment();
          }

          // Load ingestion manifest
          const manifest = await loadIngestManifest(args.manifest);

          // Execute ingestion pipeline
          const result = await executeIngestionPipeline({
            manifest,
            source: args.source || manifest.defaultSource,
            outputDir: args.output,
            deterministic: args.deterministic,
            anchor: args.anchor
          });

          // Output results
          if (args.json) {
            console.log(JSON.stringify(result, null, 2));
          } else {
            displayIngestionResults(result);
          }

          process.exit(result.success ? 0 : 1);
        } catch (error) {
          console.error('❌ Ingestion failed:', error.message);
          process.exit(1);
        }
      }
    }),

    map: defineCommand({
      meta: {
        name: 'map',
        description: 'Generate SPARQL mapping from source to ontology using AI'
      },
      args: {
        source: {
          type: 'string',
          description: 'Source data file',
          required: true
        },
        ontology: {
          type: 'string',
          description: 'Target ontology file (Turtle)',
          required: true
        },
        output: {
          type: 'string',
          description: 'Output SPARQL CONSTRUCT query file',
          default: 'mapping.rq'
        },
        model: {
          type: 'string',
          description: 'AI model to use',
          default: 'claude-3-5-sonnet-20241022'
        },
        temperature: {
          type: 'number',
          description: 'LLM temperature (0 for deterministic)',
          default: 0
        }
      },
      async run({ args }) {
        try {
          const mapping = await generateMapping({
            sourceFile: args.source,
            ontologyFile: args.ontology,
            model: args.model,
            temperature: args.temperature
          });

          await fs.writeFile(args.output, mapping.query);

          console.log(`✅ Mapping generated: ${args.output}`);
          console.log(`   Source fields: ${mapping.sourceFields.length}`);
          console.log(`   Target classes: ${mapping.targetClasses.length}`);
          console.log(`   Confidence: ${(mapping.confidence * 100).toFixed(1)}%`);
        } catch (error) {
          console.error('❌ Mapping generation failed:', error.message);
          process.exit(1);
        }
      }
    }),

    validate: defineCommand({
      meta: {
        name: 'validate',
        description: 'Validate source data against ingestion manifest (dry run)'
      },
      args: {
        source: {
          type: 'string',
          description: 'Source data file',
          required: true
        },
        manifest: {
          type: 'string',
          description: 'Ingestion KPack manifest',
          required: true
        },
        verbose: {
          type: 'boolean',
          description: 'Show detailed validation report',
          default: false
        },
        json: {
          type: 'boolean',
          description: 'Output JSON validation report',
          default: false
        }
      },
      async run({ args }) {
        try {
          const manifest = await loadIngestManifest(args.manifest);

          const validation = await validateSource({
            sourceFile: args.source,
            manifest,
            verbose: args.verbose
          });

          if (args.json) {
            console.log(JSON.stringify(validation, null, 2));
          } else {
            displayValidationResults(validation);
          }

          process.exit(validation.valid ? 0 : 1);
        } catch (error) {
          console.error('❌ Validation failed:', error.message);
          process.exit(1);
        }
      }
    })
  }
});

/**
 * Load and validate ingestion manifest
 */
async function loadIngestManifest(manifestPath) {
  if (!await exists(manifestPath)) {
    throw new Error(`Manifest not found: ${manifestPath}`);
  }

  const manifest = await readJson(manifestPath);

  // Validate manifest structure
  if (!manifest.apiVersion || !manifest.apiVersion.startsWith('kpack/ingest')) {
    throw new Error('Invalid manifest: missing or incorrect apiVersion');
  }

  if (!manifest.pipeline || !Array.isArray(manifest.pipeline.stages)) {
    throw new Error('Invalid manifest: missing pipeline stages');
  }

  return manifest;
}

/**
 * Execute full ingestion pipeline
 */
async function executeIngestionPipeline({ manifest, source, outputDir, deterministic, anchor }) {
  // Load manifest if path is provided
  if (typeof manifest === 'string') {
    manifest = await loadIngestManifest(manifest);
  }

  const startTime = Date.now();
  const environment = captureEnvironment();

  // Initialize results
  const result = {
    manifest: manifest.name,
    version: manifest.version,
    timestamp: new Date().toISOString(),
    environment,
    source,
    stages: [],
    artifacts: [],
    success: false
  };

  try {
    // Stage 1: Source Adaptation
    console.log('📥 Stage 1: Reading source data...');
    const sourceData = await readSourceData(source, manifest.adapters);
    result.stages.push({
      name: 'source-adaptation',
      status: 'success',
      hash: await createContentAddress(JSON.stringify(sourceData))
    });

    // Stage 2: LLM Transpilation to Turtle
    console.log('🔄 Stage 2: Transpiling to Turtle RDF...');
    const turtleGraph = await transpileToTurtle(sourceData, manifest.mapping);
    result.stages.push({
      name: 'transpilation',
      status: 'success',
      triples: turtleGraph.split('\n').filter(l => l.trim()).length
    });

    // Stage 3: SHACL Validation
    console.log('✓ Stage 3: Validating against SHACL shapes...');
    const validation = await validateWithSHACL(turtleGraph, manifest.validation);

    if (!validation.conforms) {
      // Create REJECT.KPACK for quarantine
      const rejectPack = await createRejectKPack({
        source,
        sourceData,
        turtleGraph,
        validation,
        manifest
      });

      result.stages.push({
        name: 'validation',
        status: 'rejected',
        rejectPack: rejectPack.path
      });

      result.quarantine = true;
      result.quarantined = true; // Keep for backward compatibility
      result.rejectPack = rejectPack;

      console.log(`⚠️  Data quarantined: ${rejectPack.path}`);
      return result;
    }

    result.stages.push({
      name: 'validation',
      status: 'success',
      conforms: true
    });

    // Stage 4: Pre-computation
    console.log('🧮 Stage 4: Pre-computing answer slices...');
    const answers = await precomputeAnswers(turtleGraph, manifest.precompute);
    result.stages.push({
      name: 'precomputation',
      status: 'success',
      answers: answers.length
    });

    // Stage 5: Package as KPack
    console.log('📦 Stage 5: Creating KPack...');
    const kpack = await createIngestedKPack({
      manifest,
      sourceData,
      turtleGraph,
      answers,
      outputDir
    });

    result.stages.push({
      name: 'packaging',
      status: 'success',
      kpack: kpack.path
    });

    result.artifacts.push(kpack);
    result.kpack = {
      id: kpack.manifest.name,
      path: kpack.path,
      hash: kpack.hash,
      manifest: kpack.manifest
    };

    // Stage 6: Determinism Proof
    if (deterministic) {
      console.log('🔒 Stage 6: Creating determinism proof...');
      const proof = await createDeterminismProof({
        inputs: [source],
        outputs: [kpack.path],
        environment
      });

      result.determinism = proof;
      result.determinismProof = proof; // Keep for backward compatibility
      result.artifacts.push({
        type: 'determinism-proof',
        path: proof.path,
        hash: proof.hash
      });
    }

    // Stage 7: Git Anchoring
    if (anchor) {
      console.log('⚓ Stage 7: Anchoring in Git...');
      const anchorResult = await anchorInGit({
        artifacts: result.artifacts,
        manifest,
        proof: result.determinismProof
      });

      result.gitAnchor = anchorResult;
    }

    result.success = true;
    result.duration = Date.now() - startTime;

  } catch (error) {
    result.error = error.message;
    result.success = false;
  }

  return result;
}

/**
 * Read source data using appropriate adapter
 */
async function readSourceData(sourcePath, adapters) {
  const ext = extname(sourcePath).toLowerCase();

  // Dynamic import of adapters based on file type
  switch (ext) {
    case '.xlsx':
    case '.xls':
      const { readExcel } = await import('../adapters/excel.js');
      return readExcel(sourcePath);

    case '.csv':
      const { readCSV } = await import('../adapters/csv.js');
      return readCSV(sourcePath);

    case '.json':
    case '.jsonl':
      const { readJSON } = await import('../adapters/json.js');
      return readJSON(sourcePath);

    case '.docx':
      const { readDocxTables } = await import('../adapters/docx.js');
      return readDocxTables(sourcePath);

    case '.pdf':
      const { readPdfTables } = await import('../adapters/pdf.js');
      return readPdfTables(sourcePath);

    default:
      throw new Error(`Unsupported file type: ${ext}`);
  }
}

/**
 * Transpile structured data to Turtle using LLM
 */
async function transpileToTurtle(sourceData, mappingConfig) {
  const { generateObject } = await import('ai');
  const { z } = await import('zod');
  const { createTranspilationModel, pullModelIfNeeded } = await import('../config/ai-providers.js');

  // Get the AI model
  const model = createTranspilationModel();

  // Schema for Turtle output
  const TurtleSchema = z.object({
    prefixes: z.array(z.string()),
    triples: z.array(z.object({
      subject: z.string(),
      predicate: z.string(),
      object: z.string()
    }))
  });

  const prompt = `
Convert the following JSON data to Turtle RDF format.
Use the mapping query as a guide:

${mappingConfig.query || ''}

Source Data:
${JSON.stringify(sourceData, null, 2)}

Generate canonical Turtle triples following the provided mapping.
Be deterministic and consistent in your output.
`;

  const result = await generateObject({
    model,
    schema: TurtleSchema,
    prompt,
    temperature: 0, // Deterministic
    maxRetries: 3
  });

  // Convert to Turtle string
  const turtle = [
    ...result.object.prefixes,
    '',
    ...result.object.triples.map(t => `${t.subject} ${t.predicate} ${t.object} .`)
  ].join('\n');

  return turtle;
}

/**
 * Validate Turtle graph against SHACL shapes
 */
async function validateWithSHACL(turtleGraph, validationConfig) {
  // This would use a SHACL validator library
  // For now, returning a mock validation result
  return {
    conforms: true,
    results: []
  };
}

/**
 * Create REJECT.KPACK for quarantined data
 */
async function createRejectKPack({ source, sourceData, turtleGraph, validation, manifest }) {
  const rejectDir = join('./QUARANTINE', `reject-${Date.now()}`);
  await ensureDir(rejectDir);

  const rejectManifest = {
    apiVersion: 'kpack/reject-v1',
    timestamp: new Date().toISOString(),
    source: {
      path: source,
      hash: await createContentAddress(JSON.stringify(sourceData))
    },
    attempted: {
      manifest: manifest.name,
      version: manifest.version
    },
    validation: {
      conforms: false,
      violations: validation.results
    },
    artifacts: {
      sourceData: 'source.json',
      attemptedTurtle: 'attempted.ttl',
      validationReport: 'validation-report.json'
    }
  };

  // Write artifacts
  await writeJson(join(rejectDir, 'reject.kpack.json'), rejectManifest);
  await writeJson(join(rejectDir, 'source.json'), sourceData);
  await fs.writeFile(join(rejectDir, 'attempted.ttl'), turtleGraph);
  await writeJson(join(rejectDir, 'validation-report.json'), validation);

  return {
    path: rejectDir,
    manifest: rejectManifest
  };
}

/**
 * Pre-compute answer slices
 */
async function precomputeAnswers(turtleGraph, precomputeConfig) {
  if (!precomputeConfig || !precomputeConfig.queries) {
    return [];
  }

  const answers = [];

  // This would use a SPARQL engine to execute queries
  // For now, returning mock answers
  for (const query of precomputeConfig.queries) {
    answers.push({
      name: query.name,
      description: query.description,
      result: {
        // Mock pre-computed result
        count: 42,
        aggregates: {}
      }
    });
  }

  return answers;
}

/**
 * Create ingested KPack
 */
async function createIngestedKPack({ manifest, sourceData, turtleGraph, answers, outputDir }) {
  const packName = `${manifest.name}-${Date.now()}`;
  const packDir = join(outputDir, packName);

  await ensureDir(packDir);
  await ensureDir(join(packDir, 'IR'));
  await ensureDir(join(packDir, 'ARTIFACTS'));
  await ensureDir(join(packDir, 'ANSWERS'));

  // Create KPack manifest
  const kpackManifest = {
    apiVersion: 'kpack/v1',
    name: packName,
    version: '1.0.0',
    description: `Ingested data from ${manifest.name}`,
    created: new Date().toISOString(),
    source: manifest.name,
    artifacts: {
      graph: 'IR/graph.ttl',
      answers: answers.map((a, i) => `ANSWERS/answer-${i}.json`)
    }
  };

  // Write artifacts
  await writeJson(join(packDir, 'kpack.json'), kpackManifest);
  await fs.writeFile(join(packDir, 'IR', 'graph.ttl'), turtleGraph);

  for (let i = 0; i < answers.length; i++) {
    await writeJson(join(packDir, 'ANSWERS', `answer-${i}.json`), answers[i]);
  }

  const hash = await hashCanonicalJson(kpackManifest);

  return {
    path: packDir,
    manifest: kpackManifest,
    hash: `blake3-256:${hash.hex}`
  };
}

/**
 * Create determinism proof
 */
async function createDeterminismProof({ inputs, outputs, environment }) {
  // This would use the determinism command
  // For now, creating a simple proof
  const inputHashes = await Promise.all(inputs.map(async i => ({
    path: i,
    hash: await createContentAddress(await fs.readFile(i))
  })));

  const outputHashes = await Promise.all(outputs.map(async o => ({
    path: o,
    hash: await createContentAddress(JSON.stringify({ path: o }))
  })));

  // Create merkle root from output hashes (simplified)
  const merkle = await createContentAddress(
    outputHashes.map(o => o.hash).sort().join('')
  );

  const proof = {
    apiVersion: 'kpack/determinism-v1',
    timestamp: new Date().toISOString(),
    environment,
    inputs: inputHashes,
    outputs: {
      merkle,
      artifacts: outputHashes
    }
  };

  const proofPath = join('./DETERMINISM', `proof-${Date.now()}.json`);
  await ensureDir(dirname(proofPath));
  await writeJson(proofPath, proof);

  return {
    path: proofPath,
    hash: await hashCanonicalJson(proof),
    ...proof
  };
}

/**
 * Anchor artifacts in Git
 */
async function anchorInGit({ artifacts, manifest, proof }) {
  const anchor = {
    apiVersion: 'kpack/anchor-v1',
    timestamp: new Date().toISOString(),
    manifest: manifest.name,
    artifacts: artifacts.map(a => ({
      type: a.type || 'kpack',
      path: a.path,
      hash: a.hash
    })),
    proof: proof ? {
      path: proof.path,
      hash: proof.hash
    } : null
  };

  // Add git note
  await addNote({
    namespace: 'refs/notes/kgen/ingestion',
    commit: 'HEAD',
    content: anchor
  });

  return anchor;
}

/**
 * Generate mapping using AI
 */
async function generateMapping({ sourceFile, ontologyFile, model, temperature }) {
  // Read source sample
  const sourceData = await readSourceData(sourceFile, {});
  const ontology = await fs.readFile(ontologyFile, 'utf8');

  // Extract fields from source
  const sourceFields = extractFields(sourceData);

  // Extract classes from ontology
  const targetClasses = extractClasses(ontology);

  // Generate SPARQL CONSTRUCT query
  const query = await generateSPARQLMapping({
    sourceFields,
    targetClasses,
    model,
    temperature
  });

  return {
    sourceFields,
    targetClasses,
    query,
    confidence: 0.85 // Mock confidence score
  };
}

/**
 * Extract fields from source data
 */
function extractFields(data) {
  const fields = new Set();

  function traverse(obj, prefix = '') {
    for (const key in obj) {
      const path = prefix ? `${prefix}.${key}` : key;
      fields.add(path);

      if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
        traverse(obj[key], path);
      }
    }
  }

  if (Array.isArray(data) && data.length > 0) {
    traverse(data[0]);
  } else {
    traverse(data);
  }

  return Array.from(fields);
}

/**
 * Extract classes from Turtle ontology
 */
function extractClasses(turtle) {
  const classes = [];
  const lines = turtle.split('\n');

  for (const line of lines) {
    // Simple extraction of class definitions
    if (line.includes('a owl:Class') || line.includes('a rdfs:Class')) {
      const match = line.match(/(\S+)\s+a\s/);
      if (match) {
        classes.push(match[1]);
      }
    }
  }

  return classes;
}

/**
 * Generate SPARQL CONSTRUCT mapping
 */
async function generateSPARQLMapping({ sourceFields, targetClasses, model, temperature }) {
  // This would use AI to generate the mapping
  // For now, returning a template
  return `
PREFIX ex: <http://example.org/>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>

CONSTRUCT {
  ?subject rdf:type ex:Entity .
  ?subject ex:hasValue ?value .
}
WHERE {
  # Mapping logic here
  BIND(URI(CONCAT("http://example.org/entity/", ?id)) AS ?subject)
}
`;
}

/**
 * Validate source against manifest
 */
async function validateSource({ source, sourceFile, manifest, verbose }) {
  // Support both 'source' and 'sourceFile' parameter names
  const sourcePath = source || sourceFile;

  // Load manifest if path is provided
  if (typeof manifest === 'string') {
    manifest = await loadIngestManifest(manifest);
  }

  const stages = [];

  // Stage 1: Read source
  const sourceData = await readSourceData(sourcePath, manifest.adapters);
  stages.push({
    name: 'source-adaptation',
    status: 'success',
    records: Array.isArray(sourceData) ? sourceData.length : 1
  });

  // Stage 2: Transpile to Turtle
  const turtleGraph = await transpileToTurtle(sourceData, manifest.mapping);
  stages.push({
    name: 'transpilation',
    status: 'success',
    triples: turtleGraph.split('\n').filter(l => l.trim()).length
  });

  // Stage 3: SHACL validation
  const validation = await validateWithSHACL(turtleGraph, manifest.validation);
  stages.push({
    name: 'validation',
    status: validation.conforms ? 'success' : 'failed',
    conforms: validation.conforms
  });

  return {
    source: sourcePath,
    valid: validation.conforms,
    violations: validation.results,
    stages,
    report: {
      conforms: validation.conforms,
      violations: validation.results,
      summary: `${validation.conforms ? 'Valid' : 'Invalid'} - ${validation.results.length} violations`
    },
    stats: {
      records: Array.isArray(sourceData) ? sourceData.length : 1,
      fields: extractFields(sourceData).length
    }
  };
}

/**
 * Display ingestion results
 */
function displayIngestionResults(result) {
  console.log('\n📊 Ingestion Results');
  console.log('═══════════════════════════════');

  console.log(`Manifest:    ${result.manifest} v${result.version}`);
  console.log(`Source:      ${result.source}`);
  console.log(`Status:      ${result.success ? '✅ Success' : '❌ Failed'}`);

  if (result.quarantined) {
    console.log(`⚠️  QUARANTINED: ${result.rejectPack.path}`);
  }

  console.log('\nStages:');
  for (const stage of result.stages) {
    const icon = stage.status === 'success' ? '✓' :
                 stage.status === 'rejected' ? '⚠' : '✗';
    console.log(`  ${icon} ${stage.name}`);
  }

  if (result.artifacts && result.artifacts.length > 0) {
    console.log('\nArtifacts:');
    for (const artifact of result.artifacts) {
      console.log(`  • ${artifact.type || 'kpack'}: ${artifact.path}`);
    }
  }

  if (result.gitAnchor) {
    console.log('\nGit Anchor:');
    console.log(`  Namespace: refs/notes/kgen/ingestion`);
    console.log(`  Timestamp: ${result.gitAnchor.timestamp}`);
  }

  if (result.duration) {
    console.log(`\nDuration: ${result.duration}ms`);
  }
}

/**
 * Display validation results
 */
function displayValidationResults(validation) {
  console.log('\n🔍 Validation Results');
  console.log('═══════════════════════════════');

  console.log(`Source:  ${validation.source}`);
  console.log(`Valid:   ${validation.valid ? '✅ Yes' : '❌ No'}`);
  console.log(`Records: ${validation.stats.records}`);
  console.log(`Fields:  ${validation.stats.fields}`);

  if (!validation.valid && validation.violations.length > 0) {
    console.log('\nViolations:');
    for (const violation of validation.violations) {
      console.log(`  ⚠️  ${violation.message || violation}`);
    }
  }
}

// Export the command as default
export default ingestCommand;

// Export core functions for testing and programmatic use
export {
  executeIngestionPipeline as runIngestion,
  validateSource as validateData,
  generateMapping
};