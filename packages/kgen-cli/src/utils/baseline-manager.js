/**
 * Baseline State Management Utilities
 * Create, update, and manage artifact baselines for drift detection
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, join, relative } from 'path';
import { hashContent, getDeterministicTimestamp } from './config.js';

/**
 * Create a baseline from current artifacts
 */
export function createBaseline(artifactDirectory, options = {}) {
  const {
    outputPath = join(artifactDirectory, '.kgen', 'state', 'baseline.json'),
    includeMetadata = true,
    hashAlgorithm = 'sha256',
    excludePatterns = ['.git', 'node_modules', '.kgen'],
    includePatterns = ['**/*.js', '**/*.ts', '**/*.py', '**/*.java', '**/*.go', '**/*.rs', '**/*.cpp', '**/*.txt', '**/*.md', '**/*.json', '**/*.yaml', '**/*.yml']
  } = options;

  const artifacts = findArtifacts(artifactDirectory, { includePatterns, excludePatterns });
  const baseline = {
    version: '1.0',
    created: getDeterministicTimestamp(),
    directory: artifactDirectory,
    hashAlgorithm,
    artifacts: {},
    statistics: {
      totalFiles: artifacts.length,
      totalSize: 0
    }
  };

  if (includeMetadata) {
    baseline.metadata = {
      tool: 'kgen-cli',
      version: '1.0.0',
      environment: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch
      }
    };
  }

  for (const artifactPath of artifacts) {
    try {
      const content = readFileSync(artifactPath, 'utf8');
      const hash = hashContent(content, hashAlgorithm);
      const size = content.length;
      const relativePath = relative(artifactDirectory, artifactPath);

      baseline.artifacts[relativePath] = {
        hash,
        size,
        lastModified: getDeterministicTimestamp()
      };

      baseline.statistics.totalSize += size;
    } catch (error) {
      baseline.artifacts[relative(artifactDirectory, artifactPath)] = {
        error: error.message,
        status: 'READ_ERROR'
      };
    }
  }

  // Ensure output directory exists
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, JSON.stringify(baseline, null, 2));

  return {
    baselinePath: outputPath,
    baseline,
    summary: {
      totalFiles: baseline.statistics.totalFiles,
      totalSize: baseline.statistics.totalSize,
      successfulFiles: Object.values(baseline.artifacts).filter(a => !a.error).length,
      errorFiles: Object.values(baseline.artifacts).filter(a => a.error).length
    }
  };
}

/**
 * Update an existing baseline with new artifacts
 */
export function updateBaseline(baselinePath, artifactDirectory, options = {}) {
  const {
    strategy = 'merge', // 'merge', 'replace', 'selective'
    preserveHistory = true,
    excludePatterns = ['.git', 'node_modules', '.kgen'],
    includePatterns = ['**/*.js', '**/*.ts', '**/*.py', '**/*.java', '**/*.go', '**/*.rs', '**/*.cpp', '**/*.txt', '**/*.md', '**/*.json', '**/*.yaml', '**/*.yml']
  } = options;

  if (!existsSync(baselinePath)) {
    throw new Error(`Baseline file not found: ${baselinePath}`);
  }

  const existingBaseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  const artifacts = findArtifacts(artifactDirectory, { includePatterns, excludePatterns });

  // Create backup if preserving history
  if (preserveHistory) {
    const backupPath = `${baselinePath}.backup.${Date.now()}`;
    writeFileSync(backupPath, JSON.stringify(existingBaseline, null, 2));
  }

  let updatedBaseline;

  switch (strategy) {
    case 'replace':
      // Completely replace the baseline
      return createBaseline(artifactDirectory, { outputPath: baselinePath, ...options });

    case 'selective':
      // Only update artifacts that have changed
      updatedBaseline = { ...existingBaseline };
      updatedBaseline.updated = getDeterministicTimestamp();
      break;

    case 'merge':
    default:
      // Merge new artifacts with existing ones
      updatedBaseline = {
        ...existingBaseline,
        updated: getDeterministicTimestamp(),
        artifacts: { ...existingBaseline.artifacts }
      };
      break;
  }

  const changes = {
    added: [],
    modified: [],
    unchanged: []
  };

  // Process current artifacts
  for (const artifactPath of artifacts) {
    try {
      const content = readFileSync(artifactPath, 'utf8');
      const hash = hashContent(content, updatedBaseline.hashAlgorithm || 'sha256');
      const size = content.length;
      const relativePath = relative(artifactDirectory, artifactPath);

      const newArtifact = {
        hash,
        size,
        lastModified: getDeterministicTimestamp()
      };

      const existingArtifact = updatedBaseline.artifacts[relativePath];

      if (!existingArtifact) {
        changes.added.push(relativePath);
      } else if (existingArtifact.hash !== hash) {
        changes.modified.push(relativePath);
      } else {
        changes.unchanged.push(relativePath);
      }

      updatedBaseline.artifacts[relativePath] = newArtifact;
    } catch (error) {
      updatedBaseline.artifacts[relative(artifactDirectory, artifactPath)] = {
        error: error.message,
        status: 'READ_ERROR'
      };
    }
  }

  // For selective strategy, only keep changed artifacts
  if (strategy === 'selective') {
    const selectiveArtifacts = {};
    for (const path of [...changes.added, ...changes.modified]) {
      selectiveArtifacts[path] = updatedBaseline.artifacts[path];
    }
    updatedBaseline.artifacts = selectiveArtifacts;
  }

  // Update statistics
  const artifactEntries = Object.values(updatedBaseline.artifacts);
  updatedBaseline.statistics = {
    totalFiles: artifactEntries.length,
    totalSize: artifactEntries.filter(a => !a.error).reduce((sum, a) => sum + (a.size || 0), 0),
    lastUpdate: getDeterministicTimestamp(),
    changes: {
      added: changes.added.length,
      modified: changes.modified.length,
      unchanged: changes.unchanged.length
    }
  };

  writeFileSync(baselinePath, JSON.stringify(updatedBaseline, null, 2));

  return {
    baselinePath,
    baseline: updatedBaseline,
    changes,
    summary: {
      strategy,
      totalFiles: updatedBaseline.statistics.totalFiles,
      addedFiles: changes.added.length,
      modifiedFiles: changes.modified.length,
      unchangedFiles: changes.unchanged.length
    }
  };
}

