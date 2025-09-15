/**
 * KGEN Git Operations Benchmark Suite
 *
 * Comprehensive benchmarking of git operations for anchor performance
 * and optimization recommendations.
 */

import { execSync, spawn } from 'child_process';
import { performance } from 'perf_hooks';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';

export class GitBenchmark {
  constructor() {
    this.benchmarkResults = {
      operations: {},
      summary: {},
      optimizations: []
    };
    this.testRepoPath = null;
    this.iterations = 10;
    this.timeoutMs = 30000; // 30 second timeout for git operations
  }

  /**
   * Run comprehensive git benchmark suite
   */
  async runGitBenchmarks() {
    console.log('🔧 Starting Git operations benchmark...');

    try {
      // Set up test repository
      await this.setupTestRepository();

      // Run all git benchmarks
      const benchmarks = [
        this.benchmarkGitStatus(),
        this.benchmarkGitLog(),
        this.benchmarkGitDiff(),
        this.benchmarkGitBranch(),
        this.benchmarkGitAdd(),
        this.benchmarkGitCommit(),
        this.benchmarkGitClone(),
        this.benchmarkGitPush(),
        this.benchmarkGitPull()
      ];

      const results = await Promise.allSettled(benchmarks);

      // Compile benchmark results
      results.forEach((result, index) => {
        const operation = [
          'status', 'log', 'diff', 'branch',
          'add', 'commit', 'clone', 'push', 'pull'
        ][index];

        if (result.status === 'fulfilled') {
          this.benchmarkResults.operations[operation] = result.value;
        } else {
          this.benchmarkResults.operations[operation] = {
            error: result.reason?.message || 'Unknown error',
            failed: true
          };
        }
      });

      // Generate summary and optimizations
      this.generateBenchmarkSummary();
      this.generateOptimizationRecommendations();

      return this.benchmarkResults;

    } finally {
      // Cleanup test repository
      await this.cleanupTestRepository();
    }
  }

  /**
   * Set up test repository for benchmarking
   */
  async setupTestRepository() {
    this.testRepoPath = path.join(os.tmpdir(), `git-benchmark-${Date.now()}`);
    await fs.ensureDir(this.testRepoPath);

    try {
      // Initialize git repository
      this.execGitSync('init', { cwd: this.testRepoPath });

      // Configure git for testing
      this.execGitSync('config user.name "KGEN Benchmark"', { cwd: this.testRepoPath });
      this.execGitSync('config user.email "benchmark@kgen.local"', { cwd: this.testRepoPath });

      // Create initial commit
      await fs.writeFile(path.join(this.testRepoPath, 'README.md'), '# Test Repository\\n');
      this.execGitSync('add README.md', { cwd: this.testRepoPath });
      this.execGitSync('commit -m "Initial commit"', { cwd: this.testRepoPath });

      // Create some test files for benchmarking
      for (let i = 0; i < 100; i++) {
        await fs.writeFile(
          path.join(this.testRepoPath, `file-${i}.txt`),
          `Test content for file ${i}\\n`.repeat(10)
        );
      }

      console.log(`✅ Test repository set up at: ${this.testRepoPath}`);

    } catch (error) {
      throw new Error(`Failed to setup test repository: ${error.message}`);
    }
  }

  /**
   * Benchmark git status operations
   */
  async benchmarkGitStatus() {
    const commands = [
      'status --porcelain',
      'status --porcelain --untracked-files=no',
      'status --porcelain --ignored',
      'status --short'
    ];

    const results = {};

    for (const cmd of commands) {
      const times = [];

      for (let i = 0; i < this.iterations; i++) {
        const startTime = performance.now();

        try {
          this.execGitSync(cmd, { cwd: this.testRepoPath });
          times.push(performance.now() - startTime);
        } catch (error) {
          console.warn(`Git status command failed: ${cmd} - ${error.message}`);
          times.push(Infinity);
        }
      }

      results[cmd] = this.calculateMetrics(times);
    }

    return {
      operation: 'status',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: this.getStatusOptimization(results)
    };
  }

  /**
   * Benchmark git log operations
   */
  async benchmarkGitLog() {
    const commands = [
      'log --oneline -10',
      'log --oneline -50',
      'log --oneline -100',
      'log --pretty=format:"%h %s" -10',
      'log --stat -5',
      'log --graph --oneline -10'
    ];

    const results = {};

    for (const cmd of commands) {
      const times = [];

      for (let i = 0; i < this.iterations; i++) {
        const startTime = performance.now();

        try {
          this.execGitSync(cmd, { cwd: this.testRepoPath });
          times.push(performance.now() - startTime);
        } catch (error) {
          times.push(Infinity);
        }
      }

      results[cmd] = this.calculateMetrics(times);
    }

    return {
      operation: 'log',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: this.getLogOptimization(results)
    };
  }

