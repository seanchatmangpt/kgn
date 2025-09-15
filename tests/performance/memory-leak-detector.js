/**
 * KGEN Memory Leak Detector
 *
 * Comprehensive memory leak detection and monitoring system
 * for KGEN test execution and CI/CD pipelines.
 */

import { performance } from 'perf_hooks';
import fs from 'fs-extra';
import path from 'path';
import os from 'os';

export class MemoryLeakDetector {
  constructor() {
    this.snapshots = [];
    this.monitoringActive = false;
    this.monitoringInterval = null;
    this.samplingIntervalMs = 1000; // 1 second
    this.leakThreshold = 5 * 1024 * 1024; // 5MB growth threshold
    this.maxSnapshots = 1000; // Prevent unlimited memory usage
    this.baseline = null;
    this.alerts = [];
  }

  /**
   * Start memory monitoring
   */
  startMonitoring(options = {}) {
    if (this.monitoringActive) {
      console.warn('Memory monitoring already active');
      return;
    }

    this.samplingIntervalMs = options.interval || this.samplingIntervalMs;
    this.leakThreshold = options.threshold || this.leakThreshold;

    console.log(`🧠 Starting memory leak detection (${this.samplingIntervalMs}ms interval)`);

    // Take baseline measurement
    this.baseline = this.captureMemorySnapshot();
    this.snapshots = [this.baseline];

    this.monitoringActive = true;
    this.monitoringInterval = setInterval(() => {
      this.captureAndAnalyze();
    }, this.samplingIntervalMs);

    // Force garbage collection if available (for more accurate measurements)
    if (global.gc) {
      global.gc();
    }
  }

  /**
   * Stop memory monitoring
   */
  stopMonitoring() {
    if (!this.monitoringActive) {
      console.warn('Memory monitoring not active');
      return null;
    }

    console.log('🛑 Stopping memory leak detection');

    this.monitoringActive = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    // Final analysis
    const finalAnalysis = this.performFinalAnalysis();

    return {
      snapshots: this.snapshots.length,
      duration: this.getTotalMonitoringDuration(),
      analysis: finalAnalysis,
      alerts: this.alerts
    };
  }

  /**
   * Capture memory snapshot
   */
  captureMemorySnapshot() {
    const memUsage = process.memoryUsage();
    const timestamp = Date.now();

    return {
      timestamp,
      rss: memUsage.rss,
      heapTotal: memUsage.heapTotal,
      heapUsed: memUsage.heapUsed,
      external: memUsage.external,
      arrayBuffers: memUsage.arrayBuffers || 0,
      // Additional system info
      freeMem: os.freemem(),
      totalMem: os.totalmem(),
      loadAvg: os.loadavg()[0]
    };
  }

  /**
   * Capture snapshot and perform real-time analysis
   */
  captureAndAnalyze() {
    const snapshot = this.captureMemorySnapshot();
    this.snapshots.push(snapshot);

    // Limit snapshot history to prevent detector from consuming too much memory
    if (this.snapshots.length > this.maxSnapshots) {
      this.snapshots.splice(0, this.snapshots.length - this.maxSnapshots);
    }

    // Perform real-time leak detection
    if (this.snapshots.length >= 10) { // Need at least 10 samples
      const leakAnalysis = this.detectLeaks();

      if (leakAnalysis.suspected) {
        this.alerts.push({
          timestamp: snapshot.timestamp,
          type: 'memory_leak_suspected',
          severity: leakAnalysis.severity,
          details: leakAnalysis
        });

        console.warn(`⚠️  Potential memory leak detected: ${leakAnalysis.description}`);
      }
    }
  }

