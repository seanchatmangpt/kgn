

/**
 * Performance Impact of Deterministic Mode
 */
describe('Deterministic Mode Performance', () => {
  test('should measure performance impact of deterministic features', async () => {
    console.log('Testing performance impact of deterministic mode...')
    
    const template = `---
name: Performance Test
---
# {{ title }}

{% for item in items %}
## {{ item.name }}
Value: {{ item.value }}
Hash: {{ item | string | hash | shortHash(8) }}
Processed: {{ timestamp }}
{% endfor %}

Total: {{ items.length }} items
Generated: {{ __meta.renderedAt }}
Template: {{ __meta.templateHash | shortHash(12) }}`

    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'perf-test-'))
    const templatesDir = path.join(tempDir, 'templates')
    await fs.mkdir(templatesDir, { recursive: true })

    const templatePath = path.join(templatesDir, 'perf-test.njk')
    await fs.writeFile(templatePath, template)

    // Create test data
    const items = []
    for (let i = 0; i < 100; i++) {
      items.push({
        name: `Item ${i}`,
        value: i * 10,
        description: `Description for item ${i}`
      })
    }

    const context = {
      title: 'Performance Test Document',
      items: items
    }

    try {
      // Test deterministic mode
      const deterministicEngine = new TemplateEngine({
        templatesDir: templatesDir,
        deterministicMode: true,
        staticBuildTime: '2024-01-01T00:00:00.000Z'
      })

      const deterministicStart = performance.now()
      const deterministicResult = await deterministicEngine.render('perf-test.njk', context)
      const deterministicTime = performance.now() - deterministicStart

      expect(deterministicResult.success).toBe(true)

      // Test non-deterministic mode
      const nonDeterministicEngine = new TemplateEngine({
        templatesDir: templatesDir,
        deterministicMode: false,
        staticBuildTime: '2024-01-01T00:00:00.000Z'
      })

      const nonDeterministicStart = performance.now()
      const nonDeterministicResult = await nonDeterministicEngine.render('perf-test.njk', context)
      const nonDeterministicTime = performance.now() - nonDeterministicStart

      expect(nonDeterministicResult.success).toBe(true)

      // Compare performance
      const performanceRatio = deterministicTime / nonDeterministicTime
      
      console.log(`Deterministic mode: ${deterministicTime.toFixed(2)}ms`)
      console.log(`Non-deterministic mode: ${nonDeterministicTime.toFixed(2)}ms`)
      console.log(`Performance ratio: ${performanceRatio.toFixed(2)}x`)

      // Deterministic mode should not be significantly slower
      expect(performanceRatio).toBeLessThan(3.0) // Allow up to 3x overhead
      
      // Verify deterministic features are working
      expect(deterministicResult.content).toContain('2024-01-01T00:00:00.000Z')
      expect(deterministicResult.metadata.deterministicMode).toBe(true)
      
      console.log(`✓ Deterministic mode performance acceptable: ${performanceRatio.toFixed(2)}x overhead`)
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true })
    }
  })

  test('should benchmark hash calculation performance', async () => {
    console.log('Testing hash calculation performance...')
    
    const hashTestData = [
      'Short string',
      'A'.repeat(1000), // 1KB
      'B'.repeat(10000), // 10KB
      'C'.repeat(100000), // 100KB
      JSON.stringify({ data: 'D'.repeat(50000) }) // 50KB JSON
    ]

    for (const data of hashTestData) {
      const iterations = 100
      const start = performance.now()
      
      for (let i = 0; i < iterations; i++) {
        crypto.createHash('sha256').update(data).digest('hex')
      }
      
      const duration = performance.now() - start
      const avgTime = duration / iterations
      const dataSize = Buffer.byteLength(data, 'utf8')
      
      console.log(`Hash performance for ${dataSize} bytes: ${avgTime.toFixed(3)}ms/op`)
      
      // Should be reasonable performance
      expect(avgTime).toBeLessThan(10) // Less than 10ms per hash
    }
    
    console.log('✓ Hash calculation performance is acceptable')
  })
})

/**
 * Utility Functions for Deterministic Testing
 */

function generateDeterministicSeed(input: string): string {
  return crypto.createHash('md5').update(input).digest('hex')
}

function verifyReproducibility(
  results: Array<{ content: string; hash: string }>
): { reproducible: boolean; errors: string[] } {
  const errors: string[] = []
  const firstHash = results[0].hash
  
  for (let i = 1; i < results.length; i++) {
    if (results[i].hash !== firstHash) {
      errors.push(`Result ${i} hash mismatch: expected ${firstHash}, got ${results[i].hash}`)
    }
    
    if (results[i].content !== results[0].content) {
      errors.push(`Result ${i} content differs from baseline`)
    }
  }
  
  return {
    reproducible: errors.length === 0,
    errors
  }
}