  /**
   * Benchmark git diff operations
   */
  async benchmarkGitDiff() {
    // Create some changes to diff
    for (let i = 0; i < 10; i++) {
      await fs.appendFile(
        path.join(this.testRepoPath, `file-${i}.txt`),
        `\\nModified content ${Date.now()}`
      );
    }

    const commands = [
      'diff --name-only',
      'diff --stat',
      'diff --numstat',
      'diff --shortstat',
      'diff HEAD~1'
    ];

    const results = {};

    for (const cmd of commands) {
      const times = [];

      for (let i = 0; i < this.iterations; i++) {
        const startTime = performance.now();

        try {
          this.execGitSync(cmd, { cwd: this.testRepoPath });
          times.push(performance.now() - startTime);
        } catch (error) {
          times.push(Infinity);
        }
      }

      results[cmd] = this.calculateMetrics(times);
    }

    return {
      operation: 'diff',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: this.getDiffOptimization(results)
    };
  }

  /**
   * Benchmark git branch operations
   */
  async benchmarkGitBranch() {
    // Create some test branches
    for (let i = 0; i < 5; i++) {
      try {
        this.execGitSync(`branch test-branch-${i}`, { cwd: this.testRepoPath });
      } catch (error) {
        // Branch might already exist
      }
    }

    const commands = [
      'branch --list',
      'branch -v',
      'branch -r',
      'branch -a'
    ];

    const results = {};

    for (const cmd of commands) {
      const times = [];

      for (let i = 0; i < this.iterations; i++) {
        const startTime = performance.now();

        try {
          this.execGitSync(cmd, { cwd: this.testRepoPath });
          times.push(performance.now() - startTime);
        } catch (error) {
          times.push(Infinity);
        }
      }

      results[cmd] = this.calculateMetrics(times);
    }

    return {
      operation: 'branch',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: 'Use --list for basic branch operations'
    };
  }

  /**
   * Benchmark git add operations
   */
  async benchmarkGitAdd() {
    const commands = [
      'add .',
      'add --all',
      'add -A',
      'add -u'
    ];

    const results = {};

    for (const cmd of commands) {
      const times = [];

      // Reset repository state
      try {
        this.execGitSync('reset HEAD', { cwd: this.testRepoPath });
      } catch (error) {
        // Ignore reset errors
      }

      for (let i = 0; i < Math.min(this.iterations, 3); i++) { // Fewer iterations for add
        const startTime = performance.now();

        try {
          this.execGitSync(cmd, { cwd: this.testRepoPath });
          times.push(performance.now() - startTime);

          // Reset for next iteration
          this.execGitSync('reset HEAD', { cwd: this.testRepoPath });
        } catch (error) {
          times.push(Infinity);
        }
      }

      results[cmd] = this.calculateMetrics(times);
    }

    return {
      operation: 'add',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: this.getAddOptimization(results)
    };
  }

  /**
   * Benchmark git commit operations
   */
  async benchmarkGitCommit() {
    const commands = [
      'commit -m "Test commit"',
      'commit --allow-empty -m "Empty commit"',
      'commit --amend --no-edit'
    ];

    const results = {};

    for (const cmd of commands) {
      const times = [];

      for (let i = 0; i < Math.min(this.iterations, 3); i++) { // Fewer iterations for commits
        // Add some changes
        await fs.writeFile(
          path.join(this.testRepoPath, `commit-test-${i}.txt`),
          `Test commit content ${i}`
        );

        if (!cmd.includes('--allow-empty')) {
          this.execGitSync(`add commit-test-${i}.txt`, { cwd: this.testRepoPath });
        }

        const startTime = performance.now();

        try {
          this.execGitSync(cmd, { cwd: this.testRepoPath });
          times.push(performance.now() - startTime);
        } catch (error) {
          times.push(Infinity);
        }
      }

      results[cmd] = this.calculateMetrics(times);
    }

    return {
      operation: 'commit',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: 'Use --allow-empty for test commits to avoid file operations'
    };
  }

  /**
   * Benchmark git clone operations
   */
  async benchmarkGitClone() {
    const cloneTargets = [
      this.testRepoPath, // Local clone
    ];

    const results = {};

    for (const target of cloneTargets) {
      const times = [];
      const cloneDir = path.join(os.tmpdir(), `clone-${Date.now()}`);

      for (let i = 0; i < Math.min(this.iterations, 2); i++) { // Very few iterations for clone
        const currentCloneDir = `${cloneDir}-${i}`;
        const startTime = performance.now();

        try {
          this.execGitSync(`clone ${target} ${currentCloneDir}`);
          times.push(performance.now() - startTime);

          // Cleanup clone
          await fs.remove(currentCloneDir);
        } catch (error) {
          times.push(Infinity);
        }
      }

      results[`clone-local`] = this.calculateMetrics(times);
    }

    return {
      operation: 'clone',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: 'Use --depth=1 for shallow clones when full history is not needed'
    };
  }

