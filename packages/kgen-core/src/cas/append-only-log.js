/**
 * Append-Only Log System for CAS Operations
 *
 * Features:
 * - Immutable log entries - never modified, only appended
 * - Atomic write operations with collision avoidance
 * - Structured log format with operation tracking
 * - Concurrent write handling with native JavaScript
 * - Log rotation and compression support
 * - Query and replay capabilities
 */

import { promises as fs } from 'node:fs'
import { join, dirname } from 'node:path'
import { createHash } from 'node:crypto'

export const LogLevel = {
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  SYSTEM: 'system'
}

export const LogOperation = {
  STORE: 'store',
  RETRIEVE: 'retrieve',
  REMOVE: 'remove',
  DIFF: 'diff',
  GC: 'gc',
  SYSTEM: 'system',
  ERROR: 'error'
}

export class AppendOnlyLog {
  constructor(options = {}) {
    this.options = {
      logDir: options.logDir || './cas-logs',
      maxLogSize: options.maxLogSize || 10 * 1024 * 1024, // 10MB
      maxLogFiles: options.maxLogFiles || 10,
      enableCompression: options.enableCompression || false,
      flushInterval: options.flushInterval || 5000, // 5 seconds
      enableQuerying: options.enableQuerying !== false,
      ...options
    }

    // Log file paths
    this.currentLogFile = join(this.options.logDir, 'operations.log')
    this.metadataFile = join(this.options.logDir, 'log-metadata.json')

    // Write queue for atomic operations with better concurrency handling
    this.writeQueue = []
    this.isWriting = false
    this.writeBuffer = []
    this.lastFlush = Date.now()
    this.writeMutex = Promise.resolve() // Serialization mutex
    this.pendingWrites = new Map() // Track pending write operations

    // Operation tracking
    this.operationId = 0
    this.logSequence = 0

    // Statistics
    this.stats = {
      totalEntries: 0,
      totalBytes: 0,
      operationCounts: new Map(),
      errorCounts: new Map(),
      startTime: Date.now()
    }

    // Auto-flush timer
    this.flushTimer = null
    this.initialized = false
  }

  /**
   * Initialize append-only log system
   */
  async init() {
    if (this.initialized) {
      throw new Error('Log already initialized')
    }

    // Create log directory
    await fs.mkdir(this.options.logDir, { recursive: true })

    // Load metadata and determine current sequence
    await this.loadMetadata()

    // Initialize current log file
    await this.initializeLogFile()

    // Start auto-flush timer
    this.startAutoFlush()

    this.initialized = true

    // Log system initialization
    await this.append({
      level: LogLevel.SYSTEM,
      operation: LogOperation.SYSTEM,
      message: 'Append-only log initialized',
      details: {
        logDir: this.options.logDir,
        maxLogSize: this.options.maxLogSize,
        totalEntries: this.stats.totalEntries
      }
    })

    return {
      status: 'initialized',
      logDir: this.options.logDir,
      totalEntries: this.stats.totalEntries
    }
  }

  /**
   * Append entry to log - immutable operation with improved error handling
   */
  async append(entry, signal = null) {
    this.requireInitialized()

    // Check for abort signal before processing
    if (signal && signal.aborted) {
      throw new Error('Append operation aborted')
    }

    try {
      // Create log entry with metadata
      const logEntry = this.createLogEntry(entry)

      // Validate entry before adding to buffer
      this.validateLogEntry(logEntry)

      // Add to write buffer for batching
      this.writeBuffer.push(logEntry)

      // Update statistics
      this.updateStats(logEntry)

      // Auto-flush conditions with better logic
      const shouldFlush = this.shouldTriggerFlush(signal)
      if (shouldFlush) {
        await this.flush()
      }

      return {
        sequenceId: logEntry.sequenceId,
        operationId: logEntry.operationId,
        timestamp: logEntry.timestamp,
        hash: logEntry.hash
      }

    } catch (error) {
      // Log the error but don't break the append operation
      await this.append({
        level: LogLevel.ERROR,
        operation: LogOperation.ERROR,
        message: `Failed to append log entry: ${error.message}`,
        details: { originalEntry: entry, error: error.message }
      })
      throw error
    }
  }

