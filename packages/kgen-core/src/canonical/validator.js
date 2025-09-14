/**
 * Canonical Validator - Byte-Identical Output Validation
 *
 * Validates deterministic canonicalization by:
 * - Comparing byte-identical outputs
 * - Calculating consistent checksums
 * - Verifying canonical properties
 * - Testing reproducibility
 */

import { createHash, createHmac } from 'crypto';
import { Buffer } from 'buffer';

export class CanonicalValidator {
  constructor(options = {}) {
    this.options = {
      // Default hash algorithm
      hashAlgorithm: 'sha256',
      // Strict validation mode
      strict: true,
      // Enable detailed logging
      verbose: options.verbose || false,
      // Maximum allowed drift (for floating point comparisons)
      tolerance: options.tolerance || 0,
      ...options
    };
  }

  /**
   * Compare two outputs for byte-identical equality
   * @param {Buffer|string} output1 - First output
   * @param {Buffer|string} output2 - Second output
   * @returns {boolean} True if byte-identical
   */
  compareByteIdentical(output1, output2) {
    try {
      const buffer1 = this.normalizeToBuffer(output1);
      const buffer2 = this.normalizeToBuffer(output2);

      if (buffer1.length !== buffer2.length) {
        if (this.options.verbose) {
          console.log(`Length mismatch: ${buffer1.length} vs ${buffer2.length}`);
        }
        return false;
      }

      return buffer1.equals(buffer2);

    } catch (error) {
      if (this.options.verbose) {
        console.error('Byte comparison error:', error.message);
      }
      return false;
    }
  }

  /**
   * Calculate deterministic checksum
   * @param {Buffer|string} data - Data to hash
   * @param {string} algorithm - Hash algorithm
   * @returns {string} Hex checksum
   */
  calculateChecksum(data, algorithm = this.options.hashAlgorithm) {
    const buffer = this.normalizeToBuffer(data);
    return createHash(algorithm).update(buffer).digest('hex');
  }

  /**
   * Calculate HMAC for authenticated validation
   * @param {Buffer|string} data - Data to authenticate
   * @param {string} key - Secret key
   * @param {string} algorithm - Hash algorithm
   * @returns {string} Hex HMAC
   */
  calculateHMAC(data, key, algorithm = this.options.hashAlgorithm) {
    const buffer = this.normalizeToBuffer(data);
    return createHmac(algorithm, key).update(buffer).digest('hex');
  }

  /**
   * Validate multiple outputs are identical
   * @param {Array} outputs - Array of outputs to compare
   * @returns {Object} Validation result
   */
  validateMultipleOutputs(outputs) {
    if (outputs.length < 2) {
      return {
        valid: true,
        message: 'Single output - nothing to compare'
      };
    }

    const checksums = outputs.map(output => this.calculateChecksum(output));
    const firstChecksum = checksums[0];

    const allIdentical = checksums.every(checksum => checksum === firstChecksum);

    return {
      valid: allIdentical,
      checksums,
      firstChecksum,
      message: allIdentical ? 'All outputs identical' : 'Outputs differ',
      differences: allIdentical ? [] : this.findDifferences(outputs)
    };
  }

  /**
   * Find differences between outputs
   * @param {Array} outputs - Outputs to compare
   * @returns {Array} Difference details
   */
  findDifferences(outputs) {
    const differences = [];
    const buffers = outputs.map(output => this.normalizeToBuffer(output));

    for (let i = 1; i < buffers.length; i++) {
      const diff = this.compareBuffers(buffers[0], buffers[i]);
      if (!diff.identical) {
        differences.push({
          outputIndex: i,
          ...diff
        });
      }
    }

    return differences;
  }

