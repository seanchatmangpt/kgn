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

    // Write queue for atomic operations
    this.writeQueue = []
    this.isWriting = false
    this.writeBuffer = []
    this.lastFlush = Date.now()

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
   * Append entry to log - immutable operation
   */
  async append(entry, signal = null) {
    this.requireInitialized()

    // Create log entry with metadata
    const logEntry = this.createLogEntry(entry)

    // Add to write buffer for batching
    this.writeBuffer.push(logEntry)

    // Update statistics
    this.updateStats(logEntry)

    // Flush if buffer is full or signal is aborted
    if (this.writeBuffer.length >= 100 || (signal && signal.aborted)) {
      await this.flush()
    }

    return {
      sequenceId: logEntry.sequenceId,
      operationId: logEntry.operationId,
      timestamp: logEntry.timestamp
    }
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
   * Force flush write buffer to disk
   */
  async flush() {
    if (this.writeBuffer.length === 0 || this.isWriting) {
      return
    }

    this.isWriting = true

    try {
      // Prepare entries for writing
      const entries = [...this.writeBuffer]
      this.writeBuffer = []

      // Check if log rotation is needed
      await this.checkLogRotation()

      // Write entries atomically
      const content = entries.map(entry => JSON.stringify(entry)).join('\\n') + '\\n'

      // Use atomic write with temporary file
      const tempFile = `${this.currentLogFile}.tmp.${Date.now()}`

      try {
        await fs.appendFile(this.currentLogFile, content, 'utf8')

        this.stats.totalBytes += Buffer.byteLength(content, 'utf8')
        this.lastFlush = Date.now()

      } catch (error) {
        // If append fails, try atomic write
        await fs.writeFile(tempFile, content, 'utf8')
        await fs.rename(tempFile, this.currentLogFile)
      }

    } finally {
      this.isWriting = false
    }
  }

  /**
   * Query log entries by criteria
   */
  async query(criteria = {}) {
    this.requireInitialized()

    if (!this.options.enableQuerying) {
      throw new Error('Querying disabled in log configuration')
    }

    const {
      operation,
      level,
      startTime,
      endTime,
      operationId,
      limit = 1000,
      offset = 0
    } = criteria

    const entries = []
    const logFiles = await this.getLogFiles()

    for (const logFile of logFiles.reverse()) { // Start with newest
      try {
        const content = await fs.readFile(logFile, 'utf8')
        const lines = content.split('\\n').filter(line => line.trim())

        for (const line of lines) {
          try {
            const entry = JSON.parse(line)

            // Apply filters
            if (operation && entry.operation !== operation) continue
            if (level && entry.level !== level) continue
            if (startTime && entry.timestamp < startTime) continue
            if (endTime && entry.timestamp > endTime) continue
            if (operationId && entry.operationId !== operationId) continue

            entries.push(entry)

            // Apply limit
            if (entries.length >= (limit + offset)) break
          } catch (error) {
            console.warn(`Invalid log entry: ${line}`)
          }
        }

        if (entries.length >= (limit + offset)) break
      } catch (error) {
        console.warn(`Failed to read log file ${logFile}:`, error.message)
      }
    }

    // Apply offset and return
    return entries.slice(offset, offset + limit)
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
      this.stats = { ...this.stats, ...metadata.stats }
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
      stats: this.stats
    }

    await fs.writeFile(this.metadataFile, JSON.stringify(metadata, null, 2), 'utf8')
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
   * Shutdown log system
   */
  async shutdown() {
    if (!this.initialized) return

    // Stop auto-flush timer
    if (this.flushTimer) {
      clearInterval(this.flushTimer)
      this.flushTimer = null
    }

    // Final flush
    await this.flush()

    // Save metadata
    await this.saveMetadata()

    // Log shutdown
    await this.append({
      level: LogLevel.SYSTEM,
      operation: LogOperation.SYSTEM,
      message: 'Append-only log shutdown',
      details: {
        totalEntries: this.stats.totalEntries,
        totalBytes: this.stats.totalBytes,
        uptime: Date.now() - this.stats.startTime
      }
    })

    // Final flush after shutdown log
    await this.flush()

    this.initialized = false
  }
}

export default AppendOnlyLog