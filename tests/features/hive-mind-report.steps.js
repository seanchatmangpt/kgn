import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from 'vitest';
import fs from 'fs/promises';
import yaml from 'js-yaml';
import HiveMindReportGenerator from '../../docs/templates/report-generator.js';

let hiveMindGenerator;
let generatedReport;
let reportContent;
let reportPath;

Given('the KGEN hive mind is initialized', async function () {
  hiveMindGenerator = new HiveMindReportGenerator();
  expect(hiveMindGenerator).toBeDefined();
});

Given('multiple agents are active in the swarm', function () {
  // Verify agents are configured
  expect(hiveMindGenerator.agents).toContain('system-architect');
  expect(hiveMindGenerator.agents).toContain('code-analyzer');
  expect(hiveMindGenerator.agents).toContain('production-validator');
});

Given('system metrics are being collected', async function () {
  // Check that system metrics file exists
  try {
    await fs.access('.claude-flow/metrics/system-metrics.json');
  } catch (error) {
    // Create minimal metrics file for testing
    await fs.mkdir('.claude-flow/metrics', { recursive: true });
    const testMetrics = [{
      timestamp: Date.now(),
      memoryTotal: 8000000000,
      memoryUsed: 4000000000,
      memoryFree: 4000000000,
      memoryUsagePercent: 50,
      memoryEfficiency: 50,
      cpuCount: 8,
      cpuLoad: 0.3,
      platform: 'test',
      uptime: 3600
    }];
    await fs.writeFile('.claude-flow/metrics/system-metrics.json', JSON.stringify(testMetrics, null, 2));
  }
});

Given('I have agent insights from all active agents', function () {
  // This is verified by the generator's agent insights data
  expect(hiveMindGenerator.agents.length).toBeGreaterThan(0);
});

Given('I have system performance metrics', function () {
  // Metrics will be gathered during report generation
  expect(hiveMindGenerator).toBeDefined();
});

Given('I have test execution results', function () {
  // Test results will be gathered during report generation
  expect(hiveMindGenerator).toBeDefined();
});

When('I generate a hive mind analysis report', async function () {
  reportPath = await hiveMindGenerator.generateReport();
  expect(reportPath).toBeDefined();
  expect(typeof reportPath).toBe('string');
});

When('I examine the report frontmatter', async function () {
  reportContent = await fs.readFile(reportPath, 'utf8');

  // Extract frontmatter
  const frontmatterMatch = reportContent.match(/^---\n([\s\S]*?)\n---/);
  expect(frontmatterMatch).toBeTruthy();

  const frontmatterYaml = frontmatterMatch[1];
  generatedReport = yaml.load(frontmatterYaml);
  expect(generatedReport).toBeDefined();
});

When('I generate the hive mind report', async function () {
  reportPath = await hiveMindGenerator.generateReport();
  reportContent = await fs.readFile(reportPath, 'utf8');
});

When('I generate the health assessment', async function () {
  await hiveMindGenerator.gatherSystemMetrics();
  await hiveMindGenerator.gatherTestResults();
  await hiveMindGenerator.synthesizeFindings();
  expect(hiveMindGenerator.reportData.synthesis).toBeDefined();
});

When('I generate the test results section', async function () {
  await hiveMindGenerator.gatherTestResults();
  expect(hiveMindGenerator.reportData.testResults).toBeDefined();
});

When('I generate the performance analysis', async function () {
  await hiveMindGenerator.gatherSystemMetrics();
  expect(hiveMindGenerator.reportData.systemMetrics).toBeDefined();
});

When('I generate recommendations', async function () {
  await hiveMindGenerator.synthesizeFindings();
  expect(hiveMindGenerator.reportData.recommendations).toBeDefined();
});

When('I run the report generation script', async function () {
  reportPath = await hiveMindGenerator.generateReport();
  expect(reportPath).toBeDefined();
});

When('I validate the report structure', async function () {
  reportContent = await fs.readFile(reportPath, 'utf8');
  expect(reportContent).toBeDefined();
});

Then('the report should contain executive summary', function () {
  expect(reportContent).toContain('## 🧠 Executive Summary');
  expect(reportContent).toContain('Overall System Health:');
  expect(reportContent).toContain('Hive Mind Coordination Efficiency:');
});

Then('the report should include agent coordination metrics', function () {
  expect(reportContent).toContain('## 🤖 Hive Mind Configuration & Coordination');
  expect(reportContent).toContain('Active Agent Swarm');
  expect(reportContent).toContain('Coordination Metrics');
});

Then('the report should provide test execution results', function () {
  expect(reportContent).toContain('## 📊 Detailed Test Execution Results');
  expect(reportContent).toContain('BDD Cucumber Test Suite');
  expect(reportContent).toContain('Unit Test Coverage');
});

Then('the report should include performance analysis', function () {
  expect(reportContent).toContain('## 🚀 Engine Performance Analysis');
  expect(reportContent).toContain('Core KGEN Engine Metrics');
  expect(reportContent).toContain('Performance Benchmarks');
});

Then('the report should contain recommendations', function () {
  expect(reportContent).toContain('## ⚠️ Critical Issues & Recommendations');
  expect(reportContent).toContain('Critical Issues');
  expect(reportContent).toContain('High Priority Recommendations');
});

Then('it should contain report_id', function () {
  expect(generatedReport.report_id).toBeDefined();
  expect(generatedReport.report_id).toMatch(/^hive-mind-analysis-\d+$/);
});

Then('it should contain report_type {string}', function (expectedType) {
  expect(generatedReport.report_type).toBe(expectedType);
});

Then('it should contain version information', function () {
  expect(generatedReport.version).toBeDefined();
  expect(generatedReport.version).toMatch(/^\d+\.\d+\.\d+$/);
});

