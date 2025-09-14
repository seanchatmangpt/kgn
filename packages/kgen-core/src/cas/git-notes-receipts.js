/**
 * Git Notes Receipt System for CAS Operations
 *
 * Features:
 * - Store operation receipts in Git notes (never force-push)
 * - Immutable audit trail linked to Git commits
 * - Content-addressed receipt storage
 * - Integration with CAS operations
 * - Zero dependencies on heavy Git libraries
 * - Native Git command execution with proper error handling
 */

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const exec = promisify(execFile)

export const ReceiptType = {
  CONTENT_STORED: 'content_stored',
  CONTENT_RETRIEVED: 'content_retrieved',
  DIFF_GENERATED: 'diff_generated',
  DIFF_APPLIED: 'diff_applied',
  CONTENT_REMOVED: 'content_removed',
  SYSTEM_EVENT: 'system_event'
}

export class GitNotesReceipts {
  constructor(options = {}) {
    this.options = {
      gitDir: options.gitDir || process.cwd(),
      notesRef: options.notesRef || 'refs/notes/cas-receipts',
      enableSigning: options.enableSigning || false,
      maxReceiptSize: options.maxReceiptSize || 64 * 1024, // 64KB
      enableVerification: options.enableVerification !== false,
      ...options
    }

    // Receipt tracking
    this.receiptSequence = 0
    this.receiptCache = new Map() // commit -> receipt hash

    // Statistics
    this.stats = {
      totalReceipts: 0,
      totalVerified: 0,
      verificationFailures: 0,
      startTime: Date.now()
    }

    this.initialized = false
  }

  /**
   * Initialize Git notes receipt system
   */
  async init() {
    if (this.initialized) {
      throw new Error('Git notes receipts already initialized')
    }

    // Verify Git repository exists
    await this.verifyGitRepository()

    // Initialize notes ref if it doesn't exist
    await this.initializeNotesRef()

    // Load existing receipts count
    await this.loadReceiptStats()

    this.initialized = true

    return {
      status: 'initialized',
      gitDir: this.options.gitDir,
      notesRef: this.options.notesRef,
      totalReceipts: this.stats.totalReceipts
    }
  }

  /**
   * Store operation receipt in Git notes
   */
  async storeReceipt(operation, signal = null) {
    this.requireInitialized()

    // Create receipt
    const receipt = this.createReceipt(operation)

    // Get current HEAD commit
    const commitHash = await this.getCurrentCommit()

    // Store receipt as Git note
    const receiptHash = await this.storeGitNote(commitHash, receipt)

    // Update statistics
    this.stats.totalReceipts++
    this.receiptCache.set(commitHash, receiptHash)

    return {
      receiptId: receipt.receiptId,
      commitHash,
      receiptHash,
      timestamp: receipt.timestamp
    }
  }

  /**
   * Retrieve receipt by commit hash
   */
  async getReceipt(commitHash, signal = null) {
    this.requireInitialized()

    try {
      // Check cache first
      if (this.receiptCache.has(commitHash)) {
        const receiptHash = this.receiptCache.get(commitHash)
        // Verify receipt still exists
        const receipt = await this.getGitNote(commitHash)
        if (receipt && this.generateReceiptHash(receipt) === receiptHash) {
          return receipt
        }
      }

      // Retrieve from Git notes
      const receipt = await this.getGitNote(commitHash)

      if (receipt && this.options.enableVerification) {
        // Verify receipt integrity
        const isValid = await this.verifyReceipt(receipt, commitHash)
        if (!isValid) {
          this.stats.verificationFailures++
          throw new Error(`Receipt verification failed for commit ${commitHash}`)
        }
        this.stats.totalVerified++
      }

      return receipt

    } catch (error) {
      throw new Error(`Failed to retrieve receipt: ${error.message}`)
    }
  }

