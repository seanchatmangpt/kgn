/**
 * KGEN CI/CD Performance Monitor
 *
 * Performance monitoring system for CI/CD pipelines with automated
 * alerts, regression detection, and optimization recommendations.
 */

import { performance } from 'perf_hooks';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';
import { execSync } from 'child_process';

export class CICDPerformanceMonitor {
  constructor() {
    this.metrics = {
      build: {},
      test: {},
      deployment: {},
      infrastructure: {}
    };
    this.thresholds = {
      build: { warning: 300000, critical: 600000 }, // 5min warning, 10min critical
      test: { warning: 180000, critical: 300000 },   // 3min warning, 5min critical
      deployment: { warning: 600000, critical: 1200000 }, // 10min warning, 20min critical
      memory: { warning: 2048, critical: 4096 }      // MB
    };
    this.alerts = [];
    this.baseline = null;
    this.isCI = process.env.CI === 'true';
  }

  /**
   * Initialize CI/CD monitoring
   */
  async initialize() {
    console.log('🚀 Initializing CI/CD Performance Monitor');

    // Load baseline performance data
    await this.loadBaseline();

    // Detect environment and set appropriate thresholds
    this.configureEnvironment();

    // Set up monitoring hooks
    this.setupMonitoringHooks();

    return this;
  }

  /**
   * Configure environment-specific settings
   */
  configureEnvironment() {
    const environment = this.detectEnvironment();

    console.log(`📊 Configuring for environment: ${environment}`);

    switch (environment) {
      case 'github-actions':
        this.thresholds.build.warning = 600000; // 10min for GitHub Actions
        this.thresholds.test.warning = 300000;  // 5min for tests
        break;
      case 'local-ci':
        this.thresholds.build.warning = 180000; // 3min for local
        this.thresholds.test.warning = 120000;  // 2min for tests
        break;
      case 'development':
        this.thresholds.build.warning = 60000;  // 1min for dev
        this.thresholds.test.warning = 30000;   // 30sec for tests
        break;
    }

    this.environment = environment;
  }

  /**
   * Detect current CI/CD environment
   */
  detectEnvironment() {
    if (process.env.GITHUB_ACTIONS) return 'github-actions';
    if (process.env.GITLAB_CI) return 'gitlab-ci';
    if (process.env.JENKINS_URL) return 'jenkins';
    if (process.env.CI) return 'local-ci';
    return 'development';
  }

  /**
   * Set up monitoring hooks for different pipeline stages
   */
  setupMonitoringHooks() {
    // Monkey patch process.exit to ensure we capture final metrics
    const originalExit = process.exit;
    process.exit = ((code) => {
      this.finalizeMonitoring();
      originalExit.call(process, code);
    }).bind(this);

    // Handle process termination signals
    ['SIGINT', 'SIGTERM'].forEach(signal => {
      process.on(signal, () => {
        this.finalizeMonitoring();
        process.exit(0);
      });
    });
  }

  /**
   * Monitor build performance
   */
  async monitorBuild(buildCommand, options = {}) {
    console.log('🔧 Monitoring build performance...');

    const startTime = performance.now();
    const startMemory = process.memoryUsage();

    try {
      const result = await this.executeWithMonitoring(buildCommand, {
        stage: 'build',
        ...options
      });

      const endTime = performance.now();
      const duration = endTime - startTime;

      this.metrics.build = {
        duration,
        success: result.success,
        exitCode: result.exitCode,
        memoryUsage: this.calculateMemoryDelta(startMemory, process.memoryUsage()),
        timestamp: Date.now(),
        command: buildCommand
      };

      // Check thresholds
      this.checkBuildThresholds(duration);

      console.log(`✅ Build completed in ${Math.round(duration / 1000)}s`);

      return this.metrics.build;

    } catch (error) {
      const duration = performance.now() - startTime;

      this.metrics.build = {
        duration,
        success: false,
        error: error.message,
        timestamp: Date.now(),
        command: buildCommand
      };

      this.alerts.push({
        type: 'build_failure',
        severity: 'critical',
        message: `Build failed: ${error.message}`,
        timestamp: Date.now()
      });

      throw error;
    }
  }

