import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { GitPort, ReceiptType } from '../../src/ports/git-port.js'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

describe('GitPort Tests', () => {
  let gitPort
  let testDir

  beforeEach(async () => {
    // Create temporary test directory
    testDir = join(tmpdir(), `git-port-test-${Date.now()}`)
    await fs.mkdir(testDir, { recursive: true })

    gitPort = new GitPort({
      workDir: testDir,
      gitDir: testDir,
      author: {
        name: 'KGEN Test',
        email: 'test@kgen.local'
      }
    })
  })

  afterEach(async () => {
    await gitPort?.shutdown()

    // Clean up test directory
    try {
      await fs.rm(testDir, { recursive: true, force: true })
    } catch (error) {
      console.warn(`Failed to clean up test directory: ${error.message}`)
    }
  })

  describe('Repository Initialization', () => {
    test('should initialize new Git repository', async () => {
      const result = await gitPort.init()

      expect(result.status).toBe('created')
      expect(result.gitDir).toContain('.git')

      // Verify .git directory exists
      const gitDir = join(testDir, '.git')
      const stat = await fs.stat(gitDir)
      expect(stat.isDirectory()).toBe(true)
    })

    test('should detect existing Git repository', async () => {
      // Initialize first time
      await gitPort.init()

      // Initialize second time should detect existing
      const result = await gitPort.init()
      expect(result.status).toBe('existing')
    })
  })

  describe('Receipt Storage', () => {
    test('should store receipt in Git notes', async () => {
      await gitPort.init()

      const receipt = {
        type: ReceiptType.CONTENT_STORED,
        operation: 'store',
        hash: 'abc123def456',
        details: { key: 'test-key', size: 1024 }
      }

      const result = await gitPort.storeReceipt(receipt)

      expect(result.receiptId).toBeDefined()
      expect(result.commit).toBeDefined()
      expect(result.notesRef).toBe('refs/notes/kgen-receipts')
      expect(result.stored).toBe(true)
    })

    test('should retrieve stored receipts', async () => {
      await gitPort.init()

      const receipt = {
        type: ReceiptType.CONTENT_RETRIEVED,
        operation: 'retrieve',
        hash: 'def456ghi789',
        details: { key: 'another-key', size: 2048 }
      }

      const storeResult = await gitPort.storeReceipt(receipt)
      const receipts = await gitPort.getReceipts(storeResult.commit)

      expect(receipts).toHaveLength(1)
      expect(receipts[0].type).toBe(ReceiptType.CONTENT_RETRIEVED)
      expect(receipts[0].operation).toBe('retrieve')
      expect(receipts[0].hash).toBe('def456ghi789')
    })

    test('should list all receipts', async () => {
      await gitPort.init()

      const receipts = [
        {
          type: ReceiptType.CONTENT_STORED,
          operation: 'store',
          hash: 'hash1',
          details: { size: 100 }
        },
        {
          type: ReceiptType.DIFF_GENERATED,
          operation: 'diff',
          hash: 'hash2',
          details: { fromHash: 'from1', toHash: 'to1' }
        }
      ]

      // Store multiple receipts
      for (const receipt of receipts) {
        await gitPort.storeReceipt(receipt)
      }

      const allReceipts = await gitPort.listAllReceipts()
      expect(allReceipts.length).toBeGreaterThanOrEqual(2)

      // Check receipts are sorted by timestamp (newest first)
      for (let i = 1; i < allReceipts.length; i++) {
        expect(allReceipts[i - 1].timestamp).toBeGreaterThanOrEqual(allReceipts[i].timestamp)
      }
    })
  })

  describe('Attestation Commits', () => {
    test('should create attestation commit', async () => {
      await gitPort.init()

      const attestationData = {
        hash: 'attestation-hash-123',
        signature: 'sig123',
        algorithm: 'ed25519',
        timestamp: Date.now()
      }

      const result = await gitPort.createAttestationCommit(attestationData, {
        filename: 'test-attestation.json',
        commitMessage: 'Test attestation commit'
      })

      expect(result.commit).toBeDefined()
      expect(result.filename).toBe('test-attestation.json')
      expect(result.attestation).toEqual(attestationData)

      // Verify file was created
      const filePath = join(testDir, 'test-attestation.json')
      const fileExists = await fs.access(filePath).then(() => true).catch(() => false)
      expect(fileExists).toBe(true)

      // Verify file content
      const fileContent = await fs.readFile(filePath, 'utf8')
      const parsedContent = JSON.parse(fileContent)
      expect(parsedContent).toEqual(attestationData)
    })
  })

  describe('Repository Integrity', () => {
    test('should verify repository integrity', async () => {
      await gitPort.init()

      // Store some receipts
      await gitPort.storeReceipt({
        type: ReceiptType.CONTENT_STORED,
        operation: 'store',
        hash: 'verify-hash-1'
      })

      await gitPort.storeReceipt({
        type: ReceiptType.CONTENT_RETRIEVED,
        operation: 'retrieve',
        hash: 'verify-hash-2'
      })

      const integrity = await gitPort.verifyIntegrity()

      expect(integrity.valid).toBe(true)
      expect(integrity.commits).toBeGreaterThan(0)
      expect(integrity.receipts).toBeGreaterThan(0)
      expect(integrity.errors).toHaveLength(0)
    })
  })

  describe('Audit Trail Export', () => {
    test('should export audit trail as JSON', async () => {
      await gitPort.init()

      // Store test receipts
      await gitPort.storeReceipt({
        type: ReceiptType.ATTESTATION_CREATED,
        operation: 'attest',
        hash: 'audit-hash-1',
        details: { test: true }
      })

      const auditTrail = await gitPort.exportAuditTrail('json')
      const parsed = JSON.parse(auditTrail)

      expect(parsed.format).toBe('kgen-audit-trail-v1')
      expect(parsed.generated).toBeDefined()
      expect(parsed.repository).toBe(testDir)
      expect(parsed.totalReceipts).toBeGreaterThanOrEqual(1)
      expect(parsed.receipts).toBeInstanceOf(Array)
    })

    test('should export audit trail as CSV', async () => {
      await gitPort.init()

      await gitPort.storeReceipt({
        type: ReceiptType.CONTENT_STORED,
        operation: 'store',
        hash: 'csv-hash-1'
      })

      const csvTrail = await gitPort.exportAuditTrail('csv')

      expect(csvTrail).toContain('id,type,timestamp,operation,hash,commit')
      expect(csvTrail).toContain('content_stored')
      expect(csvTrail).toContain('store')
      expect(csvTrail).toContain('csv-hash-1')
    })

    test('should throw error for unsupported format', async () => {
      await gitPort.init()

      await expect(gitPort.exportAuditTrail('xml')).rejects.toThrow('Unsupported audit trail format: xml')
    })
  })

  describe('Error Handling', () => {
    test('should handle missing receipts gracefully', async () => {
      await gitPort.init()

      const receipts = await gitPort.getReceipts('nonexistent-commit')
      expect(receipts).toHaveLength(0)
    })

    test('should handle empty repository in listAllReceipts', async () => {
      await gitPort.init()

      const receipts = await gitPort.listAllReceipts()
      expect(receipts).toBeInstanceOf(Array)
    })
  })

  describe('Cleanup', () => {
    test('should shutdown cleanly', async () => {
      await gitPort.init()

      const result = await gitPort.shutdown()
      expect(result.status).toBe('shutdown')
      expect(gitPort.initialized).toBe(false)
    })
  })
})