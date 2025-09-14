import { describe, test, expect, beforeEach } from 'vitest'
import { SignPort, SignatureScheme, KeyFormat } from '../../src/ports/sign-port.js'

describe('SignPort Tests', () => {
  let signPort

  beforeEach(() => {
    signPort = new SignPort()
  })

  describe('Key Generation', () => {
    test('should generate Ed25519 key pair', async () => {
      const keyPair = await signPort.generateKeyPair(SignatureScheme.ED25519)

      expect(keyPair.scheme).toBe(SignatureScheme.ED25519)
      expect(keyPair.privateKey).toHaveLength(64) // 32 bytes in hex
      expect(keyPair.publicKey).toHaveLength(64)  // 32 bytes in hex
      expect(keyPair.keySize).toBe(32)
    })

    test('should generate secp256k1 key pair', async () => {
      const keyPair = await signPort.generateKeyPair(SignatureScheme.SECP256K1)

      expect(keyPair.scheme).toBe(SignatureScheme.SECP256K1)
      expect(keyPair.privateKey).toHaveLength(64) // 32 bytes in hex
      expect(keyPair.publicKey).toHaveLength(66)  // 33 bytes compressed in hex
      expect(keyPair.keySize).toBe(32)
    })

    test('should support different key formats', async () => {
      const hexPair = await signPort.generateKeyPair(SignatureScheme.ED25519, KeyFormat.HEX)
      const base64Pair = await signPort.generateKeyPair(SignatureScheme.ED25519, KeyFormat.BASE64)
      const rawPair = await signPort.generateKeyPair(SignatureScheme.ED25519, KeyFormat.RAW)

      expect(typeof hexPair.privateKey).toBe('string')
      expect(typeof base64Pair.privateKey).toBe('string')
      expect(rawPair.privateKey).toBeInstanceOf(Uint8Array)
    })
  })

  describe('Signing and Verification', () => {
    test('should sign and verify Ed25519 signatures', async () => {
      const keyPair = await signPort.generateKeyPair(SignatureScheme.ED25519)
      const content = 'Hello, KGEN!'

      const signature = await signPort.sign(content, keyPair.privateKey, SignatureScheme.ED25519)

      expect(signature.scheme).toBe(SignatureScheme.ED25519)
      expect(signature.signature).toHaveLength(128) // 64 bytes in hex
      expect(signature.contentHash).toHaveLength(64) // SHA-256 hash in hex

      const isValid = await signPort.verify(content, signature.signature, keyPair.publicKey, SignatureScheme.ED25519)
      expect(isValid).toBe(true)
    })

    test('should sign and verify secp256k1 signatures', async () => {
      const keyPair = await signPort.generateKeyPair(SignatureScheme.SECP256K1)
      const content = 'Hello, KGEN!'

      const signature = await signPort.sign(content, keyPair.privateKey, SignatureScheme.SECP256K1)

      expect(signature.scheme).toBe(SignatureScheme.SECP256K1)
      expect(signature.signature).toHaveLength(128) // 64 bytes in hex
      expect(signature.contentHash).toHaveLength(64) // SHA-256 hash in hex

      const isValid = await signPort.verify(content, signature.signature, keyPair.publicKey, SignatureScheme.SECP256K1)
      expect(isValid).toBe(true)
    })

    test('should reject invalid signatures', async () => {
      const keyPair = await signPort.generateKeyPair(SignatureScheme.ED25519)
      const content = 'Hello, KGEN!'

      const signature = await signPort.sign(content, keyPair.privateKey)
      const tamperedSignature = signature.signature.replace('a', 'b')

      const isValid = await signPort.verify(content, tamperedSignature, keyPair.publicKey)
      expect(isValid).toBe(false)
    })

    test('should handle different content types', async () => {
      const keyPair = await signPort.generateKeyPair()

      // Test string content
      const stringSignature = await signPort.sign('string content', keyPair.privateKey)
      expect(stringSignature.signature).toBeDefined()

      // Test binary content
      const binaryContent = new Uint8Array([1, 2, 3, 4, 5])
      const binarySignature = await signPort.sign(binaryContent, keyPair.privateKey)
      expect(binarySignature.signature).toBeDefined()

      // Test JSON content
      const jsonContent = { key: 'value', number: 42 }
      const jsonSignature = await signPort.sign(jsonContent, keyPair.privateKey)
      expect(jsonSignature.signature).toBeDefined()
    })
  })

  describe('Deterministic Signatures', () => {
    test('should create ByteStar-compliant deterministic signatures', async () => {
      const keyPair = await signPort.generateKeyPair(SignatureScheme.ED25519)
      const content = 'Deterministic content'

      const signature = await signPort.createDeterministicSignature(content, keyPair.privateKey)

      expect(signature.attestation).toBeDefined()
      expect(signature.attestation.format).toBe('bytestar-v1')
      expect(signature.attestation.algorithm).toBe(SignatureScheme.ED25519)
      expect(signature.attestation.deterministic).toBe(true)
      expect(signature.attestation.content_hash).toBe(signature.contentHash)
    })
  })

  describe('Batch Operations', () => {
    test('should sign multiple contents in batch', async () => {
      const keyPair = await signPort.generateKeyPair()
      const contents = ['Content 1', 'Content 2', 'Content 3']

      const results = await signPort.signBatch(contents, keyPair.privateKey)

      expect(results).toHaveLength(3)
      results.forEach((result, index) => {
        expect(result.success).toBe(true)
        expect(result.signature.signature).toBeDefined()
        expect(result.signature.metadata.batch_index).toBe(index)
      })
    })

    test('should handle batch signing errors gracefully', async () => {
      const keyPair = await signPort.generateKeyPair()
      const contents = ['Valid content', null, 'Another valid content']

      const results = await signPort.signBatch(contents, keyPair.privateKey)

      expect(results).toHaveLength(3)
      expect(results[0].success).toBe(true)
      expect(results[1].success).toBe(false)
      expect(results[1].error).toBeDefined()
      expect(results[2].success).toBe(true)
    })
  })

  describe('Utility Methods', () => {
    test('should return supported schemes', () => {
      const schemes = signPort.getSupportedSchemes()

      expect(schemes).toContain(SignatureScheme.ED25519)
      expect(schemes).toContain(SignatureScheme.SECP256K1)
    })

    test('should provide scheme information', () => {
      const ed25519Info = signPort.getSchemeInfo(SignatureScheme.ED25519)

      expect(ed25519Info.scheme).toBe(SignatureScheme.ED25519)
      expect(ed25519Info.keySize).toBe(32)
      expect(ed25519Info.signatureSize).toBe(64)
      expect(ed25519Info.description).toContain('Ed25519')
    })

    test('should throw error for unsupported schemes', () => {
      expect(() => {
        signPort.getSchemeInfo('unsupported')
      }).toThrow('Unsupported signature scheme')
    })
  })
})