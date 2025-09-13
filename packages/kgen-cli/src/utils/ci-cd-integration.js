/**
 * CI/CD Integration Utilities
 * Exit code handling, reporting, and pipeline integration for drift detection
 */

import { writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { getDeterministicTimestamp } from './output.js';

/**
 * Exit codes for different drift detection scenarios
 */
export const EXIT_CODES = {
  SUCCESS: 0,           // No drift detected
  DRIFT_DETECTED: 3,    // Drift detected (default KGEN exit code)
  VALIDATION_ERROR: 1,  // Validation or processing error
  CONFIG_ERROR: 2,      // Configuration error
  BREAKING_CHANGES: 4,  // Breaking changes detected
  HIGH_RISK_CHANGES: 5, // High risk changes detected
};

/**
 * Handle CI/CD exit based on drift detection results
 */
export function handleCiCdExit(driftResult, config = {}) {
  const { 
    onDrift = 'fail', 
    exitCode = EXIT_CODES.DRIFT_DETECTED,
    allowedRiskLevel = 'medium',
    breakOnSemanticChanges = true 
  } = config.drift || {};
  
  // No drift detected - success
  if (!driftResult.driftDetected) {
    process.exitCode = EXIT_CODES.SUCCESS;
    return {
      action: 'continue',
      exitCode: EXIT_CODES.SUCCESS,
      message: 'No drift detected - safe to continue'
    };
  }
  
  // Check for breaking changes
  if (driftResult.breakingChanges && breakOnSemanticChanges) {
    process.exitCode = EXIT_CODES.BREAKING_CHANGES;
    return {
      action: 'fail',
      exitCode: EXIT_CODES.BREAKING_CHANGES,
      message: 'Breaking changes detected - pipeline should fail'
    };
  }
  
  // Check risk level
  if (driftResult.riskLevel === 'high') {
    process.exitCode = EXIT_CODES.HIGH_RISK_CHANGES;
    return {
      action: 'fail',
      exitCode: EXIT_CODES.HIGH_RISK_CHANGES,
      message: 'High risk changes detected - manual review required'
    };
  }
  
  // Handle based on configuration
  switch (onDrift) {
    case 'fail':
      process.exitCode = exitCode;
      return {
        action: 'fail',
        exitCode,
        message: `Drift detected - failing with exit code ${exitCode}`
      };
    
    case 'warn':
      process.exitCode = EXIT_CODES.SUCCESS;
      return {
        action: 'warn',
        exitCode: EXIT_CODES.SUCCESS,
        message: 'Drift detected - continuing with warning'
      };
    
    case 'ignore':
      process.exitCode = EXIT_CODES.SUCCESS;
      return {
        action: 'ignore',
        exitCode: EXIT_CODES.SUCCESS,
        message: 'Drift detected - ignoring as configured'
      };
    
    default:
      process.exitCode = exitCode;
      return {
        action: 'fail',
        exitCode,
        message: `Unknown onDrift action: ${onDrift} - failing with exit code ${exitCode}`
      };
  }
}

/**
 * Generate GitHub Actions summary report
 */
export function generateGitHubActionsSummary(driftResult) {
  const { driftDetected, driftScore, summary, details, riskLevel } = driftResult;
  
  let markdown = `# 🔍 KGEN Drift Detection Report\n\n`;
  
  if (!driftDetected) {
    markdown += `✅ **No drift detected** - All artifacts match baseline\n\n`;
  } else {
    markdown += `⚠️ **Drift detected** - ${summary.driftedFiles} of ${summary.totalFiles} files have changed\n\n`;
  }
  
  // Summary table
  markdown += `## Summary\n\n`;
  markdown += `| Metric | Value |\n`;
  markdown += `|--------|-------|\n`;
  markdown += `| Drift Score | ${(driftScore * 100).toFixed(1)}% |\n`;
  markdown += `| Risk Level | ${riskLevel || 'N/A'} |\n`;
  markdown += `| Total Files | ${summary.totalFiles} |\n`;
  markdown += `| Drifted Files | ${summary.driftedFiles} |\n`;
  markdown += `| New Files | ${summary.newFiles || 0} |\n`;
  markdown += `| Deleted Files | ${summary.deletedFiles || 0} |\n`;
  markdown += `| Errors | ${summary.errors || 0} |\n\n`;
  
  // Detailed changes
  if (details && details.length > 0) {
    markdown += `## Detailed Changes\n\n`;
    
    const groupedDetails = {
      DRIFT_DETECTED: [],
      NEW_FILE: [],
      DELETED: [],
      READ_ERROR: []
    };
    
    for (const detail of details) {
      groupedDetails[detail.status]?.push(detail);
    }
    
    for (const [status, items] of Object.entries(groupedDetails)) {
      if (items.length === 0) continue;
      
      const icon = {
        DRIFT_DETECTED: '🔄',
        NEW_FILE: '➕',
        DELETED: '➖',
        READ_ERROR: '❌'
      }[status];
      
      markdown += `### ${icon} ${status.replace('_', ' ')} (${items.length})\n\n`;
      
      for (const item of items.slice(0, 10)) { // Limit to first 10 items
        markdown += `- \`${item.file}\`${item.error ? ` - ${item.error}` : ''}\n`;
      }
      
      if (items.length > 10) {
        markdown += `- ... and ${items.length - 10} more\n`;
      }
      
      markdown += `\n`;
    }
  }
  
  // Recommendations
  markdown += `## Recommendations\n\n`;
  
  if (!driftDetected) {
    markdown += `✅ Safe to proceed with deployment\n`;
  } else {
    if (riskLevel === 'high') {
      markdown += `🚨 **High risk changes detected** - Manual review strongly recommended\n`;
    } else if (riskLevel === 'medium') {
      markdown += `⚠️ **Medium risk changes detected** - Consider reviewing changes\n`;
    } else {
      markdown += `ℹ️ **Low risk changes detected** - Proceed with caution\n`;
    }
  }
  
  return markdown;
}

/**
 * Generate JUnit XML report for test integration
 */
export function generateJunitReport(driftResult, outputPath) {
  const { driftDetected, summary, details } = driftResult;
  const timestamp = getDeterministicTimestamp();
  
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
  xml += `<testsuites name="KGEN Drift Detection" tests="1" failures="${driftDetected ? 1 : 0}" time="${driftResult.metrics?.durationMs / 1000 || 0}">\n`;
  xml += `  <testsuite name="Drift Detection" tests="1" failures="${driftDetected ? 1 : 0}" time="${driftResult.metrics?.durationMs / 1000 || 0}" timestamp="${timestamp}">\n`;
  
  if (driftDetected) {
    xml += `    <testcase name="Artifact Drift Check" classname="KGEN.DriftDetection">\n`;
    xml += `      <failure message="Drift detected in ${summary.driftedFiles} files" type="DriftDetected">\n`;
    xml += `<![CDATA[\n`;
    xml += `Drift Detection Failed:\n`;
    xml += `- Total Files: ${summary.totalFiles}\n`;
    xml += `- Drifted Files: ${summary.driftedFiles}\n`;
    xml += `- New Files: ${summary.newFiles || 0}\n`;
    xml += `- Deleted Files: ${summary.deletedFiles || 0}\n\n`;
    
    if (details) {
      xml += `Detailed Changes:\n`;
      for (const detail of details.slice(0, 20)) {
        xml += `- ${detail.status}: ${detail.file}\n`;
      }
    }
    
    xml += `]]>\n`;
    xml += `      </failure>\n`;
    xml += `    </testcase>\n`;
  } else {
    xml += `    <testcase name="Artifact Drift Check" classname="KGEN.DriftDetection"/>\n`;
  }
  
  xml += `  </testsuite>\n`;
  xml += `</testsuites>\n`;
  
  // Ensure output directory exists
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, xml);
  
  return outputPath;
}

