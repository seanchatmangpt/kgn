/**
 * Artifact Drift Command
 * 
 * Detect drift between expected and actual artifacts
 */

import { defineCommand } from 'citty';
import { readFileSync, existsSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';
import crypto from 'crypto';

import { success, error, output } from '../../utils/output.js';
import { loadKgenConfig, hashContent } from '../../utils/config.js';

export default defineCommand({
  meta: {
    name: 'drift',
    description: 'Detect drift between expected and actual artifacts'
  },
  args: {
    directory: {
      type: 'positional',
      description: 'Directory to check for drift',
      required: true
    },
    baseline: {
      type: 'string',
      description: 'Path to baseline state file',
      alias: 'b'
    },
    'save-baseline': {
      type: 'string',
      description: 'Save current state as baseline to this file',
      alias: 's'
    },
    threshold: {
      type: 'number',
      description: 'Drift threshold (0-1, default: 0.95)',
      default: 0.95,
      alias: 't'
    },
    format: {
      type: 'string',
      description: 'Output format (json)',
      default: 'json',
      alias: 'f'
    }
  },
  async run({ args }) {
    try {
      const startTime = performance.now();
      
      // Load configuration
      const config = await loadKgenConfig(args.config);
      
      if (!existsSync(args.directory)) {
        throw new Error(`Directory not found: ${args.directory}`);
      }

      // Find all artifacts in directory
      const artifacts = findArtifacts(args.directory);
      
      // Load baseline if provided
      let baseline = null;
      const baselinePath = args.baseline || join(config.directories.state, 'baseline.json');
      
      if (existsSync(baselinePath)) {
        const baselineContent = readFileSync(baselinePath, 'utf8');
        baseline = JSON.parse(baselineContent);
      }

      // Calculate current state
      const currentState = {};
      const driftDetails = [];

      for (const artifact of artifacts) {
        try {
          const content = readFileSync(artifact, 'utf8');
          const hash = hashContent(content);
          const size = content.length;

          currentState[artifact] = { hash, size };

          // Check against baseline
          if (baseline && baseline[artifact]) {
            const baselineHash = baseline[artifact].hash;
            const hashMatches = hash === baselineHash;

            if (!hashMatches) {
              driftDetails.push({
                file: artifact,
                expected: baselineHash,
                actual: hash,
                status: 'DRIFT_DETECTED'
              });
            }
          } else if (baseline) {
            driftDetails.push({
              file: artifact,
              expected: null,
              actual: hash,
              status: 'NEW_FILE'
            });
          }
        } catch (fileError) {
          driftDetails.push({
            file: artifact,
            status: 'READ_ERROR',
            error: fileError.message
          });
        }
      }

      // Save baseline if requested
      if (args['save-baseline']) {
        const { writeFileSync } = await import('fs');
        const { dirname } = await import('path');
        const baselineDir = dirname(args['save-baseline']);

        // Create directory if it doesn't exist
        if (!existsSync(baselineDir)) {
          const { mkdirSync } = await import('fs');
          mkdirSync(baselineDir, { recursive: true });
        }

        writeFileSync(args['save-baseline'], JSON.stringify(currentState, null, 2));
      }
      
      // Check for deleted files
      if (baseline) {
        for (const baselineFile of Object.keys(baseline)) {
          if (!currentState[baselineFile]) {
            driftDetails.push({
              file: baselineFile,
              status: 'DELETED'
            });
          }
        }
      }
      
      const driftDetected = driftDetails.length > 0;
      const duration = performance.now() - startTime;
      
      // Calculate drift score
      const totalFiles = Math.max(artifacts.length, baseline ? Object.keys(baseline).length : 0);
      const driftedFiles = driftDetails.length;
      const driftScore = totalFiles > 0 ? 1 - (driftedFiles / totalFiles) : 1;
      
      const result = success('artifact:drift', {
        directory: args.directory,
        driftDetected,
        driftScore,
        threshold: args.threshold,
        summary: {
          totalFiles: artifacts.length,
          driftedFiles,
          newFiles: driftDetails.filter(d => d.status === 'NEW_FILE').length,
          deletedFiles: driftDetails.filter(d => d.status === 'DELETED').length,
          errors: driftDetails.filter(d => d.status === 'READ_ERROR').length
        },
        details: driftDetails,
        metrics: {
          durationMs: Math.round(duration)
        },
        ...(args['save-baseline'] ? { baselineSaved: args['save-baseline'] } : {})
      });
      
      output(result, args.format);
      
      // Set exit code based on drift detection and configuration
      if (driftDetected && config.drift?.onDrift === 'fail') {
        process.exitCode = config.drift?.exitCode || 3;
      } else {
        process.exitCode = 0;
      }
      
      return result;
      
    } catch (err) {
      const result = error('artifact:drift', 'DRIFT_CHECK_FAILED', err.message, {
        directory: args.directory
      });
      
      output(result, args.format);
      process.exitCode = 1;
      return result;
    }
  }
});

/**
 * Find artifact files in directory
 */
function findArtifacts(directory) {
  const artifacts = [];
  const artifactExtensions = ['.js', '.ts', '.py', '.java', '.go', '.rs', '.cpp', '.txt', '.md'];
  
  function scanDirectory(dir) {
    try {
      const entries = readdirSync(dir);
      
      for (const entry of entries) {
        const fullPath = join(dir, entry);
        const stat = statSync(fullPath);
        
        if (stat.isFile()) {
          const ext = extname(entry).toLowerCase();
          if (artifactExtensions.includes(ext) && !entry.endsWith('.attest.json')) {
            artifacts.push(fullPath);
          }
        } else if (stat.isDirectory() && !entry.startsWith('.') && entry !== 'node_modules') {
          scanDirectory(fullPath);
        }
      }
    } catch (scanError) {
      // Ignore directory scan errors
    }
  }
  
  scanDirectory(directory);
  return artifacts;
}