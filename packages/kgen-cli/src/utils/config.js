/**
 * Configuration loading utilities
 */
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import crypto from 'crypto';

/**
 * Load KGEN configuration
 */
export async function loadKgenConfig(configPath) {
  const defaultConfig = {
    directories: {
      out: './generated',
      state: './.kgen/state',
      cache: './.kgen/cache',
      templates: '_templates'
    },
    generate: {
      defaultTemplate: 'base',
      attestByDefault: true,
      enableContentAddressing: true
    },
    drift: {
      onDrift: 'fail',
      exitCode: 3,
      tolerance: 0.95
    }
  };

  if (configPath && existsSync(configPath)) {
    try {
      const configContent = readFileSync(configPath, 'utf8');
      const userConfig = JSON.parse(configContent);
      return { ...defaultConfig, ...userConfig };
    } catch (error) {
      console.warn(`Warning: Could not load config from ${configPath}, using defaults`);
    }
  }

  return defaultConfig;
}

/**
 * Validate turtle file and return metadata
 */
export function validateTurtleFile(filePath) {
  if (!existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const content = readFileSync(filePath, 'utf8');
  const hash = crypto.createHash('sha256').update(content).digest('hex');
  
  return {
    path: resolve(filePath),
    hash,
    size: content.length
  };
}

/**
 * Hash content deterministically
 */
export function hashContent(content, algorithm = 'sha256') {
  return crypto.createHash(algorithm).update(content).digest('hex');
}

/**
 * Create attestation data
 */
export function createAttestation(artifact, metadata = {}) {
  return {
    version: '1.0',
    artifact: {
      path: artifact.path,
      hash: artifact.hash,
      size: artifact.size
    },
    generation: {
      timestamp: getDeterministicTimestamp(),
      tool: 'kgen-cli',
      version: '1.0.0'
    },
    metadata
  };
}