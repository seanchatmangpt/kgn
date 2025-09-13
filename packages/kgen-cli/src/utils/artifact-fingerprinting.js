/**
 * Artifact Fingerprinting Utilities
 * Advanced fingerprinting with multiple hash algorithms, content analysis, and metadata
 */

import { readFileSync, statSync } from 'fs';
import { createHash, createHmac } from 'crypto';
import { extname, basename } from 'path';
import { getDeterministicTimestamp } from './output.js';

/**
 * Supported hash algorithms
 */
export const HASH_ALGORITHMS = {
  SHA256: 'sha256',
  SHA512: 'sha512',
  MD5: 'md5',
  SHA1: 'sha1',
  BLAKE2B: 'blake2b512',
  SHA3_256: 'sha3-256',
  SHA3_512: 'sha3-512'
};

/**
 * Create comprehensive artifact fingerprint
 */
export function createArtifactFingerprint(filePath, options = {}) {
  const {
    hashAlgorithms = [HASH_ALGORITHMS.SHA256, HASH_ALGORITHMS.SHA512],
    includeMetadata = true,
    includeContentAnalysis = true,
    includeStructuralHash = false,
    hmacKey = null
  } = options;

  const fingerprint = {
    path: filePath,
    timestamp: getDeterministicTimestamp(),
    hashes: {},
    metadata: {},
    contentAnalysis: {},
    structuralHash: null
  };

  try {
    const content = readFileSync(filePath, 'utf8');
    const stats = statSync(filePath);

    // Generate multiple hashes
    for (const algorithm of hashAlgorithms) {
      try {
        const hash = createHash(algorithm).update(content).digest('hex');
        fingerprint.hashes[algorithm] = hash;

        // Add HMAC if key provided
        if (hmacKey) {
          const hmac = createHmac(algorithm, hmacKey).update(content).digest('hex');
          fingerprint.hashes[`${algorithm}_hmac`] = hmac;
        }
      } catch (error) {
        fingerprint.hashes[`${algorithm}_error`] = error.message;
      }
    }

    // File metadata
    if (includeMetadata) {
      fingerprint.metadata = {
        size: stats.size,
        extension: extname(filePath),
        basename: basename(filePath),
        encoding: detectEncoding(content),
        lineEndings: detectLineEndings(content),
        mimeType: guessMimeType(filePath, content),
        lastModified: stats.mtime.toISOString(),
        permissions: stats.mode.toString(8)
      };
    }

    // Content analysis
    if (includeContentAnalysis) {
      fingerprint.contentAnalysis = analyzeContent(content, filePath);
    }

    // Structural hash (normalized content)
    if (includeStructuralHash) {
      fingerprint.structuralHash = createStructuralHash(content, filePath);
    }

  } catch (error) {
    fingerprint.error = {
      message: error.message,
      code: error.code
    };
  }

  return fingerprint;
}

/**
 * Create fingerprint for binary files
 */
export function createBinaryFingerprint(filePath, options = {}) {
  const {
    hashAlgorithms = [HASH_ALGORITHMS.SHA256],
    chunkSize = 8192,
    includeMetadata = true
  } = options;

  const fingerprint = {
    path: filePath,
    timestamp: getDeterministicTimestamp(),
    type: 'binary',
    hashes: {},
    metadata: {},
    chunks: []
  };

  try {
    const stats = statSync(filePath);
    const content = readFileSync(filePath);

    // Generate hashes for entire file
    for (const algorithm of hashAlgorithms) {
      try {
        const hash = createHash(algorithm).update(content).digest('hex');
        fingerprint.hashes[algorithm] = hash;
      } catch (error) {
        fingerprint.hashes[`${algorithm}_error`] = error.message;
      }
    }

    // File metadata
    if (includeMetadata) {
      fingerprint.metadata = {
        size: stats.size,
        extension: extname(filePath),
        basename: basename(filePath),
        mimeType: guessMimeType(filePath, content),
        lastModified: stats.mtime.toISOString(),
        permissions: stats.mode.toString(8),
        isBinary: true
      };
    }

    // Chunk-based hashes for large files
    if (stats.size > chunkSize) {
      const numChunks = Math.ceil(stats.size / chunkSize);
      for (let i = 0; i < numChunks; i++) {
        const start = i * chunkSize;
        const end = Math.min(start + chunkSize, stats.size);
        const chunk = content.subarray(start, end);
        const chunkHash = createHash(HASH_ALGORITHMS.SHA256).update(chunk).digest('hex');
        
        fingerprint.chunks.push({
          index: i,
          start,
          end,
          size: chunk.length,
          hash: chunkHash
        });
      }
    }

  } catch (error) {
    fingerprint.error = {
      message: error.message,
      code: error.code
    };
  }

  return fingerprint;
}

