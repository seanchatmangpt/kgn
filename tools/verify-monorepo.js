#!/usr/bin/env node
/**
 * KGEN Monorepo Verification Script
 * Validates the monorepo structure and ensures all components work correctly
 *
 * Usage: node tools/verify-monorepo.js [--fix] [--verbose]
 */

import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { readFile, readdir, stat, access } from 'fs/promises'
import { existsSync } from 'fs'
import { spawn } from 'child_process'
import { promisify } from 'util'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const ROOT_DIR = join(__dirname, '..')

const isVerbose = process.argv.includes('--verbose')
const shouldFix = process.argv.includes('--fix')

class MonorepoVerifier {
  constructor() {
    this.results = {
      structure: { passed: 0, failed: 0, issues: [] },
      packages: { passed: 0, failed: 0, issues: [] },
      tests: { passed: 0, failed: 0, issues: [] },
      dependencies: { passed: 0, failed: 0, issues: [] },
      scripts: { passed: 0, failed: 0, issues: [] }
    }
  }

  log(message, level = 'info') {
    const prefix = {
      info: '💡',
      warn: '⚠️ ',
      error: '❌',
      success: '✅'
    }[level]

    console.log(`${prefix} ${message}`)
  }

  verbose(message) {
    if (isVerbose) {
      console.log(`   ${message}`)
    }
  }

  async runCommand(command, args = [], options = {}) {
    return new Promise((resolve, reject) => {
      const proc = spawn(command, args, {
        cwd: ROOT_DIR,
        stdio: 'pipe',
        ...options
      })

      let stdout = ''
      let stderr = ''

      proc.stdout.on('data', (data) => {
        stdout += data.toString()
      })

      proc.stderr.on('data', (data) => {
        stderr += data.toString()
      })

      proc.on('close', (code) => {
        resolve({ code, stdout, stderr })
      })

      proc.on('error', reject)
    })
  }

  async verifyDirectoryStructure() {
    this.log('Verifying directory structure...', 'info')

    const expectedDirs = [
      'packages',
      'packages/kgen-cli',
      'packages/kgen-core',
      'packages/kgen-rules',
      'packages/kgen-templates',
      'tests',
      'docs',
      'ontologies'
    ]

    const expectedFiles = [
      'package.json',
      'pnpm-workspace.yaml',
      'vitest.cucumber.config.js'
    ]

    // Check directories
    for (const dir of expectedDirs) {
      const path = join(ROOT_DIR, dir)
      try {
        const stats = await stat(path)
        if (stats.isDirectory()) {
          this.results.structure.passed++
          this.verbose(`Directory exists: ${dir}`)
        } else {
          this.results.structure.failed++
          this.results.structure.issues.push(`${dir} exists but is not a directory`)
        }
      } catch (error) {
        this.results.structure.failed++
        this.results.structure.issues.push(`Missing directory: ${dir}`)
      }
    }

    // Check files
    for (const file of expectedFiles) {
      const path = join(ROOT_DIR, file)
      if (existsSync(path)) {
        this.results.structure.passed++
        this.verbose(`File exists: ${file}`)
      } else {
        this.results.structure.failed++
        this.results.structure.issues.push(`Missing file: ${file}`)
      }
    }
  }

