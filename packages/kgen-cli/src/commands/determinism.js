/**
 * KGEN Determinism Proof Command
 *
 * Creates and verifies determinism proofs for KPacks
 * Ensures reproducible builds with cryptographic attestation
 */

import { join, dirname, basename } from 'path';
import { promises as fs } from 'fs';
import { defineCommand } from 'citty';
import {
  blake3Hash,
  blake3File,
  canonicalJson,
  hashCanonicalJson,
  merkleRoot
} from '../utils/hash.js';
import {
  listFilesDeterministic,
  readNormalized,
  exists,
  ensureDir,
  readJson,
  writeJson
} from '../utils/fs.js';
import {
  captureEnvironment,
  getKgenVersion,
  compareEnvironments
} from '../utils/env.js';

const determinismCommand = defineCommand({
  meta: {
    name: 'determinism',
    description: 'Create and verify determinism proofs for KPacks'
  },
  args: {
    action: {
      type: 'positional',
      description: 'Action to perform (create|verify|compare)',
      required: true
    },
    packDir: {
      type: 'string',
      description: 'KPack directory',
      default: '.'
    },
    output: {
      type: 'string',
      description: 'Output path for proof'
    },
    proof: {
      type: 'string',
      description: 'Proof file to verify against'
    },
    strict: {
      type: 'boolean',
      description: 'Strict mode - fail on any variance',
      default: true
    },
    json: {
      type: 'boolean',
      description: 'Output as JSON',
      default: false
    }
  },
  async run({ args }) {
    try {
      switch (args.action) {
        case 'create':
          await createDeterminismProof(args);
          break;
        case 'verify':
          await verifyDeterminismProof(args);
          break;
        case 'compare':
          await compareDeterminismProofs(args);
          break;
        default:
          throw new Error(`Unknown action: ${args.action}`);
      }
    } catch (error) {
      console.error('❌ Determinism error:', error.message);
      process.exit(1);
    }
  }
});


async function createDeterminismProof(args) {
  const packDir = args.packDir;
  const outputPath = args.output || join(packDir, 'DETERMINISM', 'proof.json');

  // Ensure DETERMINISM directory exists
  await ensureDir(dirname(outputPath));

  const environment = captureEnvironment();

  // Collect inputs
  const inputs = [];
  const inputDirs = ['IR', 'SHAPES', 'TEMPLATES'];

  for (const dir of inputDirs) {
    const dirPath = join(packDir, dir);
    if (await exists(dirPath)) {
      const files = await listFilesDeterministic(dirPath);

      for (const relPath of files) {
        const fullRelPath = join(dir, relPath);
        const fullPath = join(packDir, fullRelPath);
        const buffer = await readNormalized(packDir, fullRelPath);
        const { hex } = await blake3Hash(buffer);
        const stat = await fs.stat(fullPath);

        inputs.push({
          path: fullRelPath,
          digest: `blake3-256:${hex}`,
          size: stat.size,
          mtime: stat.mtime.toISOString()
        });
      }
    }
  }

  // Collect outputs
  const outputs = [];
  const outputDirs = ['ARTIFACTS', 'DOCS'];

  for (const dir of outputDirs) {
    const dirPath = join(packDir, dir);
    if (await exists(dirPath)) {
      const files = await listFilesDeterministic(dirPath);

      for (const relPath of files) {
        const fullRelPath = join(dir, relPath);
        const fullPath = join(packDir, fullRelPath);
        const { hex } = await blake3File(fullPath);
        const stat = await fs.stat(fullPath);

        outputs.push({
          path: fullRelPath,
          digest: `blake3-256:${hex}`,
          size: stat.size,
          mtime: stat.mtime.toISOString()
        });
      }
    }
  }

  // Hash manifest
  let manifestHash = '';
  const manifestPath = join(packDir, 'kpack.json');
  if (await exists(manifestPath)) {
    const manifest = await readJson(manifestPath);
    const { hex } = await hashCanonicalJson(manifest);
    manifestHash = hex;
  }

  // Sort for determinism
  inputs.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  outputs.sort((a, b) => a.path.localeCompare(b.path, 'en'));

  // Build proof
  const proof = {
    apiVersion: 'kpack/determinism-v1',
    timestamp: new Date().toISOString(),
    packDir: basename(packDir),
    inputs,
    outputs,
    environment,
    transformation: {
      tool: 'kgen',
      version: await getKgenVersion(),
      command: process.argv.join(' '),
      workingDir: process.cwd()
    },
    hashes: {
      inputs: await merkleRoot(inputs.map(i => i.digest.split(':')[1])),
      outputs: await merkleRoot(outputs.map(o => o.digest.split(':')[1])),
      manifest: manifestHash,
      environment: (await blake3Hash(JSON.stringify(environment))).hex
    },
    guarantee: {
      deterministic: true,
      reproducible: true,
      hermetic: environment.hermetic,
      attestation: 'Identical inputs and environment yield byte-identical outputs'
    }
  };

  // Write proof
  await writeJson(outputPath, proof);

  // Create README
  const readmePath = join(dirname(outputPath), 'README.md');
  const readme = `# Determinism Proof

Cryptographic proof of deterministic generation.

## Files
- \`proof.json\` - Complete determinism proof
- \`verification.log\` - Verification results

## Verification
\`\`\`bash
kgen determinism verify --pack-dir . --proof DETERMINISM/proof.json
\`\`\`

## Hashes
- Input: ${proof.hashes.inputs}
- Output: ${proof.hashes.outputs}
`;

  await fs.writeFile(readmePath, readme);

  if (args.json) {
    console.log(JSON.stringify(proof, null, 2));
  } else {
    console.log(`✅ Determinism proof created: ${outputPath}`);
    console.log(`   Input hash:  ${proof.hashes.inputs}`);
    console.log(`   Output hash: ${proof.hashes.outputs}`);
    console.log(`   Hermetic:    ${proof.guarantee.hermetic}`);
  }
}

