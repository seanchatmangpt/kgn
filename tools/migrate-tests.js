#!/usr/bin/env node
/**
 * KGEN Monorepo Test Migration Script
 * Systematically moves tests from centralized location to co-located package structure
 *
 * Usage: node tools/migrate-tests.js [--dry-run] [--package=packageName]
 */

import { fileURLToPath } from 'url'
import { dirname, join, relative } from 'path'
import { readdir, stat, mkdir, copyFile, readFile, writeFile, rm } from 'fs/promises'
import { existsSync } from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const ROOT_DIR = join(__dirname, '..')

// Command line arguments
const args = process.argv.slice(2)
const isDryRun = args.includes('--dry-run')
const packageFilter = args.find(arg => arg.startsWith('--package='))?.split('=')[1]

// Test file mapping rules
const TEST_MAPPING = {
  'kgen-cli': {
    patterns: [
      'tests/features/cli/',
      'tests/cucumber/steps/cli-*.js',
      'tests/step-definitions/drift-detection.js',
      'tests/cucumber/cli-*.js'
    ],
    destination: 'packages/kgen-cli/tests/'
  },
  'kgen-core': {
    patterns: [
      'tests/features/core/',
      'tests/step-definitions/artifact-generation.js',
      'tests/step-definitions/validation.js',
      'tests/step-definitions/provenance.js',
      'tests/kgen-core-functionality.spec.js'
    ],
    destination: 'packages/kgen-core/tests/'
  },
  'kgen-rules': {
    patterns: [
      'tests/features/rules/',
      'tests/step-definitions/compliance*.js'
    ],
    destination: 'packages/kgen-rules/tests/'
  },
  'kgen-templates': {
    patterns: [
      'tests/features/templates/',
      'tests/step-definitions/frontmatter.js',
      'tests/step-definitions/template*.js'
    ],
    destination: 'packages/kgen-templates/tests/'
  }
}

// Files to keep at root (integration tests)
const KEEP_AT_ROOT = [
  'tests/features/integration/',
  'tests/features/performance/',
  'tests/support/',
  'tests/worlds/',
  'tests/cucumber-setup.ts',
  'tests/setup.js',
  'tests/infrastructure.test.js',
  'tests/performance-*.js'
]

class TestMigrator {
  constructor() {
    this.movedFiles = []
    this.errors = []
    this.log = isDryRun ? this.logDryRun.bind(this) : this.logActual.bind(this)
  }

  logDryRun(message) {
    console.log(`[DRY RUN] ${message}`)
  }

  logActual(message) {
    console.log(message)
  }

  async ensureDirectory(path) {
    if (!isDryRun && !existsSync(path)) {
      await mkdir(path, { recursive: true })
      this.log(`Created directory: ${path}`)
    }
  }

  async moveFile(sourcePath, destPath) {
    try {
      const sourceContent = await readFile(sourcePath, 'utf8')

      // Update import paths in the moved file
      const updatedContent = this.updateImportPaths(sourceContent, sourcePath, destPath)

      if (!isDryRun) {
        await this.ensureDirectory(dirname(destPath))
        await writeFile(destPath, updatedContent)
        await rm(sourcePath)
      }

      this.log(`Moved: ${sourcePath} → ${destPath}`)
      this.movedFiles.push({ source: sourcePath, dest: destPath })
    } catch (error) {
      this.errors.push(`Failed to move ${sourcePath}: ${error.message}`)
      console.error(`Error moving ${sourcePath}:`, error.message)
    }
  }

