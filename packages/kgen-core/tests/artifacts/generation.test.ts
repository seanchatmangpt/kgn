

/**
 * Hash Verification and Content Integrity Tests
 * Validates content hashing, comparison utilities, and integrity checks
 */
describe('Artifact Hash Verification', () => {
  let tempDir: string

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgen-hash-test-'))
  })

  afterEach(async () => {
    try {
      await fs.rm(tempDir, { recursive: true, force: true })
    } catch (error) {
      console.warn('Failed to cleanup temp directory:', error)
    }
  })

  test('should generate consistent SHA-256 hashes for identical content', async () => {
    console.log('Testing consistent hash generation...')
    
    const content = 'This is test content for hash verification.\nMultiple lines\nWith special chars: àáâã'
    const expectedHash = crypto.createHash('sha256').update(content, 'utf8').digest('hex')
    
    // Test multiple hash calculations
    const hashes: string[] = []
    for (let i = 0; i < 5; i++) {
      const hash = crypto.createHash('sha256').update(content, 'utf8').digest('hex')
      hashes.push(hash)
    }
    
    // All hashes should be identical
    hashes.forEach((hash, index) => {
      expect(hash, `Hash ${index + 1} should match expected`).toBe(expectedHash)
    })
    
    console.log(`✓ Generated consistent hash: ${expectedHash.substring(0, 16)}...`)
  })

  test('should detect content changes through hash comparison', async () => {
    console.log('Testing content change detection...')
    
    const originalContent = 'Original content for testing'
    const modifiedContent = 'Modified content for testing' // One character changed
    
    const originalHash = crypto.createHash('sha256').update(originalContent, 'utf8').digest('hex')
    const modifiedHash = crypto.createHash('sha256').update(modifiedContent, 'utf8').digest('hex')
    
    expect(originalHash).not.toBe(modifiedHash)
    
    // Verify hashes are significantly different despite minimal content change
    const hammingDistance = calculateHammingDistance(originalHash, modifiedHash)
    expect(hammingDistance).toBeGreaterThan(10) // Should be very different
    
    console.log(`✓ Detected content change: ${hammingDistance} character differences in hash`)
  })

  test('should verify file integrity using stored hashes', async () => {
    console.log('Testing file integrity verification...')
    
    const testContent = 'File content for integrity testing\nLine 2\nLine 3'
    const filePath = path.join(tempDir, 'integrity-test.txt')
    
    // Write file and calculate hash
    await fs.writeFile(filePath, testContent)
    const originalHash = await calculateFileHash(filePath)
    
    // Verify integrity (should pass)
    const integrityCheck1 = await verifyFileIntegrity(filePath, originalHash)
    expect(integrityCheck1.valid).toBe(true)
    expect(integrityCheck1.actualHash).toBe(originalHash)
    
    // Modify file content
    await fs.appendFile(filePath, '\nAdded line')
    
    // Verify integrity (should fail)
    const integrityCheck2 = await verifyFileIntegrity(filePath, originalHash)
    expect(integrityCheck2.valid).toBe(false)
    expect(integrityCheck2.actualHash).not.toBe(originalHash)
    
    console.log(`✓ File integrity verification working: original=${originalHash.substring(0, 12)}..., modified=${integrityCheck2.actualHash.substring(0, 12)}...`)
  })

  test('should handle different encoding formats consistently', async () => {
    console.log('Testing encoding consistency...')
    
    const testStrings = [
      'Simple ASCII text',
      'Unicode: àáâãäå ñç ßð',
      'Emojis: 🚀🎯🔥💻⚡',
      'Mixed: Hello 世界 🌍',
      'JSON: {"key": "value", "number": 123}'
    ]
    
    for (const testString of testStrings) {
      // Calculate hash using different methods
      const directHash = crypto.createHash('sha256').update(testString, 'utf8').digest('hex')
      
      // Write to file and calculate file hash
      const filePath = path.join(tempDir, 'encoding-test.txt')
      await fs.writeFile(filePath, testString, 'utf8')
      const fileHash = await calculateFileHash(filePath)
      
      expect(directHash).toBe(fileHash)
      
      // Clean up
      await fs.unlink(filePath)
    }
    
    console.log('✓ Hash calculation consistent across different encodings')
  })

  test('should compare artifact generations for drift detection', async () => {
    console.log('Testing artifact drift detection...')
    
    // Simulate two different generations of the same artifact
    const baselineContent = `# Document Title

Generated: 2024-01-01T00:00:00.000Z
Version: 1.0.0
Content hash: abc123

This is the baseline content.`

    const driftedContent = `# Document Title

Generated: 2024-01-01T00:00:00.000Z
Version: 1.0.1
Content hash: def456

This is the drifted content.` // Version and content changed
    
    const baselinePath = path.join(tempDir, 'baseline.md')
    const driftedPath = path.join(tempDir, 'drifted.md')
    
    await fs.writeFile(baselinePath, baselineContent)
    await fs.writeFile(driftedPath, driftedContent)
    
    const comparison = await compareArtifacts(baselinePath, driftedPath)
    
    expect(comparison.identical).toBe(false)
    expect(comparison.hashMatch).toBe(false)
    expect(comparison.differences.length).toBeGreaterThan(0)
    expect(comparison.differences).toContain('Version changed from 1.0.0 to 1.0.1')
    expect(comparison.differences).toContain('Content hash changed')
    
    console.log(`✓ Detected ${comparison.differences.length} differences in artifact comparison`)
  })
})