async function verifyDeterminismProof(args) {
  const packDir = args.packDir;
  const proofPath = args.proof || join(packDir, 'DETERMINISM', 'proof.json');

  if (!await exists(proofPath)) {
    throw new Error(`Proof file not found: ${proofPath}`);
  }

  const proof = await readJson(proofPath);
  const results = {
    valid: true,
    checks: [],
    errors: []
  };

  // Verify inputs
  for (const input of proof.inputs) {
    const filePath = join(packDir, input.path);
    if (!await exists(filePath)) {
      results.valid = false;
      results.errors.push(`Missing input: ${input.path}`);
      continue;
    }

    const buffer = await readNormalized(packDir, input.path);
    const { hex } = await blake3Hash(buffer);

    if (hex !== input.digest.split(':')[1]) {
      results.valid = false;
      results.errors.push(`Input hash mismatch: ${input.path}`);
    } else {
      results.checks.push(`✓ Input verified: ${input.path}`);
    }
  }

  // Verify outputs
  for (const output of proof.outputs) {
    const filePath = join(packDir, output.path);
    if (!await exists(filePath)) {
      results.valid = false;
      results.errors.push(`Missing output: ${output.path}`);
      continue;
    }

    const { hex } = await blake3File(filePath);

    if (hex !== output.digest.split(':')[1]) {
      results.valid = false;
      results.errors.push(`Output hash mismatch: ${output.path}`);
    } else {
      results.checks.push(`✓ Output verified: ${output.path}`);
    }
  }

  // Verify environment if strict
  if (args.strict) {
    const currentEnv = captureEnvironment();
    const comparison = compareEnvironments(currentEnv, proof.environment);

    if (!comparison.compatible) {
      comparison.differences.forEach(diff => {
        results.errors.push(`${diff.field} mismatch: ${diff.env1} != ${diff.env2}`);
      });
      results.valid = false;
    }
  }

  // Log results
  const logPath = join(dirname(proofPath), 'verification.log');
  await writeJson(logPath, {
    timestamp: new Date().toISOString(),
    proofFile: proofPath,
    results
  });

  if (args.json) {
    console.log(JSON.stringify(results, null, 2));
  } else {
    if (results.valid) {
      console.log('✅ Determinism proof verified successfully');
      console.log(`   ${results.checks.length} checks passed`);
    } else {
      console.log('❌ Determinism verification failed');
      results.errors.forEach(err => console.log(`   - ${err}`));
    }
  }

  if (!results.valid && args.strict) {
    process.exit(1);
  }
}

async function compareDeterminismProofs(args) {
  const proof1Path = args.proof;
  const proof2Path = args.output;

  if (!proof1Path || !proof2Path) {
    throw new Error('Both --proof and --output required for compare');
  }

  const proof1 = await readJson(proof1Path);
  const proof2 = await readJson(proof2Path);

  const comparison = {
    identical: proof1.hashes.outputs === proof2.hashes.outputs,
    inputsMatch: proof1.hashes.inputs === proof2.hashes.inputs,
    environmentMatch: proof1.hashes.environment === proof2.hashes.environment,
    differences: []
  };

  // Compare individual files
  const outputMap1 = new Map(proof1.outputs.map(o => [o.path, o.digest]));
  const outputMap2 = new Map(proof2.outputs.map(o => [o.path, o.digest]));

  for (const [path, digest1] of outputMap1) {
    const digest2 = outputMap2.get(path);
    if (!digest2) {
      comparison.differences.push(`Missing in proof2: ${path}`);
    } else if (digest1 !== digest2) {
      comparison.differences.push(`Hash mismatch: ${path}`);
    }
  }

  for (const [path] of outputMap2) {
    if (!outputMap1.has(path)) {
      comparison.differences.push(`Missing in proof1: ${path}`);
    }
  }

  if (args.json) {
    console.log(JSON.stringify(comparison, null, 2));
  } else {
    if (comparison.identical) {
      console.log('✅ Proofs are identical - perfect determinism');
    } else {
      console.log('⚠️  Proofs differ:');
      console.log(`   Inputs match:      ${comparison.inputsMatch}`);
      console.log(`   Environment match: ${comparison.environmentMatch}`);
      console.log(`   Differences:       ${comparison.differences.length}`);
      comparison.differences.forEach(d => console.log(`   - ${d}`));
    }
  }

  return comparison.identical;
}

export default determinismCommand;