  updateImportPaths(content, sourcePath, destPath) {
    // Calculate relative path changes
    const sourceDir = dirname(sourcePath)
    const destDir = dirname(destPath)
    const sourceDepth = sourceDir.split('/').length - 1  // Relative to root
    const destDepth = destDir.split('/').length - 1

    // Update relative imports to packages
    let updatedContent = content

    // Update imports from tests/support to relative path
    if (content.includes('../support/') || content.includes('./support/')) {
      const supportRelative = relative(destDir, join(ROOT_DIR, 'tests/support'))
      updatedContent = updatedContent.replace(
        /(['"])(\.\.\/)*support\//g,
        `$1${supportRelative}/`
      )
    }

    // Update imports from tests/worlds
    if (content.includes('../worlds/') || content.includes('./worlds/')) {
      const worldsRelative = relative(destDir, join(ROOT_DIR, 'tests/worlds'))
      updatedContent = updatedContent.replace(
        /(['"])(\.\.\/)*worlds\//g,
        `$1${worldsRelative}/`
      )
    }

    // Update package imports to use workspace references
    updatedContent = updatedContent.replace(
      /from ['"]\.\.\/\.\.\/packages\/([^\/]+)\/src\/([^'"]*)['"]/g,
      `from '@kgen/$1/$2'`
    )

    return updatedContent
  }

  async findMatchingFiles(pattern) {
    const files = []

    if (pattern.endsWith('/')) {
      // Directory pattern
      const dirPath = join(ROOT_DIR, pattern)
      if (existsSync(dirPath)) {
        const dirFiles = await this.getAllFilesRecursive(dirPath)
        files.push(...dirFiles.map(f => relative(ROOT_DIR, f)))
      }
    } else if (pattern.includes('*')) {
      // Glob pattern
      const basePath = pattern.substring(0, pattern.lastIndexOf('/'))
      const fileName = pattern.substring(pattern.lastIndexOf('/') + 1)
      const dirPath = join(ROOT_DIR, basePath)

      if (existsSync(dirPath)) {
        const dirContents = await readdir(dirPath)
        for (const file of dirContents) {
          if (this.matchesPattern(file, fileName)) {
            files.push(join(basePath, file))
          }
        }
      }
    } else {
      // Exact file
      if (existsSync(join(ROOT_DIR, pattern))) {
        files.push(pattern)
      }
    }

    return files
  }

  matchesPattern(fileName, pattern) {
    const regex = pattern.replace(/\*/g, '.*')
    return new RegExp(`^${regex}$`).test(fileName)
  }

  async getAllFilesRecursive(dirPath) {
    const files = []
    const entries = await readdir(dirPath)

    for (const entry of entries) {
      const entryPath = join(dirPath, entry)
      const stats = await stat(entryPath)

      if (stats.isDirectory()) {
        const subFiles = await this.getAllFilesRecursive(entryPath)
        files.push(...subFiles)
      } else if (entry.endsWith('.js') || entry.endsWith('.ts') || entry.endsWith('.feature')) {
        files.push(entryPath)
      }
    }

    return files
  }

  shouldKeepAtRoot(filePath) {
    return KEEP_AT_ROOT.some(pattern => {
      if (pattern.endsWith('/')) {
        return filePath.startsWith(pattern)
      }
      return filePath === pattern || filePath.includes(pattern)
    })
  }

  async migratePackageTests(packageName, config) {
    this.log(`\n=== Migrating tests for ${packageName} ===`)

    const destBase = config.destination
    await this.ensureDirectory(join(ROOT_DIR, destBase))

    // Create standard test directory structure
    const testDirs = ['unit', 'integration', 'features', 'step-definitions', 'fixtures']
    for (const dir of testDirs) {
      await this.ensureDirectory(join(ROOT_DIR, destBase, dir))
    }

    for (const pattern of config.patterns) {
      const matchingFiles = await this.findMatchingFiles(pattern)

      for (const filePath of matchingFiles) {
        if (this.shouldKeepAtRoot(filePath)) {
          this.log(`Keeping at root: ${filePath}`)
          continue
        }

        // Determine destination subdirectory
        let destSubdir = 'unit'
        if (filePath.includes('/features/')) destSubdir = 'features'
        else if (filePath.includes('/step-definitions/')) destSubdir = 'step-definitions'
        else if (filePath.includes('/cucumber/')) destSubdir = 'integration'
        else if (filePath.includes('.feature.')) destSubdir = 'features'

        const fileName = filePath.split('/').pop()
        const destPath = join(ROOT_DIR, destBase, destSubdir, fileName)
        const sourcePath = join(ROOT_DIR, filePath)

        await this.moveFile(sourcePath, destPath)
      }
    }
  }

  async createPackageTestConfigs() {
    this.log(`\n=== Creating package test configurations ===`)

    for (const [packageName] of Object.entries(TEST_MAPPING)) {
      const configPath = join(ROOT_DIR, 'packages', packageName, 'vitest.config.js')

      const config = `import { defineConfig } from 'vitest/config'
import { resolve } from 'path'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      'tests/**/*.{test,spec}.{js,ts}',
      'tests/**/*.feature.js'
    ],
    exclude: [
      'node_modules/**',
      'dist/**'
    ],
    testTimeout: 10000,
    hookTimeout: 5000
  },
  resolve: {
    alias: {
      '@kgen/core': resolve(process.cwd(), '../kgen-core/src'),
      '@kgen/cli': resolve(process.cwd(), '../kgen-cli/src'),
      '@kgen/rules': resolve(process.cwd(), '../kgen-rules/src'),
      '@kgen/templates': resolve(process.cwd(), '../kgen-templates/src'),
      '@kgen/workshop': resolve(process.cwd(), '../kgen-workshop/src')
    }
  }
})
`

      if (!isDryRun) {
        await writeFile(configPath, config)
      }
      this.log(`Created test config: ${configPath}`)
    }
  }

  async run() {
    console.log('🚀 KGEN Test Migration Starting...')
    console.log(`Mode: ${isDryRun ? 'DRY RUN' : 'ACTUAL MIGRATION'}`)

    if (packageFilter) {
      console.log(`Filter: Only processing package ${packageFilter}`)
    }

    try {
      // Migrate tests for each package
      for (const [packageName, config] of Object.entries(TEST_MAPPING)) {
        if (packageFilter && packageName !== packageFilter) {
          continue
        }

        await this.migratePackageTests(packageName, config)
      }

      // Create test configurations
      await this.createPackageTestConfigs()

      // Summary
      console.log(`\n=== Migration Summary ===`)
      console.log(`Files moved: ${this.movedFiles.length}`)
      console.log(`Errors: ${this.errors.length}`)

      if (this.errors.length > 0) {
        console.log('\nErrors encountered:')
        this.errors.forEach(error => console.log(`  - ${error}`))
      }

      if (isDryRun) {
        console.log('\n✨ Dry run completed. Use without --dry-run to perform actual migration.')
      } else {
        console.log('\n✅ Migration completed successfully!')
        console.log('\nNext steps:')
        console.log('1. Run: pnpm install')
        console.log('2. Run: pnpm test:all')
        console.log('3. Fix any remaining import issues')
      }

    } catch (error) {
      console.error('❌ Migration failed:', error.message)
      process.exit(1)
    }
  }
}

// Execute migration
const migrator = new TestMigrator()
migrator.run().catch(console.error)