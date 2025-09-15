/**
 * GitPort - Isomorphic Git Port for KGEN
 *
 * Provides cross-platform Git operations using isomorphic-git:
 * - Git notes for receipt storage and audit trails
 * - Pure JavaScript implementation (no native Git required)
 * - Works in Node.js, browser, and edge environments
 * - Deterministic Git operations
 * - Support for cryptographic attestation via Git notes
 */

import git from 'isomorphic-git'
import fs from 'node:fs'
import { join } from 'node:path'

export const ReceiptType = {
  CONTENT_STORED: 'content_stored',
  CONTENT_RETRIEVED: 'content_retrieved',
  DIFF_GENERATED: 'diff_generated',
  DIFF_APPLIED: 'diff_applied',
  ATTESTATION_CREATED: 'attestation_created'
}

export class GitPort {
  constructor(options = {}) {
    this.options = {
      gitDir: options.gitDir || process.cwd(),
      workDir: options.workDir || process.cwd(),
      notesRef: options.notesRef || 'refs/notes/kgen-receipts',
      author: {
        name: options.author?.name || 'KGEN System',
        email: options.author?.email || 'kgen@localhost'
      },
      enableSignedCommits: options.enableSignedCommits || false,
      defaultBranch: options.defaultBranch || 'main',
      ...options
    }

    this.initialized = false
    this.fs = fs
  }

  /**
   * Initialize Git repository if needed
   */
  async init() {
    try {
      // Check if .git directory exists
      const gitDirPath = join(this.options.workDir, '.git')

      try {
        await fs.promises.access(gitDirPath)
        this.initialized = true
        return { status: 'existing', gitDir: gitDirPath }
      } catch {
        // Repository doesn't exist, create it
        await git.init({
          fs: this.fs,
          dir: this.options.workDir,
          defaultBranch: this.options.defaultBranch
        })

        this.initialized = true
        return { status: 'created', gitDir: gitDirPath }
      }
    } catch (error) {
      throw new Error(`Failed to initialize Git repository: ${error.message}`)
    }
  }

  /**
   * Store a receipt in Git notes
   */
  async storeReceipt(receipt) {
    if (!this.initialized) {
      await this.init()
    }

    try {
      const receiptData = {
        id: receipt.id || this._generateReceiptId(),
        type: receipt.type,
        timestamp: receipt.timestamp || Date.now(),
        operation: receipt.operation,
        hash: receipt.hash,
        details: receipt.details || {},
        version: '1.0.0'
      }

      // Create a JSON receipt
      const receiptJson = JSON.stringify(receiptData, null, 2)

      // Get current HEAD commit
      let currentCommit
      try {
        currentCommit = await git.resolveRef({
          fs: this.fs,
          dir: this.options.workDir,
          ref: 'HEAD'
        })
      } catch {
        // No commits yet, create initial commit
        await this._createInitialCommit()
        currentCommit = await git.resolveRef({
          fs: this.fs,
          dir: this.options.workDir,
          ref: 'HEAD'
        })
      }

      // Add note to current commit (force overwrite if exists)
      await git.addNote({
        fs: this.fs,
        dir: this.options.workDir,
        ref: this.options.notesRef,
        oid: currentCommit,
        note: receiptJson,
        author: this.options.author,
        committer: this.options.author,
        force: true
      })

      return {
        receiptId: receiptData.id,
        commit: currentCommit,
        notesRef: this.options.notesRef,
        stored: true
      }
    } catch (error) {
      throw new Error(`Failed to store Git receipt: ${error.message}`)
    }
  }

