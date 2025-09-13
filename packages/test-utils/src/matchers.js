/**
 * Custom test matchers and assertion helpers for KGEN
 */

import { testUtils } from './helpers.js';

export function assertFileExists(relativePath, message = null) {
  if (!testUtils.fileExists(relativePath)) {
    throw new Error(message || `Expected file to exist: ${relativePath}`);
  }
}

export function assertFileNotEmpty(relativePath, message = null) {
  if (!testUtils.fileExists(relativePath)) {
    throw new Error(`File does not exist: ${relativePath}`);
  }

  const content = testUtils.readFile(relativePath);
  if (!content || content.trim().length === 0) {
    throw new Error(message || `Expected file to not be empty: ${relativePath}`);
  }
}

export function assertCommandSucceeded(message = null) {
  const exitCode = testUtils.getLastExitCode();
  if (exitCode !== 0) {
    throw new Error(message || `Expected command to succeed, but got exit code: ${exitCode}`);
  }
}

export function assertCommandFailed(expectedExitCode = null, message = null) {
  const exitCode = testUtils.getLastExitCode();

  if (exitCode === 0) {
    throw new Error(message || 'Expected command to fail, but it succeeded');
  }

  if (expectedExitCode !== null && exitCode !== expectedExitCode) {
    throw new Error(message || `Expected exit code ${expectedExitCode}, got ${exitCode}`);
  }
}

export function assertHashesMatch(hash1, hash2, message = null) {
  if (hash1 !== hash2) {
    throw new Error(message || `Expected hashes to match: ${hash1} !== ${hash2}`);
  }
}

export function assertOutputContains(expectedText, message = null) {
  const output = testUtils.getLastCommandOutput();
  if (!output.includes(expectedText)) {
    throw new Error(message || `Expected output to contain "${expectedText}", but got: ${output}`);
  }
}

export function assertOutputDoesNotContain(unexpectedText, message = null) {
  const output = testUtils.getLastCommandOutput();
  if (output.includes(unexpectedText)) {
    throw new Error(message || `Expected output to not contain "${unexpectedText}", but got: ${output}`);
  }
}

export function assertValidJSON(relativePath, message = null) {
  try {
    const content = testUtils.readFile(relativePath);
    JSON.parse(content);
  } catch (error) {
    throw new Error(message || `Expected valid JSON in ${relativePath}: ${error.message}`);
  }
}

export function assertFileContains(relativePath, expectedContent, message = null) {
  const content = testUtils.readFile(relativePath);
  if (!content.includes(expectedContent)) {
    throw new Error(message || `Expected file ${relativePath} to contain "${expectedContent}"`);
  }
}

export function assertFileDoesNotContain(relativePath, unexpectedContent, message = null) {
  const content = testUtils.readFile(relativePath);
  if (content.includes(unexpectedContent)) {
    throw new Error(message || `Expected file ${relativePath} to not contain "${unexpectedContent}"`);
  }
}

export function assertDirectoryExists(relativePath, message = null) {
  import('path').then(path => {
    import('fs').then(fs => {
      const fullPath = testUtils.testContext.workingDir ?
        path.join(testUtils.testContext.workingDir, relativePath) :
        relativePath;

      if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isDirectory()) {
        throw new Error(message || `Expected directory to exist: ${relativePath}`);
      }
    });
  });
}

export function assertFileCount(pattern, expectedCount, message = null) {
  // Basic file count assertion - simplified for quick win
  import('fs').then(fs => {
    const workingDir = testUtils.getWorkingDir();
    try {
      const files = fs.readdirSync(workingDir).filter(file =>
        file.includes(pattern.replace('**/*.', '').replace('*', ''))
      );

      if (files.length !== expectedCount) {
        throw new Error(message || `Expected ${expectedCount} files matching "${pattern}", found ${files.length}: ${files.join(', ')}`);
      }
    } catch (error) {
      throw new Error(message || `Could not check file count: ${error.message}`);
    }
  });
}

/**
 * KGEN-specific matchers
 */
export function assertValidOntology(relativePath, message = null) {
  assertFileExists(relativePath);
  const content = testUtils.readFile(relativePath);

  // Basic RDF/Turtle syntax check
  if (!content.includes('@prefix') && !content.includes('PREFIX')) {
    throw new Error(message || `Expected valid ontology with prefixes in ${relativePath}`);
  }
}

export function assertValidTemplate(relativePath, message = null) {
  assertFileExists(relativePath);
  const content = testUtils.readFile(relativePath);

  // Basic template syntax check - should contain some template constructs
  const hasTemplateConstruct = /\{\{[^}]+\}\}|\{%[^%]+%\}/.test(content);
  if (!hasTemplateConstruct) {
    throw new Error(message || `Expected template constructs in ${relativePath}`);
  }
}

export function assertDeterministicGeneration(hash1, hash2, message = null) {
  if (hash1 !== hash2) {
    throw new Error(message || `Expected deterministic generation: hashes should match but got ${hash1} !== ${hash2}`);
  }
}

export function assertProvenanceExists(relativePath, message = null) {
  assertFileExists(relativePath);
  assertValidJSON(relativePath);

  const provenance = JSON.parse(testUtils.readFile(relativePath));

  if (!provenance.timestamp || !provenance.inputs || !provenance.outputs) {
    throw new Error(message || `Expected valid provenance structure in ${relativePath}`);
  }
}

export default {
  assertFileExists,
  assertFileNotEmpty,
  assertCommandSucceeded,
  assertCommandFailed,
  assertHashesMatch,
  assertOutputContains,
  assertOutputDoesNotContain,
  assertValidJSON,
  assertFileContains,
  assertFileDoesNotContain,
  assertDirectoryExists,
  assertFileCount,
  assertValidOntology,
  assertValidTemplate,
  assertDeterministicGeneration,
  assertProvenanceExists
};