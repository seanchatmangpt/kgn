#!/usr/bin/env node
/**
 * KGEN Package Standardization Script
 * Updates all package.json files to follow monorepo conventions
 *
 * Usage: node tools/standardize-packages.js [--dry-run]
 */

import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { readFile, writeFile, readdir } from 'fs/promises'
import { existsSync } from 'fs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const ROOT_DIR = join(__dirname, '..')

const isDryRun = process.argv.includes('--dry-run')

// Standard package.json template
const PACKAGE_TEMPLATE = {
  scripts: {
    test: 'vitest run',
    'test:watch': 'vitest --watch',
    'test:coverage': 'vitest run --coverage',
    'test:cucumber': 'vitest --config ../../vitest.cucumber.config.js --run',
    lint: 'eslint src/ tests/ --ext .js,.mjs',
    'lint:fix': 'eslint src/ tests/ --ext .js,.mjs --fix',
    clean: 'rm -rf dist/ coverage/ .vitest/',
    dev: 'vitest --watch',
    build: 'echo "No build step required for ES modules"'
  },
  devDependencies: {
    vitest: 'catalog:',
    '@vitest/coverage-v8': 'catalog:',
    eslint: 'catalog:',
    '@amiceli/vitest-cucumber': 'catalog:'
  },
  files: ['src/', 'README.md'],
  engines: {
    node: '>=18.0.0'
  },
  publishConfig: {
    access: 'public'
  }
}

// Package-specific configurations
const PACKAGE_CONFIGS = {
  'kgen-cli': {
    name: '@kgen/cli',
    description: 'KGEN Command Line Interface for deterministic knowledge graph compilation',
    bin: {
      kgen: './bin/kgen'
    },
    exports: {
      '.': './src/index.js',
      './commands': './src/commands/index.js',
      './utils': './src/utils/index.js'
    },
    dependencies: {
      '@kgen/core': 'workspace:*',
      citty: 'catalog:',
      c12: 'catalog:',
      consola: 'catalog:'
    },
    files: ['src/', 'bin/', 'README.md'],
    scripts: {
      ...PACKAGE_TEMPLATE.scripts,
      dev: 'node --watch bin/kgen'
    }
  },
  'kgen-core': {
    name: '@kgen/core',
    description: 'KGEN Core Engine - RDF processing, validation, and content-addressed storage',
    exports: {
      '.': './src/index.js',
      './cas': './src/cas/index.js',
      './rdf': './src/rdf/index.js',
      './validation': './src/validation/index.js'
    },
    dependencies: {
      n3: 'catalog:',
      'fs-extra': 'catalog:',
      'rdf-ext': 'catalog:',
      '@tpluscode/rdf-ns-builders': 'catalog:'
    }
  },
  'kgen-rules': {
    name: '@kgen/rules',
    description: 'KGEN Rules Engine - N3.js rule packs for compliance and governance',
    exports: {
      '.': './src/index.js',
      './compliance': './src/compliance/index.js',
      './governance': './src/governance/index.js'
    },
    dependencies: {
      '@kgen/core': 'workspace:*',
      n3: 'catalog:',
      jsonld: 'catalog:',
      rdflib: 'catalog:'
    }
  },
  'kgen-templates': {
    name: '@kgen/templates',
    description: 'KGEN Template System - Nunjucks-based code and document generation',
    exports: {
      '.': './src/index.js',
      './engine': './src/engine/index.js',
      './builtin': './src/builtin/index.js'
    },
    dependencies: {
      '@kgen/core': 'workspace:*',
      nunjucks: 'catalog:',
      'gray-matter': 'catalog:',
      yaml: 'catalog:'
    },
    files: ['src/', 'templates/', 'README.md']
  },
  'kgen-workshop': {
    name: '@kgen/workshop',
    description: 'KGEN Workshop - Interactive tutorials and examples',
    exports: {
      '.': './src/index.js'
    },
    dependencies: {
      '@kgen/core': 'workspace:*',
      '@kgen/cli': 'workspace:*',
      '@kgen/templates': 'workspace:*'
    },
    files: ['src/', 'materials/', 'knowledge/', 'tutorials/', 'README.md']
  }
}

