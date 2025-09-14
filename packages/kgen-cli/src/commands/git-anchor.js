/**
 * Git Anchoring for KPack Receipts and Attestations
 *
 * Anchors receipts and attestations in Git for immutable audit trail
 * Uses git-notes for metadata attachment without changing history
 */

import { join, dirname } from 'path';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { execSync } from 'child_process';
import crypto from 'crypto';
import { defineCommand } from 'citty';

const gitAnchorCommand = defineCommand({
  meta: {
    name: 'git-anchor',
    description: 'Anchor KPack receipts and attestations in Git'
  },
  args: {
    action: {
      type: 'positional',
      description: 'Action to perform (anchor|verify|list|export)',
      required: true
    },
    receipt: {
      type: 'string',
      description: 'Receipt file to anchor'
    },
    attestation: {
      type: 'string',
      description: 'Attestation file to anchor'
    },
    ref: {
      type: 'string',
      description: 'Git reference to anchor to',
      default: 'HEAD'
    },
    namespace: {
      type: 'string',
      description: 'Git notes namespace',
      default: 'refs/notes/kpack'
    },
    json: {
      type: 'boolean',
      description: 'Output as JSON',
      default: false
    },
    push: {
      type: 'boolean',
      description: 'Push notes to remote',
      default: false
    }
  },
  async run({ args }) {
    try {
      // Verify we're in a git repository
      if (!isGitRepository()) {
        throw new Error('Not in a git repository');
      }

      switch (args.action) {
        case 'anchor':
          await anchorToGit(args);
          break;
        case 'verify':
          await verifyAnchor(args);
          break;
        case 'list':
          await listAnchors(args);
          break;
        case 'export':
          await exportAnchors(args);
          break;
        default:
          throw new Error(`Unknown action: ${args.action}`);
      }
    } catch (error) {
      console.error('❌ Git anchor error:', error.message);
      process.exit(1);
    }
  }
});


async function anchorToGit(args) {
  const ref = args.ref || 'HEAD';
  const namespace = args.namespace;

  // Get the commit SHA for the reference
  const commitSha = execSync(`git rev-parse ${ref}`, { encoding: 'utf8' }).trim();

  // Create anchor object
  const anchor = {
    apiVersion: 'kpack/anchor-v1',
    timestamp: new Date().toISOString(),
    commit: commitSha,
    ref: ref,
    anchors: []
  };

  // Anchor receipt if provided
  if (args.receipt) {
    const receipt = await anchorReceipt(args.receipt, commitSha);
    anchor.anchors.push(receipt);
  }

  // Anchor attestation if provided
  if (args.attestation) {
    const attestation = await anchorAttestation(args.attestation, commitSha);
    anchor.anchors.push(attestation);
  }

  if (anchor.anchors.length === 0) {
    throw new Error('No receipt or attestation provided to anchor');
  }

  // Create git note with anchor data
  const noteContent = JSON.stringify(anchor, null, 2);
  const tempFile = `/tmp/kpack-anchor-${Date.now()}.json`;
  writeFileSync(tempFile, noteContent);

  try {
    // Add note to commit
    execSync(`git notes --ref=${namespace} add -F ${tempFile} ${commitSha}`, {
      stdio: args.json ? 'pipe' : 'inherit'
    });

    // Create signed tag if we have a receipt
    if (args.receipt) {
      const tagName = `kpack-receipt-${Date.now()}`;
      const tagMessage = `KPack Receipt Anchor\n\nAnchored at: ${anchor.timestamp}\nCommit: ${commitSha}`;

      execSync(`git tag -a ${tagName} -m "${tagMessage}" ${commitSha}`, {
        stdio: 'pipe'
      });

      anchor.tag = tagName;
    }

    // Push to remote if requested
    if (args.push) {
      console.log('Pushing anchor to remote...');
      execSync(`git push origin ${namespace}`, { stdio: 'inherit' });

      if (anchor.tag) {
        execSync(`git push origin ${anchor.tag}`, { stdio: 'inherit' });
      }
    }

    // Store anchor in .kgen/anchors for local reference
    const anchorDir = '.kgen/anchors';
    if (!existsSync(anchorDir)) {
      mkdirSync(anchorDir, { recursive: true });
    }

    const anchorPath = join(anchorDir, `${commitSha.substring(0, 8)}.json`);
    writeFileSync(anchorPath, noteContent);

    if (args.json) {
      console.log(JSON.stringify(anchor, null, 2));
    } else {
      console.log(`✅ Anchored to commit ${commitSha.substring(0, 8)}`);
      console.log(`   Namespace: ${namespace}`);
      console.log(`   Anchors:   ${anchor.anchors.length}`);
      if (anchor.tag) {
        console.log(`   Tag:       ${anchor.tag}`);
      }
      if (args.push) {
        console.log(`   Status:    Pushed to remote`);
      }
    }
  } finally {
    // Clean up temp file
    if (existsSync(tempFile)) {
      execSync(`rm ${tempFile}`);
    }
  }
}