  /**
   * Compare two buffers and find differences
   * @param {Buffer} buffer1 - First buffer
   * @param {Buffer} buffer2 - Second buffer
   * @returns {Object} Comparison result
   */
  compareBuffers(buffer1, buffer2) {
    const result = {
      identical: true,
      lengthDiff: buffer2.length - buffer1.length,
      byteDifferences: []
    };

    if (buffer1.length !== buffer2.length) {
      result.identical = false;
    }

    const maxLength = Math.max(buffer1.length, buffer2.length);
    const minLength = Math.min(buffer1.length, buffer2.length);

    // Compare common bytes
    for (let i = 0; i < minLength; i++) {
      if (buffer1[i] !== buffer2[i]) {
        result.identical = false;
        result.byteDifferences.push({
          offset: i,
          byte1: buffer1[i],
          byte2: buffer2[i],
          char1: String.fromCharCode(buffer1[i]),
          char2: String.fromCharCode(buffer2[i])
        });

        // Limit reported differences
        if (result.byteDifferences.length > 10) {
          result.byteDifferences.push({ truncated: true });
          break;
        }
      }
    }

    return result;
  }

  /**
   * Validate RDF canonical form
   * @param {string} nQuads - N-Quads string
   * @returns {Object} Validation result
   */
  validateRDFCanonical(nQuads) {
    const lines = nQuads.trim().split('\n').filter(line => line.trim());
    const issues = [];

    // Check sorting
    for (let i = 1; i < lines.length; i++) {
      if (lines[i] < lines[i-1]) {
        issues.push(`Line ${i+1} not sorted: "${lines[i]}" should come before "${lines[i-1]}"`);
      }
    }

    // Check blank node identifiers
    const blankNodePattern = /_:c14n\d+/g;
    const nonCanonicalPattern = /_:(?!c14n\d+)[a-zA-Z0-9]+/g;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const nonCanonical = line.match(nonCanonicalPattern);
      if (nonCanonical) {
        issues.push(`Line ${i+1} contains non-canonical blank nodes: ${nonCanonical.join(', ')}`);
      }
    }

