#!/usr/bin/env node
/**
 * KGEN Test Performance Monitoring System
 *
 * Real-time performance monitoring for test execution with
 * alerting, trend analysis, and bottleneck detection
 *
 * Usage:
 *   node scripts/test-performance-monitor.js [--watch] [--alert-threshold=300]
 */

import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const execAsync = promisify(exec);
const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, '..');

class TestPerformanceMonitor {
  constructor(options = {}) {
    this.watchMode = options.watch || false;
    this.alertThreshold = options.alertThreshold || 300; // 5 minutes default
    this.verbose = options.verbose !== false;
    this.outputDir = join(projectRoot, 'test-results', 'performance');

    this.metrics = {
      testRuns: [],
      alerts: [],
      trends: {},
      bottlenecks: []
    };

    this.thresholds = {
      unit_tests: { warning: 180, critical: 300 }, // 3-5 minutes
      bdd_tests: { warning: 300, critical: 600 },  // 5-10 minutes
      integration_tests: { warning: 600, critical: 1200 }, // 10-20 minutes
      build: { warning: 120, critical: 300 }       // 2-5 minutes
    };

    this.setupOutputDirectory();
  }

  setupOutputDirectory() {
    if (!existsSync(this.outputDir)) {
      mkdirSync(this.outputDir, { recursive: true });
    }
  }

  log(message, level = 'info') {
    if (!this.verbose) return;

    const timestamp = new Date().toISOString();
    const prefix = level === 'error' ? '❌' :
                   level === 'warn' ? '⚠️' :
                   level === 'success' ? '✅' : '📊';

    console.log(`${prefix} [${timestamp}] ${message}`);
  }

  async getSystemMetrics() {
    try {
      const [cpuInfo, memInfo, diskInfo] = await Promise.all([
        this.getCPUUsage(),
        this.getMemoryUsage(),
        this.getDiskUsage()
      ]);

      return {
        timestamp: new Date().toISOString(),
        cpu: cpuInfo,
        memory: memInfo,
        disk: diskInfo
      };
    } catch (error) {
      this.log(`Failed to get system metrics: ${error.message}`, 'error');
      return null;
    }
  }

  async getCPUUsage() {
    try {
      // Get CPU usage using top command
      const { stdout } = await execAsync("top -l 1 -n 0 | grep 'CPU usage' || top -bn1 | grep 'Cpu(s)'");
      return { raw: stdout.trim(), parsed: this.parseCPUUsage(stdout) };
    } catch (error) {
      return { raw: 'unavailable', parsed: 0 };
    }
  }

  parseCPUUsage(output) {
    // Parse CPU usage from various top command formats
    const patterns = [
      /CPU usage: ([\d.]+)%/,        // macOS
      /Cpu\(s\):\s*([\d.]+)%\s*us/   // Linux
    ];

    for (const pattern of patterns) {
      const match = output.match(pattern);
      if (match) {
        return parseFloat(match[1]);
      }
    }

    return 0;
  }

  async getMemoryUsage() {
    try {
      const { stdout } = await execAsync('free -m 2>/dev/null || vm_stat');
      return {
        raw: stdout.trim(),
        parsed: this.parseMemoryUsage(stdout)
      };
    } catch (error) {
      return { raw: 'unavailable', parsed: { used: 0, total: 0, percentage: 0 } };
    }
  }

  parseMemoryUsage(output) {
    // Parse memory usage from free or vm_stat
    if (output.includes('Mem:')) {
      // Linux format
      const lines = output.split('\n');
      const memLine = lines.find(line => line.startsWith('Mem:'));
      if (memLine) {
        const values = memLine.split(/\s+/);
        const total = parseInt(values[1]);
        const used = parseInt(values[2]);
        return {
          used: used,
          total: total,
          percentage: ((used / total) * 100).toFixed(1)
        };
      }
    } else {
      // macOS format - simplified
      return { used: 0, total: 0, percentage: 'unknown' };
    }

    return { used: 0, total: 0, percentage: 0 };
  }

  async getDiskUsage() {
    try {
      const { stdout } = await execAsync('df -h .');
      const lines = stdout.trim().split('\n');
      const dataLine = lines[1] || '';

      return {
        raw: stdout.trim(),
        parsed: dataLine.split(/\s+/)
      };
    } catch (error) {
      return { raw: 'unavailable', parsed: [] };
    }
  }