  /**
   * Monitor test performance
   */
  async monitorTests(testCommand, options = {}) {
    console.log('🧪 Monitoring test performance...');

    const startTime = performance.now();
    const startMemory = process.memoryUsage();

    try {
      const result = await this.executeWithMonitoring(testCommand, {
        stage: 'test',
        ...options
      });

      const endTime = performance.now();
      const duration = endTime - startTime;

      this.metrics.test = {
        duration,
        success: result.success,
        exitCode: result.exitCode,
        memoryUsage: this.calculateMemoryDelta(startMemory, process.memoryUsage()),
        timestamp: Date.now(),
        command: testCommand,
        testResults: await this.parseTestResults(result.stdout)
      };

      // Check thresholds
      this.checkTestThresholds(duration);

      console.log(`✅ Tests completed in ${Math.round(duration / 1000)}s`);

      return this.metrics.test;

    } catch (error) {
      const duration = performance.now() - startTime;

      this.metrics.test = {
        duration,
        success: false,
        error: error.message,
        timestamp: Date.now(),
        command: testCommand
      };

      this.alerts.push({
        type: 'test_failure',
        severity: 'critical',
        message: `Tests failed: ${error.message}`,
        timestamp: Date.now()
      });

      throw error;
    }
  }

  /**
   * Monitor deployment performance
   */
  async monitorDeployment(deployCommand, options = {}) {
    console.log('🚀 Monitoring deployment performance...');

    const startTime = performance.now();

    try {
      const result = await this.executeWithMonitoring(deployCommand, {
        stage: 'deployment',
        ...options
      });

      const endTime = performance.now();
      const duration = endTime - startTime;

      this.metrics.deployment = {
        duration,
        success: result.success,
        exitCode: result.exitCode,
        timestamp: Date.now(),
        command: deployCommand
      };

      // Check thresholds
      this.checkDeploymentThresholds(duration);

      console.log(`✅ Deployment completed in ${Math.round(duration / 1000)}s`);

      return this.metrics.deployment;

    } catch (error) {
      const duration = performance.now() - startTime;

      this.metrics.deployment = {
        duration,
        success: false,
        error: error.message,
        timestamp: Date.now(),
        command: deployCommand
      };

      this.alerts.push({
        type: 'deployment_failure',
        severity: 'critical',
        message: `Deployment failed: ${error.message}`,
        timestamp: Date.now()
      });

      throw error;
    }
  }