    return {
      valid: issues.length === 0,
      issues,
      lineCount: lines.length,
      blankNodeCount: (nQuads.match(blankNodePattern) || []).length
    };
  }

  /**
   * Validate JSON canonical form
   * @param {string} jsonString - JSON string
   * @returns {Object} Validation result
   */
  validateJSONCanonical(jsonString) {
    const issues = [];

    try {
      JSON.parse(jsonString);
    } catch (error) {
      issues.push(`Invalid JSON: ${error.message}`);
      return { valid: false, issues };
    }

    // Check for consistent formatting
    if (jsonString.includes(' \n') || jsonString.includes('\n ')) {
      issues.push('Inconsistent whitespace formatting');
    }

    // Check for trailing commas
    if (jsonString.includes(',}') || jsonString.includes(',]')) {
      issues.push('Trailing commas found');
    }

    // Check for duplicate keys (basic check)
    const keyPattern = /"([^"]+)":/g;
    const keys = [];
    let match;
    while ((match = keyPattern.exec(jsonString)) !== null) {
      keys.push(match[1]);
    }

    const uniqueKeys = new Set(keys);
    if (keys.length !== uniqueKeys.size) {
      issues.push('Duplicate keys detected');
    }

    return {
      valid: issues.length === 0,
      issues,
      keyCount: keys.length,
      uniqueKeyCount: uniqueKeys.size
    };
  }

  /**
   * Validate TAR deterministic properties
   * @param {Buffer} tarBuffer - TAR archive buffer
   * @returns {Object} Validation result
   */
  validateTARDeterministic(tarBuffer) {
    const issues = [];
    const blockSize = 512;
    let offset = 0;
    const files = [];

    try {
      while (offset < tarBuffer.length) {
        // Check for end-of-archive
        if (this.isZeroBlock(tarBuffer, offset, blockSize)) {
          break;
        }

        const header = tarBuffer.subarray(offset, offset + blockSize);
        const file = this.parseTarHeader(header);

        if (file.path) {
          files.push({
            path: file.path,
            mtime: file.mtime,
            uid: file.uid,
            gid: file.gid,
            mode: file.mode
          });

          // Skip content
          if (file.size > 0) {
            const paddedSize = Math.ceil(file.size / blockSize) * blockSize;
            offset += blockSize + paddedSize;
          } else {
            offset += blockSize;
          }
        } else {
          break;
        }
      }

      // Validate file ordering
      for (let i = 1; i < files.length; i++) {
        if (files[i].path < files[i-1].path) {
          issues.push(`Files not sorted: "${files[i].path}" should come before "${files[i-1].path}"`);
        }
      }

      // Validate normalized timestamps
      const nonZeroTimes = files.filter(f => f.mtime !== 0);
      if (nonZeroTimes.length > 0) {
        issues.push(`${nonZeroTimes.length} files have non-zero timestamps`);
      }

      // Validate normalized ownership
      const nonRootFiles = files.filter(f => f.uid !== 0 || f.gid !== 0);
      if (nonRootFiles.length > 0) {
        issues.push(`${nonRootFiles.length} files have non-root ownership`);
      }

    } catch (error) {
      issues.push(`TAR parsing error: ${error.message}`);
    }

    return {
      valid: issues.length === 0,
      issues,
      fileCount: files.length
    };
  }

  /**
   * Test reproducibility by generating multiple times
   * @param {Function} generator - Function that generates output
   * @param {number} iterations - Number of iterations to test
   * @returns {Promise<Object>} Reproducibility result
   */
  async testReproducibility(generator, iterations = 3) {
    const outputs = [];

    try {
      for (let i = 0; i < iterations; i++) {
        const output = await generator();
        outputs.push(output);
      }

      return this.validateMultipleOutputs(outputs);

    } catch (error) {
      return {
        valid: false,
        error: error.message,
        message: 'Reproducibility test failed'
      };
    }
  }

  /**
   * Normalize input to Buffer
   */
  normalizeToBuffer(input) {
    if (Buffer.isBuffer(input)) {
      return input;
    }
    if (typeof input === 'string') {
      return Buffer.from(input, 'utf8');
    }
    if (typeof input === 'object') {
      return Buffer.from(JSON.stringify(input), 'utf8');
    }
    throw new Error('Cannot normalize input to Buffer');
  }

  /**
   * Check if TAR block is all zeros
   */
  isZeroBlock(buffer, offset, blockSize) {
    for (let i = 0; i < blockSize; i++) {
      if (buffer[offset + i] !== 0) {
        return false;
      }
    }
    return true;
  }

  /**
   * Parse TAR header (simplified)
   */
  parseTarHeader(header) {
    const readString = (offset, length) => {
      let end = offset;
      while (end < offset + length && header[end] !== 0) {
        end++;
      }
      return header.subarray(offset, end).toString('ascii');
    };

    const readOctal = (offset, length) => {
      const str = readString(offset, length);
      return parseInt(str, 8) || 0;
    };

    return {
      path: readString(0, 100),
      mode: readOctal(100, 8),
      uid: readOctal(108, 8),
      gid: readOctal(116, 8),
      size: readOctal(124, 12),
      mtime: readOctal(136, 12)
    };
  }

  /**
   * Generate validation report
   * @param {Object} validations - Validation results
   * @returns {string} Formatted report
   */
  generateReport(validations) {
    const lines = ['=== Canonical Validation Report ===', ''];

    for (const [type, result] of Object.entries(validations)) {
      lines.push(`${type.toUpperCase()}:`);
      lines.push(`  Valid: ${result.valid}`);

      if (result.issues && result.issues.length > 0) {
        lines.push('  Issues:');
        result.issues.forEach(issue => {
          lines.push(`    - ${issue}`);
        });
      }

      if (result.checksums) {
        lines.push(`  Checksums: ${result.checksums.length} outputs`);
        lines.push(`  First: ${result.firstChecksum}`);
      }

      lines.push('');
    }

    return lines.join('\n');
  }
}