  /**
   * Validate log entry before processing
   */
  validateLogEntry(logEntry) {
    if (!logEntry.sequenceId || logEntry.sequenceId <= 0) {
      throw new Error('Invalid sequence ID')
    }

    if (!logEntry.timestamp || logEntry.timestamp <= 0) {
      throw new Error('Invalid timestamp')
    }

    if (!logEntry.level || !Object.values(LogLevel).includes(logEntry.level)) {
      throw new Error(`Invalid log level: ${logEntry.level}`)
    }

    if (!logEntry.operation || !Object.values(LogOperation).includes(logEntry.operation)) {
      throw new Error(`Invalid log operation: ${logEntry.operation}`)
    }

    // Check for excessive entry size
    const entrySize = JSON.stringify(logEntry).length
    if (entrySize > 1024 * 1024) { // 1MB limit
      throw new Error(`Log entry too large: ${entrySize} bytes`)
    }
  }

  /**
   * Determine if flush should be triggered
   */
  shouldTriggerFlush(signal) {
    // Immediate flush conditions
    if (signal && signal.aborted) return true
    if (this.writeBuffer.length >= 100) return true

    // Time-based flush (5 seconds since last flush)
    const timeSinceFlush = Date.now() - this.lastFlush
    if (timeSinceFlush >= 5000 && this.writeBuffer.length > 0) return true

    // Memory pressure flush
    const bufferMemory = this.writeBuffer.length * 1000 // Rough estimate
    if (bufferMemory > 1024 * 1024) return true // 1MB buffer

    // Critical entries should flush immediately
    const hascritical = this.writeBuffer.some(entry =>
      entry.level === LogLevel.ERROR || entry.operation === LogOperation.ERROR
    )
    if (hascritical) return true

    return false
  }

  /**
   * Append multiple entries atomically
   */
  async appendBatch(entries, signal = null) {
    this.requireInitialized()

    const logEntries = entries.map(entry => this.createLogEntry(entry))

    // Add all entries to buffer
    this.writeBuffer.push(...logEntries)

    // Update statistics for all entries
    logEntries.forEach(entry => this.updateStats(entry))

    // Flush immediately for batch operations
    await this.flush()

    return logEntries.map(entry => ({
      sequenceId: entry.sequenceId,
      operationId: entry.operationId,
      timestamp: entry.timestamp
    }))
  }

  /**
   * Force flush write buffer to disk with improved concurrency handling
   */
  async flush() {
    // Use mutex to prevent concurrent flush operations
    return this.writeMutex = this.writeMutex.then(async () => {
      if (this.writeBuffer.length === 0) {
        return { flushed: 0 }
      }

      // Take snapshot of current buffer and clear it immediately
      const entries = [...this.writeBuffer]
      this.writeBuffer = []
      const flushId = Date.now() + Math.random()

      try {
        // Check if log rotation is needed before writing
        await this.checkLogRotation()

        // Prepare content for writing
        const content = entries.map(entry => JSON.stringify(entry)).join('\n') + '\n'
        const contentBytes = Buffer.byteLength(content, 'utf8')

        // Track this write operation
        const writePromise = this.performAtomicWrite(content, flushId)
        this.pendingWrites.set(flushId, writePromise)

        // Perform the write
        await writePromise

        // Update statistics
        this.stats.totalBytes += contentBytes
        this.lastFlush = Date.now()

        return { flushed: entries.length, bytes: contentBytes }

      } catch (error) {
        // On error, re-add entries to buffer (they weren't written)
        this.writeBuffer.unshift(...entries)
        throw new Error(`Log flush failed: ${error.message}`)
      } finally {
        // Clean up pending write tracking
        this.pendingWrites.delete(flushId)
      }
    })
  }