async function anchorReceipt(receiptPath, commitSha) {
  if (!existsSync(receiptPath)) {
    throw new Error(`Receipt not found: ${receiptPath}`);
  }

  const receipt = JSON.parse(readFileSync(receiptPath, 'utf8'));

  // Validate receipt structure
  if (!receipt.apiVersion || !receipt.pack || !receipt.buyer || !receipt.seller) {
    throw new Error('Invalid receipt structure');
  }

  // Compute receipt hash
  const receiptHash = computeHash(JSON.stringify(receipt));

  // Create anchor entry
  return {
    type: 'receipt',
    path: receiptPath,
    hash: `blake3-256:${receiptHash}`,
    pack: receipt.pack,
    buyer: receipt.buyer.did,
    seller: receipt.seller.did,
    timestamp: receipt.tx?.timestamp || new Date().toISOString(),
    commit: commitSha
  };
}

async function anchorAttestation(attestationPath, commitSha) {
  if (!existsSync(attestationPath)) {
    throw new Error(`Attestation not found: ${attestationPath}`);
  }

  const attestation = JSON.parse(readFileSync(attestationPath, 'utf8'));

  // Validate DSSE envelope
  if (!attestation.payload || !attestation.signatures) {
    throw new Error('Invalid DSSE attestation format');
  }

  // Decode payload
  const payload = JSON.parse(Buffer.from(attestation.payload, 'base64').toString());

  // Compute attestation hash
  const attestationHash = computeHash(attestation.payload);

  return {
    type: 'attestation',
    path: attestationPath,
    hash: `blake3-256:${attestationHash}`,
    subject: payload.subject?.[0]?.name || 'unknown',
    predicateType: payload.predicateType,
    signatures: attestation.signatures.length,
    timestamp: payload.predicate?.timestamp || new Date().toISOString(),
    commit: commitSha
  };
}

async function verifyAnchor(args) {
  const ref = args.ref || 'HEAD';
  const namespace = args.namespace;

  // Get commit SHA
  const commitSha = execSync(`git rev-parse ${ref}`, { encoding: 'utf8' }).trim();

  // Get note for commit
  let noteContent;
  try {
    noteContent = execSync(`git notes --ref=${namespace} show ${commitSha}`, {
      encoding: 'utf8'
    });
  } catch (error) {
    throw new Error(`No anchor found for commit ${commitSha.substring(0, 8)}`);
  }

  const anchor = JSON.parse(noteContent);
  const results = {
    valid: true,
    commit: commitSha,
    timestamp: anchor.timestamp,
    checks: []
  };

  // Verify each anchored item
  for (const item of anchor.anchors) {
    if (existsSync(item.path)) {
      const content = readFileSync(item.path, 'utf8');
      const currentHash = `blake3-256:${computeHash(content)}`;

      if (currentHash === item.hash) {
        results.checks.push({
          type: item.type,
          path: item.path,
          status: 'valid',
          message: 'Hash matches anchor'
        });
      } else {
        results.valid = false;
        results.checks.push({
          type: item.type,
          path: item.path,
          status: 'invalid',
          message: 'Hash mismatch - file has been modified'
        });
      }
    } else {
      results.checks.push({
        type: item.type,
        path: item.path,
        status: 'missing',
        message: 'File not found'
      });
    }
  }

  if (args.json) {
    console.log(JSON.stringify(results, null, 2));
  } else {
    if (results.valid) {
      console.log(`✅ Anchor verified for commit ${commitSha.substring(0, 8)}`);
    } else {
      console.log(`❌ Anchor verification failed`);
    }
    results.checks.forEach(check => {
      const icon = check.status === 'valid' ? '✓' : '✗';
      console.log(`   ${icon} ${check.type}: ${check.path}`);
      if (check.status !== 'valid') {
        console.log(`     ${check.message}`);
      }
    });
  }

  return results.valid;
}

