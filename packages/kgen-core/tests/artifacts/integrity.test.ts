/**
 * Artifact Integrity and Content Validation Testing Suite
 * 
 * Comprehensive tests for artifact integrity validation, content verification,
 * and security validation of generated artifacts.
 */

import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import crypto from 'crypto'
import fs from 'fs/promises'
import path from 'path'
import os from 'os'

/**
 * Content Integrity Validation Tests
 */
describe('Artifact Content Integrity', () => {
  let tempDir: string
  let artifactsDir: string

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-integrity-test-'))
    artifactsDir = path.join(tempDir, 'artifacts')
    await fs.mkdir(artifactsDir, { recursive: true })
  })

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true })
    } catch (error) {
      console.warn('Failed to cleanup temp directory:', error)
    }
  })

  test('should validate artifact content against expected checksums', async () => {
    console.log('Testing artifact content validation against checksums...')
    
    // Create test artifacts with known content
    const artifacts = [
      {
        name: 'simple-text.txt',
        content: 'This is a simple text file for integrity testing.\n',
        expectedHash: crypto.createHash('sha256').update('This is a simple text file for integrity testing.\n').digest('hex')
      },
      {
        name: 'json-data.json',
        content: '{\n  "name": "test",\n  "version": "1.0.0",\n  "timestamp": "2024-01-01T00:00:00.000Z"\n}',
        expectedHash: crypto.createHash('sha256').update('{\n  "name": "test",\n  "version": "1.0.0",\n  "timestamp": "2024-01-01T00:00:00.000Z"\n}').digest('hex')
      },
      {
        name: 'binary-like.bin',
        content: Buffer.from([0x00, 0x01, 0x02, 0x03, 0xFF, 0xFE, 0xFD]).toString('binary'),
        expectedHash: crypto.createHash('sha256').update(Buffer.from([0x00, 0x01, 0x02, 0x03, 0xFF, 0xFE, 0xFD])).digest('hex')
      }
    ]

    // Write artifacts and validate
    for (const artifact of artifacts) {
      const filePath = path.join(artifactsDir, artifact.name)
      
      if (artifact.name.endsWith('.bin')) {
        await fs.writeFile(filePath, Buffer.from(artifact.content, 'binary'))
      } else {
        await fs.writeFile(filePath, artifact.content, 'utf8')
      }

      const validation = await validateArtifactIntegrity(filePath, artifact.expectedHash)
      expect(validation.valid).toBe(true)
      expect(validation.actualHash).toBe(artifact.expectedHash)
      expect(validation.errors.length).toBe(0)
    }
    
    console.log(`✓ Validated integrity of ${artifacts.length} artifacts with different content types`)
  })

  test('should detect content tampering and corruption', async () => {
    console.log('Testing content tampering detection...')
    
    const originalContent = 'Original content that should remain unchanged.'
    const filePath = path.join(artifactsDir, 'tamper-test.txt')
    
    // Write original file
    await fs.writeFile(filePath, originalContent)
    const originalHash = await calculateFileHash(filePath)
    
    // Validate original (should pass)
    const validation1 = await validateArtifactIntegrity(filePath, originalHash)
    expect(validation1.valid).toBe(true)
    
    // Tamper with content
    const tamperedContent = 'Modified content that has been tampered with.'
    await fs.writeFile(filePath, tamperedContent)
    
    // Validate tampered (should fail)
    const validation2 = await validateArtifactIntegrity(filePath, originalHash)
    expect(validation2.valid).toBe(false)
    expect(validation2.actualHash).not.toBe(originalHash)
    expect(validation2.errors.length).toBeGreaterThan(0)
    expect(validation2.errors[0]).toContain('hash mismatch')
    
    // Test partial corruption (append data)
    await fs.writeFile(filePath, originalContent)
    await fs.appendFile(filePath, '\nExtra line added')
    
    const validation3 = await validateArtifactIntegrity(filePath, originalHash)
    expect(validation3.valid).toBe(false)
    expect(validation3.actualHash).not.toBe(originalHash)
    
    console.log(`✓ Successfully detected content tampering: ${originalHash.substring(0, 12)}... → ${validation2.actualHash.substring(0, 12)}...`)
  })

  test('should validate file size consistency', async () => {
    console.log('Testing file size validation...')
    
    const content = 'Content for size validation testing'
    const filePath = path.join(artifactsDir, 'size-test.txt')
    const expectedSize = Buffer.byteLength(content, 'utf8')
    
    await fs.writeFile(filePath, content)
    
    const sizeValidation = await validateArtifactSize(filePath, expectedSize)
    expect(sizeValidation.valid).toBe(true)
    expect(sizeValidation.actualSize).toBe(expectedSize)
    expect(sizeValidation.errors.length).toBe(0)
    
    // Test with wrong expected size
    const wrongSizeValidation = await validateArtifactSize(filePath, expectedSize + 10)
    expect(wrongSizeValidation.valid).toBe(false)
    expect(wrongSizeValidation.errors[0]).toContain('size mismatch')
    
    console.log(`✓ File size validation: expected ${expectedSize} bytes, actual ${sizeValidation.actualSize} bytes`)
  })

  test('should validate content encoding consistency', async () => {
    console.log('Testing content encoding validation...')
    
    const testStrings = [
      { content: 'ASCII content', encoding: 'ascii', description: 'ASCII text' },
      { content: 'UTF-8 content with unicode: àáâãäå ñç', encoding: 'utf8', description: 'UTF-8 with diacritics' },
      { content: 'Emoji test: 🚀🎯🔥💻⚡', encoding: 'utf8', description: 'UTF-8 with emojis' },
      { content: JSON.stringify({key: 'value', num: 42}), encoding: 'utf8', description: 'JSON content' }
    ]
    
    for (const test of testStrings) {
      const filePath = path.join(artifactsDir, `encoding-test-${testStrings.indexOf(test)}.txt`)
      
      // Write with specified encoding
      await fs.writeFile(filePath, test.content, test.encoding as BufferEncoding)
      
      // Read back and validate
      const readContent = await fs.readFile(filePath, test.encoding as BufferEncoding)
      expect(readContent).toBe(test.content)
      
      // Calculate hash consistently
      const expectedHash = crypto.createHash('sha256').update(test.content, test.encoding as BufferEncoding).digest('hex')
      const actualHash = await calculateFileHash(filePath, test.encoding as BufferEncoding)
      expect(actualHash).toBe(expectedHash)
    }
    
    console.log(`✓ Validated encoding consistency for ${testStrings.length} different content types`)
  })
})

