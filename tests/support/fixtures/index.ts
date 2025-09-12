/**
 * Test Fixtures for KGEN
 * 
 * Provides standardized test data, sample files, and fixture utilities
 * for consistent testing across the KGEN test suite.
 */

export * from './knowledge-graphs'
export * from './templates'
export * from './configs'
export * from './artifacts'
export * from './shacl-rules'

/**
 * Load fixture from file
 */
export async function loadFixture(fixtureName: string): Promise<string> {
  const fs = await import('fs/promises')
  const path = await import('path')
  
  const fixturePath = path.join(__dirname, `${fixtureName}.fixture`)
  return await fs.readFile(fixturePath, 'utf-8')
}

/**
 * Load JSON fixture
 */
export async function loadJsonFixture<T = any>(fixtureName: string): Promise<T> {
  const content = await loadFixture(fixtureName)
  return JSON.parse(content)
}

/**
 * Save fixture to file (for test data generation)
 */
export async function saveFixture(fixtureName: string, content: string): Promise<void> {
  const fs = await import('fs/promises')
  const path = await import('path')
  
  const fixturePath = path.join(__dirname, `${fixtureName}.fixture`)
  await fs.mkdir(path.dirname(fixturePath), { recursive: true })
  await fs.writeFile(fixturePath, content, 'utf-8')
}

/**
 * Generate fixture variations
 */
export function generateFixtureVariations<T>(
  baseFixture: T, 
  variations: Partial<T>[]
): T[] {
  return variations.map(variation => ({
    ...baseFixture,
    ...variation,
  }))
}