/**
 * Generate SARIF report for security tooling integration
 */
export function generateSarifReport(driftResult, outputPath) {
  const { driftDetected, details, riskLevel } = driftResult;
  const timestamp = getDeterministicTimestamp();
  
  const sarif = {
    version: '2.1.0',
    '$schema': 'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
    runs: [{
      tool: {
        driver: {
          name: 'KGEN Drift Detection',
          version: '1.0.0',
          informationUri: 'https://github.com/kgen-project/kgen',
          rules: [{
            id: 'kgen-drift-detected',
            name: 'Artifact Drift Detected',
            shortDescription: {
              text: 'Drift detected between baseline and current artifacts'
            },
            fullDescription: {
              text: 'KGEN detected semantic drift in generated artifacts, indicating potential issues with reproducibility or unexpected changes.'
            },
            defaultConfiguration: {
              level: riskLevel === 'high' ? 'error' : riskLevel === 'medium' ? 'warning' : 'note'
            }
          }]
        }
      },
      results: [],
      invocations: [{
        executionSuccessful: !driftDetected,
        startTimeUtc: timestamp,
        endTimeUtc: timestamp
      }]
    }]
  };
  
  if (details) {
    for (const detail of details) {
      if (detail.status === 'DRIFT_DETECTED') {
        sarif.runs[0].results.push({
          ruleId: 'kgen-drift-detected',
          level: riskLevel === 'high' ? 'error' : riskLevel === 'medium' ? 'warning' : 'note',
          message: {
            text: `Drift detected in ${detail.file}`
          },
          locations: [{
            physicalLocation: {
              artifactLocation: {
                uri: detail.file
              }
            }
          }]
        });
      }
    }
  }
  
  // Ensure output directory exists
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, JSON.stringify(sarif, null, 2));
  
  return outputPath;
}

