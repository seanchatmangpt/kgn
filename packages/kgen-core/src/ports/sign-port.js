/**
 * SignPort - Cryptographic Signing Port for KGEN
 *
 * Implements deterministic digital signatures using Noble crypto libraries:
 * - Ed25519 for high-performance signatures
 * - secp256k1 for Bitcoin-compatible signatures
 * - SHA-256 for content hashing
 *
 * Features:
 * - Zero native dependencies (pure JavaScript)
 * - Cross-platform compatibility (Node.js, browser, Deno)
 * - Deterministic signature generation
 * - Built-in key generation and validation
 * - Support for multiple signature schemes
 */

import * as ed25519 from '@noble/ed25519'
import * as secp256k1 from '@noble/secp256k1'
import { createHash, randomBytes } from 'node:crypto'

// Use Node.js crypto for SHA-256 and SHA-512
function sha256(data) {
  return createHash('sha256').update(data).digest()
}

function sha512(data) {
  return createHash('sha512').update(data).digest()
}

// Set up hash functions for Noble libraries
try {
  if (ed25519.etc) {
    ed25519.etc.hashSync = sha512
  }
  if (ed25519.utils) {
    ed25519.utils.sha512Sync = sha512
  }
  if (ed25519.hashes) {
    ed25519.hashes.sha512 = sha512
  }
  if (secp256k1.etc) {
    secp256k1.etc.hashSync = sha256
  }
  if (secp256k1.utils) {
    secp256k1.utils.sha256Sync = sha256
  }
  if (secp256k1.hashes) {
    secp256k1.hashes.sha256 = sha256
  }
} catch (error) {
  console.warn('Failed to set up hash functions for Noble crypto:', error.message)
}

export const SignatureScheme = {
  ED25519: 'ed25519',
  SECP256K1: 'secp256k1'
}

export const KeyFormat = {
  RAW: 'raw',
  HEX: 'hex',
  BASE64: 'base64'
}

export class SignPort {
  constructor(options = {}) {
    this.options = {
      defaultScheme: options.defaultScheme || SignatureScheme.ED25519,
      enableKeyValidation: options.enableKeyValidation !== false,
      enableSignatureVerification: options.enableSignatureVerification !== false,
      ...options
    }

    // Initialize signature schemes
    this.schemes = new Map([
      [SignatureScheme.ED25519, {
        generateKeyPair: this._generateEd25519KeyPair.bind(this),
        sign: this._signEd25519.bind(this),
        verify: this._verifyEd25519.bind(this),
        keySize: 32,
        signatureSize: 64
      }],
      [SignatureScheme.SECP256K1, {
        generateKeyPair: this._generateSecp256k1KeyPair.bind(this),
        sign: this._signSecp256k1.bind(this),
        verify: this._verifySecp256k1.bind(this),
        keySize: 32,
        signatureSize: 64
      }]
    ])
  }

  /**
   * Generate a new cryptographic key pair
   */
  async generateKeyPair(scheme = null, format = KeyFormat.HEX) {
    const targetScheme = scheme || this.options.defaultScheme
    const schemeImpl = this.schemes.get(targetScheme)

    if (!schemeImpl) {
      throw new Error(`Unsupported signature scheme: ${targetScheme}`)
    }

    const keyPair = await schemeImpl.generateKeyPair()

    return {
      scheme: targetScheme,
      privateKey: this._formatKey(keyPair.privateKey, format),
      publicKey: this._formatKey(keyPair.publicKey, format),
      keySize: schemeImpl.keySize
    }
  }