  /**
   * Benchmark git push operations (simulated)
   */
  async benchmarkGitPush() {
    // Since we don't have a remote, we'll simulate push preparation
    const commands = [
      'push --dry-run',
      'push --dry-run --porcelain'
    ];

    const results = {};

    for (const cmd of commands) {
      const times = [];

      for (let i = 0; i < this.iterations; i++) {
        const startTime = performance.now();

        try {
          // This will fail but we can measure the preparation time
          this.execGitSync(cmd, { cwd: this.testRepoPath });
        } catch (error) {
          // Expected to fail, but we still measure the time
          times.push(performance.now() - startTime);
        }
      }

      results[cmd] = this.calculateMetrics(times);
    }

    return {
      operation: 'push',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: 'Use --dry-run for push validation without network overhead'
    };
  }

  /**
   * Benchmark git pull operations (simulated)
   */
  async benchmarkGitPull() {
    // Simulate pull operations
    const commands = [
      'pull --dry-run',
      'fetch --dry-run'
    ];

    const results = {};

    for (const cmd of commands) {
      const times = [];

      for (let i = 0; i < this.iterations; i++) {
        const startTime = performance.now();

        try {
          this.execGitSync(cmd, { cwd: this.testRepoPath });
        } catch (error) {
          times.push(performance.now() - startTime);
        }
      }

      results[cmd] = this.calculateMetrics(times);
    }

    return {
      operation: 'pull',
      commands: results,
      fastest: this.findFastestCommand(results),
      recommendation: 'Use fetch for checking updates without automatic merge'
    };
  }

  /**
   * Execute git command synchronously with timeout
   */
  execGitSync(command, options = {}) {
    return execSync(`git ${command}`, {
      encoding: 'utf8',
      timeout: this.timeoutMs,
      stdio: 'pipe',
      ...options
    });
  }

  /**
   * Calculate performance metrics for a set of measurements
   */
  calculateMetrics(times) {
    const validTimes = times.filter(t => t !== Infinity);

    if (validTimes.length === 0) {
      return {
        average: Infinity,
        min: Infinity,
        max: Infinity,
        p95: Infinity,
        success: false
      };
    }

    const sorted = validTimes.sort((a, b) => a - b);

    return {
      average: validTimes.reduce((sum, t) => sum + t, 0) / validTimes.length,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      success: validTimes.length === times.length,
      successRate: validTimes.length / times.length
    };
  }

  /**
   * Find the fastest command from results
   */
  findFastestCommand(results) {
    let fastestCmd = null;
    let fastestTime = Infinity;

    for (const [cmd, metrics] of Object.entries(results)) {
      if (metrics.average < fastestTime) {
        fastestTime = metrics.average;
        fastestCmd = cmd;
      }
    }

    return { command: fastestCmd, time: fastestTime };
  }

  /**
   * Generate optimization recommendations for git status
   */
  getStatusOptimization(results) {
    const porcelainOnly = results['status --porcelain'];
    const untrackedNo = results['status --porcelain --untracked-files=no'];

    if (untrackedNo && porcelainOnly && untrackedNo.average < porcelainOnly.average) {
      return 'Use --untracked-files=no when you only need tracked file status';
    }

    return 'Use --porcelain for machine-readable status output';
  }

  /**
   * Generate optimization recommendations for git log
   */
  getLogOptimization(results) {
    const oneline10 = results['log --oneline -10'];
    const oneline50 = results['log --oneline -50'];

    if (oneline10 && oneline50 && oneline10.average * 2 < oneline50.average) {
      return 'Limit log output to reduce processing time (--oneline -10 vs -50)';
    }

    return 'Use --oneline for faster log operations';
  }

  /**
   * Generate optimization recommendations for git diff
   */
  getDiffOptimization(results) {
    const nameOnly = results['diff --name-only'];
    const stat = results['diff --stat'];

    if (nameOnly && stat && nameOnly.average < stat.average) {
      return 'Use --name-only when you only need file names, not full diff stats';
    }

    return 'Use --name-only or --stat for faster diff operations';
  }

  /**
   * Generate optimization recommendations for git add
   */
  getAddOptimization(results) {
    const fastest = this.findFastestCommand(results);
    return `Use '${fastest.command}' for optimal add performance`;
  }