/**
 * Analyze text content for characteristics
 */
function analyzeContent(content, filePath) {
  const analysis = {
    lines: 0,
    characters: content.length,
    words: 0,
    blankLines: 0,
    codeLines: 0,
    commentLines: 0,
    complexity: 0,
    language: null,
    features: {}
  };

  const lines = content.split('\n');
  analysis.lines = lines.length;

  // Language detection based on file extension
  analysis.language = detectLanguage(filePath);

  let wordCount = 0;
  let blankLines = 0;
  let commentLines = 0;
  let codeLines = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    
    if (trimmed === '') {
      blankLines++;
    } else {
      wordCount += trimmed.split(/\s+/).length;
      
      // Simple comment detection (would be more sophisticated in production)
      if (isCommentLine(trimmed, analysis.language)) {
        commentLines++;
      } else {
        codeLines++;
      }
    }
  }

  analysis.words = wordCount;
  analysis.blankLines = blankLines;
  analysis.commentLines = commentLines;
  analysis.codeLines = codeLines;

  // Language-specific analysis
  if (analysis.language) {
    analysis.features = analyzeLanguageFeatures(content, analysis.language);
    analysis.complexity = calculateComplexity(content, analysis.language);
  }

  return analysis;
}

/**
 * Create structural hash (normalized content ignoring whitespace and comments)
 */
function createStructuralHash(content, filePath) {
  const language = detectLanguage(filePath);
  let normalized = content;

  // Language-specific normalization
  switch (language) {
    case 'javascript':
    case 'typescript':
      normalized = normalizeJavaScript(content);
      break;
    case 'python':
      normalized = normalizePython(content);
      break;
    case 'java':
      normalized = normalizeJava(content);
      break;
    default:
      // Generic normalization
      normalized = normalizeGeneric(content);
  }

  return createHash(HASH_ALGORITHMS.SHA256).update(normalized).digest('hex');
}

/**
 * Detect encoding of text content
 */
function detectEncoding(content) {
  // Simple encoding detection
  try {
    const buffer = Buffer.from(content);
    if (buffer.includes(0)) return 'binary';
    
    // Check for BOM
    if (content.charCodeAt(0) === 0xFEFF) return 'utf-8-bom';
    if (content.startsWith('\xFF\xFE')) return 'utf-16le';
    if (content.startsWith('\xFE\xFF')) return 'utf-16be';
    
    // Default to UTF-8
    return 'utf-8';
  } catch (error) {
    return 'unknown';
  }
}

/**
 * Detect line ending style
 */
function detectLineEndings(content) {
  const crlfCount = (content.match(/\r\n/g) || []).length;
  const lfCount = (content.match(/(?<!\r)\n/g) || []).length;
  const crCount = (content.match(/\r(?!\n)/g) || []).length;

  if (crlfCount > lfCount && crlfCount > crCount) return 'crlf';
  if (crCount > lfCount) return 'cr';
  return 'lf';
}

/**
 * Guess MIME type based on file extension and content
 */
function guessMimeType(filePath, content) {
  const extension = extname(filePath).toLowerCase();
  
  const mimeTypes = {
    '.js': 'application/javascript',
    '.ts': 'application/typescript',
    '.py': 'text/x-python',
    '.java': 'text/x-java-source',
    '.go': 'text/x-go',
    '.rs': 'text/x-rust',
    '.cpp': 'text/x-c++src',
    '.c': 'text/x-csrc',
    '.h': 'text/x-chdr',
    '.json': 'application/json',
    '.yaml': 'application/yaml',
    '.yml': 'application/yaml',
    '.xml': 'application/xml',
    '.html': 'text/html',
    '.css': 'text/css',
    '.md': 'text/markdown',
    '.txt': 'text/plain',
    '.csv': 'text/csv',
    '.sql': 'application/sql',
    '.sh': 'application/x-sh',
    '.bat': 'application/x-bat',
    '.dockerfile': 'text/x-dockerfile'
  };

  if (mimeTypes[extension]) {
    return mimeTypes[extension];
  }

  // Content-based detection for files without extensions
  if (typeof content === 'string') {
    if (content.startsWith('#!/bin/bash') || content.startsWith('#!/bin/sh')) {
      return 'application/x-sh';
    }
    if (content.startsWith('<?xml')) {
      return 'application/xml';
    }
    if (content.startsWith('<!DOCTYPE html') || content.startsWith('<html')) {
      return 'text/html';
    }
    try {
      JSON.parse(content);
      return 'application/json';
    } catch {}
  }

  return 'application/octet-stream';
}