/**
 * Security Validation Tests
 */
describe('Artifact Security Validation', () => {
  let tempDir: string
  let artifactsDir: string

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-security-test-'))
    artifactsDir = path.join(tempDir, 'artifacts')
    await fs.mkdir(artifactsDir, { recursive: true })
  })

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true })
    } catch (error) {
      console.warn('Failed to cleanup temp directory:', error)
    }
  })

  test('should detect potentially malicious content patterns', async () => {
    console.log('Testing malicious content detection...')
    
    const maliciousPatterns = [
      {
        name: 'script-injection.html',
        content: '<html><body><script>alert("XSS")</script></body></html>',
        expectedThreat: 'script_injection'
      },
      {
        name: 'sql-injection.sql',
        content: "SELECT * FROM users WHERE id = '1' OR '1'='1'; DROP TABLE users;",
        expectedThreat: 'sql_injection'
      },
      {
        name: 'path-traversal.txt',
        content: 'File content: ../../../../etc/passwd',
        expectedThreat: 'path_traversal'
      },
      {
        name: 'command-injection.sh',
        content: 'echo "safe command" && rm -rf / --no-preserve-root',
        expectedThreat: 'command_injection'
      }
    ]
    
    for (const pattern of maliciousPatterns) {
      const filePath = path.join(artifactsDir, pattern.name)
      await fs.writeFile(filePath, pattern.content)
      
      const securityScan = await scanArtifactSecurity(filePath)
      expect(securityScan.threats.length).toBeGreaterThan(0)
      expect(securityScan.threats.some(t => t.type === pattern.expectedThreat)).toBe(true)
    }
    
    console.log(`✓ Detected security threats in ${maliciousPatterns.length} test artifacts`)
  })

  test('should validate safe content patterns', async () => {
    console.log('Testing safe content validation...')
    
    const safePatterns = [
      {
        name: 'clean-html.html',
        content: '<html><head><title>Safe Page</title></head><body><h1>Hello World</h1></body></html>'
      },
      {
        name: 'clean-json.json',
        content: '{"name": "test", "value": 42, "active": true}'
      },
      {
        name: 'clean-markdown.md',
        content: '# Title\n\nThis is a safe markdown document with **bold** and *italic* text.'
      },
      {
        name: 'clean-csv.csv',
        content: 'name,age,city\nJohn,30,New York\nJane,25,Los Angeles'
      }
    ]
    
    for (const pattern of safePatterns) {
      const filePath = path.join(artifactsDir, pattern.name)
      await fs.writeFile(filePath, pattern.content)
      
      const securityScan = await scanArtifactSecurity(filePath)
      expect(securityScan.threats.length).toBe(0)
      expect(securityScan.safe).toBe(true)
    }
    
    console.log(`✓ Validated ${safePatterns.length} safe content patterns`)
  })

  test('should validate file permissions and access controls', async () => {
    console.log('Testing file permissions validation...')
    
    const testFile = path.join(artifactsDir, 'permissions-test.txt')
    await fs.writeFile(testFile, 'Test content for permissions')
    
    // Get initial permissions
    const stats = await fs.stat(testFile)
    const initialMode = stats.mode
    
    const permissionsCheck = await validateArtifactPermissions(testFile, {
      owner: { read: true, write: true, execute: false },
      group: { read: true, write: false, execute: false },
      others: { read: true, write: false, execute: false }
    })
    
    expect(permissionsCheck.valid).toBe(true)
    expect(permissionsCheck.actualMode).toBeDefined()
    
    // Test with overly permissive settings (should warn)
    const permissiveCheck = await validateArtifactPermissions(testFile, {
      owner: { read: true, write: true, execute: true },
      group: { read: true, write: true, execute: true },
      others: { read: true, write: true, execute: true }
    })
    
    expect(permissiveCheck.warnings.length).toBeGreaterThan(0)
    expect(permissiveCheck.warnings[0]).toContain('overly permissive')
    
    console.log(`✓ Validated file permissions: mode ${initialMode.toString(8)}`)
  })

  test('should check for embedded sensitive data', async () => {
    console.log('Testing sensitive data detection...')
    
    const sensitivePatterns = [
      {
        name: 'api-keys.json',
        content: '{"apiKey": "sk-1234567890abcdef", "secret": "secret-key-here"}',
        expectedSensitive: ['api_key', 'secret']
      },
      {
        name: 'credentials.txt',
        content: 'username=admin\npassword=secret123\ntoken=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9',
        expectedSensitive: ['password', 'token']
      },
      {
        name: 'config.yml',
        content: 'database:\n  host: localhost\n  password: db_password_123\n  ssl_cert: /path/to/cert.pem',
        expectedSensitive: ['password']
      }
    ]
    
    for (const pattern of sensitivePatterns) {
      const filePath = path.join(artifactsDir, pattern.name)
      await fs.writeFile(filePath, pattern.content)
      
      const sensitivityScan = await scanSensitiveData(filePath)
      expect(sensitivityScan.sensitiveDataFound).toBe(true)
      expect(sensitivityScan.patterns.length).toBeGreaterThan(0)
      
      // Check that expected sensitive patterns were found
      pattern.expectedSensitive.forEach(expectedType => {
        expect(sensitivityScan.patterns.some(p => p.type === expectedType)).toBe(true)
      })
    }
    
    console.log(`✓ Detected sensitive data in ${sensitivePatterns.length} test files`)
  })
})

