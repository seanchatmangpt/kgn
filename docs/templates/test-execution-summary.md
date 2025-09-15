# Test Execution Summary Template

---
title: "Test Execution Summary"
version: "1.0.0"
execution_id: "{{execution_id}}"
generated_at: "{{timestamp}}"
project: "{{project_name}}"
environment: "{{test_environment}}"
test_suite: "{{test_suite_name}}"
execution_duration: "{{total_duration}}"
---

## Test Execution Overview

**Execution ID:** {{execution_id}}
**Project:** {{project_name}}
**Environment:** {{test_environment}}
**Started:** {{start_time}}
**Completed:** {{end_time}}
**Duration:** {{total_duration}}
**Triggered By:** {{triggered_by}}

### Quick Stats
- **Total Tests:** {{total_tests}}
- **Passed:** {{passed_tests}} ({{pass_rate}}%)
- **Failed:** {{failed_tests}} ({{fail_rate}}%)
- **Skipped:** {{skipped_tests}} ({{skip_rate}}%)
- **Flaky:** {{flaky_tests}}

## Test Results Summary

### Overall Results
| Status | Count | Percentage | Change from Last Run |
|--------|-------|------------|----------------------|
| ✅ Passed | {{passed_tests}} | {{pass_rate}}% | {{pass_change}} |
| ❌ Failed | {{failed_tests}} | {{fail_rate}}% | {{fail_change}} |
| ⏭️ Skipped | {{skipped_tests}} | {{skip_rate}}% | {{skip_change}} |
| 🔄 Flaky | {{flaky_tests}} | {{flaky_rate}}% | {{flaky_change}} |

