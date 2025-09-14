/**
 * Environment Utilities - Deterministic Environment Capture
 *
 * Provides utilities for capturing and normalizing environment state
 * for reproducible builds and deterministic proofs.
 */

/**
 * Capture deterministic environment state
 * @returns {object} Environment state object
 */
export function captureEnvironment() {
  return {
    // Locale settings affect sorting and formatting
    locale: process.env.LC_ALL || process.env.LANG || 'C',
    timezone: process.env.TZ || 'UTC',

    // Build environment
    node: process.version,
    platform: process.platform,
    arch: process.arch,

    // Determinism seeds
    timestamp: '0', // Always use epoch for reproducibility
    random: 'deterministic', // No randomness in generation

    // Hermetic build indicator
    hermetic: !process.env.CI && !process.env.GITHUB_ACTIONS,

    // User/system independent values
    user: 'anonymous',
    hostname: 'localhost',
    cwd: '/workspace'
  };
}

/**
 * Get normalized environment for TAR creation
 * @returns {object} Environment variables for TAR
 */
export function getTarEnvironment() {
  return {
    ...process.env,
    TZ: 'UTC',
    LC_ALL: 'C',
    SOURCE_DATE_EPOCH: '0',
    TAR_OPTIONS: '--no-xattrs --no-acls --no-fflags'
  };
}

/**
 * Get KGEN version from package.json
 * @returns {Promise<string>} Version string
 */
export async function getKgenVersion() {
  try {
    const { readFile } = await import('fs/promises');
    const { join } = await import('path');
    const packagePath = join(process.cwd(), 'package.json');
    const pkg = JSON.parse(await readFile(packagePath, 'utf8'));
    return pkg.version || '1.0.0';
  } catch {
    return '1.0.0';
  }
}

/**
 * Compare two environments for compatibility
 * @param {object} env1 - First environment
 * @param {object} env2 - Second environment
 * @returns {object} Comparison result
 */
export function compareEnvironments(env1, env2) {
  const differences = [];

  // Check locale
  if (env1.locale !== env2.locale) {
    differences.push({
      field: 'locale',
      env1: env1.locale,
      env2: env2.locale
    });
  }

  // Check timezone
  if (env1.timezone !== env2.timezone) {
    differences.push({
      field: 'timezone',
      env1: env1.timezone,
      env2: env2.timezone
    });
  }

  // Check Node version (major version only)
  const v1Major = env1.node?.split('.')[0];
  const v2Major = env2.node?.split('.')[0];
  if (v1Major !== v2Major) {
    differences.push({
      field: 'node',
      env1: env1.node,
      env2: env2.node
    });
  }

  // Check platform
  if (env1.platform !== env2.platform) {
    differences.push({
      field: 'platform',
      env1: env1.platform,
      env2: env2.platform
    });
  }

  // Check architecture
  if (env1.arch !== env2.arch) {
    differences.push({
      field: 'arch',
      env1: env1.arch,
      env2: env2.arch
    });
  }

  return {
    compatible: differences.length === 0,
    differences
  };
}

/**
 * Set deterministic environment variables
 */
export function setDeterministicEnvironment() {
  // Set deterministic locale
  if (!process.env.LC_ALL) {
    process.env.LC_ALL = 'C';
  }

  // Set deterministic timezone
  if (!process.env.TZ) {
    process.env.TZ = 'UTC';
  }

  // Set deterministic date
  if (!process.env.SOURCE_DATE_EPOCH) {
    process.env.SOURCE_DATE_EPOCH = '0';
  }

  // Disable color output for determinism
  process.env.NO_COLOR = '1';
  process.env.FORCE_COLOR = '0';
}

/**
 * Get environment fingerprint
 * @returns {string} Environment fingerprint for caching
 */
export function getEnvironmentFingerprint() {
  const env = captureEnvironment();
  const parts = [
    env.platform,
    env.arch,
    env.node.split('.')[0], // Major version only
    env.locale.split('.')[0], // Language only
    env.hermetic ? 'hermetic' : 'open'
  ];

  return parts.join('-');
}