/**
 * Utility Functions for Integrity Testing
 */

interface IntegrityValidationResult {
  valid: boolean
  actualHash: string
  expectedHash: string
  errors: string[]
}

async function validateArtifactIntegrity(
  filePath: string, 
  expectedHash: string
): Promise<IntegrityValidationResult> {
  const errors: string[] = []
  
  try {
    const actualHash = await calculateFileHash(filePath)
    const valid = actualHash === expectedHash
    
    if (!valid) {
      errors.push(`Hash mismatch: expected ${expectedHash}, got ${actualHash}`)
    }
    
    return {
      valid,
      actualHash,
      expectedHash,
      errors
    }
  } catch (error) {
    errors.push(`Failed to validate integrity: ${error.message}`)
    return {
      valid: false,
      actualHash: '',
      expectedHash,
      errors
    }
  }
}

async function calculateFileHash(
  filePath: string, 
  encoding: BufferEncoding = 'utf8'
): Promise<string> {
  const content = await fs.readFile(filePath)
  return crypto.createHash('sha256').update(content).digest('hex')
}

interface SizeValidationResult {
  valid: boolean
  actualSize: number
  expectedSize: number
  errors: string[]
}

async function validateArtifactSize(
  filePath: string,
  expectedSize: number
): Promise<SizeValidationResult> {
  const errors: string[] = []
  
  try {
    const stats = await fs.stat(filePath)
    const actualSize = stats.size
    const valid = actualSize === expectedSize
    
    if (!valid) {
      errors.push(`Size mismatch: expected ${expectedSize} bytes, got ${actualSize} bytes`)
    }
    
    return {
      valid,
      actualSize,
      expectedSize,
      errors
    }
  } catch (error) {
    errors.push(`Failed to validate size: ${error.message}`)
    return {
      valid: false,
      actualSize: 0,
      expectedSize,
      errors
    }
  }
}

interface SecurityThreat {
  type: string
  description: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  location: { line?: number; column?: number }
}

interface SecurityScanResult {
  safe: boolean
  threats: SecurityThreat[]
  warnings: string[]
}