/**
 * Detect programming language
 */
function detectLanguage(filePath) {
  const extension = extname(filePath).toLowerCase();
  
  const languageMap = {
    '.js': 'javascript',
    '.mjs': 'javascript',
    '.jsx': 'javascript',
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.py': 'python',
    '.pyx': 'python',
    '.java': 'java',
    '.scala': 'scala',
    '.go': 'go',
    '.rs': 'rust',
    '.cpp': 'cpp',
    '.cxx': 'cpp',
    '.cc': 'cpp',
    '.c': 'c',
    '.h': 'c',
    '.cs': 'csharp',
    '.php': 'php',
    '.rb': 'ruby',
    '.swift': 'swift',
    '.kt': 'kotlin',
    '.dart': 'dart',
    '.lua': 'lua',
    '.r': 'r',
    '.m': 'objective-c',
    '.sh': 'shell',
    '.bash': 'shell',
    '.ps1': 'powershell',
    '.sql': 'sql',
    '.pl': 'perl',
    '.ttl': 'turtle',
    '.rdf': 'rdf',
    '.owl': 'owl',
    '.n3': 'n3'
  };

  return languageMap[extension] || null;
}

/**
 * Check if line is a comment
 */
function isCommentLine(line, language) {
  const trimmed = line.trim();
  
  const commentPatterns = {
    javascript: ['//', '/*', '*/', '/**'],
    typescript: ['//', '/*', '*/', '/**'],
    python: ['#', '"""', "'''"],
    java: ['//', '/*', '*/', '/**'],
    go: ['//', '/*', '*/'],
    rust: ['//', '/*', '*/', '///'],
    cpp: ['//', '/*', '*/'],
    c: ['//', '/*', '*/'],
    shell: ['#'],
    sql: ['--', '/*', '*/'],
    turtle: ['#'],
    n3: ['#']
  };

  const patterns = commentPatterns[language] || [];
  return patterns.some(pattern => trimmed.startsWith(pattern));
}

/**
 * Analyze language-specific features
 */
