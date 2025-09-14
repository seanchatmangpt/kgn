/**
 * File System Utilities - Deterministic File Operations
 *
 * Provides deterministic file scanning, normalization, and ignore patterns
 * for reproducible builds and content addressing.
 */

import { promises as fs } from 'fs';
import path from 'path';
import fg from 'fast-glob';
import ignore from 'ignore';
import eol from 'eol';
import { isText } from 'istextorbinary';

/**
 * Load ignore patterns from file
 * @param {string} cwd - Current working directory
 * @param {string} filename - Ignore file name (.gitignore, .kpackignore, etc.)
 * @returns {Promise<import('ignore').Ignore>} Ignore instance
 */
async function loadIgnore(cwd, filename) {
  try {
    const ignorePath = path.join(cwd, filename);
    const content = await fs.readFile(ignorePath, 'utf8');
    return ignore().add(content);
  } catch {
    // Return empty ignore if file doesn't exist
    return ignore();
  }
}

/**
 * List files in directory deterministically with ignore patterns
 * @param {string} dir - Directory to scan
 * @param {object} options - Options
 * @param {string[]} options.patterns - Glob patterns to match
 * @param {string[]} options.ignoreFiles - Ignore files to load
 * @returns {Promise<string[]>} Sorted list of relative file paths
 */
export async function listFilesDeterministic(
  dir,
  {
    patterns = ['**/*'],
    ignoreFiles = ['.kpackignore', '.gitignore']
  } = {}
) {
  // Load all ignore patterns
  const ignoreInstances = [];
  for (const ignoreFile of ignoreFiles) {
    ignoreInstances.push(await loadIgnore(dir, ignoreFile));
  }

  // Find all files matching patterns
  const allFiles = await fg(patterns, {
    cwd: dir,
    dot: true,
    onlyFiles: true,
    followSymbolicLinks: false,
    stats: false
  });

  // Filter out ignored files
  const filtered = allFiles.filter(filePath =>
    !ignoreInstances.some(ig => ig.ignores(filePath))
  );

  // Sort deterministically
  filtered.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

  return filtered;
}

/**
 * Read file and normalize text content (LF line endings, no trailing spaces)
 * @param {string} cwd - Current working directory
 * @param {string} relPath - Relative path to file
 * @returns {Promise<Buffer>} Normalized content as buffer
 */
export async function readNormalized(cwd, relPath) {
  const absolutePath = path.join(cwd, relPath);
  const buffer = await fs.readFile(absolutePath);

  // Check if file is text or binary
  const isTextFile = isText(relPath, buffer);

  if (!isTextFile) {
    // Return binary files as-is
    return buffer;
  }

  // Normalize text files
  const text = buffer.toString('utf8');

  // Convert to LF line endings
  const normalized = eol.lf(text);

  // Remove trailing whitespace from each line
  const lines = normalized.split('\n');
  const trimmed = lines.map(line => line.trimEnd());
  const final = trimmed.join('\n');

  return Buffer.from(final, 'utf8');
}

/**
 * Scan directory recursively and collect file metadata
 * @param {string} dir - Directory to scan
 * @param {string} prefix - Path prefix for results
 * @param {object[]} results - Results array to populate
 */
export async function scanDirectory(dir, prefix, results) {
  const entries = await fs.readdir(dir, { withFileTypes: true });

  // Sort entries for determinism
  entries.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name;

    if (entry.isFile()) {
      const stat = await fs.stat(fullPath);
      results.push({
        path: relativePath,
        fullPath: fullPath,
        size: stat.size,
        mtime: stat.mtime.toISOString()
      });
    } else if (entry.isDirectory() && !entry.name.startsWith('.')) {
      // Recurse into non-hidden directories
      await scanDirectory(fullPath, relativePath, results);
    }
  }
}

/**
 * Check if path exists
 * @param {string} filePath - Path to check
 * @returns {Promise<boolean>} True if path exists
 */
export async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Ensure directory exists
 * @param {string} dirPath - Directory path
 */
export async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

/**
 * Copy file preserving timestamps
 * @param {string} src - Source path
 * @param {string} dest - Destination path
 */
export async function copyFile(src, dest) {
  await ensureDir(path.dirname(dest));
  await fs.copyFile(src, dest);

  // Preserve timestamps for determinism
  const stat = await fs.stat(src);
  await fs.utimes(dest, stat.atime, stat.mtime);
}

/**
 * Write file atomically
 * @param {string} filePath - File path
 * @param {string|Buffer} content - Content to write
 */
export async function writeFileAtomic(filePath, content) {
  // Ensure directory exists
  await ensureDir(path.dirname(filePath));

  const tmpPath = `${filePath}.tmp${Date.now()}`;
  await fs.writeFile(tmpPath, content);
  await fs.rename(tmpPath, filePath);
}

/**
 * Read JSON file
 * @param {string} filePath - Path to JSON file
 * @returns {Promise<any>} Parsed JSON
 */
export async function readJson(filePath) {
  const content = await fs.readFile(filePath, 'utf8');
  return JSON.parse(content);
}

/**
 * Write JSON file with formatting
 * @param {string} filePath - Path to JSON file
 * @param {any} data - Data to write
 * @param {number} indent - Indentation spaces
 */
export async function writeJson(filePath, data, indent = 2) {
  const content = JSON.stringify(data, null, indent);
  await writeFileAtomic(filePath, content);
}