Then('it should contain generation timestamp', function () {
  expect(generatedReport.generated_at).toBeDefined();
  expect(new Date(generatedReport.generated_at)).toBeInstanceOf(Date);
});

Then('it should contain hive mind configuration', function () {
  expect(generatedReport.hive_mind).toBeDefined();
  expect(generatedReport.hive_mind.coordinator).toBe('smart-agent');
  expect(generatedReport.hive_mind.topology).toBe('mesh');
});

Then('the report should list all active agents', function () {
  expect(reportContent).toContain('system-architect');
  expect(reportContent).toContain('code-analyzer');
  expect(reportContent).toContain('production-validator');
  expect(reportContent).toContain('performance-benchmarker');
  expect(reportContent).toContain('tdd-london-swarm');
});

Then('each agent should have their contribution score', function () {
  expect(reportContent).toContain('0.95/1.0');
  expect(reportContent).toContain('0.88/1.0');
  expect(reportContent).toContain('0.92/1.0');
});

Then('agent insights should be summarized', function () {
  expect(reportContent).toContain('Architecture Analysis');
  expect(reportContent).toContain('Code Quality Assessment');
  expect(reportContent).toContain('Production Readiness');
});

Then('overall health score should be calculated', function () {
  expect(generatedReport.executive_summary.overall_health_score).toBeDefined();
  expect(typeof generatedReport.executive_summary.overall_health_score).toBe('number');
});

Then('it should be between 0 and 1', function () {
  const score = generatedReport.executive_summary.overall_health_score;
  expect(score).toBeGreaterThanOrEqual(0);
  expect(score).toBeLessThanOrEqual(1);
});

Then('critical issues should be identified', function () {
  expect(generatedReport.executive_summary.critical_issues).toBeDefined();
  expect(typeof generatedReport.executive_summary.critical_issues).toBe('number');
});

Then('recommendations should be provided', function () {
  expect(reportContent).toContain('Recommendations');
});

Then('it should show total scenarios', function () {
  expect(reportContent).toMatch(/Total Scenarios:.*\d+/);
});

Then('it should show pass/fail counts', function () {
  expect(reportContent).toMatch(/Passed:.*\d+/);
  expect(reportContent).toMatch(/Failed:.*\d+/);
});

Then('it should show pass rates', function () {
  expect(reportContent).toMatch(/\d+%/);
});

Then('it should show execution times', function () {
  expect(reportContent).toMatch(/Execution Time:.*\d+/);
});

Then('it should include memory efficiency', function () {
  expect(reportContent).toContain('Memory Efficiency');
});

Then('it should include CPU utilization', function () {
  expect(reportContent).toContain('CPU Utilization');
});

Then('it should include coordination efficiency', function () {
  expect(reportContent).toContain('coordination_efficiency');
});

Then('it should include swarm intelligence index', function () {
  expect(reportContent).toContain('swarm_intelligence_index');
});

Then('they should be categorized by priority', function () {
  expect(reportContent).toContain('Critical Issues');
  expect(reportContent).toContain('High Priority');
  expect(reportContent).toContain('Medium Priority');
});

Then('critical issues should be highlighted', function () {
  expect(reportContent).toContain('🔴 Critical Issues');
});

Then('high priority items should be listed', function () {
  expect(reportContent).toContain('🟡 High Priority');
});

Then('medium and low priority items should be included', function () {
  expect(reportContent).toContain('🟢 Optimization Opportunities');
});

Then('future considerations should be provided', function () {
  expect(reportContent).toContain('Future Improvement Roadmap');
});

Then('it should execute without errors', function () {
  expect(reportPath).toBeDefined();
  expect(typeof reportPath).toBe('string');
});

Then('it should create a timestamped report file', async function () {
  expect(reportPath).toMatch(/HIVE_MIND_ANALYSIS_REPORT_\d+\.md$/);

  // Verify file exists
  const stats = await fs.stat(reportPath);
  expect(stats.isFile()).toBe(true);
});

Then('the report should be valid markdown', function () {
  expect(reportContent).toContain('# KGEN Hive Mind');
  expect(reportContent).toContain('##');
  expect(reportContent).toContain('---'); // Frontmatter delimiters
});

Then('the frontmatter should be valid YAML', function () {
  const frontmatterMatch = reportContent.match(/^---\n([\s\S]*?)\n---/);
  expect(frontmatterMatch).toBeTruthy();

  const parsed = yaml.load(frontmatterMatch[1]);
  expect(parsed).toBeDefined();
  expect(typeof parsed).toBe('object');
});

Then('it should match the defined schema', function () {
  expect(generatedReport.report_id).toBeDefined();
  expect(generatedReport.report_type).toBeDefined();
  expect(generatedReport.version).toBeDefined();
  expect(generatedReport.generated_at).toBeDefined();
  expect(generatedReport.hive_mind).toBeDefined();
  expect(generatedReport.executive_summary).toBeDefined();
});

Then('all required sections should be present', function () {
  const requiredSections = [
    '## 🧠 Executive Summary',
    '## 🤖 Hive Mind Configuration & Coordination',
    '## 📊 Detailed Test Execution Results',
    '## 🚀 Engine Performance Analysis',
    '## ⚠️ Critical Issues & Recommendations'
  ];

  for (const section of requiredSections) {
    expect(reportContent).toContain(section);
  }
});

Then('placeholder values should be replaced with actual data', function () {
  // Verify that key placeholders have been replaced
  expect(reportContent).not.toContain('{timestamp}');
  expect(reportContent).not.toContain('{report_id}');
  expect(reportContent).not.toContain('{overall_health_score}');
});