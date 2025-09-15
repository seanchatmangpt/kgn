#!/usr/bin/env node
/**
 * KGEN Test Infrastructure Cleanup Script
 *
 * Comprehensive cleanup and resource management for CI/CD pipelines
 * Handles flaky test artifacts, stale processes, and environment reset
 *
 * Usage:
 *   node scripts/test-cleanup.js [--aggressive] [--type=unit|bdd|integration]
 */

import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import { existsSync, rmSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);
const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, '..');

class TestInfrastructureCleanup {
  constructor(options = {}) {
    this.aggressive = options.aggressive || false;
    this.testType = options.type || 'all';
    this.dryRun = options.dryRun || false;
    this.verbose = options.verbose || true;

    this.cleanupActions = [];
    this.startTime = Date.now();
  }

  log(message, level = 'info') {
    if (!this.verbose) return;

    const timestamp = new Date().toISOString();
    const prefix = level === 'error' ? '❌' : level === 'warn' ? '⚠️' : '🔧';
    console.log(`${prefix} [${timestamp}] ${message}`);
  }

  async executeCommand(command, description) {
    this.log(`Executing: ${description}`);

    if (this.dryRun) {
      this.log(`DRY RUN: ${command}`, 'warn');
      return { stdout: '', stderr: '' };
    }

    try {
      const result = await execAsync(command, {
        cwd: projectRoot,
        timeout: 30000 // 30 second timeout
      });

      this.cleanupActions.push({
        action: description,
        command,
        success: true,
        timestamp: new Date().toISOString()
      });

      return result;
    } catch (error) {
      this.log(`Failed: ${description} - ${error.message}`, 'error');

      this.cleanupActions.push({
        action: description,
        command,
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      });

      return { stdout: '', stderr: error.message };
    }
  }

  async killStaleProcesses() {
    this.log('🔍 Searching for stale test processes...');

    const processPatterns = [
      'vitest',
      'cucumber',
      'jest',
      'node.*test',
      'pnpm.*test'
    ];

    for (const pattern of processPatterns) {
      try {
        // Find processes
        const { stdout } = await execAsync(`pgrep -f "${pattern}"`, { timeout: 5000 });
        const pids = stdout.trim().split('\n').filter(pid => pid);

        if (pids.length > 0) {
          this.log(`Found ${pids.length} stale processes matching: ${pattern}`);

          for (const pid of pids) {
            await this.executeCommand(
              `kill -TERM ${pid}`,
              `Terminating stale process ${pid} (${pattern})`
            );
          }

          // Wait a bit, then force kill if needed
          await new Promise(resolve => setTimeout(resolve, 5000));

          for (const pid of pids) {
            await this.executeCommand(
              `kill -KILL ${pid} 2>/dev/null || true`,
              `Force killing process ${pid} if still running`
            );
          }
        }
      } catch (error) {
        // No processes found - this is good
        this.log(`No stale processes found for pattern: ${pattern}`);
      }
    }
  }

  async cleanupTestArtifacts() {
    this.log('🧹 Cleaning up test artifacts...');

    const artifactPaths = [
      'test-results',
      'coverage',
      '.vitest',
      'test-temp',
      'test-env',
      'node_modules/.vitest',
      'node_modules/.cache/vitest'
    ];

    for (const path of artifactPaths) {
      const fullPath = join(projectRoot, path);

      if (existsSync(fullPath)) {
        try {
          if (!this.dryRun) {
            rmSync(fullPath, { recursive: true, force: true });
          }

          this.log(`Removed: ${path}`);
          this.cleanupActions.push({
            action: `Remove test artifacts: ${path}`,
            success: true,
            timestamp: new Date().toISOString()
          });
        } catch (error) {
          this.log(`Failed to remove ${path}: ${error.message}`, 'error');
        }
      }
    }
  }

  async resetTestEnvironment() {
    this.log('🔄 Resetting test environment...');

    // Create fresh test directories
    const testDirs = [
      'test-results/unit',
      'test-results/bdd',
      'test-results/integration',
      'test-results/performance',
      'test-env/temp',
      'test-env/artifacts',
      'test-env/logs'
    ];

    for (const dir of testDirs) {
      const fullPath = join(projectRoot, dir);

      if (!this.dryRun) {
        mkdirSync(fullPath, { recursive: true });
      }

      this.log(`Created: ${dir}`);
    }
  }

  async clearNodeModulesCaches() {
    this.log('🗑️ Clearing Node.js caches...');

    const cacheCommands = [
      { cmd: 'pnpm store prune', desc: 'Prune pnpm store' },
      { cmd: 'npm cache clean --force', desc: 'Clean npm cache' }
    ];

    for (const { cmd, desc } of cacheCommands) {
      await this.executeCommand(cmd, desc);
    }
  }