  /**
   * Detect memory leaks from recent snapshots
   */
  detectLeaks() {
    const recentSnapshots = this.snapshots.slice(-20); // Last 20 snapshots
    if (recentSnapshots.length < 10) {
      return { suspected: false, reason: 'insufficient_data' };
    }

    const analysis = {
      suspected: false,
      severity: 'low',
      patterns: [],
      metrics: {}
    };

    // Analyze heap growth
    const heapGrowth = this.analyzeHeapGrowth(recentSnapshots);
    analysis.metrics.heapGrowth = heapGrowth;

    // Analyze RSS growth
    const rssGrowth = this.analyzeRSSGrowth(recentSnapshots);
    analysis.metrics.rssGrowth = rssGrowth;

    // Analyze external memory growth
    const externalGrowth = this.analyzeExternalGrowth(recentSnapshots);
    analysis.metrics.externalGrowth = externalGrowth;

    // Determine if leak is suspected
    if (heapGrowth.consistent && heapGrowth.rate > 100 * 1024) { // 100KB/sample
      analysis.suspected = true;
      analysis.patterns.push('consistent_heap_growth');
      analysis.severity = heapGrowth.rate > 1024 * 1024 ? 'high' : 'medium'; // 1MB threshold
    }

    if (rssGrowth.consistent && rssGrowth.rate > 500 * 1024) { // 500KB/sample
      analysis.suspected = true;
      analysis.patterns.push('consistent_rss_growth');
      analysis.severity = 'high';
    }

    if (externalGrowth.consistent && externalGrowth.rate > 50 * 1024) { // 50KB/sample
      analysis.suspected = true;
      analysis.patterns.push('external_memory_growth');
    }

    // Generate description
    analysis.description = this.generateLeakDescription(analysis);

    return analysis;
  }

  /**
   * Analyze heap memory growth patterns
   */
  analyzeHeapGrowth(snapshots) {
    const heapValues = snapshots.map(s => s.heapUsed);
    const growthRates = [];

    for (let i = 1; i < heapValues.length; i++) {
      growthRates.push(heapValues[i] - heapValues[i - 1]);
    }

    const positiveGrowth = growthRates.filter(rate => rate > 0);
    const avgGrowthRate = growthRates.reduce((sum, rate) => sum + rate, 0) / growthRates.length;

    return {
      consistent: positiveGrowth.length > growthRates.length * 0.7, // 70% positive growth
      rate: avgGrowthRate,
      totalGrowth: heapValues[heapValues.length - 1] - heapValues[0],
      trendStrength: this.calculateTrendStrength(heapValues)
    };
  }

  /**
   * Analyze RSS memory growth patterns
   */
  analyzeRSSGrowth(snapshots) {
    const rssValues = snapshots.map(s => s.rss);
    const growthRates = [];

    for (let i = 1; i < rssValues.length; i++) {
      growthRates.push(rssValues[i] - rssValues[i - 1]);
    }

    const positiveGrowth = growthRates.filter(rate => rate > 0);
    const avgGrowthRate = growthRates.reduce((sum, rate) => sum + rate, 0) / growthRates.length;

    return {
      consistent: positiveGrowth.length > growthRates.length * 0.8, // 80% positive growth for RSS
      rate: avgGrowthRate,
      totalGrowth: rssValues[rssValues.length - 1] - rssValues[0],
      trendStrength: this.calculateTrendStrength(rssValues)
    };
  }

  /**
   * Analyze external memory growth patterns
   */
  analyzeExternalGrowth(snapshots) {
    const externalValues = snapshots.map(s => s.external);
    const growthRates = [];

    for (let i = 1; i < externalValues.length; i++) {
      growthRates.push(externalValues[i] - externalValues[i - 1]);
    }

    const positiveGrowth = growthRates.filter(rate => rate > 0);
    const avgGrowthRate = growthRates.reduce((sum, rate) => sum + rate, 0) / growthRates.length;

    return {
      consistent: positiveGrowth.length > growthRates.length * 0.6, // 60% positive growth
      rate: avgGrowthRate,
      totalGrowth: externalValues[externalValues.length - 1] - externalValues[0],
      trendStrength: this.calculateTrendStrength(externalValues)
    };
  }

