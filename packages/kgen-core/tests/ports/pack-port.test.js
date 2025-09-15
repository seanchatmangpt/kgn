import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { PackPort, CompressionType, ArchiveFormat } from '../../src/ports/pack-port.js'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'

describe('PackPort Tests', () => {
  let packPort
  let testDir
  let sourceDir

  beforeEach(async () => {
    // Create temporary test directories with UUID for uniqueness
    testDir = join(tmpdir(), `pack-port-test-${randomUUID()}`)
    sourceDir = join(testDir, 'source')
    await fs.mkdir(sourceDir, { recursive: true })

    // Create test files
    await fs.writeFile(join(sourceDir, 'file1.txt'), 'Content of file 1')
    await fs.writeFile(join(sourceDir, 'file2.txt'), 'Content of file 2')

    // Create subdirectory with files
    const subDir = join(sourceDir, 'subdir')
    await fs.mkdir(subDir)
    await fs.writeFile(join(subDir, 'file3.txt'), 'Content of file 3')

    packPort = new PackPort({
      enableDeterministic: true,
      stripTimestamps: true,
      sortEntries: true
    })
  })

  afterEach(async () => {
    // Clean up test directory
    try {
      await fs.rm(testDir, { recursive: true, force: true })
    } catch (error) {
      console.warn(`Failed to clean up test directory: ${error.message}`)
    }
  })

  describe('Archive Creation', () => {
    test('should create deterministic TAR archive', async () => {
      const outputPath = join(testDir, 'test.tar')

      const result = await packPort.createArchive(sourceDir, outputPath)

      expect(result.size).toBeGreaterThan(0)
      expect(result.originalSize).toBeGreaterThan(0)
      expect(result.filesProcessed).toBe(3) // 3 files total
      expect(result.hash).toMatch(/^[a-f0-9]{64}$/) // SHA-256 hash

      // Verify file was created
      const stat = await fs.stat(outputPath)
      expect(stat.size).toBe(result.size)
    })

    test('should create compressed archive', async () => {
      const compressedPort = new PackPort({
        compression: CompressionType.GZIP,
        enableDeterministic: true
      })

      const result = await compressedPort.createArchive(sourceDir)

      expect(result.size).toBeGreaterThan(0)
      expect(result.compressionRatio).toBeLessThan(1.0) // Should be compressed
      expect(result.filesProcessed).toBe(3)
    })

    test('should create identical archives for same input', async () => {
      const result1 = await packPort.createArchive(sourceDir)
      const result2 = await packPort.createArchive(sourceDir)

      // Deterministic archives should have identical hashes
      expect(result1.hash).toBe(result2.hash)
      expect(result1.size).toBe(result2.size)
    })

    test('should create archive without output path (buffer only)', async () => {
      const result = await packPort.createArchive(sourceDir)

      expect(result.buffer).toBeInstanceOf(Buffer)
      expect(result.buffer.length).toBe(result.size)
      expect(result.filesProcessed).toBe(3)
    })
  })

  describe('Archive Extraction', () => {
    test('should extract TAR archive', async () => {
      // Create archive first
      const archivePath = join(testDir, 'extract-test.tar')
      await packPort.createArchive(sourceDir, archivePath)

      // Extract to new directory
      const extractDir = join(testDir, 'extracted')
      await fs.mkdir(extractDir)

      const result = await packPort.extractArchive(archivePath, extractDir)

      expect(result.extractedFiles.length).toBeGreaterThan(0)
      expect(result.totalFiles).toBe(result.extractedFiles.length)
      expect(result.outputDirectory).toBe(extractDir)

      // Verify extracted files
      const file1Content = await fs.readFile(join(extractDir, 'file1.txt'), 'utf8')
      expect(file1Content).toBe('Content of file 1')

      const file3Content = await fs.readFile(join(extractDir, 'subdir', 'file3.txt'), 'utf8')
      expect(file3Content).toBe('Content of file 3')
    })

    test('should extract compressed archive', async () => {
      const compressedPort = new PackPort({
        compression: CompressionType.GZIP,
        enableDeterministic: true
      })

      // Create compressed archive
      const archivePath = join(testDir, 'compressed.tar.gz')
      await compressedPort.createArchive(sourceDir, archivePath)

      // Extract compressed archive
      const extractDir = join(testDir, 'extracted-compressed')
      await fs.mkdir(extractDir)

      const result = await compressedPort.extractArchive(archivePath, extractDir)

      expect(result.extractedFiles.length).toBeGreaterThan(0)

      // Verify content integrity
      const file1Content = await fs.readFile(join(extractDir, 'file1.txt'), 'utf8')
      expect(file1Content).toBe('Content of file 1')
    })
  })

  describe('Streaming Operations', () => {
    test('should create archive stream', () => {
      const stream = packPort.createArchiveStream()

      expect(stream).toBeDefined()
      expect(typeof stream.pipe).toBe('function')
    })

    test('should add file to stream', async () => {
      const stream = packPort.createArchiveStream()
      const filePath = join(sourceDir, 'file1.txt')

      const result = await packPort.addFileToStream(stream, filePath, 'streamed-file.txt')

      expect(result.path).toBe('streamed-file.txt')
      expect(result.size).toBeGreaterThan(0)
      expect(result.hash).toMatch(/^[a-f0-9]{64}$/)

      stream.finalize()
    })
  })

  describe('Archive Verification', () => {
    test('should verify archive integrity', async () => {
      const archivePath = join(testDir, 'verify-test.tar')
      await packPort.createArchive(sourceDir, archivePath)

      const verification = await packPort.verifyArchive(archivePath)

      expect(verification.valid).toBe(true)
      expect(verification.archiveHash).toMatch(/^[a-f0-9]{64}$/)
      expect(verification.archiveSize).toBeGreaterThan(0)
      expect(verification.totalContentSize).toBeGreaterThan(0)
      expect(verification.entries).toBe(3)
      expect(verification.fileList).toHaveLength(3)

      // Verify file list details
      const file1Entry = verification.fileList.find(entry => entry.name === 'file1.txt')
      expect(file1Entry).toBeDefined()
      expect(file1Entry.type).toBe('file')
      expect(file1Entry.size).toBeGreaterThan(0)
    })

    test('should verify compressed archive', async () => {
      const compressedPort = new PackPort({
        compression: CompressionType.GZIP
      })

      const archivePath = join(testDir, 'verify-compressed.tar.gz')
      await compressedPort.createArchive(sourceDir, archivePath)

      const verification = await compressedPort.verifyArchive(archivePath)

      expect(verification.valid).toBe(true)
      expect(verification.entries).toBe(3)
    })
  })

  describe('Statistics and Configuration', () => {
    test('should track statistics', async () => {
      packPort.resetStats()

      const initialStats = packPort.getStats()
      expect(initialStats.filesProcessed).toBe(0)
      expect(initialStats.totalSize).toBe(0)
      expect(initialStats.compressionRatio).toBe(1.0)

      await packPort.createArchive(sourceDir)

      const finalStats = packPort.getStats()
      expect(finalStats.filesProcessed).toBe(3)
      expect(finalStats.totalSize).toBeGreaterThan(0)
    })

    test('should reset statistics', () => {
      // Process something to generate stats
      packPort.stats.filesProcessed = 5
      packPort.stats.totalSize = 1000

      packPort.resetStats()

      const stats = packPort.getStats()
      expect(stats.filesProcessed).toBe(0)
      expect(stats.totalSize).toBe(0)
      expect(stats.compressionRatio).toBe(1.0)
    })

    test('should respect maxFileSize option', async () => {
      // Create a large file
      const largeContent = 'x'.repeat(1000)
      await fs.writeFile(join(sourceDir, 'large-file.txt'), largeContent)

      const restrictivePort = new PackPort({
        maxFileSize: 100, // Very small limit
        enableDeterministic: true
      })

      const result = await restrictivePort.createArchive(sourceDir)

      // Should process fewer files due to size limit
      expect(result.filesProcessed).toBeLessThan(4) // Original 3 + 1 large file
    })
  })

  describe('Error Handling', () => {
    test('should handle non-existent source directory', async () => {
      const nonExistentDir = join(testDir, 'does-not-exist')

      await expect(packPort.createArchive(nonExistentDir)).rejects.toThrow()
    })

    test('should handle invalid archive file', async () => {
      // Create invalid archive file
      const invalidArchive = join(testDir, 'invalid.tar')
      await fs.writeFile(invalidArchive, 'this is not a tar file')

      const extractDir = join(testDir, 'extract-invalid')
      await fs.mkdir(extractDir)

      await expect(packPort.extractArchive(invalidArchive, extractDir)).rejects.toThrow()
    })
  })

  describe('Deterministic Behavior', () => {
    test('should produce identical archives across multiple runs', async () => {
      const hashes = []

      // Create 3 identical archives
      for (let i = 0; i < 3; i++) {
        const result = await packPort.createArchive(sourceDir)
        hashes.push(result.hash)
      }

      // All hashes should be identical
      expect(hashes[0]).toBe(hashes[1])
      expect(hashes[1]).toBe(hashes[2])
    })

    test('should handle different timestamp scenarios', async () => {
      const timestampPort = new PackPort({
        stripTimestamps: false, // Keep timestamps
        enableDeterministic: true
      })

      // This might not be perfectly deterministic due to timestamps,
      // but should still work consistently within a short time frame
      const result1 = await timestampPort.createArchive(sourceDir)
      const result2 = await timestampPort.createArchive(sourceDir)

      // Should at least create valid archives
      expect(result1.size).toBeGreaterThan(0)
      expect(result2.size).toBeGreaterThan(0)
      expect(result1.filesProcessed).toBe(result2.filesProcessed)
    })
  })
})