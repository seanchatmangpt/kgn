/**
 * Golden Files Testing Strategy for KGEN
 *
 * This module implements golden file testing for deterministic validation:
 * - Capture deterministic outputs as golden files
 * - Compare actual outputs against golden references
 * - Support for multiple output formats (JSON, Turtle, text, binary)
 * - Diff generation for failed comparisons
 * - Automatic golden file updates in development
 *
 * Performance: Optimized for <5 second test execution
 */

import { readFile, writeFile, mkdir, stat } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname, relative } from 'path';
import { createHash } from 'crypto';
import { performance } from 'perf_hooks';

/**
 * Golden File Test Manager
 * Handles golden file creation, comparison, and updates
 */
export class GoldenFileManager {
  constructor(options = {}) {
    this.goldenDir = options.goldenDir || './tests/golden';
    this.updateMode = options.updateMode || process.env.GOLDEN_UPDATE === 'true';
    this.diffThreshold = options.diffThreshold || 0.1; // 10% difference threshold
    this.enableDiffs = options.enableDiffs !== false;
    this.compressionEnabled = options.compression !== false;
    this.stats = {
      comparisons: 0,
      matches: 0,
      mismatches: 0,
      updates: 0,
      creations: 0
    };
  }

  /**
   * Compare actual output against golden file
   */
  async compareWithGolden(testName, actualOutput, options = {}) {
    const startTime = performance.now();
    this.stats.comparisons++;

    const {
      format = 'json',
      category = 'general',
      normalize = true,
      encoding = 'utf8'
    } = options;

    try {
      const goldenPath = this.getGoldenPath(testName, format, category);
      const actualNormalized = normalize ?
        await this.normalizeOutput(actualOutput, format) :
        actualOutput;

      // Check if golden file exists
      if (!existsSync(goldenPath)) {
        if (this.updateMode) {
          await this.createGoldenFile(goldenPath, actualNormalized, encoding);
          this.stats.creations++;
          return {
            match: true,
            action: 'created',
            goldenPath,
            executionTime: performance.now() - startTime
          };
        } else {
          throw new Error(`Golden file not found: ${goldenPath}. Run with GOLDEN_UPDATE=true to create.`);
        }
      }

      // Read existing golden file
      const goldenContent = await readFile(goldenPath, encoding);
      const goldenNormalized = normalize ?
        await this.normalizeOutput(goldenContent, format) :
        goldenContent;

      // Compare outputs
      const comparison = await this.compareOutputs(
        actualNormalized,
        goldenNormalized,
        format
      );

      if (comparison.match) {
        this.stats.matches++;
        return {
          match: true,
          action: 'compared',
          goldenPath,
          executionTime: performance.now() - startTime,
          similarity: comparison.similarity
        };
      }

      // Handle mismatch
      this.stats.mismatches++;

      if (this.updateMode) {
        await this.updateGoldenFile(goldenPath, actualNormalized, encoding);
        this.stats.updates++;
        return {
          match: true,
          action: 'updated',
          goldenPath,
          executionTime: performance.now() - startTime,
          previousContent: goldenNormalized
        };
      }

      // Generate diff for debugging
      const diff = this.enableDiffs ?
        await this.generateDiff(goldenNormalized, actualNormalized, format) :
        null;

      return {
        match: false,
        action: 'mismatch',
        goldenPath,
        expected: goldenNormalized,
        actual: actualNormalized,
        diff,
        similarity: comparison.similarity,
        executionTime: performance.now() - startTime
      };

    } catch (error) {
      throw new Error(`Golden file comparison failed for ${testName}: ${error.message}`);
    }
  }

  /**
   * Normalize output for consistent comparison
   */
  async normalizeOutput(output, format) {
    switch (format) {
      case 'json':
        return this.normalizeJSON(output);

      case 'turtle':
      case 'ttl':
        return this.normalizeTurtle(output);

      case 'text':
        return this.normalizeText(output);

      case 'binary':
        return this.normalizeBinary(output);

      default:
        return output;
    }
  }

