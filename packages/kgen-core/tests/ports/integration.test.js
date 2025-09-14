import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { createIntegratedPorts } from '../../src/ports/index.js'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

describe('Ports Integration Tests', () => {
  let ports
  let testDir
  let sourceDir

  beforeEach(async () => {
    // Create temporary test directories
    testDir = join(tmpdir(), `ports-integration-test-${Date.now()}`)
    sourceDir = join(testDir, 'source')
    await fs.mkdir(sourceDir, { recursive: true })

    // Create test files
    await fs.writeFile(join(sourceDir, 'app.js'), 'console.log("Hello KGEN")')
    await fs.writeFile(join(sourceDir, 'package.json'), JSON.stringify({ name: 'test-app', version: '1.0.0' }, null, 2))

    // Create subdirectory
    const libDir = join(sourceDir, 'lib')
    await fs.mkdir(libDir)
    await fs.writeFile(join(libDir, 'utils.js'), 'export const helper = () => "utility function"')

    // Initialize integrated ports
    ports = await createIntegratedPorts({
      gitOptions: {
        workDir: testDir,
        author: {
          name: 'KGEN Integration Test',
          email: 'integration@kgen.test'
        }
      },
      packOptions: {
        enableDeterministic: true,
        stripTimestamps: true
      }
    })
  })

  afterEach(async () => {
    await ports?.shutdown()

    // Clean up test directory
    try {
      await fs.rm(testDir, { recursive: true, force: true })
    } catch (error) {
      console.warn(`Failed to clean up test directory: ${error.message}`)
    }
  })

  describe('Signed Attestation Workflow', () => {
    test('should create complete signed attestation', async () => {
      // Generate key pair
      const keyPair = await ports.sign.generateKeyPair()
      const content = 'Critical system configuration data'

      // Create signed attestation
      const result = await ports.createSignedAttestation(content, keyPair.privateKey, {
        commitMessage: 'Attest critical configuration',
        filename: 'critical-config-attestation.json'
      })

      expect(result.signature).toBeDefined()
      expect(result.attestation).toBeDefined()
      expect(result.workflow).toBe('sign-and-attest')

      // Verify signature
      const isValid = await ports.sign.verify(
        content,
        result.signature.signature,
        keyPair.publicKey
      )
      expect(isValid).toBe(true)

      // Verify Git commit was created
      expect(result.attestation.commit).toBeDefined()
      expect(result.attestation.filename).toBe('critical-config-attestation.json')

      // Verify attestation file exists
      const attestationPath = join(testDir, result.attestation.filename)
      const fileExists = await fs.access(attestationPath).then(() => true).catch(() => false)
      expect(fileExists).toBe(true)
    })
  })

  describe('Signed Archive Workflow', () => {
    test('should create and sign archive with Git receipt', async () => {
      // Generate key pair
      const keyPair = await ports.sign.generateKeyPair()

      // Create signed archive
      const result = await ports.createSignedArchive(sourceDir, keyPair.privateKey, {
        packOptions: {
          compression: 'gzip'
        }
      })

      expect(result.archive).toBeDefined()
      expect(result.signature).toBeDefined()
      expect(result.receipt).toBeDefined()
      expect(result.workflow).toBe('pack-and-sign')

      // Verify archive properties
      expect(result.archive.size).toBeGreaterThan(0)
      expect(result.archive.filesProcessed).toBe(3) // 3 files in source
      expect(result.archive.hash).toMatch(/^[a-f0-9]{64}$/)

      // Verify signature
      const isValid = await ports.sign.verify(
        result.archive.buffer,
        result.signature.signature,
        keyPair.publicKey
      )
      expect(isValid).toBe(true)

      // Verify Git receipt
      expect(result.receipt.receiptId).toBeDefined()
      expect(result.receipt.stored).toBe(true)
    })
  })

  describe('ByteStar Compliance Workflow', () => {
    test('should create complete ByteStar compliant bundle', async () => {
      // Generate key pair
      const keyPair = await ports.sign.generateKeyPair()

      // Create ByteStar compliant bundle
      const result = await ports.createByteStarCompliantBundle(sourceDir, keyPair.privateKey, {
        compression: 'gzip'
      })

      expect(result.archive).toBeDefined()
      expect(result.signature).toBeDefined()
      expect(result.attestation).toBeDefined()
      expect(result.auditTrail).toBeDefined()
      expect(result.compliance).toBeDefined()
      expect(result.workflow).toBe('bytestar-compliance')

      // Verify compliance properties
      expect(result.compliance.bytestar).toBe(true)
      expect(result.compliance.version).toBe('1.0.0')
      expect(result.compliance.deterministic).toBe(true)
      expect(result.compliance.signed).toBe(true)
      expect(result.compliance.auditable).toBe(true)

      // Verify archive determinism
      expect(result.archive.hash).toMatch(/^[a-f0-9]{64}$/)
      expect(result.archive.compressionRatio).toBeLessThan(1.0)

      // Verify signature is deterministic and ByteStar compliant
      expect(result.signature.attestation.format).toBe('bytestar-v1')
      expect(result.signature.attestation.deterministic).toBe(true)

      // Verify attestation commit
      expect(result.attestation.commit).toBeDefined()
      expect(result.attestation.filename).toContain('bytestar-attestation')

      // Verify audit trail
      const auditData = JSON.parse(result.auditTrail)
      expect(auditData.format).toBe('kgen-audit-trail-v1')
      expect(auditData.totalReceipts).toBeGreaterThan(0)
    })

    test('should produce identical ByteStar bundles for same input', async () => {
      const keyPair = await ports.sign.generateKeyPair()

      // Create two identical bundles
      const result1 = await ports.createByteStarCompliantBundle(sourceDir, keyPair.privateKey)

      // Reset ports for clean slate
      await ports.shutdown()
      ports = await createIntegratedPorts({
        gitOptions: {
          workDir: join(testDir, 'second'),
          author: {
            name: 'KGEN Integration Test',
            email: 'integration@kgen.test'
          }
        },
        packOptions: {
          enableDeterministic: true,
          stripTimestamps: true
        }
      })

      const result2 = await ports.createByteStarCompliantBundle(sourceDir, keyPair.privateKey)

      // Archives should be identical (deterministic)
      expect(result1.archive.hash).toBe(result2.archive.hash)
      expect(result1.archive.size).toBe(result2.archive.size)

      // Signatures should be identical (deterministic)
      expect(result1.signature.contentHash).toBe(result2.signature.contentHash)
    })
  })

  describe('End-to-End Verification', () => {
    test('should verify complete workflow from archive to verification', async () => {
      const keyPair = await ports.sign.generateKeyPair()

      // Step 1: Create ByteStar compliant bundle
      const bundle = await ports.createByteStarCompliantBundle(sourceDir, keyPair.privateKey)

      // Step 2: Verify archive integrity
      const archivePath = join(testDir, 'test-archive.tar.gz')
      await fs.writeFile(archivePath, bundle.archive.buffer)

      const archiveVerification = await ports.pack.verifyArchive(archivePath)
      expect(archiveVerification.valid).toBe(true)
      expect(archiveVerification.archiveHash).toBe(bundle.archive.hash)

      // Step 3: Verify signature
      const signatureVerification = await ports.sign.verify(
        bundle.archive.buffer,
        bundle.signature.signature,
        keyPair.publicKey
      )
      expect(signatureVerification).toBe(true)

      // Step 4: Verify Git integrity
      const gitIntegrity = await ports.git.verifyIntegrity()
      expect(gitIntegrity.valid).toBe(true)
      expect(gitIntegrity.receipts).toBeGreaterThan(0)

      // Step 5: Verify audit trail completeness
      const auditData = JSON.parse(bundle.auditTrail)
      expect(auditData.receipts.length).toBe(gitIntegrity.receipts)

      // Step 6: Extract and verify archive contents
      const extractDir = join(testDir, 'extracted')
      await fs.mkdir(extractDir)

      const extraction = await ports.pack.extractArchive(archivePath, extractDir)
      expect(extraction.extractedFiles.length).toBeGreaterThan(0)

      // Verify extracted content matches original
      const extractedAppJs = await fs.readFile(join(extractDir, 'app.js'), 'utf8')
      const originalAppJs = await fs.readFile(join(sourceDir, 'app.js'), 'utf8')
      expect(extractedAppJs).toBe(originalAppJs)
    })
  })

  describe('Error Handling and Resilience', () => {
    test('should handle missing components gracefully', async () => {
      // Create ports without Git
      const limitedPorts = await createIntegratedPorts({
        enableGit: false
      })

      const keyPair = await limitedPorts.sign.generateKeyPair()

      // Should fail gracefully when trying to create attestation without Git
      await expect(
        limitedPorts.createSignedAttestation('test', keyPair.privateKey)
      ).rejects.toThrow('Signing and Git ports required')

      await limitedPorts.shutdown()
    })

    test('should handle corrupted data gracefully', async () => {
      const keyPair = await ports.sign.generateKeyPair()

      // Create archive
      const result = await ports.createSignedArchive(sourceDir, keyPair.privateKey)

      // Corrupt the signature
      const corruptedSignature = result.signature.signature.replace('a', 'z')

      // Verification should fail gracefully
      const isValid = await ports.sign.verify(
        result.archive.buffer,
        corruptedSignature,
        keyPair.publicKey
      )
      expect(isValid).toBe(false)
    })
  })

  describe('Performance and Scalability', () => {
    test('should handle larger datasets efficiently', async () => {
      // Create larger test dataset
      const largeSourceDir = join(testDir, 'large-source')
      await fs.mkdir(largeSourceDir, { recursive: true })

      // Create multiple files and directories
      for (let i = 0; i < 10; i++) {
        const subDir = join(largeSourceDir, `dir-${i}`)
        await fs.mkdir(subDir)

        for (let j = 0; j < 5; j++) {
          const content = `File ${i}-${j} content with some data: ${'x'.repeat(100 * j)}`
          await fs.writeFile(join(subDir, `file-${j}.txt`), content)
        }
      }

      const keyPair = await ports.sign.generateKeyPair()

      const startTime = Date.now()
      const result = await ports.createByteStarCompliantBundle(largeSourceDir, keyPair.privateKey, {
        compression: 'gzip'
      })
      const endTime = Date.now()

      const processingTime = endTime - startTime

      expect(result.archive.filesProcessed).toBe(50) // 10 dirs * 5 files
      expect(result.compliance.bytestar).toBe(true)
      expect(processingTime).toBeLessThan(30000) // Should complete within 30 seconds

      console.log(`Processed ${result.archive.filesProcessed} files in ${processingTime}ms`)
    })
  })
})