  /**
   * List all receipts with filtering
   */
  async listReceipts(criteria = {}) {
    this.requireInitialized()

    const {
      operation,
      receiptType,
      startTime,
      endTime,
      limit = 100,
      offset = 0
    } = criteria

    try {
      // Get all commits with notes
      const commitsWithNotes = await this.getCommitsWithNotes()

      const receipts = []

      for (const commitHash of commitsWithNotes) {
        try {
          const receipt = await this.getReceipt(commitHash)

          if (receipt) {
            // Apply filters
            if (operation && receipt.operation !== operation) continue
            if (receiptType && receipt.receiptType !== receiptType) continue
            if (startTime && receipt.timestamp < startTime) continue
            if (endTime && receipt.timestamp > endTime) continue

            receipts.push({
              ...receipt,
              commitHash
            })

            // Apply limit
            if (receipts.length >= (limit + offset)) break
          }
        } catch (error) {
          console.warn(`Failed to read receipt for commit ${commitHash}:`, error.message)
        }
      }

      return receipts.slice(offset, offset + limit)

    } catch (error) {
      throw new Error(`Failed to list receipts: ${error.message}`)
    }
  }

  /**
   * Verify receipt chain integrity
   */
  async verifyReceiptChain(fromCommit = null, toCommit = null) {
    this.requireInitialized()

    const commitsWithNotes = await this.getCommitsWithNotes()
    const verificationResults = []

    for (const commitHash of commitsWithNotes) {
      // Apply commit range filter
      if (fromCommit && commitHash < fromCommit) continue
      if (toCommit && commitHash > toCommit) continue

      try {
        const receipt = await this.getGitNote(commitHash)
        const isValid = receipt ? await this.verifyReceipt(receipt, commitHash) : false

        verificationResults.push({
          commitHash,
          receiptId: receipt?.receiptId,
          isValid,
          timestamp: receipt?.timestamp,
          operation: receipt?.operation
        })

        if (isValid) {
          this.stats.totalVerified++
        } else {
          this.stats.verificationFailures++
        }

      } catch (error) {
        verificationResults.push({
          commitHash,
          isValid: false,
          error: error.message
        })
        this.stats.verificationFailures++
      }
    }

    return {
      totalChecked: verificationResults.length,
      validReceipts: verificationResults.filter(r => r.isValid).length,
      invalidReceipts: verificationResults.filter(r => !r.isValid).length,
      results: verificationResults
    }
  }

  /**
   * Export receipts to external format
   */
  async exportReceipts(format = 'json', outputPath = null) {
    this.requireInitialized()

    const receipts = await this.listReceipts({ limit: Infinity })

    let output
    switch (format.toLowerCase()) {
      case 'json':
        output = JSON.stringify(receipts, null, 2)
        break
      case 'csv':
        output = this.convertToCSV(receipts)
        break
      case 'ndjson':
        output = receipts.map(r => JSON.stringify(r)).join('\\n')
        break
      default:
        throw new Error(`Unsupported export format: ${format}`)
    }

    if (outputPath) {
      const { promises: fs } = await import('node:fs')
      await fs.writeFile(outputPath, output, 'utf8')
      return { exported: receipts.length, outputPath }
    }

    return { exported: receipts.length, output }
  }

  /**
   * Get system statistics
   */
  async getStats() {
    const uptime = Date.now() - this.stats.startTime

    return {
      ...this.stats,
      uptime,
      notesRef: this.options.notesRef,
      cacheSize: this.receiptCache.size,
      verificationRate: this.stats.totalReceipts > 0 ?
        (this.stats.totalVerified / this.stats.totalReceipts) * 100 : 0
    }
  }

  // Private methods

  requireInitialized() {
    if (!this.initialized) {
      throw new Error('Git notes receipts not initialized. Call init() first.')
    }
  }

  createReceipt(operation) {
    const receipt = {
      receiptId: `receipt-${++this.receiptSequence}-${Date.now()}`,
      timestamp: Date.now(),
      receiptType: operation.type || ReceiptType.SYSTEM_EVENT,
      operation: operation.operation || 'unknown',
      operationId: operation.operationId,
      details: {
        ...operation.details,
        casHash: operation.hash,
        size: operation.size,
        contentType: operation.contentType
      },
      metadata: {
        version: '1.0',
        generator: 'kgen-cas-receipts',
        gitDir: this.options.gitDir
      }
    }

    // Add receipt hash for integrity verification
    receipt.receiptHash = this.generateReceiptHash(receipt)

    return receipt
  }

  generateReceiptHash(receipt) {
    const content = JSON.stringify({
      receiptId: receipt.receiptId,
      timestamp: receipt.timestamp,
      receiptType: receipt.receiptType,
      operation: receipt.operation,
      operationId: receipt.operationId,
      details: receipt.details
    })

    return createHash('sha256').update(content, 'utf8').digest('hex')
  }