  async verifyPackageConfigurations() {
    this.log('Verifying package configurations...', 'info')

    const packagesDir = join(ROOT_DIR, 'packages')
    const packages = await readdir(packagesDir)

    for (const pkg of packages) {
      const packagePath = join(packagesDir, pkg)
      const packageJsonPath = join(packagePath, 'package.json')

      if (!existsSync(packageJsonPath)) {
        this.results.packages.failed++
        this.results.packages.issues.push(`${pkg}: Missing package.json`)
        continue
      }

      try {
        const content = await readFile(packageJsonPath, 'utf8')
        const packageJson = JSON.parse(content)

        // Verify required fields
        const requiredFields = ['name', 'version', 'type', 'main', 'scripts']
        const requiredScripts = ['test', 'lint', 'clean']

        let packageValid = true

        for (const field of requiredFields) {
          if (!packageJson[field]) {
            this.results.packages.issues.push(`${pkg}: Missing ${field}`)
            packageValid = false
          }
        }

        // Check @kgen namespace
        if (!packageJson.name?.startsWith('@kgen/')) {
          this.results.packages.issues.push(`${pkg}: Name should use @kgen/ namespace`)
          packageValid = false
        }

        // Check type module
        if (packageJson.type !== 'module') {
          this.results.packages.issues.push(`${pkg}: Should use type: "module"`)
          packageValid = false
        }

        // Check required scripts
        for (const script of requiredScripts) {
          if (!packageJson.scripts?.[script]) {
            this.results.packages.issues.push(`${pkg}: Missing ${script} script`)
            packageValid = false
          }
        }

        // Check workspace dependencies
        if (packageJson.dependencies) {
          for (const [dep, version] of Object.entries(packageJson.dependencies)) {
            if (dep.startsWith('@kgen/') && !version.startsWith('workspace:')) {
              this.results.packages.issues.push(`${pkg}: ${dep} should use workspace: protocol`)
              packageValid = false
            }
          }
        }

        if (packageValid) {
          this.results.packages.passed++
          this.verbose(`Package valid: ${pkg}`)
        } else {
          this.results.packages.failed++
        }

      } catch (error) {
        this.results.packages.failed++
        this.results.packages.issues.push(`${pkg}: Error reading package.json - ${error.message}`)
      }
    }
  }

  async verifyTestStructure() {
    this.log('Verifying test structure...', 'info')

    const packagesDir = join(ROOT_DIR, 'packages')
    const packages = await readdir(packagesDir)

    // Verify each package has tests
    for (const pkg of packages) {
      const testsDir = join(packagesDir, pkg, 'tests')

      if (existsSync(testsDir)) {
        this.results.tests.passed++
        this.verbose(`Tests directory exists: ${pkg}/tests`)

        // Check for test config
        const configPath = join(packagesDir, pkg, 'vitest.config.js')
        if (existsSync(configPath)) {
          this.results.tests.passed++
          this.verbose(`Test config exists: ${pkg}/vitest.config.js`)
        } else {
          this.results.tests.failed++
          this.results.tests.issues.push(`${pkg}: Missing vitest.config.js`)
        }
      } else {
        this.results.tests.failed++
        this.results.tests.issues.push(`${pkg}: Missing tests directory`)
      }
    }

    // Verify root integration tests
    const rootTests = ['tests/e2e', 'tests/support', 'tests/worlds']
    for (const testDir of rootTests) {
      if (existsSync(join(ROOT_DIR, testDir))) {
        this.results.tests.passed++
        this.verbose(`Root test directory exists: ${testDir}`)
      } else {
        this.results.tests.failed++
        this.results.tests.issues.push(`Missing root test directory: ${testDir}`)
      }
    }
  }

  async verifyDependencies() {
    this.log('Verifying dependencies...', 'info')

    try {
      // Check if pnpm is available
      const pnpmResult = await this.runCommand('pnpm', ['--version'])
      if (pnpmResult.code !== 0) {
        this.results.dependencies.failed++
        this.results.dependencies.issues.push('pnpm not installed or not accessible')
        return
      }
      this.results.dependencies.passed++

      // Check if node_modules exists
      if (existsSync(join(ROOT_DIR, 'node_modules'))) {
        this.results.dependencies.passed++
        this.verbose('Dependencies installed')
      } else {
        this.results.dependencies.failed++
        this.results.dependencies.issues.push('Dependencies not installed (run pnpm install)')
      }

      // Verify workspace dependencies
      const workspaceResult = await this.runCommand('pnpm', ['list', '--depth=0'])
      if (workspaceResult.code === 0) {
        this.results.dependencies.passed++
        this.verbose('Workspace dependencies accessible')
      } else {
        this.results.dependencies.failed++
        this.results.dependencies.issues.push('Workspace dependency resolution issues')
      }

    } catch (error) {
      this.results.dependencies.failed++
      this.results.dependencies.issues.push(`Dependency verification failed: ${error.message}`)
    }
  }