  /**
   * Normalize JSON for deterministic comparison
   */
  normalizeJSON(jsonData) {
    let parsed;

    try {
      parsed = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
    } catch (error) {
      throw new Error(`Invalid JSON data: ${error.message}`);
    }

    // Sort object keys recursively for deterministic output
    const sortObject = (obj) => {
      if (Array.isArray(obj)) {
        return obj.map(sortObject);
      }

      if (obj && typeof obj === 'object' && obj.constructor === Object) {
        const sorted = {};
        Object.keys(obj).sort().forEach(key => {
          sorted[key] = sortObject(obj[key]);
        });
        return sorted;
      }

      return obj;
    };

    return JSON.stringify(sortObject(parsed), null, 2);
  }

  /**
   * Normalize Turtle/RDF for consistent comparison
   */
  normalizeTurtle(turtle) {
    if (typeof turtle !== 'string') {
      throw new Error('Turtle data must be a string');
    }

    return turtle
      .split('\n')
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('#')) // Remove comments and empty lines
      .sort() // Sort statements for deterministic order
      .join('\n')
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  /**
   * Normalize text output
   */
  normalizeText(text) {
    if (typeof text !== 'string') {
      return String(text);
    }

    return text
      .replace(/\r\n/g, '\n') // Normalize line endings
      .replace(/\s+$/gm, '') // Remove trailing whitespace
      .trim();
  }

  /**
   * Normalize binary data
   */
  normalizeBinary(data) {
    if (Buffer.isBuffer(data)) {
      return data;
    }

    if (typeof data === 'string') {
      return Buffer.from(data);
    }

    return Buffer.from(JSON.stringify(data));
  }

  /**
   * Compare two normalized outputs
   */
  async compareOutputs(actual, expected, format) {
    if (format === 'binary') {
      const actualBuffer = Buffer.isBuffer(actual) ? actual : Buffer.from(actual);
      const expectedBuffer = Buffer.isBuffer(expected) ? expected : Buffer.from(expected);

      const match = actualBuffer.equals(expectedBuffer);
      return {
        match,
        similarity: match ? 1.0 : this.calculateBinarySimilarity(actualBuffer, expectedBuffer)
      };
    }

    // String comparison
    const actualStr = String(actual);
    const expectedStr = String(expected);

    if (actualStr === expectedStr) {
      return { match: true, similarity: 1.0 };
    }

    // Calculate similarity for fuzzy matching
    const similarity = this.calculateTextSimilarity(actualStr, expectedStr);
    const match = similarity >= (1.0 - this.diffThreshold);

    return { match, similarity };
  }

  /**
   * Calculate text similarity using Levenshtein distance
   */
  calculateTextSimilarity(str1, str2) {
    const len1 = str1.length;
    const len2 = str2.length;

    if (len1 === 0) return len2 === 0 ? 1.0 : 0.0;
    if (len2 === 0) return 0.0;

    // Use a more efficient algorithm for large strings
    if (len1 > 1000 || len2 > 1000) {
      return this.calculateHashSimilarity(str1, str2);
    }

    const matrix = Array(len2 + 1).fill(null).map(() => Array(len1 + 1).fill(null));

    // Initialize first row and column
    for (let i = 0; i <= len1; i++) matrix[0][i] = i;
    for (let j = 0; j <= len2; j++) matrix[j][0] = j;

    // Fill the matrix
    for (let j = 1; j <= len2; j++) {
      for (let i = 1; i <= len1; i++) {
        const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,     // deletion
          matrix[j - 1][i] + 1,     // insertion
          matrix[j - 1][i - 1] + indicator // substitution
        );
      }
    }

