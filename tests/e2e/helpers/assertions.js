/**
 * Common assertion helpers for e2e tests
 */

import { testUtils } from '@kgen/test-utils';
import { expect } from 'vitest';

/**
 * Assert that a file exists in the test working directory
 */
export function assertFileExists(relativePath) {
  const exists = testUtils.fileExists(relativePath);
  if (!exists) {
    throw new Error(`Expected file to exist: ${relativePath}`);
  }
}

/**
 * Assert that the last command succeeded (exit code 0)
 */
export function assertCommandSucceeded() {
  const exitCode = testUtils.getLastExitCode();
  if (exitCode !== 0) {
    const output = testUtils.getLastCommandOutput();
    throw new Error(`Expected command to succeed, but got exit code ${exitCode}. Output: ${output}`);
  }
}

/**
 * Assert that the last command failed (non-zero exit code)
 */
export function assertCommandFailed(expectedExitCode = null) {
  const exitCode = testUtils.getLastExitCode();
  if (exitCode === 0) {
    throw new Error('Expected command to fail, but it succeeded');
  }

  if (expectedExitCode !== null && exitCode !== expectedExitCode) {
    throw new Error(`Expected exit code ${expectedExitCode}, but got ${exitCode}`);
  }
}

/**
 * Assert that a file contains specific content
 */
export function assertFileContains(relativePath, expectedContent) {
  assertFileExists(relativePath);
  const content = testUtils.readFile(relativePath);
  if (!content.includes(expectedContent)) {
    throw new Error(`File ${relativePath} does not contain expected content: ${expectedContent}`);
  }
}

/**
 * Assert that a file is valid JSON
 */
export function assertValidJSON(relativePath) {
  assertFileExists(relativePath);
  const content = testUtils.readFile(relativePath);
  try {
    JSON.parse(content);
  } catch (error) {
    throw new Error(`File ${relativePath} contains invalid JSON: ${error.message}`);
  }
}

/**
 * Assert that a file has valid JavaScript syntax
 */
export function assertValidJavaScript(relativePath) {
  assertFileExists(relativePath);
  const content = testUtils.readFile(relativePath);
  try {
    new Function(content);
  } catch (error) {
    throw new Error(`File ${relativePath} contains invalid JavaScript: ${error.message}`);
  }
}

/**
 * Assert that command output contains specific text
 */
export function assertOutputContains(expectedText) {
  const output = testUtils.getLastCommandOutput();
  if (!output.includes(expectedText)) {
    throw new Error(`Command output does not contain expected text: ${expectedText}. Actual output: ${output}`);
  }
}

/**
 * Assert that two files have identical content
 */
export function assertFilesIdentical(path1, path2) {
  assertFileExists(path1);
  assertFileExists(path2);

  const content1 = testUtils.readFile(path1);
  const content2 = testUtils.readFile(path2);

  if (content1 !== content2) {
    throw new Error(`Files are not identical: ${path1} vs ${path2}`);
  }
}

/**
 * Assert that two files have identical hashes
 */
export function assertHashesIdentical(path1, path2) {
  const hash1 = testUtils.calculateFileHash(path1);
  const hash2 = testUtils.calculateFileHash(path2);

  if (!testUtils.compareHashes(hash1, hash2)) {
    throw new Error(`File hashes are not identical: ${path1} (${hash1}) vs ${path2} (${hash2})`);
  }
}

/**
 * Assert that a directory contains at least N files
 */
export function assertDirectoryContainsFiles(relativePath, minCount = 1) {
  const workingDir = testUtils.getWorkingDir();
  const fullPath = require('path').join(workingDir, relativePath);

  if (!require('fs').existsSync(fullPath)) {
    throw new Error(`Directory does not exist: ${relativePath}`);
  }

  const files = require('fs').readdirSync(fullPath);
  if (files.length < minCount) {
    throw new Error(`Directory ${relativePath} contains ${files.length} files, expected at least ${minCount}`);
  }
}

/**
 * Assert that provenance information is valid
 */
export function assertValidProvenance(relativePath) {
  assertValidJSON(relativePath);
  const provenance = JSON.parse(testUtils.readFile(relativePath));

  // Check required provenance fields
  if (!provenance.packages) {
    throw new Error('Provenance missing packages field');
  }

  if (!Array.isArray(provenance.packages)) {
    throw new Error('Provenance packages field must be an array');
  }

  const expectedPackages = ['kgen-core', 'kgen-cli'];
  for (const pkg of expectedPackages) {
    if (!provenance.packages.includes(pkg)) {
      throw new Error(`Provenance missing expected package: ${pkg}`);
    }
  }
}

/**
 * Assert that a determinism proof is valid
 */
export function assertValidDeterminismProof(relativePath) {
  assertValidJSON(relativePath);
  const proof = JSON.parse(testUtils.readFile(relativePath));

  if (!proof.apiVersion) {
    throw new Error('Determinism proof missing apiVersion');
  }

  if (!proof.inputHashes) {
    throw new Error('Determinism proof missing inputHashes');
  }

  if (!proof.outputHashes) {
    throw new Error('Determinism proof missing outputHashes');
  }
}

/**
 * Assert that performance meets minimum requirements
 */
export function assertPerformanceRequirements(maxDuration = 30000) {
  // This would require timing integration - placeholder for now
  const output = testUtils.getLastCommandOutput();
  if (output.includes('timeout') || output.includes('killed')) {
    throw new Error('Performance requirements not met - operation timed out');
  }
}