  /**
   * Calculate trend strength using linear regression
   */
  calculateTrendStrength(values) {
    const n = values.length;
    const x = Array.from({ length: n }, (_, i) => i);
    const y = values;

    const sumX = x.reduce((sum, val) => sum + val, 0);
    const sumY = y.reduce((sum, val) => sum + val, 0);
    const sumXY = x.reduce((sum, val, i) => sum + val * y[i], 0);
    const sumXX = x.reduce((sum, val) => sum + val * val, 0);
    const sumYY = y.reduce((sum, val) => sum + val * val, 0);

    const correlation = (n * sumXY - sumX * sumY) /
      Math.sqrt((n * sumXX - sumX * sumX) * (n * sumYY - sumY * sumY));

    return Math.abs(correlation) || 0; // Return absolute correlation (trend strength)
  }

  /**
   * Generate human-readable leak description
   */
  generateLeakDescription(analysis) {
    const patterns = analysis.patterns;
    const severity = analysis.severity;

    if (!analysis.suspected) {
      return 'No memory leak detected';
    }

    let description = `${severity.toUpperCase()} severity memory leak detected: `;

    if (patterns.includes('consistent_heap_growth')) {
      const rate = analysis.metrics.heapGrowth.rate;
      description += `Heap growing at ${this.formatBytes(rate)}/sample. `;
    }

    if (patterns.includes('consistent_rss_growth')) {
      const rate = analysis.metrics.rssGrowth.rate;
      description += `RSS growing at ${this.formatBytes(rate)}/sample. `;
    }

    if (patterns.includes('external_memory_growth')) {
      description += 'External memory growth detected. ';
    }

    return description.trim();
  }

  /**
   * Perform final analysis after monitoring stops
   */
  performFinalAnalysis() {
    if (this.snapshots.length < 2) {
      return { error: 'Insufficient data for analysis' };
    }

    const first = this.snapshots[0];
    const last = this.snapshots[this.snapshots.length - 1];
    const duration = last.timestamp - first.timestamp;

    const analysis = {
      duration,
      snapshots: this.snapshots.length,
      memoryDelta: {
        rss: last.rss - first.rss,
        heapTotal: last.heapTotal - first.heapTotal,
        heapUsed: last.heapUsed - first.heapUsed,
        external: last.external - first.external
      },
      growthRates: {
        rss: (last.rss - first.rss) / (duration / 1000), // bytes per second
        heapUsed: (last.heapUsed - first.heapUsed) / (duration / 1000),
        external: (last.external - first.external) / (duration / 1000)
      },
      peaks: this.findMemoryPeaks(),
      leakAssessment: this.assessOverallLeakRisk()
    };

    return analysis;
  }

  /**
   * Find memory usage peaks
   */
  findMemoryPeaks() {
    const peaks = {
      rss: { value: 0, timestamp: 0 },
      heapUsed: { value: 0, timestamp: 0 },
      external: { value: 0, timestamp: 0 }
    };

    for (const snapshot of this.snapshots) {
      if (snapshot.rss > peaks.rss.value) {
        peaks.rss = { value: snapshot.rss, timestamp: snapshot.timestamp };
      }
      if (snapshot.heapUsed > peaks.heapUsed.value) {
        peaks.heapUsed = { value: snapshot.heapUsed, timestamp: snapshot.timestamp };
      }
      if (snapshot.external > peaks.external.value) {
        peaks.external = { value: snapshot.external, timestamp: snapshot.timestamp };
      }
    }

    return peaks;
  }

  /**
   * Assess overall leak risk
   */
  assessOverallLeakRisk() {
    if (this.alerts.length === 0) {
      return { risk: 'low', reason: 'No memory leak alerts during monitoring' };
    }

    const highSeverityAlerts = this.alerts.filter(alert => alert.severity === 'high');
    const mediumSeverityAlerts = this.alerts.filter(alert => alert.severity === 'medium');

    if (highSeverityAlerts.length > 0) {
      return {
        risk: 'high',
        reason: `${highSeverityAlerts.length} high-severity leak alerts`,
        recommendation: 'Immediate investigation required'
      };
    }

    if (mediumSeverityAlerts.length >= 3) {
      return {
        risk: 'medium',
        reason: `${mediumSeverityAlerts.length} medium-severity leak alerts`,
        recommendation: 'Monitor closely and investigate if pattern continues'
      };
    }

    return {
      risk: 'low',
      reason: 'Some alerts but not consistent pattern',
      recommendation: 'Continue monitoring'
    };
  }