/**
 * Generate comprehensive drift report with multiple formats
 */
export function generateComprehensiveReport(driftResult, config = {}) {
  const reports = {};
  const outputDir = config.outputDir || '.kgen/reports';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
  // Generate GitHub Actions summary if running in GitHub Actions
  if (process.env.GITHUB_ACTIONS) {
    const summary = generateGitHubActionsSummary(driftResult);
    const summaryPath = `${outputDir}/github-summary-${timestamp}.md`;
    mkdirSync(dirname(summaryPath), { recursive: true });
    writeFileSync(summaryPath, summary);
    reports.githubSummary = summaryPath;
    
    // Write to GitHub Actions step summary
    if (process.env.GITHUB_STEP_SUMMARY) {
      writeFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
    }
  }
  
  // Generate JUnit report
  if (config.junit !== false) {
    const junitPath = `${outputDir}/drift-report-${timestamp}.xml`;
    reports.junit = generateJunitReport(driftResult, junitPath);
  }
  
  // Generate SARIF report
  if (config.sarif !== false) {
    const sarifPath = `${outputDir}/drift-report-${timestamp}.sarif`;
    reports.sarif = generateSarifReport(driftResult, sarifPath);
  }
  
  // Generate JSON report
  const jsonPath = `${outputDir}/drift-report-${timestamp}.json`;
  mkdirSync(dirname(jsonPath), { recursive: true });
  writeFileSync(jsonPath, JSON.stringify({
    ...driftResult,
    metadata: {
      ...driftResult.metadata,
      reportGeneratedAt: timestamp,
      ciEnvironment: detectCiEnvironment()
    }
  }, null, 2));
  reports.json = jsonPath;
  
  return reports;
}

/**
 * Detect CI environment
 */
function detectCiEnvironment() {
  if (process.env.GITHUB_ACTIONS) return 'github-actions';
  if (process.env.GITLAB_CI) return 'gitlab-ci';
  if (process.env.JENKINS_URL) return 'jenkins';
  if (process.env.BUILDKITE) return 'buildkite';
  if (process.env.CIRCLECI) return 'circleci';
  if (process.env.TRAVIS) return 'travis';
  if (process.env.CI) return 'generic-ci';
  return 'local';
}

/**
 * Validate drift detection configuration
 */
export function validateDriftConfig(config) {
  const errors = [];
  
  if (config.drift) {
    const { onDrift, exitCode, threshold, allowedRiskLevel } = config.drift;
    
    if (onDrift && !['fail', 'warn', 'ignore'].includes(onDrift)) {
      errors.push(`Invalid drift.onDrift value: ${onDrift}. Must be one of: fail, warn, ignore`);
    }
    
    if (exitCode && (typeof exitCode !== 'number' || exitCode < 0 || exitCode > 255)) {
      errors.push(`Invalid drift.exitCode value: ${exitCode}. Must be a number between 0 and 255`);
    }
    
    if (threshold && (typeof threshold !== 'number' || threshold < 0 || threshold > 1)) {
      errors.push(`Invalid drift.threshold value: ${threshold}. Must be a number between 0 and 1`);
    }
    
    if (allowedRiskLevel && !['low', 'medium', 'high'].includes(allowedRiskLevel)) {
      errors.push(`Invalid drift.allowedRiskLevel value: ${allowedRiskLevel}. Must be one of: low, medium, high`);
    }
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}