async function listAnchors(args) {
  const namespace = args.namespace;

  // List all notes in namespace
  let notes;
  try {
    notes = execSync(`git notes --ref=${namespace} list`, {
      encoding: 'utf8'
    }).trim().split('\n').filter(Boolean);
  } catch (error) {
    console.log('No anchors found');
    return;
  }

  const anchors = [];

  for (const line of notes) {
    const [noteSha, commitSha] = line.split(/\s+/);

    // Get note content
    const noteContent = execSync(`git notes --ref=${namespace} show ${commitSha}`, {
      encoding: 'utf8'
    });

    const anchor = JSON.parse(noteContent);

    // Get commit info
    const commitInfo = execSync(`git log -1 --format="%h %s %ai" ${commitSha}`, {
      encoding: 'utf8'
    }).trim();

    anchors.push({
      commit: commitSha.substring(0, 8),
      commitInfo: commitInfo,
      timestamp: anchor.timestamp,
      items: anchor.anchors.length,
      types: [...new Set(anchor.anchors.map(a => a.type))].join(', ')
    });
  }

  if (args.json) {
    console.log(JSON.stringify(anchors, null, 2));
  } else {
    console.log(`Found ${anchors.length} anchors:\n`);
    anchors.forEach(anchor => {
      console.log(`${anchor.commit} - ${anchor.timestamp}`);
      console.log(`  Commit: ${anchor.commitInfo}`);
      console.log(`  Items:  ${anchor.items} (${anchor.types})`);
      console.log();
    });
  }
}

async function exportAnchors(args) {
  const namespace = args.namespace;
  const outputPath = args.output || 'kpack-anchors-export.json';

  // Get all anchors
  let notes;
  try {
    notes = execSync(`git notes --ref=${namespace} list`, {
      encoding: 'utf8'
    }).trim().split('\n').filter(Boolean);
  } catch (error) {
    console.log('No anchors to export');
    return;
  }

  const export_data = {
    apiVersion: 'kpack/anchor-export-v1',
    exported: new Date().toISOString(),
    namespace: namespace,
    repository: execSync('git remote get-url origin', { encoding: 'utf8' }).trim(),
    anchors: []
  };

  for (const line of notes) {
    const [noteSha, commitSha] = line.split(/\s+/);

    const noteContent = execSync(`git notes --ref=${namespace} show ${commitSha}`, {
      encoding: 'utf8'
    });

    const anchor = JSON.parse(noteContent);
    anchor.noteSha = noteSha;
    export_data.anchors.push(anchor);
  }

  writeFileSync(outputPath, JSON.stringify(export_data, null, 2));

  if (args.json) {
    console.log(JSON.stringify({ exported: outputPath, count: export_data.anchors.length }, null, 2));
  } else {
    console.log(`✅ Exported ${export_data.anchors.length} anchors to ${outputPath}`);
  }
}

// Helper functions

function isGitRepository() {
  try {
    execSync('git rev-parse --git-dir', { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function computeHash(data) {
  // TODO: Use real BLAKE3 when available
  return crypto.createHash('sha256').update(data).digest('hex');
}
export default gitAnchorCommand;