/**
 * Compare two baselines
 */
export function compareBaselines(baseline1Path, baseline2Path) {
  const baseline1 = JSON.parse(readFileSync(baseline1Path, 'utf8'));
  const baseline2 = JSON.parse(readFileSync(baseline2Path, 'utf8'));

  const comparison = {
    baseline1: {
      path: baseline1Path,
      created: baseline1.created,
      totalFiles: baseline1.statistics?.totalFiles || Object.keys(baseline1.artifacts).length
    },
    baseline2: {
      path: baseline2Path,
      created: baseline2.created,
      totalFiles: baseline2.statistics?.totalFiles || Object.keys(baseline2.artifacts).length
    },
    differences: {
      added: [],
      removed: [],
      modified: [],
      unchanged: []
    }
  };

  const allPaths = new Set([
    ...Object.keys(baseline1.artifacts),
    ...Object.keys(baseline2.artifacts)
  ]);

  for (const path of allPaths) {
    const artifact1 = baseline1.artifacts[path];
    const artifact2 = baseline2.artifacts[path];

    if (!artifact1 && artifact2) {
      comparison.differences.added.push({ path, artifact: artifact2 });
    } else if (artifact1 && !artifact2) {
      comparison.differences.removed.push({ path, artifact: artifact1 });
    } else if (artifact1.hash !== artifact2.hash) {
      comparison.differences.modified.push({
        path,
        baseline1: artifact1,
        baseline2: artifact2
      });
    } else {
      comparison.differences.unchanged.push({ path, artifact: artifact1 });
    }
  }

  comparison.summary = {
    totalDifferences: comparison.differences.added.length + 
                     comparison.differences.removed.length + 
                     comparison.differences.modified.length,
    addedFiles: comparison.differences.added.length,
    removedFiles: comparison.differences.removed.length,
    modifiedFiles: comparison.differences.modified.length,
    unchangedFiles: comparison.differences.unchanged.length
  };

  return comparison;
}

/**
 * Validate baseline integrity
 */