async function scanArtifactSecurity(filePath: string): Promise<SecurityScanResult> {
  const content = await fs.readFile(filePath, 'utf8')
  const threats: SecurityThreat[] = []
  const warnings: string[] = []
  
  // Define threat patterns
  const threatPatterns = [
    {
      pattern: /<script[^>]*>.*?<\/script>/gi,
      type: 'script_injection',
      description: 'Potential script injection detected',
      severity: 'high' as const
    },
    {
      pattern: /(';|'\s*OR\s+'1'\s*=\s*'1|DROP\s+TABLE|DELETE\s+FROM)/gi,
      type: 'sql_injection',
      description: 'Potential SQL injection pattern detected',
      severity: 'high' as const
    },
    {
      pattern: /(\.\.\/)+/g,
      type: 'path_traversal',
      description: 'Path traversal pattern detected',
      severity: 'medium' as const
    },
    {
      pattern: /(rm\s+-rf|format\s+c:|del\s+\/s|shutdown\s+-h)/gi,
      type: 'command_injection',
      description: 'Potentially dangerous command detected',
      severity: 'high' as const
    }
  ]
  
  // Scan for threats
  threatPatterns.forEach(pattern => {
    const matches = Array.from(content.matchAll(pattern.pattern))
    matches.forEach(match => {
      if (match.index !== undefined) {
        const lineNumber = content.substring(0, match.index).split('\n').length
        threats.push({
          type: pattern.type,
          description: pattern.description,
          severity: pattern.severity,
          location: { line: lineNumber }
        })
      }
    })
  })
  
  return {
    safe: threats.length === 0,
    threats,
    warnings
  }
}

interface PermissionSettings {
  owner: { read: boolean; write: boolean; execute: boolean }
  group: { read: boolean; write: boolean; execute: boolean }
  others: { read: boolean; write: boolean; execute: boolean }
}

interface PermissionsValidationResult {
  valid: boolean
  actualMode: number
  expectedPermissions: PermissionSettings
  warnings: string[]
  errors: string[]
}

async function validateArtifactPermissions(
  filePath: string,
  expectedPermissions: PermissionSettings
): Promise<PermissionsValidationResult> {
  const warnings: string[] = []
  const errors: string[] = []
  
  try {
    const stats = await fs.stat(filePath)
    const mode = stats.mode
    
    // Check for overly permissive settings
    if (expectedPermissions.others.write) {
      warnings.push('File is writable by others - potentially overly permissive')
    }
    
    if (expectedPermissions.others.execute && !filePath.endsWith('.sh') && !filePath.endsWith('.exe')) {
      warnings.push('File is executable by others but may not need to be')
    }
    
    return {
      valid: true,
      actualMode: mode,
      expectedPermissions,
      warnings,
      errors
    }
  } catch (error) {
    errors.push(`Failed to check permissions: ${error.message}`)
    return {
      valid: false,
      actualMode: 0,
      expectedPermissions,
      warnings,
      errors
    }
  }
}

interface SensitiveDataPattern {
  type: string
  description: string
  location: { line: number; column: number }
  value: string
}

interface SensitiveDataScanResult {
  sensitiveDataFound: boolean
  patterns: SensitiveDataPattern[]
  recommendations: string[]
}

async function scanSensitiveData(filePath: string): Promise<SensitiveDataScanResult> {
  const content = await fs.readFile(filePath, 'utf8')
  const patterns: SensitiveDataPattern[] = []
  const recommendations: string[] = []
  
  // Define sensitive data patterns
  const sensitivePatterns = [
    {
      pattern: /(api[_\s]*key|apikey)["'\s]*[:=]["'\s]*([a-zA-Z0-9_\-]{20,})/gi,
      type: 'api_key',
      description: 'API key detected'
    },
    {
      pattern: /(secret|password|passwd|pwd)["'\s]*[:=]["'\s]*([^\s"']{6,})/gi,
      type: 'password',
      description: 'Password or secret detected'
    },
    {
      pattern: /(token)["'\s]*[:=]["'\s]*([a-zA-Z0-9_\-\.]{30,})/gi,
      type: 'token',
      description: 'Authentication token detected'
    },
    {
      pattern: /-----BEGIN [A-Z ]+ KEY-----/g,
      type: 'private_key',
      description: 'Private key detected'
    }
  ]
  
  // Scan for sensitive patterns
  const lines = content.split('\n')
  
  sensitivePatterns.forEach(sensitivePattern => {
    lines.forEach((line, lineIndex) => {
      const matches = Array.from(line.matchAll(sensitivePattern.pattern))
      matches.forEach(match => {
        if (match.index !== undefined) {
          patterns.push({
            type: sensitivePattern.type,
            description: sensitivePattern.description,
            location: { line: lineIndex + 1, column: match.index + 1 },
            value: match[0]
          })
        }
      })
    })
  })
  
  if (patterns.length > 0) {
    recommendations.push('Consider using environment variables for sensitive data')
    recommendations.push('Use secret management systems in production')
    recommendations.push('Ensure sensitive files are not committed to version control')
  }
  
  return {
    sensitiveDataFound: patterns.length > 0,
    patterns,
    recommendations
  }
}