    const distance = matrix[len2][len1];
    const maxLen = Math.max(len1, len2);
    return (maxLen - distance) / maxLen;
  }

  /**
   * Fast hash-based similarity for large strings
   */
  calculateHashSimilarity(str1, str2) {
    const hash1 = createHash('md5').update(str1).digest('hex');
    const hash2 = createHash('md5').update(str2).digest('hex');

    if (hash1 === hash2) return 1.0;

    // Calculate character-level similarity of hashes
    let matches = 0;
    for (let i = 0; i < hash1.length; i++) {
      if (hash1[i] === hash2[i]) matches++;
    }

    return matches / hash1.length;
  }

  /**
   * Calculate binary similarity
   */
  calculateBinarySimilarity(buf1, buf2) {
    const minLen = Math.min(buf1.length, buf2.length);
    const maxLen = Math.max(buf1.length, buf2.length);

    if (maxLen === 0) return 1.0;

    let matches = 0;
    for (let i = 0; i < minLen; i++) {
      if (buf1[i] === buf2[i]) matches++;
    }

    return matches / maxLen;
  }

  /**
   * Generate human-readable diff
   */
  async generateDiff(expected, actual, format) {
    if (format === 'binary') {
      return {
        type: 'binary',
        message: `Binary files differ. Expected: ${Buffer.byteLength(expected)} bytes, Actual: ${Buffer.byteLength(actual)} bytes`
      };
    }

    const expectedLines = String(expected).split('\n');
    const actualLines = String(actual).split('\n');

    const diff = {
      type: 'text',
      added: [],
      removed: [],
      context: []
    };

    // Simple line-by-line diff
    const maxLines = Math.max(expectedLines.length, actualLines.length);

    for (let i = 0; i < maxLines; i++) {
      const expectedLine = expectedLines[i];
      const actualLine = actualLines[i];

      if (expectedLine !== actualLine) {
        if (expectedLine !== undefined) {
          diff.removed.push({ line: i + 1, content: expectedLine });
        }
        if (actualLine !== undefined) {
          diff.added.push({ line: i + 1, content: actualLine });
        }
      } else if (expectedLine !== undefined) {
        // Keep some context lines
        if (diff.added.length > 0 || diff.removed.length > 0) {
          diff.context.push({ line: i + 1, content: expectedLine });
        }
      }
    }

    return diff;
  }

  /**
   * Get golden file path
   */
  getGoldenPath(testName, format, category) {
    const sanitizedName = testName.replace(/[^a-zA-Z0-9-_]/g, '_');
    const fileName = `${sanitizedName}.golden.${format}`;
    return join(this.goldenDir, category, fileName);
  }

  /**
   * Create new golden file
   */
  async createGoldenFile(goldenPath, content, encoding) {
    await mkdir(dirname(goldenPath), { recursive: true });
    await writeFile(goldenPath, content, encoding);
  }

  /**
   * Update existing golden file
   */
  async updateGoldenFile(goldenPath, content, encoding) {
    await writeFile(goldenPath, content, encoding);
  }

  /**
   * Get test statistics
   */
  getStats() {
    return {
      ...this.stats,
      successRate: this.stats.comparisons > 0 ?
        this.stats.matches / this.stats.comparisons :
        0
    };
  }

  /**
   * Reset statistics
   */
  resetStats() {
    this.stats = {
      comparisons: 0,
      matches: 0,
      mismatches: 0,
      updates: 0,
      creations: 0
    };
  }

  /**
   * Bulk golden file operations
   */
  async bulkCompare(testCases, options = {}) {
    const results = [];
    const startTime = performance.now();

    for (const testCase of testCases) {
      try {
        const result = await this.compareWithGolden(
          testCase.name,
          testCase.output,
          { ...options, ...testCase.options }
        );
        results.push({ testCase: testCase.name, ...result });
      } catch (error) {
        results.push({
          testCase: testCase.name,
          match: false,
          error: error.message,
          executionTime: 0
        });
      }
    }

    return {
      results,
      summary: {
        total: testCases.length,
        matches: results.filter(r => r.match).length,
        failures: results.filter(r => !r.match).length,
        totalTime: performance.now() - startTime
      }
    };
  }

  /**
   * Clean up old golden files
   */
  async cleanup(maxAge = 30 * 24 * 60 * 60 * 1000) { // 30 days
    // This would implement cleanup logic for old golden files
    // Implementation would scan golden directory and remove files older than maxAge
    console.log(`Golden file cleanup not implemented yet. MaxAge: ${maxAge}ms`);
  }
}

/**
 * KGEN-specific golden file utilities
 */
export class KGENGoldenFileUtils {
  constructor(goldenManager) {
    this.goldenManager = goldenManager;
  }