  /**
   * Generate benchmark summary
   */
  generateBenchmarkSummary() {
    const operations = Object.entries(this.benchmarkResults.operations);
    const successful = operations.filter(([_, result]) => !result.failed);

    let fastestOperation = null;
    let slowestOperation = null;
    let fastestTime = Infinity;
    let slowestTime = 0;

    for (const [opName, result] of successful) {
      if (result.fastest && result.fastest.time < fastestTime) {
        fastestTime = result.fastest.time;
        fastestOperation = `${opName}: ${result.fastest.command}`;
      }

      if (result.fastest && result.fastest.time > slowestTime) {
        slowestTime = result.fastest.time;
        slowestOperation = `${opName}: ${result.fastest.command}`;
      }
    }

    this.benchmarkResults.summary = {
      totalOperations: operations.length,
      successfulOperations: successful.length,
      fastestOperation,
      slowestOperation,
      averageTime: successful.reduce((sum, [_, result]) =>
        sum + (result.fastest?.time || 0), 0) / successful.length
    };
  }

  /**
   * Generate optimization recommendations
   */
  generateOptimizationRecommendations() {
    const recommendations = [];

    // Check for slow operations
    for (const [opName, result] of Object.entries(this.benchmarkResults.operations)) {
      if (result.fastest && result.fastest.time > 1000) { // >1 second
        recommendations.push({
          operation: opName,
          issue: `Slow git ${opName} operations detected`,
          currentTime: result.fastest.time,
          recommendation: result.recommendation || 'Consider using alternative git commands',
          priority: result.fastest.time > 5000 ? 'high' : 'medium'
        });
      }
    }

    // General recommendations
    recommendations.push({
      operation: 'general',
      recommendation: 'Cache git command results when possible',
      priority: 'low'
    });

    recommendations.push({
      operation: 'general',
      recommendation: 'Use git plumbing commands for scripting instead of porcelain commands',
      priority: 'medium'
    });

    this.benchmarkResults.optimizations = recommendations;
  }

  /**
   * Cleanup test repository
   */
  async cleanupTestRepository() {
    if (this.testRepoPath) {
      try {
        await fs.remove(this.testRepoPath);
        console.log('✅ Test repository cleaned up');
      } catch (error) {
        console.warn(`Warning: Could not cleanup test repository: ${error.message}`);
      }
    }
  }

  /**
   * Save benchmark results to file
   */
  async saveBenchmarkResults(outputPath = './test-results/git-benchmark.json') {
    await fs.ensureDir(path.dirname(outputPath));
    await fs.writeJson(outputPath, this.benchmarkResults, { spaces: 2 });
    console.log(`📊 Git benchmark results saved to ${outputPath}`);
  }

  /**
   * Generate human-readable benchmark report
   */
  generateBenchmarkReport() {
    let report = '# Git Operations Benchmark Report\\n\\n';

    report += `**Summary:**\\n`;
    report += `- Total Operations: ${this.benchmarkResults.summary?.totalOperations || 0}\\n`;
    report += `- Successful: ${this.benchmarkResults.summary?.successfulOperations || 0}\\n`;
    report += `- Fastest: ${this.benchmarkResults.summary?.fastestOperation || 'N/A'}\\n`;
    report += `- Slowest: ${this.benchmarkResults.summary?.slowestOperation || 'N/A'}\\n\\n`;

    // Operation details
    for (const [opName, result] of Object.entries(this.benchmarkResults.operations)) {
      if (!result.failed) {
        report += `## ${opName.toUpperCase()}\\n\\n`;
        report += `**Fastest Command:** ${result.fastest?.command || 'N/A'} (${Math.round(result.fastest?.time || 0)}ms)\\n`;
        report += `**Recommendation:** ${result.recommendation || 'No specific recommendation'}\\n\\n`;

        if (result.commands) {
          report += '**All Commands:**\\n';
          for (const [cmd, metrics] of Object.entries(result.commands)) {
            report += `- \`${cmd}\`: ${Math.round(metrics.average)}ms avg\\n`;
          }
          report += '\\n';
        }
      }
    }

    // Optimization recommendations
    if (this.benchmarkResults.optimizations?.length > 0) {
      report += '## Optimization Recommendations\\n\\n';

      this.benchmarkResults.optimizations.forEach((rec, index) => {
        report += `${index + 1}. **${rec.operation}** (${rec.priority} priority)\\n`;
        report += `   ${rec.recommendation}\\n`;
        if (rec.currentTime) {
          report += `   Current time: ${Math.round(rec.currentTime)}ms\\n`;
        }
        report += '\\n';
      });
    }

    return report;
  }
}

export default GitBenchmark;