### Test Categories
| Category | Total | Passed | Failed | Duration | Coverage |
|----------|-------|--------|--------|----------|----------|
{{#each categories}}
| {{name}} | {{total}} | {{passed}} | {{failed}} | {{duration}} | {{coverage}}% |
{{/each}}

## BDD Test Results (vitest-cucumber)

### Feature Test Status
| Feature | Scenarios | Passed | Failed | Duration | Status |
|---------|-----------|--------|--------|----------|--------|
{{#each bdd_features}}
| {{feature_name}} | {{total_scenarios}} | {{passed_scenarios}} | {{failed_scenarios}} | {{duration}} | {{status}} |
{{/each}}

### Scenario Details
{{#each failed_scenarios}}
#### ❌ Failed: {{scenario_name}}
- **Feature:** {{feature_name}}
- **Error:** {{error_message}}
- **Step Failed:** {{failed_step}}
- **Duration:** {{duration}}
- **Retries:** {{retry_count}}

```gherkin
{{scenario_gherkin}}
```

**Stack Trace:**
```
{{stack_trace}}
```
{{/each}}

## Unit Test Results (vitest)

### Test Suites
| Suite | Tests | Passed | Failed | Duration | Coverage |
|-------|-------|--------|--------|----------|----------|
{{#each unit_test_suites}}
| {{suite_name}} | {{test_count}} | {{passed}} | {{failed}} | {{duration}} | {{coverage}}% |
{{/each}}

### Failed Unit Tests
{{#each failed_unit_tests}}
#### ❌ {{test_name}}
- **Suite:** {{suite_name}}
- **Error:** {{error_message}}
- **Duration:** {{duration}}
- **File:** {{file_path}}:{{line_number}}

```javascript
{{test_code}}
```

**Error Details:**
```
{{error_details}}
```
{{/each}}

## Coverage Analysis

### Overall Coverage
- **Line Coverage:** {{line_coverage}}% ({{covered_lines}}/{{total_lines}})
- **Branch Coverage:** {{branch_coverage}}% ({{covered_branches}}/{{total_branches}})
- **Function Coverage:** {{function_coverage}}% ({{covered_functions}}/{{total_functions}})
- **Statement Coverage:** {{statement_coverage}}% ({{covered_statements}}/{{total_statements}})

### Coverage by Package
| Package | Lines | Branches | Functions | Statements |
|---------|--------|----------|-----------|------------|
{{#each package_coverage}}
| {{package_name}} | {{line_coverage}}% | {{branch_coverage}}% | {{function_coverage}}% | {{statement_coverage}}% |
{{/each}}

### Uncovered Critical Paths
{{#each uncovered_paths}}
- **{{file_path}}**: Lines {{line_range}}
  - **Risk Level:** {{risk_level}}
  - **Function:** {{function_name}}
  - **Reason:** {{reason_uncovered}}
{{/each}}

## Performance Metrics

### Test Execution Performance
- **Fastest Test:** {{fastest_test}} ({{fastest_duration}})
- **Slowest Test:** {{slowest_test}} ({{slowest_duration}})
- **Average Duration:** {{average_duration}}
- **Parallel Efficiency:** {{parallel_efficiency}}%

### Performance Trends
| Metric | Current | Previous | Change | Trend |
|--------|---------|----------|--------|--------|
| Total Duration | {{current_duration}} | {{previous_duration}} | {{duration_change}} | {{duration_trend}} |
| Memory Usage | {{current_memory}} | {{previous_memory}} | {{memory_change}} | {{memory_trend}} |
| CPU Usage | {{current_cpu}} | {{previous_cpu}} | {{cpu_change}} | {{cpu_trend}} |

## Environment Information

### Test Environment Details
- **OS:** {{operating_system}}
- **Node.js Version:** {{node_version}}
- **NPM Version:** {{npm_version}}
- **Test Framework:** vitest {{vitest_version}}
- **BDD Framework:** vitest-cucumber {{cucumber_version}}

### Dependencies
| Package | Version | Type |
|---------|---------|------|
{{#each dependencies}}
| {{name}} | {{version}} | {{type}} |
{{/each}}

## Quality Gates

### Gate Status
| Gate | Threshold | Current | Status | Impact |
|------|-----------|---------|--------|--------|
| Test Pass Rate | ≥{{pass_threshold}}% | {{actual_pass_rate}}% | {{gate_status}} | {{impact}} |
| Coverage | ≥{{coverage_threshold}}% | {{actual_coverage}}% | {{coverage_gate_status}} | {{coverage_impact}} |
| Performance | ≤{{performance_threshold}} | {{actual_performance}} | {{perf_gate_status}} | {{perf_impact}} |
| Flaky Tests | ≤{{flaky_threshold}} | {{actual_flaky}} | {{flaky_gate_status}} | {{flaky_impact}} |

### Gate Failures
{{#each gate_failures}}
#### ❌ {{gate_name}} Failed
- **Threshold:** {{threshold}}
- **Actual:** {{actual_value}}
- **Impact:** {{impact_description}}
- **Action Required:** {{required_action}}
{{/each}}

## Flaky Test Analysis

### Identified Flaky Tests
{{#each flaky_tests}}
#### 🔄 {{test_name}}
- **Flaky Rate:** {{flaky_rate}}% over {{sample_size}} runs
- **Pattern:** {{flaky_pattern}}
- **Likely Cause:** {{probable_cause}}
- **Recommended Fix:** {{recommended_fix}}

**Failure History:**
```
{{failure_history}}
```
{{/each}}

## Test Data and Artifacts

### Generated Test Data
- **Test Reports:** [HTML Report]({{html_report_url}})
- **Coverage Report:** [Coverage Report]({{coverage_report_url}})
- **JUnit XML:** [Download]({{junit_xml_url}})
- **Screenshots:** {{screenshot_count}} captured
- **Logs:** [View Logs]({{logs_url}})

### Artifact Locations
| Artifact Type | Location | Size |
|---------------|----------|------|
{{#each artifacts}}
| {{type}} | {{location}} | {{size}} |
{{/each}}

## Recommendations

### Immediate Actions
{{#each immediate_actions}}
- **Priority {{priority}}**: {{description}}
  - **Impact:** {{impact}}
  - **Effort:** {{effort_estimate}}
  - **Owner:** {{assigned_to}}
{{/each}}

### Test Improvements
{{#each test_improvements}}
- **{{area}}**: {{recommendation}}
  - **Benefit:** {{expected_benefit}}
  - **Implementation:** {{implementation_notes}}
{{/each}}

## Historical Trends

### Test Trend Analysis (Last 30 Days)
| Date | Pass Rate | Coverage | Duration | Flaky Count |
|------|-----------|----------|----------|-------------|
{{#each historical_data}}
| {{date}} | {{pass_rate}}% | {{coverage}}% | {{duration}} | {{flaky_count}} |
{{/each}}

### Quality Metrics Trend
- **Pass Rate Trend:** {{pass_rate_trend}}
- **Coverage Trend:** {{coverage_trend}}
- **Performance Trend:** {{performance_trend}}
- **Stability Trend:** {{stability_trend}}

## Debugging Information

### Debug Logs
{{#each debug_logs}}
#### {{log_level}}: {{timestamp}}
```
{{log_message}}
```
{{/each}}

### System Resources During Test
- **Peak Memory Usage:** {{peak_memory}}
- **Average CPU Usage:** {{avg_cpu}}%
- **Disk I/O:** {{disk_io}}
- **Network Usage:** {{network_usage}}

---
*Report generated by KGEN Test Engine v{{engine_version}} on {{generation_timestamp}}*
*Next scheduled execution: {{next_execution_time}}*