/**
 * Artifact Explain Command
 * 
 * Explain artifact generation with provenance data
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync, statSync } from 'fs';
import { resolve } from 'path';

import { success, error, output } from '../../utils/output.js';
import { hashContent } from '../../utils/config.js';

export default defineCommand({
  meta: {
    name: 'explain',
    description: 'Explain provenance and generation details of an artifact'
  },
  args: {
    artifact: {
      type: 'positional',
      description: 'Path to artifact file',
      required: true
    },
    format: {
      type: 'string',
      description: 'Output format (json)',
      default: 'json',
      alias: 'f'
    },
    verbose: {
      type: 'boolean',
      description: 'Include detailed provenance information',
      alias: 'v'
    }
  },
  async run({ args }) {
    try {
      const artifactPath = resolve(args.artifact);
      
      if (!existsSync(artifactPath)) {
        throw new Error(`Artifact not found: ${artifactPath}`);
      }
      
      // Read artifact content and metadata
      const content = readFileSync(artifactPath, 'utf8');
      const stats = statSync(artifactPath);
      const currentHash = hashContent(content);
      
      // Look for attestation file
      const attestationPath = artifactPath + '.attest.json';
      let attestation = null;
      let hasAttestation = false;
      
      if (existsSync(attestationPath)) {
        hasAttestation = true;
        try {
          const attestationContent = readFileSync(attestationPath, 'utf8');
          attestation = JSON.parse(attestationContent);
        } catch (parseError) {
          // Attestation exists but is malformed
          attestation = { error: 'Malformed attestation file' };
        }
      }
      
      // Verify artifact integrity if attestation exists
      let verification = null;
      if (attestation && attestation.artifact && attestation.artifact.hash) {
        const expectedHash = attestation.artifact.hash;
        const verified = currentHash === expectedHash;
        
        verification = {
          verified,
          expectedHash,
          actualHash: currentHash,
          status: verified ? 'VERIFIED' : 'HASH_MISMATCH'
        };
      }
      
      // Extract provenance information
      let provenance = null;
      if (attestation && attestation.generation) {
        provenance = {
          tool: attestation.generation.tool,
          version: attestation.generation.version,
          timestamp: attestation.generation.timestamp,
          template: attestation.generation.template,
          sourceGraph: attestation.generation.graph,
          sourceGraphHash: attestation.generation.graphHash
        };
      }
      
      const result = success('artifact:explain', {
        artifact: {
          path: artifactPath,
          size: stats.size,
          modified: stats.mtime.toISOString(),
          hash: currentHash
        },
        hasAttestation,
        verification,
        provenance,
        attestation: args.verbose ? attestation : null
      });
      
      output(result, args.format);
      process.exitCode = 0;
      return result;
      
    } catch (err) {
      const result = error('artifact:explain', 'EXPLAIN_FAILED', err.message, {
        artifact: args.artifact
      });
      
      output(result, args.format);
      process.exitCode = 1;
      return result;
    }
  }
});