/**
 * Metadata Normalizer - Deterministic Metadata Handling
 *
 * Normalizes file and system metadata for deterministic output:
 * - Timestamps to canonical values
 * - UID/GID to standard values
 * - File modes to consistent values
 * - System-specific metadata removal
 */

export class MetadataNormalizer {
  constructor(options = {}) {
    this.options = {
      // Canonical timestamp (epoch 0 or specific date)
      canonicalTimestamp: options.canonicalTimestamp || 0,

      // Canonical ownership
      canonicalUid: options.canonicalUid || 0,
      canonicalGid: options.canonicalGid || 0,
      canonicalUname: options.canonicalUname || 'root',
      canonicalGname: options.canonicalGname || 'root',

      // File mode defaults
      fileMode: options.fileMode || 0o644,
      dirMode: options.dirMode || 0o755,
      execMode: options.execMode || 0o755,

      // Preserve certain metadata fields
      preserveSize: options.preserveSize !== false,
      preserveMode: options.preserveMode !== false,

      // System metadata to remove
      removeSystemMetadata: options.removeSystemMetadata !== false,

      ...options
    };
  }

  /**
   * Normalize file metadata
   * @param {Object} metadata - Original file metadata
   * @returns {Object} Normalized metadata
   */
  normalize(metadata) {
    if (!metadata || typeof metadata !== 'object') {
      return this.getDefaultMetadata();
    }

    const normalized = {
      ...metadata
    };

    // Normalize timestamps
    normalized.mtime = this.options.canonicalTimestamp;
    normalized.atime = this.options.canonicalTimestamp;
    normalized.ctime = this.options.canonicalTimestamp;
    normalized.birthtime = this.options.canonicalTimestamp;

    // Normalize ownership
    normalized.uid = this.options.canonicalUid;
    normalized.gid = this.options.canonicalGid;
    normalized.uname = this.options.canonicalUname;
    normalized.gname = this.options.canonicalGname;

    // Normalize file mode if not preserving original
    if (!this.options.preserveMode) {
      normalized.mode = this.determineCanonicalMode(metadata);
    } else {
      // Clean mode to remove sticky bits, etc.
      normalized.mode = this.cleanFileMode(metadata.mode || this.options.fileMode);
    }

    // Remove system-specific metadata
    if (this.options.removeSystemMetadata) {
      this.removeSystemSpecificFields(normalized);
    }

    return normalized;
  }

  /**
   * Get default metadata structure
   */
  getDefaultMetadata() {
    return {
      size: 0,
      mode: this.options.fileMode,
      uid: this.options.canonicalUid,
      gid: this.options.canonicalGid,
      mtime: this.options.canonicalTimestamp,
      atime: this.options.canonicalTimestamp,
      ctime: this.options.canonicalTimestamp,
      birthtime: this.options.canonicalTimestamp,
      uname: this.options.canonicalUname,
      gname: this.options.canonicalGname,
      isFile: true,
      isDirectory: false
    };
  }

  /**
   * Determine canonical file mode
   */
  determineCanonicalMode(metadata) {
    // Check if it's a directory
    if (metadata.isDirectory || (metadata.mode && this.isDirectoryMode(metadata.mode))) {
      return this.options.dirMode;
    }

    // Always use regular file mode for deterministic output
    return this.options.fileMode;
  }

  /**
   * Check if mode indicates directory
   */
  isDirectoryMode(mode) {
    if (!mode) return false;
    // Check directory bit (0o40000)
    return (mode & 0o170000) === 0o040000;
  }

  /**
   * Check if mode indicates executable
   */
  isExecutableMode(mode) {
    if (!mode) return false;
    // Check if any execute bit is set
    return (mode & 0o111) !== 0;
  }

  /**
   * Clean file mode of system-specific bits
   */
  cleanFileMode(mode) {
    if (!mode) return this.options.fileMode;

    // Preserve only standard permission bits (0o777)
    const cleanMode = mode & 0o777;

    // Ensure it's a valid mode
    if (cleanMode === 0) {
      return this.options.fileMode;
    }

    return cleanMode;
  }

  /**
   * Remove system-specific metadata fields
   */
  removeSystemSpecificFields(metadata) {
    // Fields to remove for deterministic output
    const systemFields = [
      'dev',          // Device ID
      'ino',          // Inode number
      'nlink',        // Number of hard links
      'rdev',         // Device ID (if special file)
      'blksize',      // Block size
      'blocks',       // Number of blocks
      'atimeMs',      // Timestamps with milliseconds
      'mtimeMs',
      'ctimeMs',
      'birthtimeMs'
    ];

    for (const field of systemFields) {
      delete metadata[field];
    }

    return metadata;
  }

