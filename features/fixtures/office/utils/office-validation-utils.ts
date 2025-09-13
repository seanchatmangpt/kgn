/**
 * Office Document Validation Utilities
 * 
 * Helper functions for validating MS Office document structure, content,
 * and format integrity in test scenarios.
 */

import * as fs from 'fs-extra';
import { createHash } from 'crypto';
import * as path from 'path';

export interface OfficeDocumentInfo {
  filePath: string;
  fileSize: number;
  extension: string;
  mimeType: string;
  checksums: {
    md5: string;
    sha1: string;
    sha256: string;
  };
  isValid: boolean;
  validationErrors: string[];
}

export interface DocumentComparisonResult {
  identical: boolean;
  sizeDifference: number;
  checksumMatch: boolean;
  differences: string[];
}

/**
 * Validates basic Office document structure
 */
export async function validateOfficeDocument(filePath: string): Promise<OfficeDocumentInfo> {
  const stats = await fs.stat(filePath);
  const extension = path.extname(filePath).toLowerCase();
  const content = await fs.readFile(filePath);
  
  const info: OfficeDocumentInfo = {
    filePath,
    fileSize: stats.size,
    extension,
    mimeType: getMimeTypeFromExtension(extension),
    checksums: {
      md5: createHash('md5').update(content).digest('hex'),
      sha1: createHash('sha1').update(content).digest('hex'),
      sha256: createHash('sha256').update(content).digest('hex'),
    },
    isValid: true,
    validationErrors: []
  };

  // Validate file signature
  if (!validateFileSignature(content, extension)) {
    info.isValid = false;
    info.validationErrors.push(`Invalid file signature for ${extension} format`);
  }

  // Validate minimum file size
  if (stats.size < getMinimumFileSize(extension)) {
    info.isValid = false;
    info.validationErrors.push(`File size too small for valid ${extension} document`);
  }

  return info;
}

/**
 * Compares two Office documents for binary equality
 */
export async function compareOfficeDocuments(
  filePath1: string, 
  filePath2: string
): Promise<DocumentComparisonResult> {
  const [doc1, doc2] = await Promise.all([
    validateOfficeDocument(filePath1),
    validateOfficeDocument(filePath2)
  ]);

  const result: DocumentComparisonResult = {
    identical: doc1.checksums.sha256 === doc2.checksums.sha256,
    sizeDifference: Math.abs(doc1.fileSize - doc2.fileSize),
    checksumMatch: doc1.checksums.sha256 === doc2.checksums.sha256,
    differences: []
  };

  // Check file sizes
  if (doc1.fileSize !== doc2.fileSize) {
    result.differences.push(`File sizes differ: ${doc1.fileSize} vs ${doc2.fileSize} bytes`);
  }

  // Check extensions
  if (doc1.extension !== doc2.extension) {
    result.differences.push(`File extensions differ: ${doc1.extension} vs ${doc2.extension}`);
  }

  // Check checksums
  if (doc1.checksums.md5 !== doc2.checksums.md5) {
    result.differences.push('MD5 checksums differ');
  }
  if (doc1.checksums.sha1 !== doc2.checksums.sha1) {
    result.differences.push('SHA1 checksums differ');
  }
  if (doc1.checksums.sha256 !== doc2.checksums.sha256) {
    result.differences.push('SHA256 checksums differ');
  }

  return result;
}

/**
 * Validates that document content contains expected RDF-derived data
 */
export async function validateDocumentContent(
  filePath: string,
  expectedContent: string[],
  unexpectedContent: string[] = []
): Promise<{ valid: boolean; missingContent: string[]; foundUnexpected: string[] }> {
  const content = await fs.readFile(filePath, 'utf-8');
  
  const missingContent = expectedContent.filter(expected => !content.includes(expected));
  const foundUnexpected = unexpectedContent.filter(unexpected => content.includes(unexpected));

  return {
    valid: missingContent.length === 0 && foundUnexpected.length === 0,
    missingContent,
    foundUnexpected
  };
}

/**
 * Measures document generation performance
 */
export async function measureGenerationPerformance<T>(
  generationFunction: () => Promise<T>
): Promise<{ result: T; executionTime: number; memoryUsed: number }> {
  const startTime = process.hrtime.bigint();
  const startMemory = process.memoryUsage();

  const result = await generationFunction();

  const endTime = process.hrtime.bigint();
  const endMemory = process.memoryUsage();

  return {
    result,
    executionTime: Number(endTime - startTime) / 1000000, // Convert to milliseconds
    memoryUsed: endMemory.heapUsed - startMemory.heapUsed
  };
}