export function validateBaseline(baselinePath) {
  if (!existsSync(baselinePath)) {
    return {
      valid: false,
      errors: [`Baseline file not found: ${baselinePath}`]
    };
  }

  const errors = [];
  let baseline;

  try {
    baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  } catch (error) {
    return {
      valid: false,
      errors: [`Invalid JSON in baseline file: ${error.message}`]
    };
  }

  // Check required fields
  if (!baseline.version) {
    errors.push('Missing version field');
  }

  if (!baseline.artifacts || typeof baseline.artifacts !== 'object') {
    errors.push('Missing or invalid artifacts field');
  }

  if (!baseline.created) {
    errors.push('Missing created timestamp');
  }

  // Validate artifacts structure
  if (baseline.artifacts) {
    for (const [path, artifact] of Object.entries(baseline.artifacts)) {
      if (!artifact.hash && !artifact.error) {
        errors.push(`Artifact ${path} missing hash`);
      }

      if (!artifact.size && artifact.size !== 0 && !artifact.error) {
        errors.push(`Artifact ${path} missing size`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    baseline: errors.length === 0 ? baseline : null
  };
}

/**
 * Get baseline statistics
 */
export function getBaselineStats(baselinePath) {
  const validation = validateBaseline(baselinePath);
  if (!validation.valid) {
    throw new Error(`Invalid baseline: ${validation.errors.join(', ')}`);
  }

  const baseline = validation.baseline;
  const artifacts = Object.values(baseline.artifacts);

  const stats = {
    version: baseline.version,
    created: baseline.created,
    updated: baseline.updated,
    totalFiles: artifacts.length,
    successfulFiles: artifacts.filter(a => !a.error).length,
    errorFiles: artifacts.filter(a => a.error).length,
    totalSize: artifacts.filter(a => !a.error).reduce((sum, a) => sum + (a.size || 0), 0),
    hashAlgorithm: baseline.hashAlgorithm || 'sha256',
    averageFileSize: 0
  };

  if (stats.successfulFiles > 0) {
    stats.averageFileSize = Math.round(stats.totalSize / stats.successfulFiles);
  }

  // File type distribution
  stats.fileTypes = {};
  for (const [path, artifact] of Object.entries(baseline.artifacts)) {
    if (!artifact.error) {
      const ext = path.split('.').pop() || 'no-extension';
      stats.fileTypes[ext] = (stats.fileTypes[ext] || 0) + 1;
    }
  }

  return stats;
}

/**
 * Find artifacts in directory with pattern matching
 */
function findArtifacts(directory, { includePatterns = [], excludePatterns = [] } = {}) {
  const { glob } = require('glob'); // Assuming glob is available
  const artifacts = [];

  // For simplicity, we'll use a basic file scanning approach
  // In a real implementation, you'd use a proper glob library
  
  const { readdirSync, statSync } = require('fs');
  
  function scanDirectory(dir, basePath = '') {
    try {
      const entries = readdirSync(dir);
      
      for (const entry of entries) {
        const fullPath = join(dir, entry);
        const relativePath = join(basePath, entry);
        
        // Check exclude patterns
        if (excludePatterns.some(pattern => relativePath.includes(pattern) || entry.includes(pattern))) {
          continue;
        }
        
        const stat = statSync(fullPath);
        
        if (stat.isFile()) {
          // Simple pattern matching - in production use proper glob
          const shouldInclude = includePatterns.length === 0 || 
            includePatterns.some(pattern => {
              if (pattern.includes('**')) {
                const ext = pattern.split('.').pop();
                return fullPath.endsWith(`.${ext}`);
              }
              return relativePath.match(pattern.replace(/\*/g, '.*'));
            });
            
          if (shouldInclude && !entry.endsWith('.attest.json')) {
            artifacts.push(fullPath);
          }
        } else if (stat.isDirectory() && !entry.startsWith('.')) {
          scanDirectory(fullPath, relativePath);
        }
      }
    } catch (scanError) {
      // Ignore directory scan errors
    }
  }
  
  scanDirectory(directory);
  return artifacts;
}

/**
 * Archive old baselines
 */
export function archiveBaseline(baselinePath, archiveDir) {
  if (!existsSync(baselinePath)) {
    throw new Error(`Baseline file not found: ${baselinePath}`);
  }

  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  const timestamp = baseline.created || getDeterministicTimestamp();
  const archiveName = `baseline-${timestamp.replace(/[:.]/g, '-')}.json`;
  const archivePath = join(archiveDir, archiveName);

  mkdirSync(archiveDir, { recursive: true });
  writeFileSync(archivePath, JSON.stringify(baseline, null, 2));

  return {
    archivePath,
    originalPath: baselinePath,
    archivedBaseline: baseline
  };
}

/**
 * Restore baseline from archive
 */
export function restoreBaseline(archivePath, targetPath) {
  if (!existsSync(archivePath)) {
    throw new Error(`Archive file not found: ${archivePath}`);
  }

  const baseline = JSON.parse(readFileSync(archivePath, 'utf8'));
  
  // Validate the archived baseline
  const validation = validateBaseline(archivePath);
  if (!validation.valid) {
    throw new Error(`Invalid archived baseline: ${validation.errors.join(', ')}`);
  }

  // Add restoration metadata
  baseline.restored = {
    from: archivePath,
    at: getDeterministicTimestamp(),
    originalCreated: baseline.created
  };

  mkdirSync(dirname(targetPath), { recursive: true });
  writeFileSync(targetPath, JSON.stringify(baseline, null, 2));

  return {
    restoredPath: targetPath,
    archivePath,
    baseline
  };
}