  async monitorTestExecution(testType, command) {
    this.log(`🚀 Starting performance monitoring for: ${testType}`);

    const startTime = Date.now();
    const startMetrics = await this.getSystemMetrics();

    return new Promise((resolve, reject) => {
      const testProcess = spawn('bash', ['-c', command], {
        cwd: projectRoot,
        stdio: ['pipe', 'pipe', 'pipe']
      });

      let stdout = '';
      let stderr = '';

      // Monitor process output
      testProcess.stdout.on('data', (data) => {
        stdout += data.toString();
        process.stdout.write(data); // Real-time output
      });

      testProcess.stderr.on('data', (data) => {
        stderr += data.toString();
        process.stderr.write(data); // Real-time errors
      });

      // Set up performance monitoring interval
      const monitoringInterval = setInterval(async () => {
        const currentMetrics = await this.getSystemMetrics();
        this.logRealTimeMetrics(testType, startTime, currentMetrics);
      }, 5000); // Every 5 seconds

      testProcess.on('close', async (code) => {
        clearInterval(monitoringInterval);

        const endTime = Date.now();
        const duration = Math.round((endTime - startTime) / 1000);
        const endMetrics = await this.getSystemMetrics();

        const testRun = {
          testType,
          command,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          duration,
          exitCode: code,
          metrics: {
            start: startMetrics,
            end: endMetrics
          },
          output: {
            stdout: stdout.slice(-1000), // Last 1000 chars
            stderr: stderr.slice(-1000)
          }
        };

        this.recordTestRun(testRun);
        this.analyzePerformance(testRun);

        if (code === 0) {
          this.log(`✅ ${testType} completed in ${duration}s`, 'success');
          resolve(testRun);
        } else {
          this.log(`❌ ${testType} failed after ${duration}s (exit code: ${code})`, 'error');
          reject(new Error(`Test failed with exit code ${code}`));
        }
      });

      testProcess.on('error', (error) => {
        clearInterval(monitoringInterval);
        this.log(`❌ Process error: ${error.message}`, 'error');
        reject(error);
      });
    });
  }

  logRealTimeMetrics(testType, startTime, metrics) {
    const elapsed = Math.round((Date.now() - startTime) / 1000);

    if (metrics && metrics.cpu) {
      this.log(`📊 ${testType} - ${elapsed}s elapsed, CPU: ${metrics.cpu.parsed}%, Memory: ${metrics.memory.parsed.percentage}%`);
    }

    // Check for performance alerts
    if (elapsed > this.alertThreshold) {
      this.createAlert(testType, 'long_running', `Test running for ${elapsed}s (>${this.alertThreshold}s threshold)`);
    }
  }

  recordTestRun(testRun) {
    this.metrics.testRuns.push(testRun);

    // Keep only last 100 test runs
    if (this.metrics.testRuns.length > 100) {
      this.metrics.testRuns = this.metrics.testRuns.slice(-100);
    }

    this.saveMetrics();
  }

  analyzePerformance(testRun) {
    const { testType, duration } = testRun;
    const thresholds = this.thresholds[testType] || this.thresholds.unit_tests;

    // Performance analysis
    if (duration > thresholds.critical) {
      this.createAlert(testType, 'critical_performance',
        `${testType} took ${duration}s (critical threshold: ${thresholds.critical}s)`);
    } else if (duration > thresholds.warning) {
      this.createAlert(testType, 'warning_performance',
        `${testType} took ${duration}s (warning threshold: ${thresholds.warning}s)`);
    }

    // Update trends
    if (!this.metrics.trends[testType]) {
      this.metrics.trends[testType] = [];
    }

    this.metrics.trends[testType].push({
      timestamp: testRun.endTime,
      duration: duration,
      success: testRun.exitCode === 0
    });

    // Keep only last 50 trend points
    if (this.metrics.trends[testType].length > 50) {
      this.metrics.trends[testType] = this.metrics.trends[testType].slice(-50);
    }

    // Detect bottlenecks
    this.detectBottlenecks(testType);
  }

  detectBottlenecks(testType) {
    const trends = this.metrics.trends[testType];
    if (trends.length < 5) return; // Need at least 5 data points

    const recent = trends.slice(-5);
    const avgDuration = recent.reduce((sum, t) => sum + t.duration, 0) / recent.length;
    const baseline = this.calculateBaseline(testType);

    if (avgDuration > baseline * 1.5) { // 50% slower than baseline
      const bottleneck = {
        testType,
        detected: new Date().toISOString(),
        avgDuration,
        baseline,
        degradation: `${((avgDuration / baseline - 1) * 100).toFixed(1)}%`,
        description: `${testType} performance degraded by ${((avgDuration / baseline - 1) * 100).toFixed(1)}%`
      };

      this.metrics.bottlenecks.push(bottleneck);
      this.createAlert(testType, 'bottleneck', bottleneck.description);

      // Keep only last 20 bottlenecks
      if (this.metrics.bottlenecks.length > 20) {
        this.metrics.bottlenecks = this.metrics.bottlenecks.slice(-20);
      }
    }
  }

  calculateBaseline(testType) {
    const trends = this.metrics.trends[testType];
    if (trends.length < 10) return this.thresholds[testType]?.warning || 180;

    // Use median of successful runs from first half as baseline
    const firstHalf = trends.slice(0, Math.floor(trends.length / 2));
    const successfulRuns = firstHalf.filter(t => t.success);

    if (successfulRuns.length === 0) return this.thresholds[testType]?.warning || 180;

    const durations = successfulRuns.map(t => t.duration).sort((a, b) => a - b);
    const median = durations[Math.floor(durations.length / 2)];

    return median;
  }