class PackageStandardizer {
  constructor() {
    this.updatedPackages = []
    this.errors = []
  }

  log(message) {
    console.log(isDryRun ? `[DRY RUN] ${message}` : message)
  }

  async findPackageDirectories() {
    const packagesDir = join(ROOT_DIR, 'packages')
    const entries = await readdir(packagesDir)
    const packages = []

    for (const entry of entries) {
      const packagePath = join(packagesDir, entry)
      const packageJsonPath = join(packagePath, 'package.json')

      if (existsSync(packageJsonPath)) {
        packages.push({
          name: entry,
          path: packagePath,
          packageJsonPath
        })
      }
    }

    return packages
  }

  async updatePackageJson(packageInfo) {
    const { name, packageJsonPath } = packageInfo

    try {
      // Read existing package.json
      const content = await readFile(packageJsonPath, 'utf8')
      const packageJson = JSON.parse(content)

      // Get package-specific config
      const config = PACKAGE_CONFIGS[name]
      if (!config) {
        throw new Error(`No configuration found for package: ${name}`)
      }

      // Create updated package.json
      const updatedPackageJson = {
        ...packageJson,
        name: config.name,
        description: config.description,
        type: 'module',
        main: './src/index.js',
        ...config,
        ...PACKAGE_TEMPLATE,
        // Merge scripts and other properties
        scripts: {
          ...PACKAGE_TEMPLATE.scripts,
          ...(config.scripts || {})
        },
        dependencies: {
          ...(packageJson.dependencies || {}),
          ...(config.dependencies || {})
        },
        devDependencies: {
          ...PACKAGE_TEMPLATE.devDependencies,
          ...(packageJson.devDependencies || {})
        },
        repository: {
          type: 'git',
          url: 'https://github.com/dfllss/kgen.git',
          directory: `packages/${name}`
        },
        // Preserve existing fields that should be kept
        version: packageJson.version,
        keywords: packageJson.keywords,
        author: packageJson.author,
        license: packageJson.license
      }

      // Write updated package.json
      if (!isDryRun) {
        await writeFile(
          packageJsonPath,
          JSON.stringify(updatedPackageJson, null, 2) + '\n'
        )
      }

      this.log(`Updated package.json for ${config.name}`)
      this.updatedPackages.push(config.name)

    } catch (error) {
      this.errors.push(`Failed to update ${name}: ${error.message}`)
      console.error(`Error updating ${name}:`, error.message)
    }
  }

  async updateRootPackageJson() {
    const rootPackageJsonPath = join(ROOT_DIR, 'package.json')

    try {
      const content = await readFile(rootPackageJsonPath, 'utf8')
      const packageJson = JSON.parse(content)

      // Update scripts to support monorepo patterns
      const updatedScripts = {
        ...packageJson.scripts,
        'test:unit': 'pnpm -r test',
        'test:integration': 'vitest --config vitest.cucumber.config.js',
        'test:e2e': 'vitest --config tests/e2e/vitest.config.js',
        'test:all': 'pnpm test:unit && pnpm test:integration',
        'test:watch': 'pnpm -r test:watch',
        'lint': 'pnpm -r lint',
        'lint:fix': 'pnpm -r lint:fix',
        'clean': 'pnpm -r clean && rm -rf node_modules',
        'dev': 'pnpm -r dev'
      }

      const updatedPackageJson = {
        ...packageJson,
        scripts: updatedScripts
      }

      if (!isDryRun) {
        await writeFile(
          rootPackageJsonPath,
          JSON.stringify(updatedPackageJson, null, 2) + '\n'
        )
      }

      this.log('Updated root package.json with monorepo scripts')

    } catch (error) {
      this.errors.push(`Failed to update root package.json: ${error.message}`)
      console.error('Error updating root package.json:', error.message)
    }
  }

