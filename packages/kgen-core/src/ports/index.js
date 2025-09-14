/**
 * KGEN Ports - External Interface Layer
 *
 * Ports provide KGEN's interface to external systems and protocols:
 * - SignPort: Cryptographic signing with multiple algorithms
 * - GitPort: Git operations and audit trail storage
 * - PackPort: Deterministic archive creation and extraction
 *
 * All ports are designed for:
 * - Cross-platform compatibility
 * - Deterministic behavior
 * - Zero native dependencies
 * - Streaming support for large operations
 */

// Import all ports first
import { SignPort, SignatureScheme, KeyFormat } from './sign-port.js';
import { GitPort, ReceiptType } from './git-port.js';
import { PackPort, CompressionType, ArchiveFormat } from './pack-port.js';

// Export all ports - now enabled with Noble crypto dependencies
export { SignPort, SignatureScheme, KeyFormat };
export { GitPort, ReceiptType };
export { PackPort, CompressionType, ArchiveFormat };

// Factory functions for easy instantiation
export const createSignPort = (options = {}) => new SignPort(options);
export const createGitPort = (options = {}) => new GitPort(options);
export const createPackPort = (options = {}) => new PackPort(options);

/**
 * Create integrated ports system for complete workflow
 * NOW ENABLED - Essential for attestation and ByteStar compliance
 */
export async function createIntegratedPorts(options = {}) {
  const {
    signOptions = {},
    gitOptions = {},
    packOptions = {},
    enableGit = true,
    enableSigning = true,
    enablePacking = true,
    ...commonOptions
  } = options

  const ports = {}

  // Create SignPort if enabled
  if (enableSigning) {
    ports.sign = new SignPort({ ...commonOptions, ...signOptions });
  }

  // Create GitPort if enabled
  if (enableGit) {
    ports.git = new GitPort({ ...commonOptions, ...gitOptions })
    await ports.git.init()
  }

  // Create PackPort if enabled
  if (enablePacking) {
    ports.pack = new PackPort({ ...commonOptions, ...packOptions })
  }

  /**
   * Integrated workflow methods
   */
  const integratedPorts = {
    ...ports,

    /**
     * Create signed attestation with Git receipt
     */
    async createSignedAttestation(content, privateKey, options = {}) {
      if (!ports.sign || !ports.git) {
        throw new Error('Signing and Git ports required for attestation')
      }

      try {
        // Create signature
        const signature = await ports.sign.createDeterministicSignature(
          content,
          privateKey,
          options.signatureScheme
        )

        // Create Git attestation commit
        const attestation = await ports.git.createAttestationCommit(signature.attestation, {
          commitMessage: options.commitMessage || `Attestation: ${signature.contentHash}`,
          filename: options.filename || `attestation-${signature.contentHash.substring(0, 8)}.json`
        })

        return {
          signature,
          attestation,
          workflow: 'sign-and-attest',
          timestamp: Date.now()
        }
      } catch (error) {
        throw new Error(`Failed to create signed attestation: ${error.message}`)
      }
    },

    /**
     * Create and pack signed archive
     */
    async createSignedArchive(sourcePath, privateKey, options = {}) {
      if (!ports.pack || !ports.sign) {
        throw new Error('Packing and signing ports required for signed archive')
      }

      try {
        // Create archive
        const archive = await ports.pack.createArchive(sourcePath, null, options.packOptions)

        // Sign archive
        const signature = await ports.sign.sign(
          archive.buffer,
          privateKey,
          options.signatureScheme,
          { metadata: { archiveHash: archive.hash, originalSize: archive.originalSize } }
        )

        // Store Git receipt if available
        let receipt = null
        if (ports.git) {
          receipt = await ports.git.storeReceipt({
            type: 'signed_archive_created',
            operation: 'create_signed_archive',
            hash: archive.hash,
            details: {
              sourcePath,
              archiveSize: archive.size,
              signature: signature.signature
            }
          })
        }

        return {
          archive,
          signature,
          receipt,
          workflow: 'pack-and-sign',
          timestamp: Date.now()
        }
      } catch (error) {
        throw new Error(`Failed to create signed archive: ${error.message}`)
      }
    },

    /**
     * Complete ByteStar compliance workflow
     */
    async createByteStarCompliantBundle(sourcePath, privateKey, options = {}) {
      if (!ports.pack || !ports.sign || !ports.git) {
        throw new Error('All ports required for ByteStar compliance')
      }

      try {
        // Step 1: Create deterministic archive
        const archive = await ports.pack.createArchive(sourcePath, null, {
          compression: options.compression || 'gzip',
          enableDeterministic: true,
          ...options.packOptions
        })

        // Step 2: Create deterministic signature
        const signature = await ports.sign.createDeterministicSignature(
          archive.buffer,
          privateKey,
          options.signatureScheme
        )

        // Step 3: Create attestation commit
        const attestation = await ports.git.createAttestationCommit({
          ...signature.attestation,
          archive_hash: archive.hash,
          archive_size: archive.size,
          compression_ratio: archive.compressionRatio,
          bytestar_version: '1.0.0'
        }, {
          commitMessage: `ByteStar attestation: ${archive.hash.substring(0, 8)}`,
          filename: `bytestar-attestation-${Date.now()}.json`
        })

        // Step 4: Export audit trail
        const auditTrail = await ports.git.exportAuditTrail('json')

        return {
          archive,
          signature,
          attestation,
          auditTrail,
          compliance: {
            bytestar: true,
            version: '1.0.0',
            deterministic: true,
            signed: true,
            auditable: true
          },
          workflow: 'bytestar-compliance',
          timestamp: Date.now()
        }
      } catch (error) {
        throw new Error(`Failed to create ByteStar compliant bundle: ${error.message}`)
      }
    },

    /**
     * Shutdown all ports
     */
    async shutdown() {
      const results = []

      if (ports.git) {
        results.push(await ports.git.shutdown())
      }

      // Other ports don't require shutdown
      return results
    }
  }

  return integratedPorts
}

// Default export - now enabled with full functionality
export default {
  SignPort,
  GitPort,
  PackPort,
  createSignPort,
  createGitPort,
  createPackPort,
  createIntegratedPorts
}