  createAlert(testType, alertType, message) {
    const alert = {
      testType,
      type: alertType,
      message,
      timestamp: new Date().toISOString(),
      severity: this.getAlertSeverity(alertType)
    };

    this.metrics.alerts.push(alert);

    // Keep only last 50 alerts
    if (this.metrics.alerts.length > 50) {
      this.metrics.alerts = this.metrics.alerts.slice(-50);
    }

    const emoji = alert.severity === 'critical' ? '🚨' :
                  alert.severity === 'warning' ? '⚠️' : 'ℹ️';

    this.log(`${emoji} ALERT: ${message}`, alert.severity === 'critical' ? 'error' : 'warn');

    this.saveMetrics();
  }

  getAlertSeverity(alertType) {
    const severityMap = {
      'critical_performance': 'critical',
      'warning_performance': 'warning',
      'bottleneck': 'critical',
      'long_running': 'warning'
    };

    return severityMap[alertType] || 'info';
  }

  saveMetrics() {
    const metricsFile = join(this.outputDir, 'performance-metrics.json');

    try {
      writeFileSync(metricsFile, JSON.stringify(this.metrics, null, 2));
    } catch (error) {
      this.log(`Failed to save metrics: ${error.message}`, 'error');
    }
  }

  loadMetrics() {
    const metricsFile = join(this.outputDir, 'performance-metrics.json');

    if (existsSync(metricsFile)) {
      try {
        const data = readFileSync(metricsFile, 'utf8');
        this.metrics = JSON.parse(data);
        this.log(`Loaded ${this.metrics.testRuns.length} previous test runs`);
      } catch (error) {
        this.log(`Failed to load metrics: ${error.message}`, 'error');
      }
    }
  }

  generatePerformanceReport() {
    const report = {
      generated: new Date().toISOString(),
      summary: {
        total_test_runs: this.metrics.testRuns.length,
        active_alerts: this.metrics.alerts.filter(a => {
          const alertAge = Date.now() - new Date(a.timestamp).getTime();
          return alertAge < 24 * 60 * 60 * 1000; // Last 24 hours
        }).length,
        detected_bottlenecks: this.metrics.bottlenecks.length,
        test_types: Object.keys(this.metrics.trends)
      },
      trends: this.metrics.trends,
      recent_alerts: this.metrics.alerts.slice(-10),
      bottlenecks: this.metrics.bottlenecks.slice(-5),
      recommendations: this.generateRecommendations()
    };

    const reportFile = join(this.outputDir, 'performance-report.json');
    writeFileSync(reportFile, JSON.stringify(report, null, 2));

    this.log(`📋 Performance report generated: ${reportFile}`);
    return report;
  }

  generateRecommendations() {
    const recommendations = [];

    // Check for consistent slow performance
    for (const [testType, trends] of Object.entries(this.metrics.trends)) {
      if (trends.length >= 5) {
        const recent = trends.slice(-5);
        const avgDuration = recent.reduce((sum, t) => sum + t.duration, 0) / recent.length;
        const threshold = this.thresholds[testType]?.warning || 180;

        if (avgDuration > threshold) {
          recommendations.push({
            type: 'performance',
            testType,
            priority: avgDuration > threshold * 2 ? 'high' : 'medium',
            description: `${testType} consistently exceeds warning threshold (${avgDuration.toFixed(1)}s avg vs ${threshold}s threshold)`,
            suggestions: [
              'Consider parallel test execution',
              'Review test data setup overhead',
              'Check for resource contention',
              'Optimize test isolation'
            ]
          });
        }
      }
    }

    // Check for flaky tests
    for (const [testType, trends] of Object.entries(this.metrics.trends)) {
      if (trends.length >= 10) {
        const recent = trends.slice(-10);
        const failureRate = recent.filter(t => !t.success).length / recent.length;

        if (failureRate > 0.2) { // >20% failure rate
          recommendations.push({
            type: 'reliability',
            testType,
            priority: 'high',
            description: `${testType} has high failure rate (${(failureRate * 100).toFixed(1)}%)`,
            suggestions: [
              'Implement retry mechanisms',
              'Review test isolation',
              'Check for race conditions',
              'Improve test cleanup'
            ]
          });
        }
      }
    }

    return recommendations;
  }

  async runMonitoring() {
    this.log('🚀 Starting KGEN test performance monitoring...');
    this.loadMetrics();

    if (this.watchMode) {
      this.log('👀 Watch mode enabled - monitoring file changes...');
      // Implement file watching logic here
      // For now, just generate a report
      return this.generatePerformanceReport();
    } else {
      // Single run monitoring
      return this.generatePerformanceReport();
    }
  }
}

// CLI handling
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);

  const options = {
    watch: args.includes('--watch'),
    verbose: !args.includes('--quiet'),
    alertThreshold: parseInt(args.find(arg => arg.startsWith('--alert-threshold='))?.split('=')[1] || '300')
  };

  const monitor = new TestPerformanceMonitor(options);

  monitor.runMonitoring()
    .then(report => {
      console.log('\n📊 Performance monitoring completed!');
      console.log(`Generated report with ${report.summary.total_test_runs} test runs`);
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 Monitoring failed:', error.message);
      process.exit(1);
    });
}

export { TestPerformanceMonitor };