  async updateWorkspaceConfig() {
    const workspacePath = join(ROOT_DIR, 'pnpm-workspace.yaml')

    const workspaceConfig = `packages:
  - 'packages/*'
  - 'examples/*'

# Catalog for dependency management
catalog:
  # Core dependencies
  vitest: ^1.2.0
  '@vitest/coverage-v8': ^1.2.0
  '@amiceli/vitest-cucumber': ^4.1.1
  eslint: ^8.56.0

  # CLI dependencies
  citty: ^0.1.5
  c12: ^1.4.2
  consola: ^3.2.3

  # Ontology and RDF
  n3: ^1.17.2
  'rdf-ext': ^2.5.0
  '@tpluscode/rdf-ns-builders': ^4.1.0
  jsonld: ^8.3.0
  rdflib: ^2.2.33

  # Template processing
  nunjucks: ^3.2.4
  'gray-matter': ^4.0.3
  yaml: ^2.3.4

  # File system utilities
  'fs-extra': ^11.2.0
  glob: ^10.3.10

shared:
  engines:
    node: '>=18.0.0'
  packageManager: 'pnpm@8.15.1'
`

    if (!isDryRun) {
      await writeFile(workspacePath, workspaceConfig)
    }

    this.log('Updated pnpm-workspace.yaml with catalog dependencies')
  }

  async createWorkshopPackage() {
    const workshopDir = join(ROOT_DIR, 'packages', 'kgen-workshop')
    const packageJsonPath = join(workshopDir, 'package.json')

    // Create workshop package.json if it doesn't exist
    if (!existsSync(packageJsonPath)) {
      const config = PACKAGE_CONFIGS['kgen-workshop']

      const packageJson = {
        name: config.name,
        version: '1.0.0',
        description: config.description,
        type: 'module',
        main: './src/index.js',
        exports: config.exports,
        scripts: {
          ...PACKAGE_TEMPLATE.scripts,
          'workshop:start': 'node src/workshop.js',
          'workshop:validate': 'node src/validate.js'
        },
        dependencies: config.dependencies,
        devDependencies: PACKAGE_TEMPLATE.devDependencies,
        files: config.files,
        engines: PACKAGE_TEMPLATE.engines,
        repository: {
          type: 'git',
          url: 'https://github.com/dfllss/kgen.git',
          directory: 'packages/kgen-workshop'
        },
        publishConfig: PACKAGE_TEMPLATE.publishConfig,
        keywords: [
          'kgen',
          'workshop',
          'tutorial',
          'examples',
          'knowledge-graph'
        ],
        author: 'DfLLSS Project',
        license: 'MIT'
      }

      if (!isDryRun) {
        await writeFile(
          packageJsonPath,
          JSON.stringify(packageJson, null, 2) + '\n'
        )
      }

      this.log('Created workshop package.json')
    }
  }

  async run() {
    console.log('🔧 KGEN Package Standardization Starting...')
    console.log(`Mode: ${isDryRun ? 'DRY RUN' : 'ACTUAL UPDATE'}`)

    try {
      // Find all package directories
      const packages = await this.findPackageDirectories()
      console.log(`Found ${packages.length} packages to update`)

      // Update each package
      for (const packageInfo of packages) {
        await this.updatePackageJson(packageInfo)
      }

      // Update root package.json
      await this.updateRootPackageJson()

      // Update workspace configuration
      await this.updateWorkspaceConfig()

      // Create workshop package if needed
      await this.createWorkshopPackage()

      // Summary
      console.log(`\n=== Standardization Summary ===`)
      console.log(`Packages updated: ${this.updatedPackages.length}`)
      console.log(`Errors: ${this.errors.length}`)

      if (this.updatedPackages.length > 0) {
        console.log('\nUpdated packages:')
        this.updatedPackages.forEach(pkg => console.log(`  - ${pkg}`))
      }

      if (this.errors.length > 0) {
        console.log('\nErrors encountered:')
        this.errors.forEach(error => console.log(`  - ${error}`))
      }

      if (isDryRun) {
        console.log('\n✨ Dry run completed. Use without --dry-run to perform actual updates.')
      } else {
        console.log('\n✅ Standardization completed successfully!')
        console.log('\nNext steps:')
        console.log('1. Run: pnpm install')
        console.log('2. Run: pnpm test:all')
        console.log('3. Commit the standardized package configurations')
      }

    } catch (error) {
      console.error('❌ Standardization failed:', error.message)
      process.exit(1)
    }
  }
}

// Execute standardization
const standardizer = new PackageStandardizer()
standardizer.run().catch(console.error)