  async verifyScripts() {
    this.log('Verifying monorepo scripts...', 'info')

    const rootPackageJson = JSON.parse(
      await readFile(join(ROOT_DIR, 'package.json'), 'utf8')
    )

    const expectedScripts = [
      'test',
      'test:unit',
      'test:integration',
      'test:all',
      'lint',
      'lint:fix',
      'build',
      'clean'
    ]

    for (const script of expectedScripts) {
      if (rootPackageJson.scripts?.[script]) {
        this.results.scripts.passed++
        this.verbose(`Script exists: ${script}`)
      } else {
        this.results.scripts.failed++
        this.results.scripts.issues.push(`Missing root script: ${script}`)
      }
    }

    // Test a few critical scripts
    const scriptsToTest = ['lint', 'test:unit']
    for (const script of scriptsToTest) {
      try {
        this.verbose(`Testing script: ${script}`)
        const result = await this.runCommand('pnpm', [script, '--if-present'])

        if (result.code === 0) {
          this.results.scripts.passed++
          this.verbose(`Script works: ${script}`)
        } else {
          this.results.scripts.failed++
          this.results.scripts.issues.push(`Script failed: ${script} (${result.stderr.slice(0, 100)})`)
        }
      } catch (error) {
        this.results.scripts.failed++
        this.results.scripts.issues.push(`Script test error: ${script} - ${error.message}`)
      }
    }
  }

  async generateReport() {
    this.log('\n📊 Monorepo Verification Report', 'info')
    console.log('=' * 50)

    const categories = Object.keys(this.results)
    let totalPassed = 0
    let totalFailed = 0

    for (const category of categories) {
      const result = this.results[category]
      totalPassed += result.passed
      totalFailed += result.failed

      const status = result.failed === 0 ? '✅' : '❌'
      console.log(`${status} ${category.toUpperCase()}: ${result.passed} passed, ${result.failed} failed`)

      if (result.issues.length > 0) {
        console.log(`   Issues:`)
        for (const issue of result.issues) {
          console.log(`   - ${issue}`)
        }
      }
    }

    console.log('\n' + '=' * 50)
    const overallStatus = totalFailed === 0 ? '✅' : '❌'
    console.log(`${overallStatus} OVERALL: ${totalPassed} passed, ${totalFailed} failed`)

    if (totalFailed === 0) {
      this.log('\n🎉 Monorepo verification completed successfully!', 'success')
      console.log('\nNext steps:')
      console.log('1. Run: pnpm test:all')
      console.log('2. Run: pnpm build')
      console.log('3. Commit your changes')
    } else {
      this.log('\n⚠️  Issues found in monorepo structure', 'warn')
      if (shouldFix) {
        this.log('Auto-fix mode enabled, attempting repairs...', 'info')
        // TODO: Implement auto-fix logic
      } else {
        console.log('\nRun with --fix to attempt automatic repairs')
      }
    }

    return totalFailed === 0
  }

  async run() {
    console.log('🔍 KGEN Monorepo Verification Starting...')
    console.log(`Mode: ${shouldFix ? 'VERIFY & FIX' : 'VERIFY ONLY'}`)

    try {
      await this.verifyDirectoryStructure()
      await this.verifyPackageConfigurations()
      await this.verifyTestStructure()
      await this.verifyDependencies()
      await this.verifyScripts()

      const success = await this.generateReport()
      process.exit(success ? 0 : 1)

    } catch (error) {
      this.log(`❌ Verification failed: ${error.message}`, 'error')
      process.exit(1)
    }
  }
}

// Execute verification
const verifier = new MonorepoVerifier()
verifier.run().catch(console.error)