  /**
   * Normalize file path metadata
   */
  normalizePath(path) {
    if (!path) return '';

    // Normalize path separators
    let normalized = path.replace(/\\/g, '/');

    // Remove leading slashes
    normalized = normalized.replace(/^\/+/, '');

    // Remove trailing slashes (except for root)
    normalized = normalized.replace(/\/+$/, '');

    // Normalize multiple consecutive slashes
    normalized = normalized.replace(/\/+/g, '/');

    return normalized;
  }

  /**
   * Get canonical timestamp
   */
  getCanonicalTimestamp() {
    return this.options.canonicalTimestamp;
  }

  /**
   * Set canonical timestamp
   */
  setCanonicalTimestamp(timestamp) {
    this.options.canonicalTimestamp = timestamp;
  }

  /**
   * Normalize stats object (from fs.stat)
   */
  normalizeStats(stats) {
    if (!stats) return this.getDefaultMetadata();

    return this.normalize({
      size: stats.size,
      mode: stats.mode,
      uid: stats.uid,
      gid: stats.gid,
      mtime: stats.mtime ? stats.mtime.getTime() / 1000 : this.options.canonicalTimestamp,
      atime: stats.atime ? stats.atime.getTime() / 1000 : this.options.canonicalTimestamp,
      ctime: stats.ctime ? stats.ctime.getTime() / 1000 : this.options.canonicalTimestamp,
      birthtime: stats.birthtime ? stats.birthtime.getTime() / 1000 : this.options.canonicalTimestamp,
      isFile: stats.isFile ? stats.isFile() : true,
      isDirectory: stats.isDirectory ? stats.isDirectory() : false,
      isExecutable: stats.mode ? this.isExecutableMode(stats.mode) : false
    });
  }

  /**
   * Create normalized file entry
   */
  createNormalizedEntry(path, content, originalStats = {}) {
    const normalizedPath = this.normalizePath(path);
    const normalizedStats = this.normalize(originalStats);

    // Determine if directory based on path or stats
    const isDirectory = path.endsWith('/') || originalStats.isDirectory || false;

    return {
      path: normalizedPath,
      content: isDirectory ? null : content,
      stats: {
        ...normalizedStats,
        isDirectory,
        isFile: !isDirectory,
        size: isDirectory ? 0 : (content ? Buffer.byteLength(content) : 0)
      }
    };
  }

  /**
   * Validate metadata consistency
   */
  validateMetadata(metadata) {
    const issues = [];

    // Check timestamp consistency
    if (metadata.mtime !== this.options.canonicalTimestamp) {
      issues.push(`Non-canonical mtime: ${metadata.mtime}`);
    }

    // Check ownership consistency
    if (metadata.uid !== this.options.canonicalUid) {
      issues.push(`Non-canonical uid: ${metadata.uid}`);
    }

    if (metadata.gid !== this.options.canonicalGid) {
      issues.push(`Non-canonical gid: ${metadata.gid}`);
    }

    // Check mode validity
    if (metadata.mode && (metadata.mode < 0 || metadata.mode > 0o777)) {
      issues.push(`Invalid file mode: ${metadata.mode.toString(8)}`);
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Compare metadata for equality
   */
  equals(metadata1, metadata2) {
    if (!metadata1 && !metadata2) return true;
    if (!metadata1 || !metadata2) return false;

    const normalized1 = this.normalize(metadata1);
    const normalized2 = this.normalize(metadata2);

    const compareFields = ['size', 'mode', 'uid', 'gid', 'mtime', 'atime', 'ctime'];

    for (const field of compareFields) {
      if (normalized1[field] !== normalized2[field]) {
        return false;
      }
    }

    return true;
  }

  /**
   * Create metadata fingerprint for caching
   */
  fingerprint(metadata, algorithm = 'sha256') {
    const crypto = require('crypto');
    const normalized = this.normalize(metadata);

    const fingerprintData = {
      size: normalized.size,
      mode: normalized.mode,
      uid: normalized.uid,
      gid: normalized.gid,
      mtime: normalized.mtime
    };

    const serialized = JSON.stringify(fingerprintData, Object.keys(fingerprintData).sort());
    return crypto.createHash(algorithm).update(serialized).digest('hex');
  }
}