/**
 * Utility Functions for Hash and Integrity Testing
 */

async function calculateFileHash(filePath: string): Promise<string> {
  const content = await fs.readFile(filePath, 'utf8')
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex')
}

interface IntegrityCheckResult {
  valid: boolean
  actualHash: string
  expectedHash: string
}

async function verifyFileIntegrity(filePath: string, expectedHash: string): Promise<IntegrityCheckResult> {
  const actualHash = await calculateFileHash(filePath)
  return {
    valid: actualHash === expectedHash,
    actualHash,
    expectedHash
  }
}

function calculateHammingDistance(str1: string, str2: string): number {
  if (str1.length !== str2.length) {
    return Math.max(str1.length, str2.length)
  }
  
  let distance = 0
  for (let i = 0; i < str1.length; i++) {
    if (str1[i] !== str2[i]) {
      distance++
    }
  }
  return distance
}

interface ArtifactComparison {
  identical: boolean
  hashMatch: boolean
  differences: string[]
  baselineHash: string
  comparedHash: string
}

async function compareArtifacts(baselinePath: string, comparedPath: string): Promise<ArtifactComparison> {
  const baselineContent = await fs.readFile(baselinePath, 'utf8')
  const comparedContent = await fs.readFile(comparedPath, 'utf8')
  
  const baselineHash = crypto.createHash('sha256').update(baselineContent, 'utf8').digest('hex')
  const comparedHash = crypto.createHash('sha256').update(comparedContent, 'utf8').digest('hex')
  
  const differences: string[] = []
  
  if (baselineContent !== comparedContent) {
    // Simple line-by-line comparison for basic drift detection
    const baselineLines = baselineContent.split('\n')
    const comparedLines = comparedContent.split('\n')
    
    // Check for version changes
    const versionRegex = /Version: (.+)/
    const baselineVersionMatch = baselineContent.match(versionRegex)
    const comparedVersionMatch = comparedContent.match(versionRegex)
    
    if (baselineVersionMatch && comparedVersionMatch && 
        baselineVersionMatch[1] !== comparedVersionMatch[1]) {
      differences.push(`Version changed from ${baselineVersionMatch[1]} to ${comparedVersionMatch[1]}`)
    }
    
    // Check for content hash changes
    const hashRegex = /Content hash: (.+)/
    const baselineHashMatch = baselineContent.match(hashRegex)
    const comparedHashMatch = comparedContent.match(hashRegex)
    
    if (baselineHashMatch && comparedHashMatch && 
        baselineHashMatch[1] !== comparedHashMatch[1]) {
      differences.push('Content hash changed')
    }
    
    // Check line count differences
    if (baselineLines.length !== comparedLines.length) {
      differences.push(`Line count changed from ${baselineLines.length} to ${comparedLines.length}`)
    }
  }
  
  return {
    identical: baselineContent === comparedContent,
    hashMatch: baselineHash === comparedHash,
    differences,
    baselineHash,
    comparedHash
  }
}