/**
 * Git Anchoring for KPack Receipts and Attestations
 *
 * Anchors receipts and attestations in Git for immutable audit trail
 * Uses git-notes for metadata attachment without changing history
 */

import { join, dirname } from 'path';
import { promises as fs } from 'fs';
import { defineCommand } from 'citty';
import { blake3Hash, hashCanonicalJson } from '../utils/hash.js';
import { exists, ensureDir, readJson, writeJson } from '../utils/fs.js';
import {
  ensureRepo,
  addNote,
  getNote,
  listNotes,
  createTag,
  getRemoteUrl
} from '../utils/git.js';

const gitAnchorCommand = defineCommand({
  meta: {
    name: 'git-anchor',
    description: 'Anchor KPack receipts and attestations in Git'
  },
  args: {
    action: {
      type: 'positional',
      description: 'Action to perform (anchor|verify|list)',
      required: true
    },
    file: {
      type: 'string',
      description: 'File to anchor or verify'
    },
    type: {
      type: 'string',
      description: 'Type of file (receipt|attestation)',
      default: 'receipt'
    },
    namespace: {
      type: 'string',
      description: 'Git notes namespace',
      default: 'refs/notes/kpack/receipts'
    },
    commit: {
      type: 'string',
      description: 'Commit to anchor to (defaults to HEAD)',
      default: 'HEAD'
    },
    message: {
      type: 'string',
      description: 'Anchor message'
    },
    tag: {
      type: 'string',
      description: 'Create tag with this name'
    },
    signingKey: {
      type: 'string',
      description: 'GPG key for signing'
    },
    json: {
      type: 'boolean',
      description: 'Output as JSON',
      default: false
    },
    limit: {
      type: 'number',
      description: 'Limit number of results',
      default: 10
    },
    output: {
      type: 'string',
      description: 'Output file for export'
    },
    cwd: {
      type: 'string',
      description: 'Working directory',
      default: process.cwd()
    }
  },
  async run({ args }) {
    try {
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
  const { file, type, namespace, commit, message, tag, signingKey, json, cwd } = args;

  if (!file) {
    throw new Error('File to anchor is required');
  }

  if (!await exists(file)) {
    throw new Error(`File not found: ${file}`);
  }

  // Read file content
  const content = await readJson(file);

  // Calculate hash
  const hash = await hashCanonicalJson(content);

  // Create anchor data
  const anchorData = {
    apiVersion: 'kpack/anchor-v1',
    timestamp: new Date().toISOString(),
    type,
    file,
    hash: `blake3-256:${hash.hex}`,
    message: message || `Anchored ${type} from ${file}`,
    content
  };

  // Add git note
  await addNote({
    namespace,
    commit,
    content: anchorData,
    cwd
  });

  // Create tag if requested
  if (tag) {
    await createTag({
      name: tag,
      message: `KPack ${type} anchor: ${anchorData.message}`,
      commit,
      signingKey,
      cwd
    });
  }

  // Output results
  if (json) {
    console.log(JSON.stringify({
      success: true,
      commit,
      namespace,
      hash: anchorData.hash,
      tag: tag || null,
      timestamp: anchorData.timestamp
    }, null, 2));
  } else {
    console.log(`✅ ${type} successfully anchored`);
    console.log(`   Commit:    ${commit}`);
    console.log(`   Namespace: ${namespace}`);
    console.log(`   Hash:      ${anchorData.hash}`);
    if (tag) {
      console.log(`   Tag:       ${tag}`);
    }
  }
}

async function verifyAnchor(args) {
  const { file, namespace, commit, json, cwd } = args;

  if (!file) {
    throw new Error('File to verify is required');
  }

  if (!await exists(file)) {
    throw new Error(`File not found: ${file}`);
  }

  // Read current file content
  const content = await readJson(file);
  const currentHash = await hashCanonicalJson(content);

  // Get anchor from git note
  const anchor = await getNote({ namespace, commit, cwd });

  if (!anchor) {
    const result = {
      valid: false,
      error: `No anchor found at commit ${commit} in namespace ${namespace}`
    };

    if (json) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(`❌ ${result.error}`);
    }
    return;
  }

  // Compare hashes
  const anchorHash = anchor.hash?.replace('blake3-256:', '');
  const matches = currentHash.hex === anchorHash;

  const result = {
    valid: true,
    matches,
    commit,
    namespace,
    anchorHash: anchor.hash,
    currentHash: `blake3-256:${currentHash.hex}`,
    timestamp: anchor.timestamp
  };

  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    if (matches) {
      console.log(`✅ Anchor verified - file matches`);
    } else {
      console.log(`❌ Anchor mismatch - file has been modified`);
    }
    console.log(`   Anchor hash:  ${anchor.hash}`);
    console.log(`   Current hash: blake3-256:${currentHash.hex}`);
    console.log(`   Timestamp:    ${anchor.timestamp}`);
  }
}

async function listAnchors(args) {
  const { namespace, limit, json, cwd } = args;

  // List all notes in namespace
  const notes = await listNotes({ namespace, cwd });

  if (!notes || notes.length === 0) {
    if (json) {
      console.log(JSON.stringify({ anchors: [] }, null, 2));
    } else {
      console.log('No anchors found');
    }
    return;
  }

  // Limit results
  const limited = notes.slice(0, limit);

  // Get content for each note
  const anchors = [];
  for (const note of limited) {
    const content = await getNote({ namespace, commit: note.commit, cwd });
    if (content) {
      anchors.push({
        commit: note.commit,
        content
      });
    }
  }

  if (json) {
    console.log(JSON.stringify({ anchors }, null, 2));
  } else {
    console.log(`Found ${anchors.length} anchors:\n`);
    anchors.forEach(anchor => {
      console.log(`Commit: ${anchor.commit}`);
      console.log(`  Type:      ${anchor.content.type}`);
      console.log(`  Hash:      ${anchor.content.hash}`);
      console.log(`  Timestamp: ${anchor.content.timestamp}`);
      console.log(`  Message:   ${anchor.content.message}`);
      console.log();
    });
  }
}

export default gitAnchorCommand;