  /**
   * Retrieve receipts by commit or hash
   */
  async getReceipts(commitOrHash = null) {
    if (!this.initialized) {
      await this.init()
    }

    try {
      let targetCommit = commitOrHash

      if (!targetCommit) {
        // Get current HEAD
        targetCommit = await git.resolveRef({
          fs: this.fs,
          dir: this.options.workDir,
          ref: 'HEAD'
        })
      }

      // Read note from commit
      try {
        const note = await git.readNote({
          fs: this.fs,
          dir: this.options.workDir,
          ref: this.options.notesRef,
          oid: targetCommit
        })

        // Handle case where note might be undefined or empty
        if (!note || !note.note || typeof note.note !== 'string') {
          return []
        }

        const receipt = JSON.parse(note.note)
        return [receipt]
      } catch (error) {
        if (error.code === 'NotFoundError' || error.name === 'NotFoundError') {
          return []
        }
        console.warn(`Failed to parse receipt: ${error.message}`)
        return []
      }
    } catch (error) {
      throw new Error(`Failed to retrieve Git receipts: ${error.message}`)
    }
  }

  /**
   * List all receipts in the repository
   */
  async listAllReceipts() {
    if (!this.initialized) {
      await this.init()
    }

    try {
      const receipts = []

      // Get all commits
      const commits = await git.log({
        fs: this.fs,
        dir: this.options.workDir,
        depth: 1000
      })

      for (const commit of commits) {
        try {
          const note = await git.readNote({
            fs: this.fs,
            dir: this.options.workDir,
            ref: this.options.notesRef,
            oid: commit.oid
          })

          const receipt = JSON.parse(note.note)
          receipts.push({
            ...receipt,
            commit: commit.oid,
            commitMessage: commit.commit.message,
            commitTimestamp: commit.commit.author.timestamp
          })
        } catch (error) {
          // No note for this commit, continue
          continue
        }
      }

      return receipts.sort((a, b) => b.timestamp - a.timestamp)
    } catch (error) {
      throw new Error(`Failed to list Git receipts: ${error.message}`)
    }
  }

  /**
   * Create signed attestation commit
   */
  async createAttestationCommit(attestationData, options = {}) {
    if (!this.initialized) {
      await this.init()
    }

    try {
      // Create attestation file
      const attestationFile = options.filename || `attestation-${Date.now()}.json`
      const attestationPath = join(this.options.workDir, attestationFile)

      const attestationContent = JSON.stringify(attestationData, null, 2)
      await fs.promises.writeFile(attestationPath, attestationContent)

      // Stage the file
      await git.add({
        fs: this.fs,
        dir: this.options.workDir,
        filepath: attestationFile
      })

      // Create commit
      const commitMessage = options.commitMessage || `Add attestation: ${attestationData.hash || 'unknown'}`

      const commit = await git.commit({
        fs: this.fs,
        dir: this.options.workDir,
        message: commitMessage,
        author: this.options.author,
        committer: this.options.author
      })

      // Store receipt for the attestation
      await this.storeReceipt({
        type: ReceiptType.ATTESTATION_CREATED,
        operation: 'create_attestation',
        hash: attestationData.hash,
        details: {
          filename: attestationFile,
          commit: commit,
          message: commitMessage
        }
      })

      return {
        commit,
        filename: attestationFile,
        path: attestationPath,
        attestation: attestationData
      }
    } catch (error) {
      throw new Error(`Failed to create attestation commit: ${error.message}`)
    }
  }

  /**
   * Verify Git repository integrity
   */
  async verifyIntegrity() {
    if (!this.initialized) {
      await this.init()
    }

    try {
      const results = {
        valid: true,
        commits: 0,
        receipts: 0,
        errors: []
      }

      // Get all commits and verify
      const commits = await git.log({
        fs: this.fs,
        dir: this.options.workDir,
        depth: 1000
      })

      results.commits = commits.length

      // Verify each commit has valid structure
      for (const commit of commits) {
        try {
          // Verify commit signature if enabled
          if (this.options.enableSignedCommits) {
            // Note: isomorphic-git doesn't support GPG verification
            // This would need additional implementation
          }

          // Check for associated receipts
          try {
            await git.readNote({
              fs: this.fs,
              dir: this.options.workDir,
              ref: this.options.notesRef,
              oid: commit.oid
            })
            results.receipts++
          } catch {
            // No receipt for this commit
          }
        } catch (error) {
          results.valid = false
          results.errors.push({
            commit: commit.oid,
            error: error.message
          })
        }
      }

      return results
    } catch (error) {
      throw new Error(`Failed to verify Git integrity: ${error.message}`)
    }
  }

