/**
 * File System Utilities for Testing
 * 
 * Provides utilities for file system operations in tests, including
 * file creation, deletion, comparison, and verification.
 */

import { promises as fs } from 'fs'
import { join, dirname, resolve } from 'path'
import { createHash } from 'crypto'

/**
 * Check if a path exists
 */
export async function pathExists(path: string): Promise<boolean> {
  try {
    await fs.access(path)
    return true
  } catch {
    return false
  }
}

/**
 * Ensure directory exists
 */
export async function ensureDir(dirPath: string): Promise<void> {
  try {
    await fs.mkdir(dirPath, { recursive: true })
  } catch (error) {
    if ((error as any).code !== 'EEXIST') {
      throw error
    }
  }
}

/**
 * Write file with directory creation
 */
export async function writeFile(filePath: string, content: string | Buffer): Promise<void> {
  const dir = dirname(filePath)
  await ensureDir(dir)
  await fs.writeFile(filePath, content)
}

/**
 * Read file with error handling
 */
export async function readFile(filePath: string): Promise<string> {
  return await fs.readFile(filePath, 'utf-8')
}

/**
 * Read binary file
 */
export async function readBinaryFile(filePath: string): Promise<Buffer> {
  return await fs.readFile(filePath)
}

/**
 * Delete file or directory safely
 */
export async function deletePath(path: string): Promise<void> {
  try {
    const stats = await fs.stat(path)
    if (stats.isDirectory()) {
      await fs.rm(path, { recursive: true, force: true })
    } else {
      await fs.unlink(path)
    }
  } catch (error) {
    // Ignore if path doesn't exist
    if ((error as any).code !== 'ENOENT') {
      throw error
    }
  }
}

/**
 * Copy file
 */
export async function copyFile(src: string, dest: string): Promise<void> {
  const destDir = dirname(dest)
  await ensureDir(destDir)
  await fs.copyFile(src, dest)
}

/**
 * Copy directory recursively
 */
export async function copyDir(src: string, dest: string): Promise<void> {
  await ensureDir(dest)
  
  const entries = await fs.readdir(src, { withFileTypes: true })
  
  for (const entry of entries) {
    const srcPath = join(src, entry.name)
    const destPath = join(dest, entry.name)
    
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath)
    } else {
      await copyFile(srcPath, destPath)
    }
  }
}

/**
 * List files in directory
 */
export async function listFiles(dirPath: string, recursive: boolean = false): Promise<string[]> {
  const files: string[] = []
  
  const entries = await fs.readdir(dirPath, { withFileTypes: true })
  
  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name)
    
    if (entry.isFile()) {
      files.push(fullPath)
    } else if (entry.isDirectory() && recursive) {
      const subFiles = await listFiles(fullPath, true)
      files.push(...subFiles)
    }
  }
  
  return files
}

/**
 * Calculate file hash
 */
export async function calculateFileHash(filePath: string, algorithm: string = 'sha256'): Promise<string> {
  const content = await fs.readFile(filePath)
  return createHash(algorithm).update(content).digest('hex')
}

/**
 * Compare two files by content
 */
export async function compareFiles(file1: string, file2: string): Promise<boolean> {
  try {
    const [content1, content2] = await Promise.all([
      fs.readFile(file1),
      fs.readFile(file2)
    ])
    
    return content1.equals(content2)
  } catch {
    return false
  }
}

/**
 * Compare files by hash
 */
export async function compareFileHashes(file1: string, file2: string): Promise<boolean> {
  try {
    const [hash1, hash2] = await Promise.all([
      calculateFileHash(file1),
      calculateFileHash(file2)
    ])
    
    return hash1 === hash2
  } catch {
    return false
  }
}

/**
 * Get file size
 */
export async function getFileSize(filePath: string): Promise<number> {
  const stats = await fs.stat(filePath)
  return stats.size
}

/**
 * Get file modification time
 */
export async function getFileModTime(filePath: string): Promise<Date> {
  const stats = await fs.stat(filePath)
  return stats.mtime
}

/**
 * Check if file is empty
 */
export async function isFileEmpty(filePath: string): Promise<boolean> {
  try {
    const stats = await fs.stat(filePath)
    return stats.size === 0
  } catch {
    return true
  }
}

/**
 * Create temporary file
 */
export async function createTempFile(content: string | Buffer = '', prefix: string = 'kgen-test'): Promise<string> {
  const tmpDir = await fs.mkdtemp(join(require('os').tmpdir(), prefix))
  const tempPath = join(tmpDir, 'temp-file')
  await fs.writeFile(tempPath, content)
  return tempPath
}

/**
 * Create temporary directory
 */
export async function createTempDir(prefix: string = 'kgen-test'): Promise<string> {
  return await fs.mkdtemp(join(require('os').tmpdir(), prefix))
}

/**
 * Clean up temporary paths
 */
export async function cleanupTemp(paths: string[]): Promise<void> {
  await Promise.all(paths.map(path => deletePath(path)))
}

/**
 * Wait for file to exist
 */
export async function waitForFile(filePath: string, timeout: number = 5000): Promise<boolean> {
  const startTime = Date.now()
  
  while (Date.now() - startTime < timeout) {
    if (await pathExists(filePath)) {
      return true
    }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  
  return false
}

/**
 * Wait for file to be written (size stable)
 */
export async function waitForFileStable(filePath: string, timeout: number = 5000): Promise<boolean> {
  const startTime = Date.now()
  let lastSize = -1
  let stableCount = 0
  
  while (Date.now() - startTime < timeout) {
    try {
      const currentSize = await getFileSize(filePath)
      if (currentSize === lastSize) {
        stableCount++
        if (stableCount >= 3) { // File size stable for 3 checks
          return true
        }
      } else {
        stableCount = 0
        lastSize = currentSize
      }
    } catch {
      // File might not exist yet
      stableCount = 0
    }
    
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  
  return false
}