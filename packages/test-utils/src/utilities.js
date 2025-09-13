/**
 * Utility functions for test-utils
 * Including hashContent for drift detection
 */

import { createHash } from 'crypto';

/**
 * Calculate SHA-256 hash of content
 */
export function hashContent(content) {
  return createHash('sha256')
    .update(typeof content === 'string' ? content : JSON.stringify(content))
    .digest('hex');
}

/**
 * Compare two hashes
 */
export function compareHashes(hash1, hash2) {
  return hash1 === hash2;
}

/**
 * Generate random ID
 */
export function generateId() {
  return `id_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Validate file extension
 */
export function validateExtension(filename, allowedExtensions) {
  const ext = filename.substring(filename.lastIndexOf('.'));
  return allowedExtensions.includes(ext);
}

export default {
  hashContent,
  compareHashes,
  generateId,
  validateExtension
};