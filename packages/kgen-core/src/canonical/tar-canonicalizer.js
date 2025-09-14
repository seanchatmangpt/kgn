/**
 * Deterministic TAR Packer - Byte-Identical Archive Creation
 *
 * Creates deterministic TAR archives by:
 * - Normalizing all timestamps to epoch 0
 * - Setting consistent UID/GID (0/0)
 * - Normalizing file modes
 * - Sorting entries lexicographically
 * - Zero-padding to block boundaries
 */

import { createHash } from 'crypto';
import { Buffer } from 'buffer';

export class DeterministicTarPacker {
  constructor(options = {}) {
    this.options = {
      // Canonical timestamp (epoch 0)
      timestamp: 0,
      // Canonical ownership
      uid: 0,
      gid: 0,
      // Default file mode (644 for files, 755 for directories)
      fileMode: 0o644,
      dirMode: 0o755,
      // Owner/group names
      uname: 'root',
      gname: 'root',
      // Sort files lexicographically
      sortFiles: true,
      // TAR block size
      blockSize: 512,
      ...options
    };
  }

  /**
   * Create deterministic TAR archive
   * @param {Array} files - Files to pack [{path, content, stats?, isDirectory?}]
   * @returns {Promise<Buffer>} Deterministic TAR buffer
   */
  async pack(files) {
    try {
      // Normalize and sort files
      const normalizedFiles = this.normalizeFiles(files);

      if (this.options.sortFiles) {
        normalizedFiles.sort((a, b) => a.path.localeCompare(b.path));
      }

      const chunks = [];

      // Add each file to archive
      for (const file of normalizedFiles) {
        const header = this.createTarHeader(file);
        chunks.push(header);

        if (!file.isDirectory && file.content) {
          const contentBuffer = this.normalizeContent(file.content);
          chunks.push(contentBuffer);

          // Pad to block boundary
          const padding = this.calculatePadding(contentBuffer.length);
          if (padding > 0) {
            chunks.push(Buffer.alloc(padding, 0));
          }
        }
      }

      // Add end-of-archive markers (two zero blocks)
      chunks.push(Buffer.alloc(this.options.blockSize * 2, 0));

      return Buffer.concat(chunks);

    } catch (error) {
      throw new Error(`TAR packing failed: ${error.message}`);
    }
  }

  /**
   * Normalize file entries
   */
  normalizeFiles(files) {
    return files.map(file => ({
      ...file,
      path: this.normalizePath(file.path),
      stats: this.normalizeStats(file.stats),
      isDirectory: file.isDirectory || false
    }));
  }

  /**
   * Normalize file path
   */
  normalizePath(path) {
    // Remove leading slashes, normalize separators
    return path.replace(/^\/+/, '').replace(/\\/g, '/');
  }

  /**
   * Normalize file stats
   */
  normalizeStats(stats = {}) {
    return {
      size: stats.size || 0,
      mode: stats.mode || this.options.fileMode,
      uid: this.options.uid,
      gid: this.options.gid,
      mtime: this.options.timestamp,
      atime: this.options.timestamp,
      ctime: this.options.timestamp,
      uname: this.options.uname,
      gname: this.options.gname
    };
  }

  /**
   * Create TAR header for file
   */
  createTarHeader(file) {
    const header = Buffer.alloc(this.options.blockSize, 0);
    let offset = 0;

    // File name (100 bytes)
    const nameBuffer = Buffer.from(file.path, 'ascii');
    nameBuffer.copy(header, offset, 0, Math.min(nameBuffer.length, 100));
    offset += 100;

    // File mode (8 bytes)
    const mode = file.isDirectory ? this.options.dirMode : file.stats.mode;
    this.writeOctal(header, offset, mode, 8);
    offset += 8;

    // UID (8 bytes)
    this.writeOctal(header, offset, file.stats.uid, 8);
    offset += 8;

    // GID (8 bytes)
    this.writeOctal(header, offset, file.stats.gid, 8);
    offset += 8;

    // Size (12 bytes)
    const size = file.isDirectory ? 0 : (file.content ? this.getContentSize(file.content) : 0);
    this.writeOctal(header, offset, size, 12);
    offset += 12;

    // Modification time (12 bytes)
    this.writeOctal(header, offset, file.stats.mtime, 12);
    offset += 12;

    // Checksum placeholder (8 bytes)
    const checksumOffset = offset;
    header.fill(0x20, offset, offset + 8); // Fill with spaces
    offset += 8;

    // Type flag (1 byte)
    header[offset] = file.isDirectory ? 0x35 : 0x30; // '5' for directory, '0' for file
    offset += 1;

    // Link name (100 bytes) - unused, filled with zeros
    offset += 100;

    // USTAR magic (6 bytes)
    Buffer.from('ustar ', 'ascii').copy(header, offset);
    offset += 6;

    // Version (2 bytes)
    Buffer.from(' \0', 'ascii').copy(header, offset);
    offset += 2;

    // Owner name (32 bytes)
    const unameBuffer = Buffer.from(file.stats.uname || 'root', 'ascii');
    unameBuffer.copy(header, offset, 0, Math.min(unameBuffer.length, 32));
    offset += 32;

    // Group name (32 bytes)
    const gnameBuffer = Buffer.from(file.stats.gname || 'root', 'ascii');
    gnameBuffer.copy(header, offset, 0, Math.min(gnameBuffer.length, 32));
    offset += 32;

    // Device major (8 bytes) - unused
    this.writeOctal(header, offset, 0, 8);
    offset += 8;

    // Device minor (8 bytes) - unused
    this.writeOctal(header, offset, 0, 8);
    offset += 8;

    // Prefix (155 bytes) - unused
    // offset += 155; (already at end)

    // Calculate and write checksum
    const checksum = this.calculateChecksum(header);
    this.writeOctal(header, checksumOffset, checksum, 7);
    header[checksumOffset + 7] = 0x00; // Null terminator

    return header;
  }