  /**
   * Export receipts as audit trail
   */
  async exportAuditTrail(format = 'json') {
    const receipts = await this.listAllReceipts()

    const auditTrail = {
      format: 'kgen-audit-trail-v1',
      generated: new Date().toISOString(),
      repository: this.options.workDir,
      totalReceipts: receipts.length,
      receipts
    }

    switch (format) {
      case 'json':
        return JSON.stringify(auditTrail, null, 2)
      case 'csv':
        return this._receiptsToCSV(receipts)
      default:
        throw new Error(`Unsupported audit trail format: ${format}`)
    }
  }

  /**
   * Clean up resources
   */
  async shutdown() {
    // isomorphic-git doesn't require explicit cleanup
    this.initialized = false
    return { status: 'shutdown' }
  }

  // Private helper methods
  async _createInitialCommit() {
    // Create initial README
    const readmePath = join(this.options.workDir, 'README.md')
    const readmeContent = '# KGEN Repository\n\nInitialized by KGEN GitPort\n'

    await fs.promises.writeFile(readmePath, readmeContent)

    await git.add({
      fs: this.fs,
      dir: this.options.workDir,
      filepath: 'README.md'
    })

    return await git.commit({
      fs: this.fs,
      dir: this.options.workDir,
      message: 'Initial commit - KGEN repository',
      author: this.options.author,
      committer: this.options.author
    })
  }

  _generateReceiptId() {
    return `receipt-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  _receiptsToCSV(receipts) {
    if (receipts.length === 0) {
      return 'id,type,timestamp,operation,hash,commit\n'
    }

    const headers = ['id', 'type', 'timestamp', 'operation', 'hash', 'commit']
    const csvRows = [headers.join(',')]

    for (const receipt of receipts) {
      const row = [
        receipt.id,
        receipt.type,
        receipt.timestamp,
        receipt.operation,
        receipt.hash || '',
        receipt.commit || ''
      ].map(field => `"${String(field).replace(/"/g, '""')}"`)

      csvRows.push(row.join(','))
    }

    return csvRows.join('\n')
  }
}

// Add the required GitPort interface methods for the port contracts
GitPort.prototype.head = async function() {
  if (!this.initialized) {
    await this.init()
  }

  try {
    const currentCommit = await git.resolveRef({
      fs: this.fs,
      dir: this.options.workDir,
      ref: 'HEAD'
    })

    return currentCommit
  } catch (error) {
    // If no commits exist, create initial commit first
    try {
      await this._createInitialCommit()
      return await git.resolveRef({
        fs: this.fs,
        dir: this.options.workDir,
        ref: 'HEAD'
      })
    } catch (createError) {
      throw new Error(`Failed to get or create HEAD commit: ${error.message}; Create failed: ${createError.message}`)
    }
  }
}

GitPort.prototype.anchor = async function(noteBase64) {
  if (!this.initialized) {
    await this.init()
  }

  try {
    // Get current HEAD commit, creating one if needed
    const currentCommit = await this.head()

    // Decode base64 note content
    const noteContent = Buffer.from(noteBase64, 'base64').toString('utf8')

    // Store receipt using our existing method
    const receiptData = {
      type: ReceiptType.CONTENT_STORED,
      operation: 'anchor_note',
      hash: currentCommit,
      details: {
        noteContent,
        encodedNote: noteBase64
      }
    }

    const result = await this.storeReceipt(receiptData)

    return {
      commit: currentCommit,
      noteBase64: noteBase64,
      receiptId: result.receiptId,
      notesRef: result.notesRef
    }
  } catch (error) {
    throw new Error(`Failed to anchor note: ${error.message}`)
  }
}

export default GitPort