function analyzeLanguageFeatures(content, language) {
  const features = {};

  switch (language) {
    case 'javascript':
    case 'typescript':
      features.functions = (content.match(/function\s+\w+/g) || []).length;
      features.classes = (content.match(/class\s+\w+/g) || []).length;
      features.imports = (content.match(/import\s+.*from/g) || []).length;
      features.exports = (content.match(/export\s+(default\s+)?/g) || []).length;
      features.arrowFunctions = (content.match(/=>\s*{?/g) || []).length;
      break;
      
    case 'python':
      features.functions = (content.match(/def\s+\w+/g) || []).length;
      features.classes = (content.match(/class\s+\w+/g) || []).length;
      features.imports = (content.match(/import\s+\w+/g) || []).length + 
                        (content.match(/from\s+\w+\s+import/g) || []).length;
      break;
      
    case 'java':
      features.classes = (content.match(/class\s+\w+/g) || []).length;
      features.interfaces = (content.match(/interface\s+\w+/g) || []).length;
      features.methods = (content.match(/public\s+\w+\s+\w+\s*\(/g) || []).length;
      break;
      
    case 'turtle':
    case 'n3':
      features.prefixes = (content.match(/@prefix\s+\w+:/g) || []).length;
      features.triples = (content.match(/\s+a\s+/g) || []).length;
      features.classes = (content.match(/a\s+owl:Class/g) || []).length;
      features.properties = (content.match(/a\s+owl:\w*Property/g) || []).length;
      break;
  }

  return features;
}

/**
 * Calculate code complexity
 */
function calculateComplexity(content, language) {
  let complexity = 0;

  // Cyclomatic complexity indicators
  const complexityPatterns = {
    javascript: ['if\\s*\\(', 'while\\s*\\(', 'for\\s*\\(', 'switch\\s*\\(', '\\?\\s*:', 'catch\\s*\\('],
    python: ['if\\s+', 'while\\s+', 'for\\s+', 'except\\s*:', 'elif\\s+'],
    java: ['if\\s*\\(', 'while\\s*\\(', 'for\\s*\\(', 'switch\\s*\\(', 'catch\\s*\\(']
  };

  const patterns = complexityPatterns[language] || complexityPatterns.javascript;
  
  for (const pattern of patterns) {
    const matches = content.match(new RegExp(pattern, 'g'));
    complexity += matches ? matches.length : 0;
  }

  return complexity;
}

/**
 * Normalize JavaScript/TypeScript content
 */
function normalizeJavaScript(content) {
  return content
    .replace(/\/\/.*$/gm, '') // Remove line comments
    .replace(/\/\*[\s\S]*?\*\//g, '') // Remove block comments
    .replace(/\s+/g, ' ') // Normalize whitespace
    .replace(/;\s*}/g, '}') // Remove semicolons before closing braces
    .trim();
}

/**
 * Normalize Python content
 */
function normalizePython(content) {
  return content
    .replace(/#.*$/gm, '') // Remove comments
    .replace(/'''[\s\S]*?'''/g, '') // Remove docstrings
    .replace(/"""[\s\S]*?"""/g, '') // Remove docstrings
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

/**
 * Normalize Java content
 */
function normalizeJava(content) {
  return content
    .replace(/\/\/.*$/gm, '') // Remove line comments
    .replace(/\/\*[\s\S]*?\*\//g, '') // Remove block comments
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

/**
 * Generic normalization
 */
function normalizeGeneric(content) {
  return content
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

/**
 * Compare two fingerprints
 */
export function compareFingerprints(fingerprint1, fingerprint2) {
  const comparison = {
    identical: true,
    hashMatches: {},
    metadataChanges: {},
    contentChanges: {},
    structuralMatch: null
  };

  // Compare hashes
  const allHashAlgorithms = new Set([
    ...Object.keys(fingerprint1.hashes || {}),
    ...Object.keys(fingerprint2.hashes || {})
  ]);

  for (const algorithm of allHashAlgorithms) {
    const hash1 = fingerprint1.hashes?.[algorithm];
    const hash2 = fingerprint2.hashes?.[algorithm];
    
    comparison.hashMatches[algorithm] = hash1 === hash2;
    if (!comparison.hashMatches[algorithm]) {
      comparison.identical = false;
    }
  }

  // Compare metadata
  if (fingerprint1.metadata && fingerprint2.metadata) {
    for (const [key, value1] of Object.entries(fingerprint1.metadata)) {
      const value2 = fingerprint2.metadata[key];
      if (value1 !== value2) {
        comparison.metadataChanges[key] = { old: value1, new: value2 };
        if (key !== 'lastModified') { // Ignore timestamp differences
          comparison.identical = false;
        }
      }
    }
  }

  // Compare content analysis
  if (fingerprint1.contentAnalysis && fingerprint2.contentAnalysis) {
    for (const [key, value1] of Object.entries(fingerprint1.contentAnalysis)) {
      const value2 = fingerprint2.contentAnalysis[key];
      if (JSON.stringify(value1) !== JSON.stringify(value2)) {
        comparison.contentChanges[key] = { old: value1, new: value2 };
        comparison.identical = false;
      }
    }
  }

  // Compare structural hashes
  if (fingerprint1.structuralHash && fingerprint2.structuralHash) {
    comparison.structuralMatch = fingerprint1.structuralHash === fingerprint2.structuralHash;
  }

  return comparison;
}

/**
 * Create fingerprint signature (compact representation)
 */
export function createFingerprintSignature(fingerprint) {
  const signature = {
    path: fingerprint.path,
    primaryHash: fingerprint.hashes?.sha256 || fingerprint.hashes?.sha1 || Object.values(fingerprint.hashes || {})[0],
    size: fingerprint.metadata?.size,
    type: fingerprint.metadata?.mimeType,
    timestamp: fingerprint.timestamp
  };

  return signature;
}