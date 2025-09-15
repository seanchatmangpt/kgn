# Commit Analysis Report Template

---
title: "Commit Analysis Report"
version: "1.0.0"
generated_at: "{{timestamp}}"
project: "{{project_name}}"
repository: "{{repository_url}}"
analysis_period: "{{start_date}} to {{end_date}}"
total_commits: "{{commit_count}}"
authors: "{{author_count}}"
---

## Executive Summary

**Repository:** {{repository_url}}
**Analysis Period:** {{start_date}} to {{end_date}}
**Total Commits Analyzed:** {{commit_count}}
**Active Contributors:** {{author_count}}
**Primary Branch:** {{default_branch}}

### Key Findings
- **Code Quality Score:** {{quality_score}}/100
- **Test Coverage:** {{test_coverage}}%
- **Security Issues:** {{security_issues}} identified
- **Performance Impact:** {{performance_impact}}
- **Documentation Updates:** {{docs_updates}} commits

## Commit Distribution Analysis

### By Author
| Author | Commits | Lines Added | Lines Removed | Files Changed |
|--------|---------|-------------|---------------|---------------|
{{#each authors}}
| {{name}} | {{commit_count}} | {{lines_added}} | {{lines_removed}} | {{files_changed}} |
{{/each}}

### By Time Period
| Period | Commits | Average per Day | Peak Day |
|--------|---------|-----------------|----------|
{{#each time_periods}}
| {{period}} | {{commits}} | {{avg_per_day}} | {{peak_day}} |
{{/each}}

### By File Type
| File Type | Commits | Lines Changed | Impact Score |
|-----------|---------|---------------|--------------|
{{#each file_types}}
| {{extension}} | {{commits}} | {{lines_changed}} | {{impact_score}} |
{{/each}}

## Code Quality Metrics

### Complexity Analysis
- **Cyclomatic Complexity:** {{cyclomatic_complexity}}
- **Cognitive Complexity:** {{cognitive_complexity}}
- **Technical Debt Ratio:** {{tech_debt_ratio}}%
- **Maintainability Index:** {{maintainability_index}}/100

### Code Review Metrics
- **Average Review Time:** {{avg_review_time}} hours
- **Review Coverage:** {{review_coverage}}%
- **Approval Rate:** {{approval_rate}}%
- **Rejected PRs:** {{rejected_prs}}

### Testing Impact
- **Test Files Modified:** {{test_files_modified}}
- **Test Coverage Change:** {{coverage_change}}%
- **New Tests Added:** {{new_tests}}
- **Test Failures Introduced:** {{test_failures}}

## Security Analysis

### Security-Related Commits
{{#each security_commits}}
- **{{commit_sha}}**: {{message}}
  - **Risk Level:** {{risk_level}}
  - **Impact:** {{impact_description}}
  - **Remediation:** {{remediation_status}}
{{/each}}

### Vulnerability Tracking
- **New Vulnerabilities:** {{new_vulnerabilities}}
- **Fixed Vulnerabilities:** {{fixed_vulnerabilities}}
- **Critical Issues:** {{critical_issues}}
- **Security Score:** {{security_score}}/100

## Performance Impact

### Performance-Related Changes
{{#each performance_commits}}
- **{{commit_sha}}**: {{message}}
  - **Performance Impact:** {{impact_type}}
  - **Benchmark Change:** {{benchmark_change}}
  - **Memory Impact:** {{memory_impact}}
{{/each}}

### Benchmark Results
| Metric | Before | After | Change | Impact |
|--------|--------|-------|--------|--------|
{{#each benchmarks}}
| {{metric_name}} | {{before_value}} | {{after_value}} | {{change_percent}}% | {{impact_level}} |
{{/each}}

## Breaking Changes

### API Changes
{{#each api_changes}}
- **{{commit_sha}}**: {{description}}
  - **Type:** {{change_type}}
  - **Severity:** {{severity}}
  - **Migration Required:** {{migration_required}}
{{/each}}

### Dependency Updates
{{#each dependency_updates}}
- **{{package_name}}**: {{old_version}} → {{new_version}}
  - **Breaking:** {{is_breaking}}
  - **Security Fix:** {{is_security_fix}}
  - **Impact:** {{impact_description}}
{{/each}}

## Documentation Impact

### Documentation Changes
- **Documentation Commits:** {{docs_commits}}
- **API Documentation Updates:** {{api_docs_updates}}
- **README Changes:** {{readme_changes}}
- **Changelog Updates:** {{changelog_updates}}

### Coverage Analysis
- **Code Documentation Ratio:** {{code_docs_ratio}}%
- **API Documentation Coverage:** {{api_docs_coverage}}%
- **Example Code Updates:** {{example_updates}}

## Compliance and Standards

### Coding Standards
- **Style Guide Compliance:** {{style_compliance}}%
- **Linting Violations:** {{linting_violations}}
- **Formatter Consistency:** {{formatter_consistency}}%

### Process Compliance
- **Commit Message Standards:** {{commit_msg_compliance}}%
- **Branch Naming Convention:** {{branch_naming_compliance}}%
- **PR Template Usage:** {{pr_template_usage}}%

## Risk Assessment

### High-Risk Changes
{{#each high_risk_changes}}
- **{{commit_sha}}**: {{description}}
  - **Risk Level:** {{risk_level}}
  - **Mitigation:** {{mitigation_strategy}}
  - **Rollback Plan:** {{rollback_available}}
{{/each}}

### Code Hotspots
| File | Change Frequency | Defect Density | Risk Score |
|------|------------------|----------------|------------|
{{#each hotspots}}
| {{file_path}} | {{change_count}} | {{defect_count}} | {{risk_score}} |
{{/each}}

## Recommendations

### Immediate Actions
{{#each immediate_actions}}
- **{{priority}}**: {{description}}
  - **Impact:** {{impact}}
  - **Effort:** {{effort_estimate}}
{{/each}}

### Long-term Improvements
{{#each long_term_improvements}}
- **{{area}}**: {{recommendation}}
  - **Benefits:** {{expected_benefits}}
  - **Timeline:** {{estimated_timeline}}
{{/each}}

## Appendix

### Methodology
- **Analysis Tools:** {{analysis_tools}}
- **Data Sources:** {{data_sources}}
- **Exclusions:** {{exclusions}}
- **Limitations:** {{limitations}}

### Raw Data
- **Commit Log:** [View Full Log]({{commit_log_url}})
- **Metrics Export:** [Download CSV]({{metrics_export_url}})
- **Detailed Report:** [Full Analysis]({{detailed_report_url}})

---
*Report generated by KGEN Analysis Engine v{{engine_version}} on {{generation_timestamp}}*