  /**
   * Write octal number to buffer
   */
  writeOctal(buffer, offset, value, length) {
    const octal = value.toString(8);
    const padded = octal.padStart(length - 1, '0');
    Buffer.from(padded, 'ascii').copy(buffer, offset);
    buffer[offset + length - 1] = 0x00; // Null terminator
  }

  /**
   * Calculate TAR header checksum
   */
  calculateChecksum(header) {
    let checksum = 0;
    for (let i = 0; i < header.length; i++) {
      // Treat checksum field as spaces
      if (i >= 148 && i < 156) {
        checksum += 0x20; // Space character
      } else {
        checksum += header[i];
      }
    }
    return checksum;
  }

  /**
   * Normalize content to buffer
   */
  normalizeContent(content) {
    if (Buffer.isBuffer(content)) {
      return content;
    }
    if (typeof content === 'string') {
      return Buffer.from(content, 'utf8');
    }
    throw new Error('Content must be string or Buffer');
  }

  /**
   * Get content size
   */
  getContentSize(content) {
    if (Buffer.isBuffer(content)) {
      return content.length;
    }
    if (typeof content === 'string') {
      return Buffer.byteLength(content, 'utf8');
    }
    return 0;
  }

  /**
   * Calculate padding needed for block alignment
   */
  calculatePadding(size) {
    const remainder = size % this.options.blockSize;
    return remainder === 0 ? 0 : this.options.blockSize - remainder;
  }

  /**
   * Extract files from TAR buffer
   * @param {Buffer} tarBuffer - TAR archive buffer
   * @returns {Array} Extracted files
   */
  unpack(tarBuffer) {
    const files = [];
    let offset = 0;

    while (offset < tarBuffer.length) {
      // Check for end-of-archive (two zero blocks)
      if (this.isZeroBlock(tarBuffer, offset) &&
          this.isZeroBlock(tarBuffer, offset + this.options.blockSize)) {
        break;
      }

      const header = tarBuffer.subarray(offset, offset + this.options.blockSize);
      const file = this.parseHeader(header);

      if (file.path) {
        if (!file.isDirectory && file.size > 0) {
          const contentStart = offset + this.options.blockSize;
          const contentEnd = contentStart + file.size;
          file.content = tarBuffer.subarray(contentStart, contentEnd);

          // Skip padding
          const paddedSize = Math.ceil(file.size / this.options.blockSize) * this.options.blockSize;
          offset = contentStart + paddedSize;
        } else {
          offset += this.options.blockSize;
        }

        files.push(file);
      } else {
        break;
      }
    }

    return files;
  }

  /**
   * Check if block is all zeros
   */
  isZeroBlock(buffer, offset) {
    for (let i = 0; i < this.options.blockSize; i++) {
      if (buffer[offset + i] !== 0) {
        return false;
      }
    }
    return true;
  }

  /**
   * Parse TAR header
   */
  parseHeader(header) {
    // File name (null-terminated)
    const path = this.readNullTerminatedString(header, 0, 100);

    // File mode
    const mode = this.readOctal(header, 100, 8);

    // UID/GID
    const uid = this.readOctal(header, 108, 8);
    const gid = this.readOctal(header, 116, 8);

    // Size
    const size = this.readOctal(header, 124, 12);

    // Modification time
    const mtime = this.readOctal(header, 136, 12);

    // Type flag
    const typeFlag = header[156];
    const isDirectory = typeFlag === 0x35;

    return {
      path,
      size,
      isDirectory,
      stats: {
        mode,
        uid,
        gid,
        mtime,
        atime: mtime,
        ctime: mtime
      }
    };
  }

  /**
   * Read null-terminated string from buffer
   */
  readNullTerminatedString(buffer, offset, maxLength) {
    let end = offset;
    while (end < offset + maxLength && buffer[end] !== 0) {
      end++;
    }
    return buffer.subarray(offset, end).toString('ascii');
  }

  /**
   * Read octal number from buffer
   */
  readOctal(buffer, offset, length) {
    const str = buffer.subarray(offset, offset + length).toString('ascii');
    return parseInt(str.replace(/\0.*$/, ''), 8) || 0;
  }

  /**
   * Validate TAR archive determinism
   */
  isDeterministic(tarBuffer) {
    try {
      const files = this.unpack(tarBuffer);

      // Check file ordering
      for (let i = 1; i < files.length; i++) {
        if (files[i].path < files[i-1].path) {
          return false;
        }
      }

      // Check timestamp normalization
      for (const file of files) {
        if (file.stats.mtime !== this.options.timestamp) {
          return false;
        }
      }

      // Check ownership normalization
      for (const file of files) {
        if (file.stats.uid !== this.options.uid || file.stats.gid !== this.options.gid) {
          return false;
        }
      }

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Calculate archive hash for verification
   */
  calculateHash(tarBuffer, algorithm = 'sha256') {
    return createHash(algorithm).update(tarBuffer).digest('hex');
  }
}