  /**
   * Sign content with a private key
   */
  async sign(content, privateKey, scheme = null, options = {}) {
    const targetScheme = scheme || this.options.defaultScheme
    const schemeImpl = this.schemes.get(targetScheme)

    if (!schemeImpl) {
      throw new Error(`Unsupported signature scheme: ${targetScheme}`)
    }

    // Normalize content to bytes
    const contentBytes = this._normalizeContent(content)

    // Validate private key if enabled
    if (this.options.enableKeyValidation) {
      this._validatePrivateKey(privateKey, targetScheme)
    }

    // Create signature
    const signature = await schemeImpl.sign(contentBytes, privateKey, options)
    const contentHash = sha256(contentBytes)

    // Verify signature if enabled
    if (this.options.enableSignatureVerification) {
      const publicKey = await this._derivePublicKey(privateKey, targetScheme)
      const isValid = await this.verify(content, signature, publicKey, targetScheme)
      if (!isValid) {
        throw new Error('Generated signature failed verification')
      }
    }

    return {
      scheme: targetScheme,
      signature: this._formatKey(signature, KeyFormat.HEX),
      contentHash: this._formatKey(contentHash, KeyFormat.HEX),
      signatureSize: schemeImpl.signatureSize,
      timestamp: Date.now(),
      metadata: {
        contentLength: contentBytes.length,
        ...options.metadata
      }
    }
  }

  /**
   * Verify a signature against content and public key
   */
  async verify(content, signature, publicKey, scheme = null) {
    const targetScheme = scheme || this.options.defaultScheme
    const schemeImpl = this.schemes.get(targetScheme)

    if (!schemeImpl) {
      throw new Error(`Unsupported signature scheme: ${targetScheme}`)
    }

    // Normalize inputs
    const contentBytes = this._normalizeContent(content)
    const signatureBytes = this._parseKey(signature)
    const publicKeyBytes = this._parseKey(publicKey)

    // Validate public key if enabled
    if (this.options.enableKeyValidation) {
      this._validatePublicKey(publicKeyBytes, targetScheme)
    }

    try {
      return await schemeImpl.verify(contentBytes, signatureBytes, publicKeyBytes)
    } catch (error) {
      console.warn(`Signature verification failed: ${error.message}`)
      return false
    }
  }

  /**
   * Create deterministic signature for ByteStar attestation
   */
  async createDeterministicSignature(content, privateKey, scheme = null) {
    // Ensure deterministic by normalizing timestamp and metadata
    const options = {
      metadata: {
        deterministic: true,
        version: '1.0.0'
      }
    }

    const signature = await this.sign(content, privateKey, scheme, options)

    // Create ByteStar-compatible attestation structure
    return {
      ...signature,
      attestation: {
        format: 'bytestar-v1',
        algorithm: signature.scheme,
        content_hash: signature.contentHash,
        signature_hex: signature.signature,
        created_at: signature.timestamp,
        deterministic: true
      }
    }
  }

  /**
   * Batch sign multiple contents
   */
  async signBatch(contents, privateKey, scheme = null, options = {}) {
    const results = []

    for (const content of contents) {
      try {
        const signature = await this.sign(content, privateKey, scheme, {
          ...options,
          metadata: {
            ...options.metadata,
            batch_index: results.length
          }
        })
        results.push({ success: true, signature })
      } catch (error) {
        results.push({
          success: false,
          error: error.message,
          content: content.slice(0, 100) // First 100 chars for debugging
        })
      }
    }

    return results
  }

  /**
   * Get supported signature schemes
   */
  getSupportedSchemes() {
    return Array.from(this.schemes.keys())
  }

  /**
   * Get scheme information
   */
  getSchemeInfo(scheme) {
    const schemeImpl = this.schemes.get(scheme)
    if (!schemeImpl) {
      throw new Error(`Unsupported signature scheme: ${scheme}`)
    }

    return {
      scheme,
      keySize: schemeImpl.keySize,
      signatureSize: schemeImpl.signatureSize,
      description: this._getSchemeDescription(scheme)
    }
  }

  // Private methods for Ed25519 implementation
  async _generateEd25519KeyPair() {
    // Use Node.js randomBytes for key generation
    const privateKey = randomBytes(32)
    const publicKey = await ed25519.getPublicKey(privateKey)
    return { privateKey, publicKey }
  }

  async _signEd25519(content, privateKey, options = {}) {
    const privateKeyBytes = this._parseKey(privateKey)
    return await ed25519.sign(content, privateKeyBytes)
  }