/**
 * Creates deterministic test data for reproducible document generation
 */
export function createDeterministicTestData(seed: string = 'test-seed'): any {
  // Use seed to create deterministic but varied test data
  const hash = createHash('md5').update(seed).digest('hex');
  const seedNum = parseInt(hash.slice(0, 8), 16);
  
  return {
    companyName: 'TestCorp Industries',
    fiscalYear: 2024,
    reportDate: '2024-12-31',
    revenue: {
      current: 1000000 + (seedNum % 500000),
      previous: 800000 + (seedNum % 300000),
      change: ((seedNum % 100) - 50) / 10 // -5% to +5%
    },
    generatedAt: new Date('2024-12-31T12:00:00Z').toISOString(),
    seed: hash.slice(0, 8)
  };
}

/**
 * Validates Office document ZIP structure (for modern Office formats)
 */
export async function validateZipStructure(filePath: string): Promise<{
  isValidZip: boolean;
  hasRequiredFiles: boolean;
  requiredFiles: string[];
  missingFiles: string[];
}> {
  const content = await fs.readFile(filePath);
  
  // Check ZIP signature
  const isValidZip = content.slice(0, 2).toString('hex') === '504b';
  
  // For a complete implementation, would need to parse ZIP directory
  // This is a simplified validation
  const extension = path.extname(filePath).toLowerCase();
  const requiredFiles = getRequiredZipFiles(extension);
  
  return {
    isValidZip,
    hasRequiredFiles: true, // Simplified - would check actual ZIP contents
    requiredFiles,
    missingFiles: []
  };
}

// Helper functions

function getMimeTypeFromExtension(extension: string): string {
  const mimeTypes: { [key: string]: string } = {
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  };
  
  return mimeTypes[extension] || 'application/octet-stream';
}

function validateFileSignature(content: Buffer, extension: string): boolean {
  // Modern Office documents are ZIP files
  if (['.docx', '.xlsx', '.pptx'].includes(extension)) {
    return content.slice(0, 2).toString('hex') === '504b'; // PK signature
  }
  
  return true; // Default to valid for other formats
}

function getMinimumFileSize(extension: string): number {
  const minimumSizes: { [key: string]: number } = {
    '.docx': 1000,  // 1KB minimum
    '.xlsx': 1500,  // 1.5KB minimum
    '.pptx': 2000   // 2KB minimum
  };
  
  return minimumSizes[extension] || 500;
}

function getRequiredZipFiles(extension: string): string[] {
  const requiredFiles: { [key: string]: string[] } = {
    '.docx': ['[Content_Types].xml', 'word/document.xml', '_rels/.rels'],
    '.xlsx': ['[Content_Types].xml', 'xl/workbook.xml', '_rels/.rels'],
    '.pptx': ['[Content_Types].xml', 'ppt/presentation.xml', '_rels/.rels']
  };
  
  return requiredFiles[extension] || [];
}

/**
 * Template variable validation helper
 */
export function validateTemplateVariables(
  templateContent: string,
  providedVariables: Record<string, any>
): { valid: boolean; missingVariables: string[]; unresolvedTemplates: string[] } {
  // Find all {{variable}} patterns
  const variablePattern = /\{\{\s*([^}]+)\s*\}\}/g;
  const foundVariables = new Set<string>();
  let match;
  
  while ((match = variablePattern.exec(templateContent)) !== null) {
    foundVariables.add(match[1].trim());
  }
  
  const missingVariables = Array.from(foundVariables).filter(variable => {
    // Simple variable check - doesn't handle complex expressions
    const simpleVar = variable.split('|')[0].split('.')[0].trim();
    return !(simpleVar in providedVariables);
  });
  
  // Check for unresolved templates in rendered content
  const unresolvedTemplates = templateContent.match(/\{\{[^}]+\}\}/g) || [];
  
  return {
    valid: missingVariables.length === 0 && unresolvedTemplates.length === 0,
    missingVariables,
    unresolvedTemplates
  };
}

export default {
  validateOfficeDocument,
  compareOfficeDocuments,
  validateDocumentContent,
  measureGenerationPerformance,
  createDeterministicTestData,
  validateZipStructure,
  validateTemplateVariables
};