  async verifyReceipt(receipt, commitHash) {
    if (!receipt || !receipt.receiptHash) {
      return false
    }

    // Verify receipt hash
    const expectedHash = this.generateReceiptHash(receipt)
    if (receipt.receiptHash !== expectedHash) {
      return false
    }

    // Verify commit still exists
    try {
      await this.runGitCommand(['rev-parse', '--verify', commitHash])
      return true
    } catch {
      return false
    }
  }

  async verifyGitRepository() {
    try {
      await this.runGitCommand(['rev-parse', '--git-dir'])
    } catch (error) {
      throw new Error(`Not a Git repository: ${this.options.gitDir}`)
    }
  }

  async initializeNotesRef() {
    try {
      // Check if notes ref exists
      await this.runGitCommand(['show-ref', this.options.notesRef])
    } catch {
      // Create empty notes ref
      try {
        const emptyTreeHash = await this.runGitCommand(['hash-object', '-t', 'tree', '/dev/null'])
        await this.runGitCommand([
          'update-ref',
          this.options.notesRef,
          emptyTreeHash.stdout.trim()
        ])
      } catch (error) {
        console.warn(`Failed to initialize notes ref: ${error.message}`)
      }
    }
  }

  async loadReceiptStats() {
    try {
      const commitsWithNotes = await this.getCommitsWithNotes()
      this.stats.totalReceipts = commitsWithNotes.length
    } catch (error) {
      console.warn(`Failed to load receipt stats: ${error.message}`)
      this.stats.totalReceipts = 0
    }
  }

  async getCurrentCommit() {
    try {
      const result = await this.runGitCommand(['rev-parse', 'HEAD'])
      return result.stdout.trim()
    } catch (error) {
      throw new Error(`Failed to get current commit: ${error.message}`)
    }
  }

  async storeGitNote(commitHash, receipt) {
    const receiptContent = JSON.stringify(receipt, null, 2)

    if (receiptContent.length > this.options.maxReceiptSize) {
      throw new Error(`Receipt too large: ${receiptContent.length} bytes`)
    }

    try {
      const args = ['notes', '--ref', this.options.notesRef, 'add', '-m', receiptContent]

      if (this.options.enableSigning) {
        args.push('-S') // GPG sign the note
      }

      args.push(commitHash)

      await this.runGitCommand(args)

      return this.generateReceiptHash(receipt)

    } catch (error) {
      throw new Error(`Failed to store Git note: ${error.message}`)
    }
  }

  async getGitNote(commitHash) {
    try {
      const result = await this.runGitCommand([
        'notes',
        '--ref',
        this.options.notesRef,
        'show',
        commitHash
      ])

      return JSON.parse(result.stdout.trim())

    } catch (error) {
      // Note doesn't exist or is invalid
      return null
    }
  }

  async getCommitsWithNotes() {
    try {
      const result = await this.runGitCommand([
        'notes',
        '--ref',
        this.options.notesRef,
        'list'
      ])

      if (!result.stdout.trim()) {
        return []
      }

      return result.stdout
        .trim()
        .split('\\n')
        .map(line => line.split(' ')[1])
        .filter(Boolean)

    } catch (error) {
      return []
    }
  }

  async runGitCommand(args, options = {}) {
    try {
      const result = await exec('git', args, {
        cwd: this.options.gitDir,
        maxBuffer: 1024 * 1024, // 1MB
        timeout: 30000, // 30 seconds
        ...options
      })

      return result

    } catch (error) {
      throw new Error(`Git command failed: ${error.message}`)
    }
  }

  convertToCSV(receipts) {
    if (receipts.length === 0) {
      return 'receiptId,timestamp,receiptType,operation,operationId,commitHash\\n'
    }

    const headers = Object.keys(receipts[0]).join(',')
    const rows = receipts.map(receipt => {
      return Object.values(receipt).map(value => {
        if (typeof value === 'object') {
          return JSON.stringify(value).replace(/"/g, '""')
        }
        return String(value).replace(/"/g, '""')
      }).join(',')
    })

    return headers + '\\n' + rows.join('\\n')
  }

  /**
   * Shutdown Git notes receipt system
   */
  async shutdown() {
    if (!this.initialized) return

    // Clear cache
    this.receiptCache.clear()

    this.initialized = false
  }
}

export default GitNotesReceipts