  /**
   * Perform atomic write operation with retries
   */
  async performAtomicWrite(content, flushId, retries = 3) {
    const tempFile = `${this.currentLogFile}.tmp.${flushId}`

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        // First, try direct append (most efficient)
        await fs.appendFile(this.currentLogFile, content, 'utf8')
        return { method: 'append', attempt }

      } catch (appendError) {
        // If append fails, use atomic write via temp file
        try {
          // Read existing content if file exists
          let existingContent = ''
          try {
            const stat = await fs.stat(this.currentLogFile)
            if (stat.isFile()) {
              existingContent = await fs.readFile(this.currentLogFile, 'utf8')
            }
          } catch {
            // File doesn't exist or isn't readable, start fresh
            existingContent = ''
          }

          // Write combined content to temp file
          const fullContent = existingContent + content
          await fs.writeFile(tempFile, fullContent, 'utf8')

          // Verify temp file was written correctly
          const tempStat = await fs.stat(tempFile)
          if (tempStat.size === 0) {
            throw new Error('Temp file written with zero bytes')
          }

          // Atomic rename (this is the critical atomic operation)
          await fs.rename(tempFile, this.currentLogFile)
          return { method: 'atomic', attempt }

        } catch (atomicError) {
          // Clean up temp file if it exists
          try {
            await fs.unlink(tempFile)
          } catch {}

          // If this is the last attempt, throw the error
          if (attempt === retries) {
            throw new Error(
              `Failed to write to log after ${retries} attempts. ` +
              `Append error: ${appendError.message}. ` +
              `Atomic error: ${atomicError.message}`
            )
          }

          // Wait before retry with exponential backoff
          await new Promise(resolve => setTimeout(resolve, attempt * 100))
        }
      }
    }
  }

  /**
   * Query log entries by criteria with better error handling and performance
   */
  async query(criteria = {}) {
    this.requireInitialized()

    if (!this.options.enableQuerying) {
      throw new Error('Querying disabled in log configuration')
    }

    // Ensure pending writes are flushed first
    if (this.writeBuffer.length > 0) {
      await this.flush()
    }

    const {
      operation,
      level,
      startTime,
      endTime,
      operationId,
      limit = 1000,
      offset = 0,
      sortOrder = 'desc' // newest first by default
    } = criteria

    // Validate criteria
    if (limit > 10000) {
      throw new Error('Query limit cannot exceed 10000 entries')
    }

    if (startTime && endTime && startTime > endTime) {
      throw new Error('Start time cannot be after end time')
    }

    const entries = []
    const logFiles = await this.getLogFiles()

    // Sort files by modification time (newest first for desc, oldest first for asc)
    const sortedFiles = sortOrder === 'desc' ? logFiles.reverse() : logFiles
    let totalRead = 0
    let totalSkipped = 0

    for (const logFile of sortedFiles) {
      try {
        // Check file accessibility first
        await fs.access(logFile)

        const content = await fs.readFile(logFile, 'utf8')
        const lines = content.split('\n').filter(line => line.trim())

        for (const line of lines) {
          totalRead++

          try {
            const entry = JSON.parse(line)

            // Validate entry integrity
            if (!this.validateEntryIntegrity(entry)) {
              totalSkipped++
              continue
            }

            // Apply filters with short-circuit evaluation
            if (!this.matchesCriteria(entry, criteria)) {
              totalSkipped++
              continue
            }

            entries.push(entry)

            // Apply limit with offset
            if (entries.length >= (limit + offset)) break
          } catch (parseError) {
            console.warn(`Invalid log entry in ${logFile}: ${line.substring(0, 100)}...`)
            totalSkipped++
          }
        }

        if (entries.length >= (limit + offset)) break
      } catch (error) {
        console.warn(`Failed to read log file ${logFile}:`, error.message)
      }
    }

    // Sort entries by sequence ID for consistent ordering
    entries.sort((a, b) => {
      return sortOrder === 'desc' ? b.sequenceId - a.sequenceId : a.sequenceId - b.sequenceId
    })

    const result = entries.slice(offset, offset + limit)

    return {
      entries: result,
      totalFound: entries.length,
      totalRead,
      totalSkipped,
      hasMore: entries.length > (offset + limit)
    }
  }

  /**
   * Validate entry integrity
   */
  validateEntryIntegrity(entry) {
    // Check required fields
    if (!entry.sequenceId || !entry.timestamp || !entry.level || !entry.operation) {
      return false
    }

    // Verify hash if present
    if (entry.hash) {
      const expectedHash = this.hashLogEntry(entry)
      return entry.hash === expectedHash
    }

    return true
  }

  /**
   * Check if entry matches query criteria
   */
  matchesCriteria(entry, criteria) {
    const { operation, level, startTime, endTime, operationId } = criteria

    if (operation && entry.operation !== operation) return false
    if (level && entry.level !== level) return false
    if (startTime && entry.timestamp < startTime) return false
    if (endTime && entry.timestamp > endTime) return false
    if (operationId && entry.operationId !== operationId) return false

    return true
  }

  /**
   * Replay operations from log
   */
  async replay(fromSequence = 0, toSequence = Infinity, callback = null) {
    this.requireInitialized()

    const entries = await this.query({
      limit: Infinity
    })

    const replayEntries = entries.filter(entry =>
      entry.sequenceId >= fromSequence && entry.sequenceId <= toSequence
    )

    if (callback) {
      for (const entry of replayEntries) {
        try {
          await callback(entry)
        } catch (error) {
          console.error(`Replay failed for sequence ${entry.sequenceId}:`, error.message)
        }
      }
    }

    return replayEntries
  }

  /**
   * Get log statistics
   */
  async getStats() {
    const uptime = Date.now() - this.stats.startTime
    const currentLogSize = await this.getCurrentLogSize()

    return {
      ...this.stats,
      uptime,
      currentLogSize,
      currentLogFile: this.currentLogFile,
      bufferSize: this.writeBuffer.length,
      operationCounts: Object.fromEntries(this.stats.operationCounts),
      errorCounts: Object.fromEntries(this.stats.errorCounts),
      averageEntrySize: this.stats.totalEntries > 0 ?
        this.stats.totalBytes / this.stats.totalEntries : 0
    }
  }

  /**
   * Compact old log files
   */
  async compact(options = {}) {
    this.requireInitialized()

    const {
      olderThan = 7 * 24 * 60 * 60 * 1000, // 7 days
      compressionLevel = 6
    } = options

    const cutoffTime = Date.now() - olderThan
    const logFiles = await this.getLogFiles()
    const compacted = []

    for (const logFile of logFiles) {
      const stat = await fs.stat(logFile)

      if (stat.mtime.getTime() < cutoffTime && logFile !== this.currentLogFile) {
        try {
          // Read and filter entries
          const content = await fs.readFile(logFile, 'utf8')
          const lines = content.split('\\n').filter(line => line.trim())

          const validEntries = []
          for (const line of lines) {
            try {
              const entry = JSON.parse(line)
              // Keep important entries, filter out debug/verbose entries
              if (entry.level !== LogLevel.DEBUG || entry.operation === LogOperation.ERROR) {
                validEntries.push(entry)
              }
            } catch {
              // Skip invalid entries
            }
          }

          if (validEntries.length > 0) {
            const compactedContent = validEntries.map(JSON.stringify).join('\\n') + '\\n'
            const compactedFile = logFile.replace('.log', '.compact.log')

            await fs.writeFile(compactedFile, compactedContent, 'utf8')
            await fs.unlink(logFile)

            compacted.push({
              original: logFile,
              compacted: compactedFile,
              originalSize: stat.size,
              compactedSize: Buffer.byteLength(compactedContent, 'utf8'),
              entriesRemoved: lines.length - validEntries.length
            })
          } else {
            // Remove empty log file
            await fs.unlink(logFile)
            compacted.push({
              original: logFile,
              removed: true,
              originalSize: stat.size
            })
          }
        } catch (error) {
          console.warn(`Failed to compact ${logFile}:`, error.message)
        }
      }
    }

    await this.append({
      level: LogLevel.SYSTEM,
      operation: LogOperation.SYSTEM,
      message: 'Log compaction completed',
      details: {
        filesCompacted: compacted.length,
        compacted
      }
    })

    return compacted
  }

  // Private methods

  requireInitialized() {
    if (!this.initialized) {
      throw new Error('Log not initialized. Call init() first.')
    }
  }

  createLogEntry(entry) {
    const logEntry = {
      sequenceId: ++this.logSequence,
      operationId: entry.operationId || ++this.operationId,
      timestamp: entry.timestamp || Date.now(),
      level: entry.level || LogLevel.INFO,
      operation: entry.operation || LogOperation.SYSTEM,
      message: entry.message || '',
      ...entry
    }

    // Add log entry hash for integrity
    logEntry.hash = this.hashLogEntry(logEntry)

    return logEntry
  }

  hashLogEntry(entry) {
    const content = JSON.stringify({
      sequenceId: entry.sequenceId,
      operationId: entry.operationId,
      timestamp: entry.timestamp,
      level: entry.level,
      operation: entry.operation,
      message: entry.message
    })

    return createHash('sha256').update(content, 'utf8').digest('hex').substring(0, 16)
  }

  updateStats(logEntry) {
    this.stats.totalEntries++

    const operation = logEntry.operation
    const currentCount = this.stats.operationCounts.get(operation) || 0
    this.stats.operationCounts.set(operation, currentCount + 1)

    if (logEntry.level === LogLevel.ERROR) {
      const errorType = logEntry.operation
      const currentErrors = this.stats.errorCounts.get(errorType) || 0
      this.stats.errorCounts.set(errorType, currentErrors + 1)
    }
  }

  async loadMetadata() {
    try {
      const content = await fs.readFile(this.metadataFile, 'utf8')
      const metadata = JSON.parse(content)

      this.logSequence = metadata.lastSequence || 0

      // Carefully merge stats while preserving Map types
      if (metadata.stats) {
        this.stats = {
          ...this.stats,
          ...metadata.stats,
          // Ensure Maps are properly reconstructed from JSON
          operationCounts: metadata.stats.operationCounts ?
            (Array.isArray(metadata.stats.operationCounts) ?
              new Map(metadata.stats.operationCounts) :
              new Map(Object.entries(metadata.stats.operationCounts))) :
            new Map(),
          errorCounts: metadata.stats.errorCounts ?
            (Array.isArray(metadata.stats.errorCounts) ?
              new Map(metadata.stats.errorCounts) :
              new Map(Object.entries(metadata.stats.errorCounts))) :
            new Map()
        }
      }
    } catch (error) {
      // File doesn't exist or is corrupt - start fresh
      this.logSequence = 0
    }
  }

  async saveMetadata() {
    const metadata = {
      lastSequence: this.logSequence,
      lastUpdate: Date.now(),
      currentLogFile: this.currentLogFile,
      stats: {
        ...this.stats,
        // Convert Maps to objects for JSON serialization
        operationCounts: Object.fromEntries(this.stats.operationCounts),
        errorCounts: Object.fromEntries(this.stats.errorCounts)
      },
      options: this.options,
      version: '1.0.0'
    }

    // Use atomic write for metadata
    const tempMetadataFile = `${this.metadataFile}.tmp.${Date.now()}`

    try {
      await fs.writeFile(tempMetadataFile, JSON.stringify(metadata, null, 2), 'utf8')
      await fs.rename(tempMetadataFile, this.metadataFile)
    } catch (error) {
      // Clean up temp file on error
      try {
        await fs.unlink(tempMetadataFile)
      } catch {}
      throw new Error(`Failed to save metadata: ${error.message}`)
    }
  }

  async initializeLogFile() {
    try {
      await fs.access(this.currentLogFile)
    } catch {
      await fs.writeFile(this.currentLogFile, '', 'utf8')
    }
  }

  async getCurrentLogSize() {
    try {
      const stat = await fs.stat(this.currentLogFile)
      return stat.size
    } catch {
      return 0
    }
  }

  async getLogFiles() {
    try {
      const files = await fs.readdir(this.options.logDir)
      return files
        .filter(file => file.endsWith('.log') || file.endsWith('.compact.log'))
        .map(file => join(this.options.logDir, file))
        .sort()
    } catch {
      return []
    }
  }

  async checkLogRotation() {
    const currentSize = await this.getCurrentLogSize()

    if (currentSize >= this.options.maxLogSize) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const rotatedFile = join(this.options.logDir, `operations-${timestamp}.log`)

      try {
        // Rotate current log file
        await fs.rename(this.currentLogFile, rotatedFile)

        // Create new current log file
        await fs.writeFile(this.currentLogFile, '', 'utf8')

        // Clean up old log files if needed
        await this.cleanupOldLogs()

        await this.append({
          level: LogLevel.SYSTEM,
          operation: LogOperation.SYSTEM,
          message: 'Log file rotated',
          details: {
            rotatedFile,
            newFile: this.currentLogFile,
            rotatedSize: currentSize
          }
        })

      } catch (error) {
        console.warn('Log rotation failed:', error.message)
      }
    }
  }

  async cleanupOldLogs() {
    const logFiles = await this.getLogFiles()
    const filesToKeep = this.options.maxLogFiles

    if (logFiles.length > filesToKeep) {
      const oldFiles = logFiles.slice(0, logFiles.length - filesToKeep)

      for (const oldFile of oldFiles) {
        try {
          await fs.unlink(oldFile)
        } catch (error) {
          console.warn(`Failed to delete old log ${oldFile}:`, error.message)
        }
      }
    }
  }

  startAutoFlush() {
    this.flushTimer = setInterval(async () => {
      if (this.writeBuffer.length > 0) {
        try {
          await this.flush()
        } catch (error) {
          console.warn('Auto-flush failed:', error.message)
        }
      }
    }, this.options.flushInterval)
  }

  /**
   * Shutdown log system with proper cleanup
   */
  async shutdown(gracefulTimeout = 30000) {
    if (!this.initialized) return { shutdown: 'already_shutdown' }

    const shutdownStart = Date.now()

    try {
      // Stop accepting new entries
      this.initialized = false

      // Stop auto-flush timer
      if (this.flushTimer) {
        clearInterval(this.flushTimer)
        this.flushTimer = null
      }

      // Wait for pending writes to complete
      const pendingWrites = Array.from(this.pendingWrites.values())
      if (pendingWrites.length > 0) {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Pending writes timeout')), gracefulTimeout)
        )

        await Promise.race([
          Promise.all(pendingWrites),
          timeoutPromise
        ])
      }

      // Final flush of any remaining entries
      await this.flush()

      // Save metadata with shutdown timestamp
      await this.saveMetadata()

      const shutdownStats = {
        totalEntries: this.stats.totalEntries,
        totalBytes: this.stats.totalBytes,
        uptime: Date.now() - this.stats.startTime,
        shutdownDuration: Date.now() - shutdownStart
      }

      // Re-enable briefly to log shutdown (if graceful)
      if (Date.now() - shutdownStart < gracefulTimeout) {
        this.initialized = true
        await this.append({
          level: LogLevel.SYSTEM,
          operation: LogOperation.SYSTEM,
          message: 'Append-only log shutdown completed',
          details: shutdownStats
        })

        // Final flush after shutdown log
        await this.flush()
        this.initialized = false
      }

      return { shutdown: 'completed', stats: shutdownStats }

    } catch (error) {
      // Force shutdown even if cleanup fails
      this.initialized = false
      return {
        shutdown: 'forced',
        error: error.message,
        duration: Date.now() - shutdownStart
      }
    }
  }
}

export default AppendOnlyLog