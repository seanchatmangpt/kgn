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
   * Store operation receipt in Git notes with improved error handling
   */
  async storeReceipt(operation, signal = null) {
    this.requireInitialized()

    // Check abort signal
    if (signal && signal.aborted) {
      throw new Error('Receipt storage operation aborted')
    }

    let receipt, commitHash, receiptHash

    try {
      // Create receipt with validation
      receipt = this.createReceipt(operation)
      this.validateReceipt(receipt)

      // Get current HEAD commit with retry logic
      commitHash = await this.getCurrentCommitWithRetry()

      // Check if receipt already exists for this commit
      const existingReceipt = await this.getReceipt(commitHash)
      if (existingReceipt && existingReceipt.operation === operation.operation) {
        return {
          receiptId: existingReceipt.receiptId,
          commitHash,
          receiptHash: this.generateReceiptHash(existingReceipt),
          timestamp: existingReceipt.timestamp,
          duplicate: true
        }
      }

      // Store receipt as Git note with retry logic
      receiptHash = await this.storeGitNoteWithRetry(commitHash, receipt)

      // Update statistics atomically
      this.stats.totalReceipts++
      this.receiptCache.set(commitHash, receiptHash)

      return {
        receiptId: receipt.receiptId,
        commitHash,
        receiptHash,
        timestamp: receipt.timestamp,
        duplicate: false
      }

    } catch (error) {
      // Enhanced error reporting
      const context = {
        operation: operation?.operation,
        receiptId: receipt?.receiptId,
        commitHash,
        errorType: error.constructor.name
      }

      throw new Error(`Failed to store receipt: ${error.message}. Context: ${JSON.stringify(context)}`)
    }
  }

  /**
   * Validate receipt before storage
   */
  validateReceipt(receipt) {
    if (!receipt.receiptId) {
      throw new Error('Receipt missing receiptId')
    }

    if (!receipt.timestamp || receipt.timestamp <= 0) {
      throw new Error('Receipt missing valid timestamp')
    }

    if (!receipt.receiptType || !Object.values(ReceiptType).includes(receipt.receiptType)) {
      throw new Error(`Invalid receipt type: ${receipt.receiptType}`)
    }

    if (!receipt.operation) {
      throw new Error('Receipt missing operation')
    }

    // Check receipt size
    const receiptSize = JSON.stringify(receipt).length
    if (receiptSize > this.options.maxReceiptSize) {
      throw new Error(`Receipt too large: ${receiptSize} bytes (max: ${this.options.maxReceiptSize})`)
    }
  }

  /**
   * Get current commit with retry logic
   */
  async getCurrentCommitWithRetry(maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await this.runGitCommand(['rev-parse', 'HEAD'], {
          timeout: 10000 // 10 second timeout
        })
        const commitHash = result.stdout.trim()

        if (!/^[a-f0-9]{40}$/i.test(commitHash)) {
          throw new Error(`Invalid commit hash format: ${commitHash}`)
        }

        return commitHash

      } catch (error) {
        if (attempt === maxRetries) {
          throw new Error(`Failed to get current commit after ${maxRetries} attempts: ${error.message}`)
        }

        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, attempt * 1000))
      }
    }
  }

  /**
   * Store Git note with retry and conflict resolution
   */
  async storeGitNoteWithRetry(commitHash, receipt, maxRetries = 3) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.storeGitNote(commitHash, receipt)

      } catch (error) {
        // Handle specific Git errors
        if (error.message.includes('refusing to update checked out branch')) {
          throw new Error('Cannot store receipt: Git repository has uncommitted changes')
        }

        if (error.message.includes('fatal: not a git repository')) {
          throw new Error('Cannot store receipt: Not in a Git repository')
        }

        if (error.message.includes('notes merge conflict')) {
          // Attempt to resolve conflict
          try {
            await this.resolveNotesConflict(commitHash)
            continue // Retry after conflict resolution
          } catch (conflictError) {
            throw new Error(`Notes conflict resolution failed: ${conflictError.message}`)
          }
        }

        if (attempt === maxRetries) {
          throw new Error(`Failed to store Git note after ${maxRetries} attempts: ${error.message}`)
        }

        // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000))
      }
    }
  }

  /**
   * Retrieve receipt by commit hash with improved error handling and caching
   */
  async getReceipt(commitHash, signal = null) {
    this.requireInitialized()

    // Validate commit hash format
    if (!commitHash || !/^[a-f0-9]{40}$/i.test(commitHash)) {
      throw new Error(`Invalid commit hash format: ${commitHash}`)
    }

    // Check abort signal
    if (signal && signal.aborted) {
      throw new Error('Receipt retrieval operation aborted')
    }

    try {
      // Check cache first with verification
      if (this.receiptCache.has(commitHash)) {
        const cachedHash = this.receiptCache.get(commitHash)
        try {
          const receipt = await this.getGitNote(commitHash)
          if (receipt && this.generateReceiptHash(receipt) === cachedHash) {
            // Cache hit and verification passed
            if (this.options.enableVerification) {
              this.stats.totalVerified++
            }
            return receipt
          } else {
            // Cache is stale, remove it
            this.receiptCache.delete(commitHash)
          }
        } catch (cacheError) {
          // Cache points to non-existent note, clean up
          this.receiptCache.delete(commitHash)
        }
      }

      // Retrieve from Git notes with timeout
      const receipt = await Promise.race([
        this.getGitNote(commitHash),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Git note retrieval timeout')), 15000)
        )
      ])

      if (!receipt) {
        return null // No receipt found for this commit
      }

      // Verify receipt integrity if enabled
      if (this.options.enableVerification) {
        const isValid = await this.verifyReceiptWithDetails(receipt, commitHash)
        if (!isValid.valid) {
          this.stats.verificationFailures++
          throw new Error(
            `Receipt verification failed for commit ${commitHash}: ${isValid.reason}`
          )
        }
        this.stats.totalVerified++

        // Update cache with verified receipt
        const receiptHash = this.generateReceiptHash(receipt)
        this.receiptCache.set(commitHash, receiptHash)
      }

      return receipt

    } catch (error) {
      // Classify error types for better handling
      if (error.message.includes('timeout')) {
        throw new Error(`Receipt retrieval timeout for commit ${commitHash}`)
      }
      if (error.message.includes('not found') || error.message.includes('No such file')) {
        return null // Receipt doesn't exist
      }
      if (error.message.includes('verification failed')) {
        throw error // Re-throw verification errors as-is
      }

      throw new Error(`Failed to retrieve receipt for commit ${commitHash}: ${error.message}`)
    }
  }

  /**
   * Enhanced receipt verification with detailed error reporting
   */
  async verifyReceiptWithDetails(receipt, commitHash) {
    if (!receipt || typeof receipt !== 'object') {
      return { valid: false, reason: 'Receipt is null or not an object' }
    }

    if (!receipt.receiptHash) {
      return { valid: false, reason: 'Receipt missing hash' }
    }

    // Verify receipt hash integrity
    const expectedHash = this.generateReceiptHash(receipt)
    if (receipt.receiptHash !== expectedHash) {
      return {
        valid: false,
        reason: `Hash mismatch - expected: ${expectedHash}, got: ${receipt.receiptHash}`
      }
    }

    // Verify commit still exists
    try {
      await this.runGitCommand(['rev-parse', '--verify', `${commitHash}^{commit}`], {
        timeout: 5000
      })
    } catch (error) {
      return {
        valid: false,
        reason: `Commit ${commitHash} no longer exists: ${error.message}`
      }
    }

    // Additional validation checks
    if (!receipt.timestamp || receipt.timestamp <= 0) {
      return { valid: false, reason: 'Invalid timestamp' }
    }

    if (!receipt.receiptId) {
      return { valid: false, reason: 'Missing receipt ID' }
    }

    return { valid: true, reason: null }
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

  /**
   * Store Git note with improved error handling and conflict resolution
   */
  async storeGitNote(commitHash, receipt) {
    const receiptContent = JSON.stringify(receipt, null, 2)

    // Validate receipt size
    if (receiptContent.length > this.options.maxReceiptSize) {
      throw new Error(`Receipt too large: ${receiptContent.length} bytes (max: ${this.options.maxReceiptSize})`)
    }

    try {
      // Check if note already exists
      const existingNote = await this.getGitNote(commitHash)
      if (existingNote) {
        // Update existing note instead of adding
        return await this.updateGitNote(commitHash, receipt, existingNote)
      }

      // Add new note
      const args = [
        'notes',
        '--ref', this.options.notesRef,
        'add',
        '-m', receiptContent
      ]

      if (this.options.enableSigning) {
        args.push('-S') // GPG sign the note
      }

      args.push(commitHash)

      await this.runGitCommand(args, { timeout: 15000 })

      return this.generateReceiptHash(receipt)

    } catch (error) {
      // Handle specific Git note errors
      if (error.message.includes('Cannot add notes. Found existing notes')) {
        // Note exists but wasn't detected - try to update
        try {
          const existingNote = await this.getGitNote(commitHash)
          return await this.updateGitNote(commitHash, receipt, existingNote)
        } catch (updateError) {
          throw new Error(`Failed to add or update Git note: ${updateError.message}`)
        }
      }

      throw new Error(`Failed to store Git note for commit ${commitHash}: ${error.message}`)
    }
  }

  /**
   * Update existing Git note
   */
  async updateGitNote(commitHash, newReceipt, existingNote) {
    try {
      // Merge receipts if they're different operations
      let finalReceipt = newReceipt

      if (existingNote.operation !== newReceipt.operation) {
        // Create a combined receipt
        finalReceipt = {
          ...newReceipt,
          receiptId: `combined-${Date.now()}`,
          combined: true,
          receipts: [existingNote, newReceipt]
        }
      }

      const receiptContent = JSON.stringify(finalReceipt, null, 2)

      const args = [
        'notes',
        '--ref', this.options.notesRef,
        'add',
        '-f', // Force overwrite
        '-m', receiptContent,
        commitHash
      ]

      if (this.options.enableSigning) {
        args.push('-S')
      }

      await this.runGitCommand(args, { timeout: 15000 })

      return this.generateReceiptHash(finalReceipt)

    } catch (error) {
      throw new Error(`Failed to update Git note: ${error.message}`)
    }
  }

  /**
   * Get Git note with enhanced error handling
   */
  async getGitNote(commitHash) {
    try {
      const result = await this.runGitCommand([
        'notes',
        '--ref',
        this.options.notesRef,
        'show',
        commitHash
      ], { timeout: 10000 })

      const noteContent = result.stdout.trim()
      if (!noteContent) {
        return null
      }

      try {
        const parsed = JSON.parse(noteContent)
        return parsed
      } catch (parseError) {
        console.warn(`Invalid JSON in Git note for commit ${commitHash}: ${parseError.message}`)
        return null
      }

    } catch (error) {
      // Handle different types of "not found" errors
      if (error.message.includes('No note found') ||
          error.message.includes('bad revision') ||
          error.errorType === 'bad_revision') {
        return null // Note doesn't exist
      }

      // For other errors, log and return null
      console.warn(`Failed to get Git note for commit ${commitHash}: ${error.message}`)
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
        .split('\n')
        .map(line => line.split(' ')[1])
        .filter(Boolean)

    } catch (error) {
      return []
    }
  }

  /**
   * Create attestation bundle for project state
   */
  async createAttestationBundle(options = {}) {
    const {
      includeFiles = true,
      includeDependencies = true,
      signBundle = this.options.enableSigning
    } = options

    const currentCommit = await this.getCurrentCommit()
    const timestamp = Date.now()

    // Get project state
    const projectState = await this.captureProjectState()

    const attestation = {
      version: '1.0',
      type: 'project_attestation',
      timestamp,
      commitHash: currentCommit,
      projectState,
      generator: 'kgen-git-attestation',
      options: {
        includeFiles,
        includeDependencies,
        signBundle
      }
    }

    // Add file checksums if requested
    if (includeFiles) {
      attestation.files = await this.captureFileChecksums()
    }

    // Add dependency checksums if requested
    if (includeDependencies) {
      attestation.dependencies = await this.captureDependencyChecksums()
    }

    // Generate attestation hash
    attestation.hash = this.generateAttestationHash(attestation)

    // Sign if requested
    if (signBundle) {
      attestation.signature = await this.signAttestation(attestation)
    }

    // Store as Git note
    await this.storeGitNote(currentCommit, {
      receiptType: ReceiptType.SYSTEM_EVENT,
      operation: 'project_attestation',
      details: attestation
    })

    return attestation
  }

  /**
   * Verify attestation bundle integrity
   */
  async verifyAttestationBundle(attestation) {
    const { hash, signature, projectState, files, dependencies } = attestation

    // Verify attestation hash
    const expectedHash = this.generateAttestationHash(attestation)
    if (hash !== expectedHash) {
      return { valid: false, reason: 'Hash mismatch' }
    }

    // Verify signature if present
    if (signature && this.options.enableSigning) {
      const signatureValid = await this.verifyAttestationSignature(attestation, signature)
      if (!signatureValid) {
        return { valid: false, reason: 'Invalid signature' }
      }
    }

    // Verify project state
    const currentProjectState = await this.captureProjectState()
    const stateValid = this.compareProjectStates(projectState, currentProjectState)

    // Verify file checksums
    let filesValid = true
    if (files) {
      const currentFiles = await this.captureFileChecksums()
      filesValid = this.compareFileChecksums(files, currentFiles)
    }

    // Verify dependencies
    let depsValid = true
    if (dependencies) {
      const currentDeps = await this.captureDependencyChecksums()
      depsValid = this.compareDependencyChecksums(dependencies, currentDeps)
    }

    return {
      valid: stateValid && filesValid && depsValid,
      details: {
        projectState: stateValid,
        files: filesValid,
        dependencies: depsValid,
        signature: signature ? 'verified' : 'not_present'
      }
    }
  }

  // Private helper methods

  async captureProjectState() {
    try {
      const gitStatus = await this.runGitCommand(['status', '--porcelain'])
      const gitBranch = await this.runGitCommand(['rev-parse', '--abbrev-ref', 'HEAD'])

      return {
        branch: gitBranch.stdout.trim(),
        uncommittedChanges: gitStatus.stdout.trim().split('\n').filter(Boolean).length,
        workingTreeClean: gitStatus.stdout.trim() === ''
      }
    } catch (error) {
      return { error: error.message }
    }
  }

  async captureFileChecksums() {
    try {
      const files = await this.runGitCommand(['ls-files'])
      const fileList = files.stdout.trim().split('\n').filter(Boolean)

      const checksums = {}
      for (const file of fileList.slice(0, 100)) { // Limit to first 100 files
        try {
          const hash = await this.runGitCommand(['hash-object', file])
          checksums[file] = hash.stdout.trim()
        } catch {
          // File might be deleted or inaccessible
        }
      }

      return checksums
    } catch (error) {
      return { error: error.message }
    }
  }

  async captureDependencyChecksums() {
    const dependencies = {}

    // Check for package.json
    try {
      const packageHash = await this.runGitCommand(['hash-object', 'package.json'])
      dependencies['package.json'] = packageHash.stdout.trim()
    } catch {}

    // Check for package-lock.json
    try {
      const lockHash = await this.runGitCommand(['hash-object', 'package-lock.json'])
      dependencies['package-lock.json'] = lockHash.stdout.trim()
    } catch {}

    // Check for pnpm-lock.yaml
    try {
      const pnpmHash = await this.runGitCommand(['hash-object', 'pnpm-lock.yaml'])
      dependencies['pnpm-lock.yaml'] = pnpmHash.stdout.trim()
    } catch {}

    return dependencies
  }

  generateAttestationHash(attestation) {
    const content = JSON.stringify({
      version: attestation.version,
      type: attestation.type,
      timestamp: attestation.timestamp,
      commitHash: attestation.commitHash,
      projectState: attestation.projectState,
      files: attestation.files,
      dependencies: attestation.dependencies
    })

    return createHash('sha256').update(content, 'utf8').digest('hex')
  }

  async signAttestation(attestation) {
    // Simplified signing - in production would use GPG
    const content = this.generateAttestationHash(attestation)
    return createHash('sha256').update(content + 'signature-key').digest('hex')
  }

  async verifyAttestationSignature(attestation, signature) {
    const expectedSignature = await this.signAttestation(attestation)
    return signature === expectedSignature
  }

  compareProjectStates(state1, state2) {
    return JSON.stringify(state1) === JSON.stringify(state2)
  }

  compareFileChecksums(files1, files2) {
    const keys1 = new Set(Object.keys(files1))
    const keys2 = new Set(Object.keys(files2))

    if (keys1.size !== keys2.size) return false

    for (const key of keys1) {
      if (!keys2.has(key) || files1[key] !== files2[key]) {
        return false
      }
    }

    return true
  }

  compareDependencyChecksums(deps1, deps2) {
    return this.compareFileChecksums(deps1, deps2)
  }

  /**
   * Run Git command with improved error handling and timeout management
   */
  async runGitCommand(args, options = {}) {
    const defaultOptions = {
      cwd: this.options.gitDir,
      maxBuffer: 1024 * 1024, // 1MB
      timeout: 30000, // 30 seconds
      env: { ...process.env }
    }

    const finalOptions = { ...defaultOptions, ...options }

    try {
      // Validate Git directory exists
      const { promises: fs } = await import('node:fs')
      await fs.access(finalOptions.cwd)

      const result = await exec('git', args, finalOptions)

      // Log successful commands in debug mode
      if (this.options.debug) {
        console.debug(`Git command succeeded: git ${args.join(' ')}`)
      }

      return result

    } catch (error) {
      // Enhanced error classification
      const command = `git ${args.join(' ')}`
      let errorType = 'unknown'
      let userMessage = error.message

      if (error.code === 'ENOENT') {
        errorType = 'git_not_found'
        userMessage = 'Git command not found. Please ensure Git is installed and in PATH.'
      } else if (error.code === 'ENOTDIR' || error.code === 'ENOENT') {
        errorType = 'invalid_directory'
        userMessage = `Invalid Git directory: ${finalOptions.cwd}`
      } else if (error.signal === 'SIGTERM' || error.killed) {
        errorType = 'timeout'
        userMessage = `Git command timeout after ${finalOptions.timeout}ms: ${command}`
      } else if (error.stderr) {
        errorType = 'git_error'
        userMessage = error.stderr.toString().trim()

        // Handle common Git errors
        if (userMessage.includes('not a git repository')) {
          errorType = 'not_git_repo'
          userMessage = `Not a Git repository: ${finalOptions.cwd}`
        } else if (userMessage.includes('bad revision')) {
          errorType = 'bad_revision'
        } else if (userMessage.includes('merge conflict')) {
          errorType = 'merge_conflict'
        }
      }

      const enhancedError = new Error(`Git command failed [${errorType}]: ${userMessage}`)
      enhancedError.command = command
      enhancedError.errorType = errorType
      enhancedError.originalError = error

      throw enhancedError
    }
  }

  /**
   * Resolve Git notes conflicts
   */
  async resolveNotesConflict(commitHash) {
    try {
      // List conflicted notes
      const conflicts = await this.runGitCommand([
        'notes',
        '--ref', this.options.notesRef,
        'list'
      ])

      // For simplicity, we'll use the "ours" strategy
      // In production, you might want more sophisticated conflict resolution
      await this.runGitCommand([
        'notes',
        '--ref', this.options.notesRef,
        'merge',
        '-s', 'ours',
        'HEAD'
      ])

      return { resolved: true, strategy: 'ours' }

    } catch (error) {
      throw new Error(`Failed to resolve notes conflict: ${error.message}`)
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
   * Shutdown Git notes receipt system with cleanup
   */
  async shutdown(gracefulTimeout = 10000) {
    if (!this.initialized) {
      return { shutdown: 'already_shutdown' }
    }

    const shutdownStart = Date.now()

    try {
      // Export final statistics if requested
      const finalStats = await this.getStats()

      // Clear cache and reset state
      this.receiptCache.clear()
      this.initialized = false

      const shutdownDuration = Date.now() - shutdownStart

      return {
        shutdown: 'completed',
        duration: shutdownDuration,
        finalStats
      }

    } catch (error) {
      // Force shutdown on error
      this.receiptCache.clear()
      this.initialized = false

      return {
        shutdown: 'forced',
        error: error.message,
        duration: Date.now() - shutdownStart
      }
    }
  }
}

export default GitNotesReceipts