  async optimizeGitRepository() {
    this.log('📁 Optimizing Git repository...');

    const gitCommands = [
      { cmd: 'git clean -fd', desc: 'Remove untracked files and directories' },
      { cmd: 'git gc --prune=now', desc: 'Garbage collect Git objects' },
      { cmd: 'git remote prune origin', desc: 'Prune remote tracking branches' }
    ];

    for (const { cmd, desc } of gitCommands) {
      await this.executeCommand(cmd, desc);
    }
  }

  async checkSystemResources() {
    this.log('📊 Checking system resources...');

    try {
      // Memory usage
      const { stdout: memInfo } = await execAsync('free -h || vm_stat');
      this.log(`Memory status:\n${memInfo}`);

      // Disk usage
      const { stdout: diskInfo } = await execAsync('df -h .');
      this.log(`Disk status:\n${diskInfo}`);

      // Process count
      const { stdout: procCount } = await execAsync('ps aux | wc -l');
      this.log(`Running processes: ${procCount.trim()}`);

    } catch (error) {
      this.log(`Could not check system resources: ${error.message}`, 'warn');
    }
  }

  async performAggressiveCleanup() {
    if (!this.aggressive) return;

    this.log('💥 Performing aggressive cleanup...');

    const aggressiveCommands = [
      { cmd: 'pkill -f "node.*vitest"', desc: 'Kill all vitest processes' },
      { cmd: 'pkill -f "node.*cucumber"', desc: 'Kill all cucumber processes' },
      { cmd: 'rm -rf node_modules/.cache', desc: 'Remove all node_modules cache' },
      { cmd: 'rm -rf /tmp/vitest*', desc: 'Remove temporary vitest files' },
      { cmd: 'rm -rf /tmp/test*', desc: 'Remove temporary test files' }
    ];

    for (const { cmd, desc } of aggressiveCommands) {
      await this.executeCommand(cmd, desc);
    }
  }

  async generateCleanupReport() {
    const duration = Date.now() - this.startTime;
    const successfulActions = this.cleanupActions.filter(a => a.success).length;
    const failedActions = this.cleanupActions.filter(a => !a.success).length;

    const report = {
      timestamp: new Date().toISOString(),
      duration: `${duration}ms`,
      summary: {
        total_actions: this.cleanupActions.length,
        successful: successfulActions,
        failed: failedActions,
        success_rate: `${((successfulActions / this.cleanupActions.length) * 100).toFixed(1)}%`
      },
      configuration: {
        aggressive: this.aggressive,
        test_type: this.testType,
        dry_run: this.dryRun
      },
      actions: this.cleanupActions
    };

    // Write report to file
    const reportPath = join(projectRoot, 'test-results', 'cleanup-report.json');

    if (!this.dryRun) {
      const fs = await import('fs/promises');
      await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
    }

    this.log(`\n📋 Cleanup Report:`);
    this.log(`   Duration: ${duration}ms`);
    this.log(`   Actions: ${successfulActions}/${this.cleanupActions.length} successful`);
    this.log(`   Success Rate: ${report.summary.success_rate}`);

    if (!this.dryRun) {
      this.log(`   Report saved: ${reportPath}`);
    }

    return report;
  }

  async cleanup() {
    this.log('🚀 Starting KGEN test infrastructure cleanup...');

    try {
      // Core cleanup operations
      await this.killStaleProcesses();
      await this.cleanupTestArtifacts();
      await this.resetTestEnvironment();

      // Optional optimizations
      if (this.testType === 'all' || this.aggressive) {
        await this.clearNodeModulesCaches();
        await this.optimizeGitRepository();
      }

      // Aggressive cleanup if requested
      await this.performAggressiveCleanup();

      // System health check
      await this.checkSystemResources();

      // Generate final report
      const report = await this.generateCleanupReport();

      this.log('✅ Test infrastructure cleanup completed successfully!');

      return report;

    } catch (error) {
      this.log(`❌ Cleanup failed: ${error.message}`, 'error');
      throw error;
    }
  }
}

// CLI handling
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);

  const options = {
    aggressive: args.includes('--aggressive'),
    dryRun: args.includes('--dry-run'),
    verbose: !args.includes('--quiet'),
    type: args.find(arg => arg.startsWith('--type='))?.split('=')[1] || 'all'
  };

  const cleanup = new TestInfrastructureCleanup(options);

  cleanup.cleanup()
    .then(report => {
      console.log('\n🎉 Cleanup completed successfully!');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 Cleanup failed:', error.message);
      process.exit(1);
    });
}

export { TestInfrastructureCleanup };