  /**
   * Get total monitoring duration
   */
  getTotalMonitoringDuration() {
    if (this.snapshots.length < 2) return 0;
    return this.snapshots[this.snapshots.length - 1].timestamp - this.snapshots[0].timestamp;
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
   * Export memory data for external analysis
   */
  exportMemoryData(filePath) {
    const data = {
      metadata: {
        samplingInterval: this.samplingIntervalMs,
        leakThreshold: this.leakThreshold,
        totalSnapshots: this.snapshots.length,
        monitoringDuration: this.getTotalMonitoringDuration(),
        exported: Date.now()
      },
      snapshots: this.snapshots,
      alerts: this.alerts,
      analysis: this.performFinalAnalysis()
    };

    return fs.writeJson(filePath, data, { spaces: 2 });
  }

  /**
   * Generate memory usage report
   */
  generateMemoryReport() {
    const analysis = this.performFinalAnalysis();

    let report = '# Memory Leak Detection Report\\n\\n';

    if (analysis.error) {
      report += `**Error:** ${analysis.error}\\n`;
      return report;
    }

    report += `**Monitoring Duration:** ${Math.round(analysis.duration / 1000)}s\\n`;
    report += `**Snapshots Collected:** ${analysis.snapshots}\\n`;
    report += `**Sampling Interval:** ${this.samplingIntervalMs}ms\\n\\n`;

    // Memory deltas
    report += '## Memory Usage Changes\\n\\n';
    report += `- **RSS Delta:** ${this.formatBytes(analysis.memoryDelta.rss)}\\n`;
    report += `- **Heap Used Delta:** ${this.formatBytes(analysis.memoryDelta.heapUsed)}\\n`;
    report += `- **External Delta:** ${this.formatBytes(analysis.memoryDelta.external)}\\n\\n`;

    // Growth rates
    report += '## Growth Rates\\n\\n';
    report += `- **RSS:** ${this.formatBytes(analysis.growthRates.rss)}/sec\\n`;
    report += `- **Heap Used:** ${this.formatBytes(analysis.growthRates.heapUsed)}/sec\\n`;
    report += `- **External:** ${this.formatBytes(analysis.growthRates.external)}/sec\\n\\n`;

    // Leak assessment
    report += '## Leak Risk Assessment\\n\\n';
    report += `**Risk Level:** ${analysis.leakAssessment.risk.toUpperCase()}\\n`;
    report += `**Reason:** ${analysis.leakAssessment.reason}\\n`;
    if (analysis.leakAssessment.recommendation) {
      report += `**Recommendation:** ${analysis.leakAssessment.recommendation}\\n`;
    }
    report += '\\n';

    // Alerts summary
    if (this.alerts.length > 0) {
      report += '## Alerts Summary\\n\\n';
      const alertCounts = {
        high: this.alerts.filter(a => a.severity === 'high').length,
        medium: this.alerts.filter(a => a.severity === 'medium').length,
        low: this.alerts.filter(a => a.severity === 'low').length
      };

      report += `- High Severity: ${alertCounts.high}\\n`;
      report += `- Medium Severity: ${alertCounts.medium}\\n`;
      report += `- Low Severity: ${alertCounts.low}\\n\\n`;
    }

    return report;
  }

  /**
   * Create memory monitoring middleware for tests
   */
  static createTestMonitor() {
    const detector = new MemoryLeakDetector();

    return {
      beforeAll: () => {
        detector.startMonitoring({ interval: 500, threshold: 1024 * 1024 }); // 1MB threshold
      },

      afterAll: () => {
        const results = detector.stopMonitoring();

        if (results && results.analysis.leakAssessment.risk !== 'low') {
          console.warn('⚠️  Memory leak risk detected in test suite');
          console.warn(detector.generateMemoryReport());
        }

        return results;
      },

      detector
    };
  }
}

export default MemoryLeakDetector;