  /**
   * Execute command with comprehensive monitoring
   */
  async executeWithMonitoring(command, options = {}) {
    const { stage = 'unknown', timeout = 1800000 } = options; // 30 min default timeout

    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      let stdout = '';
      let stderr = '';

      try {
        const result = execSync(command, {
          encoding: 'utf8',
          timeout,
          maxBuffer: 10 * 1024 * 1024, // 10MB buffer
          stdio: ['pipe', 'pipe', 'pipe']
        });

        resolve({
          success: true,
          exitCode: 0,
          stdout: result,
          stderr: '',
          duration: Date.now() - startTime
        });

      } catch (error) {
        reject({
          success: false,
          exitCode: error.status || 1,
          stdout: error.stdout || '',
          stderr: error.stderr || error.message,
          duration: Date.now() - startTime,
          error
        });
      }
    });
  }

  /**
   * Parse test results from command output
   */
  async parseTestResults(stdout) {
    const results = {
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      coverage: null
    };

    try {
      // Parse vitest output
      const vitestMatch = stdout.match(/Tests\s+(\d+)\s+passed\s*\((\d+)\)/);
      if (vitestMatch) {
        results.total = parseInt(vitestMatch[2]);
        results.passed = parseInt(vitestMatch[1]);
        results.failed = results.total - results.passed;
      }

      // Parse coverage information
      const coverageMatch = stdout.match(/All files\s*\|\s*([\d.]+)/);
      if (coverageMatch) {
        results.coverage = parseFloat(coverageMatch[1]);
      }

    } catch (error) {
      console.warn('Could not parse test results:', error.message);
    }

    return results;
  }

  /**
   * Check build performance thresholds
   */
  checkBuildThresholds(duration) {
    if (duration > this.thresholds.build.critical) {
      this.alerts.push({
        type: 'build_performance',
        severity: 'critical',
        message: `Build time exceeded critical threshold: ${Math.round(duration / 1000)}s`,
        threshold: this.thresholds.build.critical,
        actual: duration,
        timestamp: Date.now()
      });
    } else if (duration > this.thresholds.build.warning) {
      this.alerts.push({
        type: 'build_performance',
        severity: 'warning',
        message: `Build time exceeded warning threshold: ${Math.round(duration / 1000)}s`,
        threshold: this.thresholds.build.warning,
        actual: duration,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Check test performance thresholds
   */
  checkTestThresholds(duration) {
    if (duration > this.thresholds.test.critical) {
      this.alerts.push({
        type: 'test_performance',
        severity: 'critical',
        message: `Test time exceeded critical threshold: ${Math.round(duration / 1000)}s`,
        threshold: this.thresholds.test.critical,
        actual: duration,
        timestamp: Date.now()
      });
    } else if (duration > this.thresholds.test.warning) {
      this.alerts.push({
        type: 'test_performance',
        severity: 'warning',
        message: `Test time exceeded warning threshold: ${Math.round(duration / 1000)}s`,
        threshold: this.thresholds.test.warning,
        actual: duration,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Check deployment performance thresholds
   */
  checkDeploymentThresholds(duration) {
    if (duration > this.thresholds.deployment.critical) {
      this.alerts.push({
        type: 'deployment_performance',
        severity: 'critical',
        message: `Deployment time exceeded critical threshold: ${Math.round(duration / 1000)}s`,
        threshold: this.thresholds.deployment.critical,
        actual: duration,
        timestamp: Date.now()
      });
    } else if (duration > this.thresholds.deployment.warning) {
      this.alerts.push({
        type: 'deployment_performance',
        severity: 'warning',
        message: `Deployment time exceeded warning threshold: ${Math.round(duration / 1000)}s`,
        threshold: this.thresholds.deployment.warning,
        actual: duration,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Calculate memory usage delta
   */
  calculateMemoryDelta(start, end) {
    return {
      rss: end.rss - start.rss,
      heapTotal: end.heapTotal - start.heapTotal,
      heapUsed: end.heapUsed - start.heapUsed,
      external: end.external - start.external
    };
  }

  /**
   * Monitor infrastructure metrics
   */
  async collectInfrastructureMetrics() {
    const metrics = {
      timestamp: Date.now(),
      cpu: {
        loadAverage: os.loadavg(),
        cpuCount: os.cpus().length
      },
      memory: {
        total: os.totalmem(),
        free: os.freemem(),
        used: os.totalmem() - os.freemem(),
        usagePercent: ((os.totalmem() - os.freemem()) / os.totalmem()) * 100
      },
      disk: await this.getDiskUsage(),
      network: await this.getNetworkStats()
    };

    this.metrics.infrastructure = metrics;

    // Check infrastructure thresholds
    if (metrics.memory.usagePercent > 90) {
      this.alerts.push({
        type: 'infrastructure',
        severity: 'critical',
        message: `High memory usage: ${Math.round(metrics.memory.usagePercent)}%`,
        timestamp: Date.now()
      });
    }

    return metrics;
  }

  /**
   * Get disk usage information
   */
  async getDiskUsage() {
    try {
      const stats = await fs.stat(process.cwd());
      return {
        available: true,
        path: process.cwd(),
        // Additional disk metrics could be added here
      };
    } catch (error) {
      return { available: false, error: error.message };
    }
  }

  /**
   * Get network statistics (basic implementation)
   */
  async getNetworkStats() {
    // This is a simplified implementation
    // In a real scenario, you might want to use network monitoring tools
    return {
      available: true,
      timestamp: Date.now()
    };
  }

  /**
   * Load baseline performance data
   */
  async loadBaseline() {
    const baselinePath = path.join(process.cwd(), '.kgen', 'performance-baseline.json');

    try {
      if (await fs.pathExists(baselinePath)) {
        this.baseline = await fs.readJson(baselinePath);
        console.log('📊 Loaded performance baseline');
      } else {
        console.log('📊 No performance baseline found, will create one');
      }
    } catch (error) {
      console.warn('Warning: Could not load performance baseline:', error.message);
    }
  }

  /**
   * Save current metrics as baseline
   */
  async saveBaseline() {
    const baselinePath = path.join(process.cwd(), '.kgen', 'performance-baseline.json');

    const baseline = {
      timestamp: Date.now(),
      environment: this.environment,
      metrics: this.metrics,
      system: {
        platform: os.platform(),
        arch: os.arch(),
        cpuCount: os.cpus().length,
        totalMemory: os.totalmem()
      }
    };

    try {
      await fs.ensureDir(path.dirname(baselinePath));
      await fs.writeJson(baselinePath, baseline, { spaces: 2 });
      console.log('💾 Performance baseline saved');
    } catch (error) {
      console.warn('Warning: Could not save performance baseline:', error.message);
    }
  }

  /**
   * Compare current performance with baseline
   */
  compareWithBaseline() {
    if (!this.baseline) {
      return { comparison: 'no_baseline' };
    }

    const comparison = {
      timestamp: Date.now(),
      regressions: [],
      improvements: []
    };

    // Compare build performance
    if (this.baseline.metrics.build && this.metrics.build) {
      const buildDelta = this.metrics.build.duration - this.baseline.metrics.build.duration;
      const buildDeltaPercent = (buildDelta / this.baseline.metrics.build.duration) * 100;

      if (buildDeltaPercent > 20) { // 20% regression threshold
        comparison.regressions.push({
          stage: 'build',
          delta: buildDelta,
          deltaPercent: buildDeltaPercent,
          current: this.metrics.build.duration,
          baseline: this.baseline.metrics.build.duration
        });
      } else if (buildDeltaPercent < -10) { // 10% improvement threshold
        comparison.improvements.push({
          stage: 'build',
          delta: buildDelta,
          deltaPercent: buildDeltaPercent,
          current: this.metrics.build.duration,
          baseline: this.baseline.metrics.build.duration
        });
      }
    }

    // Compare test performance
    if (this.baseline.metrics.test && this.metrics.test) {
      const testDelta = this.metrics.test.duration - this.baseline.metrics.test.duration;
      const testDeltaPercent = (testDelta / this.baseline.metrics.test.duration) * 100;

      if (testDeltaPercent > 20) {
        comparison.regressions.push({
          stage: 'test',
          delta: testDelta,
          deltaPercent: testDeltaPercent,
          current: this.metrics.test.duration,
          baseline: this.baseline.metrics.test.duration
        });
      } else if (testDeltaPercent < -10) {
        comparison.improvements.push({
          stage: 'test',
          delta: testDelta,
          deltaPercent: testDeltaPercent,
          current: this.metrics.test.duration,
          baseline: this.baseline.metrics.test.duration
        });
      }
    }

    return comparison;
  }

  /**
   * Generate optimization recommendations
   */
  generateOptimizationRecommendations() {
    const recommendations = [];

    // Build optimizations
    if (this.metrics.build?.duration > this.thresholds.build.warning) {
      recommendations.push({
        category: 'build',
        priority: 'high',
        issue: 'Slow build performance',
        recommendations: [
          'Enable parallel compilation',
          'Use build caching',
          'Optimize dependencies',
          'Consider incremental builds'
        ]
      });
    }

    // Test optimizations
    if (this.metrics.test?.duration > this.thresholds.test.warning) {
      recommendations.push({
        category: 'test',
        priority: 'high',
        issue: 'Slow test execution',
        recommendations: [
          'Enable parallel test execution',
          'Optimize test setup/teardown',
          'Use test sharding',
          'Implement test result caching'
        ]
      });
    }

    // Memory optimizations
    const infraMetrics = this.metrics.infrastructure;
    if (infraMetrics?.memory?.usagePercent > 80) {
      recommendations.push({
        category: 'memory',
        priority: 'medium',
        issue: 'High memory usage',
        recommendations: [
          'Monitor for memory leaks',
          'Optimize memory-intensive operations',
          'Consider increasing available memory',
          'Implement memory cleanup routines'
        ]
      });
    }

    return recommendations;
  }

  /**
   * Generate performance report
   */
  generatePerformanceReport() {
    const comparison = this.compareWithBaseline();
    const recommendations = this.generateOptimizationRecommendations();

    let report = '# CI/CD Performance Report\\n\\n';

    report += `**Environment:** ${this.environment}\\n`;
    report += `**Timestamp:** ${new Date().toISOString()}\\n\\n`;

    // Build metrics
    if (this.metrics.build) {
      report += '## Build Performance\\n\\n';
      report += `- **Duration:** ${Math.round(this.metrics.build.duration / 1000)}s\\n`;
      report += `- **Success:** ${this.metrics.build.success ? '✅' : '❌'}\\n`;
      if (this.metrics.build.memoryUsage) {
        report += `- **Memory Delta:** ${this.formatBytes(this.metrics.build.memoryUsage.rss)}\\n`;
      }
      report += '\\n';
    }

    // Test metrics
    if (this.metrics.test) {
      report += '## Test Performance\\n\\n';
      report += `- **Duration:** ${Math.round(this.metrics.test.duration / 1000)}s\\n`;
      report += `- **Success:** ${this.metrics.test.success ? '✅' : '❌'}\\n`;
      if (this.metrics.test.testResults) {
        const results = this.metrics.test.testResults;
        report += `- **Tests:** ${results.passed}/${results.total} passed\\n`;
        if (results.coverage) {
          report += `- **Coverage:** ${results.coverage}%\\n`;
        }
      }
      report += '\\n';
    }

    // Alerts
    if (this.alerts.length > 0) {
      report += '## Alerts\\n\\n';
      this.alerts.forEach(alert => {
        const emoji = alert.severity === 'critical' ? '🚨' : '⚠️';
        report += `${emoji} **${alert.type}:** ${alert.message}\\n`;
      });
      report += '\\n';
    }

    // Baseline comparison
    if (comparison.comparison !== 'no_baseline') {
      report += '## Performance Comparison\\n\\n';

      if (comparison.regressions.length > 0) {
        report += '**Regressions:**\\n';
        comparison.regressions.forEach(reg => {
          report += `- ${reg.stage}: +${Math.round(reg.deltaPercent)}% slower\\n`;
        });
        report += '\\n';
      }

      if (comparison.improvements.length > 0) {
        report += '**Improvements:**\\n';
        comparison.improvements.forEach(imp => {
          report += `- ${imp.stage}: ${Math.abs(Math.round(imp.deltaPercent))}% faster\\n`;
        });
        report += '\\n';
      }
    }

    // Recommendations
    if (recommendations.length > 0) {
      report += '## Optimization Recommendations\\n\\n';
      recommendations.forEach((rec, index) => {
        report += `### ${index + 1}. ${rec.category} (${rec.priority} priority)\\n\\n`;
        report += `**Issue:** ${rec.issue}\\n\\n`;
        report += '**Recommendations:**\\n';
        rec.recommendations.forEach(r => {
          report += `- ${r}\\n`;
        });
        report += '\\n';
      });
    }

    return report;
  }

  /**
   * Format bytes in human-readable format
   */
  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Finalize monitoring and save results
   */
  async finalizeMonitoring() {
    console.log('📊 Finalizing CI/CD performance monitoring...');

    // Collect final infrastructure metrics
    await this.collectInfrastructureMetrics();

    // Save metrics to file
    const metricsPath = path.join(process.cwd(), '.kgen', 'ci-performance.json');
    await fs.ensureDir(path.dirname(metricsPath));
    await fs.writeJson(metricsPath, {
      timestamp: Date.now(),
      environment: this.environment,
      metrics: this.metrics,
      alerts: this.alerts,
      thresholds: this.thresholds
    }, { spaces: 2 });

    // Generate and save report
    const report = this.generatePerformanceReport();
    const reportPath = path.join(process.cwd(), '.kgen', 'ci-performance-report.md');
    await fs.writeFile(reportPath, report);

    // Update baseline if this was a successful run
    if (this.metrics.build?.success && this.metrics.test?.success) {
      await this.saveBaseline();
    }

    console.log('✅ CI/CD performance monitoring completed');
    console.log(`📊 Metrics saved to: ${metricsPath}`);
    console.log(`📄 Report saved to: ${reportPath}`);

    // Output summary
    if (this.alerts.length > 0) {
      console.log(`⚠️  ${this.alerts.length} performance alerts generated`);
    }
  }

  /**
   * Create GitHub Actions step for performance monitoring
   */
  static generateGitHubActionsStep() {
    return `
- name: Performance Monitoring
  run: |
    node -e "
    import('./tests/performance/ci-cd-monitor.js').then(({ CICDPerformanceMonitor }) => {
      const monitor = new CICDPerformanceMonitor();
      monitor.initialize().then(() => {
        // Monitor will automatically finalize on process exit
        console.log('Performance monitoring initialized');
      });
    });
    "
  continue-on-error: true

- name: Upload Performance Report
  uses: actions/upload-artifact@v3
  if: always()
  with:
    name: performance-report
    path: |
      .kgen/ci-performance.json
      .kgen/ci-performance-report.md
`;
  }
}

export default CICDPerformanceMonitor;