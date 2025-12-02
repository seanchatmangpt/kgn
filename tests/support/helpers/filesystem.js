/**
 * File System Utilities for Testing
 *
 * Provides utilities for file system operations in tests, including
 * file creation, deletion, comparison, and verification.
 */

import { promises as fs } from "fs";
import { join, dirname, resolve } from "path";
import { createHash } from "crypto";

/**
 * Check if a path exists
 */
export async function pathExists(path) {
  try {
    await fs.access(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Ensure directory exists
 */
export async function ensureDir(dirPath) {
  try {
    await fs.mkdir(dirPath, { recursive: true });
  } catch (error) {
    if (error.code !== "EEXIST") {
      throw error;
    }
  }
}

/**
 * Write file with directory creation
 */
export async function writeFile(filePath, content) {
  const dir = dirname(filePath);
  await ensureDir(dir);
  await fs.writeFile(filePath, content);
}

/**
 * Read file with error handling
 */
export async function readFile(filePath) {
  return await fs.readFile(filePath, "utf-8");
}

/**
 * Read binary file
 */
export async function readBinaryFile(filePath) {
  return await fs.readFile(filePath);
}

/**
 * Delete file or directory safely
 */
export async function deletePath(path) {
  try {
    const stats = await fs.stat(path);
    if (stats.isDirectory()) {
      await fs.rm(path, { recursive: true, force: true });
    } else {
      await fs.unlink(path);
    }
  } catch (error) {
    // Ignore if path doesn't exist
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
}

/**
 * Copy file
 */
export async function copyFile(src, dest) {
  const destDir = dirname(dest);
  await ensureDir(destDir);
  await fs.copyFile(src, dest);
}

/**
 * Copy directory recursively
 */
export async function copyDir(src, dest) {
  await ensureDir(dest);

  const entries = await fs.readdir(src, { withFileTypes: true });

  for (const entry of entries) {
    const srcPath = join(src, entry.name);
    const destPath = join(dest, entry.name);

    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else {
      await copyFile(srcPath, destPath);
    }
  }
}

/**
 * List files in directory
 */
export async function listFiles(dirPath, recursive = false) {
  const files = [];

  const entries = await fs.readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);

    if (entry.isFile()) {
      files.push(fullPath);
    } else if (entry.isDirectory() && recursive) {
      const subFiles = await listFiles(fullPath, true);
      files.push(...subFiles);
    }
  }

  return files;
}

/**
 * Calculate file hash
 */
export async function calculateFileHash(filePath, algorithm = "sha256") {
  const content = await fs.readFile(filePath);
  return createHash(algorithm).update(content).digest("hex");
}

/**
 * Compare two files by content
 */
export async function compareFiles(file1, file2) {
  try {
    const [content1, content2] = await Promise.all([
      fs.readFile(file1),
      fs.readFile(file2),
    ]);

    return content1.equals(content2);
  } catch {
    return false;
  }
}

/**
 * Compare files by hash
 */
export async function compareFileHashes(file1, file2) {
  try {
    const [hash1, hash2] = await Promise.all([
      calculateFileHash(file1),
      calculateFileHash(file2),
    ]);

    return hash1 === hash2;
  } catch {
    return false;
  }
}

/**
 * Get file size
 */
export async function getFileSize(filePath) {
  const stats = await fs.stat(filePath);
  return stats.size;
}

/**
 * Get file modification time
 */
export async function getFileModTime(filePath) {
  const stats = await fs.stat(filePath);
  return stats.mtime;
}

/**
 * Check if file is empty
 */
export async function isFileEmpty(filePath) {
  try {
    const stats = await fs.stat(filePath);
    return stats.size === 0;
  } catch {
    return true;
  }
}

/**
 * Create temporary file
 */
export async function createTempFile(content = "", prefix = "kgen-test") {
  const tmpDir = await fs.mkdtemp(join(require("os").tmpdir(), prefix));
  const tempPath = join(tmpDir, "temp-file");
  await fs.writeFile(tempPath, content);
  return tempPath;
}

/**
 * Create temporary directory
 */
export async function createTempDir(prefix = "kgen-test") {
  return await fs.mkdtemp(join(require("os").tmpdir(), prefix));
}

/**
 * Clean up temporary paths
 */
export async function cleanupTemp(paths) {
  await Promise.all(paths.map((path) => deletePath(path)));
}

/**
 * Wait for file to exist
 */
export async function waitForFile(filePath, timeout = 5000) {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await pathExists(filePath)) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  return false;
}

/**
 * Wait for file to be written (size stable)
 */
export async function waitForFileStable(filePath, timeout = 5000) {
  const startTime = Date.now();
  let lastSize = -1;
  let stableCount = 0;

  while (Date.now() - startTime < timeout) {
    try {
      const currentSize = await getFileSize(filePath);
      if (currentSize === lastSize) {
        stableCount++;
        if (stableCount >= 3) {
          // File size stable for 3 checks
          return true;
        }
      } else {
        stableCount = 0;
        lastSize = currentSize;
      }
    } catch {
      // File might not exist yet
      stableCount = 0;
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  return false;
}