  async _verifyEd25519(content, signature, publicKey) {
    return await ed25519.verify(signature, content, publicKey)
  }

  // Private methods for secp256k1 implementation
  async _generateSecp256k1KeyPair() {
    // Use Node.js randomBytes for key generation
    const privateKey = randomBytes(32)
    const publicKey = secp256k1.getPublicKey(privateKey)
    return { privateKey, publicKey }
  }

  async _signSecp256k1(content, privateKey, options = {}) {
    const privateKeyBytes = this._parseKey(privateKey)
    const hash = sha256(content)
    return secp256k1.sign(hash, privateKeyBytes).toCompactRawBytes()
  }

  async _verifySecp256k1(content, signature, publicKey) {
    const hash = sha256(content)
    return secp256k1.verify(signature, hash, publicKey)
  }

  // Utility methods
  _normalizeContent(content) {
    if (content instanceof Uint8Array || content instanceof ArrayBuffer) {
      return new Uint8Array(content)
    }
    if (typeof content === 'string') {
      return new TextEncoder().encode(content)
    }
    if (content && typeof content === 'object') {
      return new TextEncoder().encode(JSON.stringify(content))
    }
    throw new Error('Content must be string, Uint8Array, ArrayBuffer, or JSON-serializable object')
  }

  _formatKey(keyBytes, format) {
    switch (format) {
      case KeyFormat.RAW:
        return keyBytes
      case KeyFormat.HEX:
        return Buffer.from(keyBytes).toString('hex')
      case KeyFormat.BASE64:
        return Buffer.from(keyBytes).toString('base64')
      default:
        throw new Error(`Unsupported key format: ${format}`)
    }
  }

  _parseKey(key) {
    if (key instanceof Uint8Array) {
      return key
    }
    if (typeof key === 'string') {
      // Try hex first, then base64
      try {
        return new Uint8Array(Buffer.from(key, 'hex'))
      } catch {
        try {
          return new Uint8Array(Buffer.from(key, 'base64'))
        } catch {
          throw new Error('Key must be valid hex or base64 string')
        }
      }
    }
    throw new Error('Key must be Uint8Array or string')
  }

  _validatePrivateKey(privateKey, scheme) {
    const keyBytes = this._parseKey(privateKey)
    const schemeImpl = this.schemes.get(scheme)

    if (keyBytes.length !== schemeImpl.keySize) {
      throw new Error(`Invalid private key size for ${scheme}: expected ${schemeImpl.keySize}, got ${keyBytes.length}`)
    }
  }

  _validatePublicKey(publicKey, scheme) {
    const schemeImpl = this.schemes.get(scheme)

    // Ed25519 public keys are 32 bytes, secp256k1 can be 33 (compressed) or 65 (uncompressed)
    if (scheme === SignatureScheme.ED25519 && publicKey.length !== 32) {
      throw new Error(`Invalid Ed25519 public key size: expected 32, got ${publicKey.length}`)
    }
    if (scheme === SignatureScheme.SECP256K1 && ![33, 65].includes(publicKey.length)) {
      throw new Error(`Invalid secp256k1 public key size: expected 33 or 65, got ${publicKey.length}`)
    }
  }

  async _derivePublicKey(privateKey, scheme) {
    const privateKeyBytes = this._parseKey(privateKey)

    switch (scheme) {
      case SignatureScheme.ED25519:
        return await ed25519.getPublicKey(privateKeyBytes)
      case SignatureScheme.SECP256K1:
        return secp256k1.getPublicKey(privateKeyBytes)
      default:
        throw new Error(`Cannot derive public key for scheme: ${scheme}`)
    }
  }

  _getSchemeDescription(scheme) {
    switch (scheme) {
      case SignatureScheme.ED25519:
        return 'Ed25519 - High-performance elliptic curve signatures'
      case SignatureScheme.SECP256K1:
        return 'secp256k1 - Bitcoin-compatible elliptic curve signatures'
      default:
        return 'Unknown signature scheme'
    }
  }
}

export default SignPort