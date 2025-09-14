# KGEN Integrated Workflows API Reference

Complete reference for KGEN's integrated workflows that combine multiple port systems for complex operations like ByteStar compliance, attestation workflows, and signed archives.

## Table of Contents

- [Overview](#overview)
- [ByteStar Compliance Workflow](#bytestar-compliance-workflow)
- [Signed Attestation Workflow](#signed-attestation-workflow)
- [Signed Archive Workflow](#signed-archive-workflow)
- [Custom Workflow Creation](#custom-workflow-creation)
- [Workflow Monitoring](#workflow-monitoring)

## Overview

KGEN's integrated workflows combine the SignPort, GitPort, and PackPort systems to create comprehensive, auditable, and compliant operations. These workflows ensure deterministic behavior while maintaining full audit trails.

### Available Workflows

| Workflow | Purpose | Components Used |
|----------|---------|-----------------|
| **ByteStar Compliance** | Complete compliance bundle with audit trail | All ports + attestation |
| **Signed Attestation** | Cryptographically signed attestations with Git storage | SignPort + GitPort |
| **Signed Archive** | Signed archives with receipt storage | SignPort + PackPort + GitPort |

## ByteStar Compliance Workflow

Creates a complete ByteStar-compliant bundle with deterministic archive, cryptographic signature, and full audit trail.

### Usage

```javascript
import { createIntegratedPorts } from '@kgen/core';

const ports = await createIntegratedPorts({
  enableSigning: true,
  enableGit: true,
  enablePacking: true
});

const bundle = await ports.createByteStarCompliantBundle(
  './source-directory',
  privateKey,
  {
    signatureScheme: 'ed25519',
    compression: 'gzip',
    commitMessage: 'ByteStar attestation for release v1.0'
  }
);
```

### Output Structure

```javascript
{
  archive: {
    buffer: Buffer,
    hash: 'sha256:abc123...',
    size: 1048576,
    originalSize: 2097152,
    compressionRatio: 0.5,
    format: 'tar.gz'
  },
  signature: {
    signature: 'ed25519:def456...',
    contentHash: 'sha256:abc123...',
    attestation: {
      signer: 'user@example.com',
      timestamp: 1704067200000,
      scheme: 'ed25519',
      metadata: { /* additional metadata */ }
    }
  },
  attestation: {
    commit: 'git-commit-hash',
    filename: 'bytestar-attestation-1704067200.json',
    reference: 'refs/notes/kgen-receipts'
  },
  auditTrail: {
    format: 'json',
    entries: [/* audit trail entries */],
    exportedAt: '2024-01-01T00:00:00Z'
  },
  compliance: {
    bytestar: true,
    version: '1.0.0',
    deterministic: true,
    signed: true,
    auditable: true
  },
  workflow: 'bytestar-compliance',
  timestamp: 1704067200000
}
```

### Verification

```javascript
// Verify ByteStar compliance bundle
async function verifyByteStarBundle(bundle, publicKey) {
  // Verify archive integrity
  const archiveValid = await ports.pack.validateArchive(bundle.archive.buffer);

  // Verify signature
  const signatureValid = await ports.sign.verify(
    bundle.archive.buffer,
    bundle.signature.signature,
    publicKey
  );

  // Verify audit trail
  const auditValid = await ports.git.verifyIntegrity();

  return {
    archiveValid: archiveValid.valid,
    signatureValid,
    auditValid: auditValid.valid,
    compliant: archiveValid.valid && signatureValid && auditValid.valid
  };
}
```

## Signed Attestation Workflow

Creates cryptographically signed attestations with Git audit trail storage.

### Usage

```javascript
const attestation = await ports.createSignedAttestation(
  documentContent,
  privateKey,
  {
    commitMessage: 'Code signing attestation',
    filename: 'code-attestation.json',
    signatureScheme: 'ed25519'
  }
);
```

### Output Structure

```javascript
{
  signature: {
    signature: 'ed25519:signature-data',
    contentHash: 'sha256:content-hash',
    attestation: {
      signer: 'developer@company.com',
      timestamp: 1704067200000,
      scheme: 'ed25519',
      contentHash: 'sha256:content-hash',
      metadata: {
        purpose: 'code-signing',
        version: '1.0.0'
      }
    }
  },
  attestation: {
    commit: 'git-commit-hash',
    filename: 'code-attestation.json',
    message: 'Code signing attestation'
  },
  workflow: 'sign-and-attest',
  timestamp: 1704067200000
}
```

### Attestation Verification

```javascript
async function verifyAttestation(attestationData, publicKey) {
  // Retrieve from Git
  const storedAttestation = await ports.git.getReceipt(attestationData.receiptId);

  // Verify signature
  const isValid = await ports.sign.verify(
    storedAttestation.originalContent,
    attestationData.signature.signature,
    publicKey
  );

  return {
    valid: isValid,
    attestation: storedAttestation,
    verifiedAt: new Date().toISOString()
  };
}
```

## Signed Archive Workflow

Creates and signs archives with integrated receipt storage.

### Usage

```javascript
const signedArchive = await ports.createSignedArchive(
  './release-v1.0',
  privateKey,
  {
    compression: 'gzip',
    signatureScheme: 'ed25519',
    packOptions: {
      excludePatterns: ['*.log', 'node_modules']
    }
  }
);
```

### Output Structure

```javascript
{
  archive: {
    buffer: Buffer,
    hash: 'sha256:archive-hash',
    size: 1048576,
    originalSize: 2097152,
    compressionRatio: 0.5,
    entries: 42,
    format: 'tar.gz'
  },
  signature: {
    signature: 'ed25519:signature-data',
    contentHash: 'sha256:archive-hash',
    scheme: 'ed25519',
    metadata: {
      archiveHash: 'sha256:archive-hash',
      originalSize: 2097152
    }
  },
  receipt: {
    id: 'receipt-12345',
    type: 'signed_archive_created',
    operation: 'create_signed_archive',
    hash: 'sha256:archive-hash',
    details: {
      sourcePath: './release-v1.0',
      archiveSize: 1048576,
      signature: 'ed25519:signature-data'
    }
  },
  workflow: 'pack-and-sign',
  timestamp: 1704067200000
}
```

## Custom Workflow Creation

Create custom workflows that combine port operations for specific use cases.

### Workflow Builder

```javascript
class CustomWorkflowBuilder {
  constructor(ports) {
    this.ports = ports;
    this.steps = [];
  }

  addStep(name, operation) {
    this.steps.push({ name, operation });
    return this;
  }

  async execute(context = {}) {
    const results = {};

    for (const step of this.steps) {
      try {
        console.log(`Executing step: ${step.name}`);
        results[step.name] = await step.operation(context, results);
      } catch (error) {
        throw new Error(`Step '${step.name}' failed: ${error.message}`);
      }
    }

    return results;
  }
}

// Example: Code release workflow
const releaseWorkflow = new CustomWorkflowBuilder(ports)
  .addStep('createArchive', async (context) => {
    return await ports.pack.createArchive(
      context.sourcePath,
      null,
      { compression: 'gzip', enableDeterministic: true }
    );
  })
  .addStep('signArchive', async (context, results) => {
    return await ports.sign.sign(
      results.createArchive.buffer,
      context.privateKey,
      'ed25519'
    );
  })
  .addStep('storeReceipt', async (context, results) => {
    return await ports.git.storeReceipt({
      type: 'release_created',
      operation: 'custom_release_workflow',
      hash: results.createArchive.hash,
      details: {
        version: context.version,
        signature: results.signArchive.signature
      }
    });
  })
  .addStep('generateSBOM', async (context, results) => {
    // Generate Software Bill of Materials
    return await generateSBOM(results.createArchive);
  });

// Execute workflow
const results = await releaseWorkflow.execute({
  sourcePath: './dist',
  privateKey,
  version: '1.0.0'
});
```

### Workflow Templates

```javascript
// Compliance workflow template
export const complianceWorkflow = {
  name: 'compliance-workflow',
  description: 'Multi-standard compliance workflow',
  steps: [
    {
      name: 'scan-vulnerabilities',
      type: 'security',
      operation: async (context) => {
        return await scanForVulnerabilities(context.sourcePath);
      }
    },
    {
      name: 'generate-sbom',
      type: 'compliance',
      operation: async (context) => {
        return await generateSoftwareBillOfMaterials(context.sourcePath);
      }
    },
    {
      name: 'create-signed-package',
      type: 'packaging',
      operation: async (context, results) => {
        const archive = await ports.pack.createArchive(context.sourcePath);
        const signature = await ports.sign.sign(archive.buffer, context.key);
        return { archive, signature };
      }
    },
    {
      name: 'store-compliance-data',
      type: 'audit',
      operation: async (context, results) => {
        const complianceData = {
          vulnerabilities: results['scan-vulnerabilities'],
          sbom: results['generate-sbom'],
          package: results['create-signed-package']
        };

        return await ports.git.storeReceipt({
          type: 'compliance_report',
          operation: 'compliance_workflow',
          hash: results['create-signed-package'].archive.hash,
          details: complianceData
        });
      }
    }
  ]
};
```

### Parallel Workflow Execution

```javascript
// Execute multiple workflows in parallel
class ParallelWorkflowExecutor {
  constructor(ports, maxConcurrency = 4) {
    this.ports = ports;
    this.maxConcurrency = maxConcurrency;
  }

  async executeParallel(workflows) {
    const semaphore = new Semaphore(this.maxConcurrency);

    const promises = workflows.map(async (workflow) => {
      await semaphore.acquire();

      try {
        return await this.executeWorkflow(workflow);
      } finally {
        semaphore.release();
      }
    });

    return await Promise.allSettled(promises);
  }

  async executeWorkflow(workflow) {
    const startTime = Date.now();

    try {
      const results = await workflow.execute();

      return {
        success: true,
        workflow: workflow.name,
        results,
        duration: Date.now() - startTime
      };
    } catch (error) {
      return {
        success: false,
        workflow: workflow.name,
        error: error.message,
        duration: Date.now() - startTime
      };
    }
  }
}

// Simple semaphore implementation
class Semaphore {
  constructor(maxConcurrency) {
    this.maxConcurrency = maxConcurrency;
    this.currentConcurrency = 0;
    this.queue = [];
  }

  async acquire() {
    if (this.currentConcurrency < this.maxConcurrency) {
      this.currentConcurrency++;
      return;
    }

    return new Promise(resolve => {
      this.queue.push(resolve);
    });
  }

  release() {
    this.currentConcurrency--;

    if (this.queue.length > 0) {
      const resolve = this.queue.shift();
      this.currentConcurrency++;
      resolve();
    }
  }
}
```

## Workflow Monitoring

Monitor and analyze workflow performance and reliability.

### Workflow Metrics

```javascript
class WorkflowMonitor {
  constructor() {
    this.metrics = new Map();
    this.events = [];
  }

  recordWorkflowStart(workflowName, context) {
    const id = this.generateId();
    const startTime = Date.now();

    this.metrics.set(id, {
      name: workflowName,
      status: 'running',
      startTime,
      context: this.sanitizeContext(context)
    });

    this.events.push({
      type: 'workflow_started',
      workflowId: id,
      workflowName,
      timestamp: startTime
    });

    return id;
  }

  recordWorkflowComplete(workflowId, results) {
    const metric = this.metrics.get(workflowId);
    if (!metric) return;

    const endTime = Date.now();
    metric.status = 'completed';
    metric.endTime = endTime;
    metric.duration = endTime - metric.startTime;
    metric.results = results;

    this.events.push({
      type: 'workflow_completed',
      workflowId,
      workflowName: metric.name,
      duration: metric.duration,
      timestamp: endTime
    });
  }

  recordWorkflowError(workflowId, error) {
    const metric = this.metrics.get(workflowId);
    if (!metric) return;

    const endTime = Date.now();
    metric.status = 'failed';
    metric.endTime = endTime;
    metric.duration = endTime - metric.startTime;
    metric.error = error.message;

    this.events.push({
      type: 'workflow_failed',
      workflowId,
      workflowName: metric.name,
      error: error.message,
      duration: metric.duration,
      timestamp: endTime
    });
  }

  getWorkflowStats(workflowName) {
    const workflows = Array.from(this.metrics.values())
      .filter(m => m.name === workflowName);

    if (workflows.length === 0) {
      return null;
    }

    const completed = workflows.filter(w => w.status === 'completed');
    const failed = workflows.filter(w => w.status === 'failed');
    const running = workflows.filter(w => w.status === 'running');

    const durations = completed
      .map(w => w.duration)
      .filter(d => d !== undefined);

    return {
      name: workflowName,
      total: workflows.length,
      completed: completed.length,
      failed: failed.length,
      running: running.length,
      successRate: completed.length / (completed.length + failed.length) || 0,
      averageDuration: durations.length > 0
        ? durations.reduce((sum, d) => sum + d, 0) / durations.length
        : 0,
      minDuration: Math.min(...durations) || 0,
      maxDuration: Math.max(...durations) || 0
    };
  }

  generateId() {
    return `workflow-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  sanitizeContext(context) {
    // Remove sensitive data like private keys
    const sanitized = { ...context };
    delete sanitized.privateKey;
    delete sanitized.secrets;
    return sanitized;
  }

  exportMetrics(format = 'json') {
    const data = {
      metrics: Array.from(this.metrics.values()),
      events: this.events,
      exportedAt: new Date().toISOString()
    };

    switch (format) {
      case 'json':
        return JSON.stringify(data, null, 2);
      case 'csv':
        return this.convertToCSV(data.metrics);
      default:
        return data;
    }
  }

  convertToCSV(metrics) {
    const headers = ['name', 'status', 'startTime', 'endTime', 'duration'];
    const rows = metrics.map(m =>
      headers.map(h => m[h] || '').join(',')
    );

    return [headers.join(','), ...rows].join('\n');
  }
}

// Usage
const monitor = new WorkflowMonitor();

// Instrumented workflow execution
async function executeMonitoredWorkflow(workflow, context) {
  const workflowId = monitor.recordWorkflowStart(workflow.name, context);

  try {
    const results = await workflow.execute(context);
    monitor.recordWorkflowComplete(workflowId, results);
    return results;
  } catch (error) {
    monitor.recordWorkflowError(workflowId, error);
    throw error;
  }
}
```

### Performance Analysis

```javascript
// Analyze workflow performance over time
class WorkflowAnalyzer {
  constructor(monitor) {
    this.monitor = monitor;
  }

  analyzePerformanceTrends(workflowName, timeWindow = 86400000) { // 24 hours
    const cutoff = Date.now() - timeWindow;
    const recentMetrics = Array.from(this.monitor.metrics.values())
      .filter(m =>
        m.name === workflowName &&
        m.startTime >= cutoff &&
        m.status === 'completed'
      );

    if (recentMetrics.length === 0) {
      return null;
    }

    // Group by hour
    const hourlyStats = {};
    recentMetrics.forEach(metric => {
      const hour = new Date(metric.startTime).getHours();
      if (!hourlyStats[hour]) {
        hourlyStats[hour] = { durations: [], count: 0 };
      }
      hourlyStats[hour].durations.push(metric.duration);
      hourlyStats[hour].count++;
    });

    // Calculate statistics for each hour
    const trends = Object.entries(hourlyStats).map(([hour, stats]) => ({
      hour: parseInt(hour),
      count: stats.count,
      averageDuration: stats.durations.reduce((sum, d) => sum + d, 0) / stats.durations.length,
      minDuration: Math.min(...stats.durations),
      maxDuration: Math.max(...stats.durations),
      p95Duration: this.calculatePercentile(stats.durations, 0.95)
    }));

    return {
      workflowName,
      timeWindow,
      totalExecutions: recentMetrics.length,
      hourlyTrends: trends,
      overallStats: this.monitor.getWorkflowStats(workflowName)
    };
  }

  calculatePercentile(durations, percentile) {
    const sorted = [...durations].sort((a, b) => a - b);
    const index = Math.floor(percentile * sorted.length);
    return sorted[index];
  }

  identifyBottlenecks(workflowName) {
    const workflows = Array.from(this.monitor.metrics.values())
      .filter(m => m.name === workflowName && m.status === 'completed');

    if (workflows.length === 0) {
      return null;
    }

    // Analyze step durations if available
    const stepDurations = {};
    workflows.forEach(workflow => {
      if (workflow.results && workflow.results.stepTimings) {
        Object.entries(workflow.results.stepTimings).forEach(([step, duration]) => {
          if (!stepDurations[step]) {
            stepDurations[step] = [];
          }
          stepDurations[step].push(duration);
        });
      }
    });

    const bottlenecks = Object.entries(stepDurations)
      .map(([step, durations]) => ({
        step,
        averageDuration: durations.reduce((sum, d) => sum + d, 0) / durations.length,
        maxDuration: Math.max(...durations),
        count: durations.length
      }))
      .sort((a, b) => b.averageDuration - a.averageDuration);

    return {
      workflowName,
      bottlenecks,
      recommendedOptimizations: this.generateOptimizationRecommendations(bottlenecks)
    };
  }

  generateOptimizationRecommendations(bottlenecks) {
    return bottlenecks.slice(0, 3).map(bottleneck => {
      const recommendations = [];

      if (bottleneck.averageDuration > 5000) { // > 5 seconds
        recommendations.push('Consider parallelization or caching');
      }

      if (bottleneck.step.includes('archive')) {
        recommendations.push('Enable compression or streaming for large files');
      }

      if (bottleneck.step.includes('sign')) {
        recommendations.push('Consider batch signing or key caching');
      }

      return {
        step: bottleneck.step,
        recommendations
      };
    });
  }
}
```

This comprehensive workflows API reference covers all aspects of KGEN's integrated workflow system, from built-in compliance workflows to custom workflow creation and monitoring.

---

For more information:
- [Port System Documentation](./ports-api.md)
- [Core API Documentation](./core-api.md)
- [Template Engine Documentation](./templates-api.md)
- [Performance Guide](./performance-guide.md)