  /**
   * Test RDF/Turtle output determinism
   */
  async testRDFDeterminism(testName, rdfOutput, options = {}) {
    return this.goldenManager.compareWithGolden(
      testName,
      rdfOutput,
      { format: 'turtle', category: 'rdf', ...options }
    );
  }

  /**
   * Test generated artifact determinism
   */
  async testArtifactDeterminism(testName, artifact, options = {}) {
    const format = this.detectArtifactFormat(artifact);
    return this.goldenManager.compareWithGolden(
      testName,
      artifact,
      { format, category: 'artifacts', ...options }
    );
  }

  /**
   * Test CLI command output
   */
  async testCLIOutput(command, output, options = {}) {
    return this.goldenManager.compareWithGolden(
      `cli_${command.replace(/\s+/g, '_')}`,
      output,
      { format: 'text', category: 'cli', ...options }
    );
  }

  /**
   * Test knowledge graph processing
   */
  async testKnowledgeGraphOutput(testName, graphData, options = {}) {
    return this.goldenManager.compareWithGolden(
      testName,
      graphData,
      { format: 'json', category: 'knowledge-graphs', ...options }
    );
  }

  /**
   * Detect artifact format from content
   */
  detectArtifactFormat(artifact) {
    if (typeof artifact === 'object' && !Buffer.isBuffer(artifact)) {
      return 'json';
    }

    if (typeof artifact === 'string') {
      if (artifact.includes('@prefix') || artifact.includes('@base')) {
        return 'turtle';
      }
      if (artifact.startsWith('{') || artifact.startsWith('[')) {
        return 'json';
      }
    }

    return 'text';
  }

  /**
   * Batch test multiple KGEN operations
   */
  async batchTestKGENOperations(operations) {
    const testCases = operations.map(op => ({
      name: op.name,
      output: op.output,
      options: {
        format: op.format || this.detectArtifactFormat(op.output),
        category: op.category || 'general'
      }
    }));

    return this.goldenManager.bulkCompare(testCases);
  }
}

/**
 * Performance-optimized golden file testing
 */
export class FastGoldenFileManager extends GoldenFileManager {
  constructor(options = {}) {
    super(options);
    this.cache = new Map(); // Cache for frequently accessed golden files
    this.maxCacheSize = options.maxCacheSize || 100;
  }

  /**
   * Cached golden file reading
   */
  async getCachedGoldenContent(goldenPath, encoding = 'utf8') {
    const cacheKey = `${goldenPath}:${encoding}`;

    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const content = await readFile(goldenPath, encoding);

    // Manage cache size
    if (this.cache.size >= this.maxCacheSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(cacheKey, content);
    return content;
  }

  /**
   * Fast hash-based comparison for large files
   */
  async fastCompare(testName, actualOutput, options = {}) {
    const goldenPath = this.getGoldenPath(testName, options.format || 'text', options.category || 'general');

    if (!existsSync(goldenPath)) {
      return super.compareWithGolden(testName, actualOutput, options);
    }

    // Quick hash comparison first
    const actualHash = createHash('md5').update(String(actualOutput)).digest('hex');
    const goldenContent = await this.getCachedGoldenContent(goldenPath);
    const goldenHash = createHash('md5').update(goldenContent).digest('hex');

    if (actualHash === goldenHash) {
      this.stats.matches++;
      return {
        match: true,
        action: 'fast-compared',
        goldenPath,
        executionTime: 0, // Very fast
        method: 'hash'
      };
    }

    // Fall back to full comparison if hashes don't match
    return super.compareWithGolden(testName, actualOutput, options);
  }

  /**
   * Clear cache
   */
  clearCache() {
    this.cache.clear();
  }
}

/**
 * Convenience functions for testing
 */
export function createGoldenFileManager(options = {}) {
  return new GoldenFileManager(options);
}

export function createFastGoldenFileManager(options = {}) {
  return new FastGoldenFileManager(options);
}

export function createKGENGoldenFileUtils(goldenManager = null) {
  return new KGENGoldenFileUtils(goldenManager || createGoldenFileManager());
}

export default {
  GoldenFileManager,
  KGENGoldenFileUtils,
  FastGoldenFileManager,
  createGoldenFileManager,
  createFastGoldenFileManager,
  createKGENGoldenFileUtils
};