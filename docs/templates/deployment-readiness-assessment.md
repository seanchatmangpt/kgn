# Deployment Readiness Assessment Template

---
title: "Deployment Readiness Assessment"
version: "1.0.0"
assessment_id: "{{assessment_id}}"
generated_at: "{{timestamp}}"
project: "{{project_name}}"
version: "{{deployment_version}}"
environment: "{{target_environment}}"
assessor: "{{assessor_name}}"
assessment_date: "{{assessment_date}}"
deployment_date: "{{planned_deployment_date}}"
---

## Assessment Overview

**Assessment ID:** {{assessment_id}}
**Project:** {{project_name}}
**Version:** {{deployment_version}}
**Target Environment:** {{target_environment}}
**Assessor:** {{assessor_name}}
**Assessment Date:** {{assessment_date}}
**Planned Deployment:** {{planned_deployment_date}}
**Risk Level:** {{overall_risk_level}}

### Executive Summary
{{executive_summary}}

### Readiness Score
**Overall Readiness:** {{readiness_score}}/100

| Category | Score | Status | Critical Issues |
|----------|--------|--------|----------------|
| Code Quality | {{code_quality_score}}/100 | {{code_quality_status}} | {{code_quality_issues}} |
| Testing | {{testing_score}}/100 | {{testing_status}} | {{testing_issues}} |
| Security | {{security_score}}/100 | {{security_status}} | {{security_issues}} |
| Performance | {{performance_score}}/100 | {{performance_status}} | {{performance_issues}} |
| Infrastructure | {{infrastructure_score}}/100 | {{infrastructure_status}} | {{infrastructure_issues}} |
| Documentation | {{documentation_score}}/100 | {{documentation_status}} | {{documentation_issues}} |

## Code Quality Assessment

### Static Code Analysis
- **Code Coverage:** {{code_coverage}}% (Target: {{coverage_target}}%)
- **Cyclomatic Complexity:** {{cyclomatic_complexity}} (Threshold: {{complexity_threshold}})
- **Technical Debt Ratio:** {{tech_debt_ratio}}% (Target: <{{tech_debt_target}}%)
- **Code Duplication:** {{code_duplication}}% (Threshold: {{duplication_threshold}}%)
- **Maintainability Index:** {{maintainability_index}}/100

### Code Review Status
| Component | Reviews Completed | Approval Rate | Open Issues | Critical Issues |
|-----------|-------------------|---------------|-------------|-----------------|
{{#each components}}
| {{component_name}} | {{reviews_completed}}/{{total_reviews}} | {{approval_rate}}% | {{open_issues}} | {{critical_issues}} |
{{/each}}

### Quality Gates
{{#each quality_gates}}
#### {{gate_name}}
- **Status:** {{gate_status}}
- **Threshold:** {{gate_threshold}}
- **Current Value:** {{current_value}}
- **Action Required:** {{action_required}}
{{/each}}

### Code Quality Issues
{{#each code_issues}}
#### {{issue_severity}}: {{issue_title}}
- **File:** {{file_path}}:{{line_number}}
- **Category:** {{issue_category}}
- **Impact:** {{impact_description}}
- **Resolution:** {{resolution_plan}}
- **Owner:** {{assigned_to}}
{{/each}}

## Testing Assessment

### Test Coverage Analysis
- **Overall Test Coverage:** {{overall_coverage}}%
- **Unit Test Coverage:** {{unit_test_coverage}}%
- **Integration Test Coverage:** {{integration_test_coverage}}%
- **E2E Test Coverage:** {{e2e_test_coverage}}%
- **Critical Path Coverage:** {{critical_path_coverage}}%

### Test Execution Results
| Test Type | Total | Passed | Failed | Skipped | Duration | Status |
|-----------|-------|--------|--------|---------|----------|--------|
| Unit Tests | {{unit_total}} | {{unit_passed}} | {{unit_failed}} | {{unit_skipped}} | {{unit_duration}} | {{unit_status}} |
| Integration | {{integration_total}} | {{integration_passed}} | {{integration_failed}} | {{integration_skipped}} | {{integration_duration}} | {{integration_status}} |
| E2E Tests | {{e2e_total}} | {{e2e_passed}} | {{e2e_failed}} | {{e2e_skipped}} | {{e2e_duration}} | {{e2e_status}} |
| Performance | {{perf_total}} | {{perf_passed}} | {{perf_failed}} | {{perf_skipped}} | {{perf_duration}} | {{perf_status}} |
| Security | {{security_total}} | {{security_passed}} | {{security_failed}} | {{security_skipped}} | {{security_duration}} | {{security_status}} |

### BDD Test Status (vitest-cucumber)
{{#each bdd_features}}
#### Feature: {{feature_name}}
- **Scenarios:** {{total_scenarios}}
- **Passed:** {{passed_scenarios}}
- **Failed:** {{failed_scenarios}}
- **Coverage:** {{feature_coverage}}%
- **Status:** {{feature_status}}
{{/each}}

### Failed Test Analysis
{{#each failed_tests}}
#### ❌ {{test_name}}
- **Type:** {{test_type}}
- **Failure Reason:** {{failure_reason}}
- **Impact:** {{failure_impact}}
- **Resolution Plan:** {{resolution_plan}}
- **ETA:** {{estimated_fix_time}}
{{/each}}

### Test Environment Validation
- **Environment Parity:** {{env_parity_score}}%
- **Data Consistency:** {{data_consistency_status}}
- **Service Dependencies:** {{dependency_status}}
- **Configuration Validation:** {{config_validation_status}}

## Security Assessment

### Security Scanning Results
| Scan Type | Vulnerabilities Found | Critical | High | Medium | Low |
|-----------|----------------------|----------|------|---------|-----|
| SAST | {{sast_total}} | {{sast_critical}} | {{sast_high}} | {{sast_medium}} | {{sast_low}} |
| DAST | {{dast_total}} | {{dast_critical}} | {{dast_high}} | {{dast_medium}} | {{dast_low}} |
| SCA | {{sca_total}} | {{sca_critical}} | {{sca_high}} | {{sca_medium}} | {{sca_low}} |
| Container | {{container_total}} | {{container_critical}} | {{container_high}} | {{container_medium}} | {{container_low}} |

### Critical Security Issues
{{#each critical_security_issues}}
#### 🚨 {{vulnerability_title}}
- **Severity:** {{severity_level}}
- **CVSS Score:** {{cvss_score}}
- **Component:** {{affected_component}}
- **Description:** {{vulnerability_description}}
- **Remediation:** {{remediation_plan}}
- **Status:** {{remediation_status}}
{{/each}}

### Security Checklist
| Security Control | Status | Notes |
|------------------|--------|-------|
{{#each security_controls}}
| {{control_name}} | {{control_status}} | {{control_notes}} |
{{/each}}

### Compliance Status
{{#each compliance_frameworks}}
#### {{framework_name}}
- **Compliance Score:** {{compliance_score}}%
- **Required Controls:** {{required_controls}}
- **Implemented Controls:** {{implemented_controls}}
- **Gap Analysis:** {{gap_analysis}}
{{/each}}

## Performance Assessment

### Performance Test Results
| Metric | Current | Baseline | Target | Status |
|--------|---------|----------|--------|--------|
| Response Time (P95) | {{response_time_p95}}ms | {{baseline_response}}ms | {{target_response}}ms | {{response_status}} |
| Throughput | {{current_throughput}} RPS | {{baseline_throughput}} RPS | {{target_throughput}} RPS | {{throughput_status}} |
| Error Rate | {{current_error_rate}}% | {{baseline_error_rate}}% | {{target_error_rate}}% | {{error_rate_status}} |
| CPU Usage | {{cpu_usage}}% | {{baseline_cpu}}% | {{target_cpu}}% | {{cpu_status}} |
| Memory Usage | {{memory_usage}}% | {{baseline_memory}}% | {{target_memory}}% | {{memory_status}} |

### Load Testing Results
- **Test Duration:** {{load_test_duration}}
- **Virtual Users:** {{virtual_users}}
- **Success Rate:** {{load_test_success_rate}}%
- **Peak Performance:** {{peak_performance}} RPS
- **Breaking Point:** {{breaking_point}} concurrent users

### Performance Issues
{{#each performance_issues}}
#### {{issue_title}}
- **Severity:** {{issue_severity}}
- **Current Impact:** {{current_impact}}
- **Expected Impact:** {{expected_impact}}
- **Mitigation:** {{mitigation_plan}}
{{/each}}

## Infrastructure Assessment

### Infrastructure Readiness
| Component | Status | Capacity | Utilization | Health Score |
|-----------|--------|----------|-------------|--------------|
{{#each infrastructure_components}}
| {{component_name}} | {{component_status}} | {{component_capacity}} | {{utilization_percent}}% | {{health_score}}/100 |
{{/each}}

### Environment Configuration
- **Environment Parity:** {{env_parity_percentage}}%
- **Configuration Drift:** {{config_drift_status}}
- **Secret Management:** {{secret_mgmt_status}}
- **Network Security:** {{network_security_status}}

### Scalability Assessment
- **Auto-scaling Configuration:** {{autoscaling_status}}
- **Resource Limits:** {{resource_limits_status}}
- **Load Balancer Health:** {{load_balancer_status}}
- **Database Scaling:** {{db_scaling_status}}

### Monitoring and Observability
| Monitoring Area | Coverage | Alert Configuration | Dashboard Status |
|-----------------|----------|-------------------|------------------|
{{#each monitoring_areas}}
| {{area_name}} | {{coverage_percent}}% | {{alert_status}} | {{dashboard_status}} |
{{/each}}

## Documentation Assessment

### Documentation Completeness
| Document Type | Required | Available | Completeness | Quality Score |
|---------------|----------|-----------|--------------|---------------|
| API Documentation | {{api_docs_required}} | {{api_docs_available}} | {{api_docs_completeness}}% | {{api_docs_quality}}/10 |
| User Guide | {{user_guide_required}} | {{user_guide_available}} | {{user_guide_completeness}}% | {{user_guide_quality}}/10 |
| Admin Guide | {{admin_guide_required}} | {{admin_guide_available}} | {{admin_guide_completeness}}% | {{admin_guide_quality}}/10 |
| Runbooks | {{runbooks_required}} | {{runbooks_available}} | {{runbooks_completeness}}% | {{runbooks_quality}}/10 |
| Architecture Docs | {{arch_docs_required}} | {{arch_docs_available}} | {{arch_docs_completeness}}% | {{arch_docs_quality}}/10 |

### Documentation Gaps
{{#each documentation_gaps}}
- **Document:** {{document_name}}
- **Gap Description:** {{gap_description}}
- **Impact:** {{impact_level}}
- **Owner:** {{assigned_owner}}
- **ETA:** {{completion_eta}}
{{/each}}

## Deployment Strategy Assessment

### Deployment Plan Validation
- **Deployment Strategy:** {{deployment_strategy}}
- **Rollback Plan:** {{rollback_plan_status}}
- **Feature Flags:** {{feature_flags_status}}
- **Blue-Green Setup:** {{blue_green_status}}
- **Canary Configuration:** {{canary_config_status}}

### Deployment Checklist
| Task | Status | Owner | Notes |
|------|--------|-------|-------|
{{#each deployment_tasks}}
| {{task_name}} | {{task_status}} | {{task_owner}} | {{task_notes}} |
{{/each}}

### Risk Mitigation
{{#each deployment_risks}}
#### Risk: {{risk_title}}
- **Probability:** {{risk_probability}}
- **Impact:** {{risk_impact}}
- **Risk Score:** {{risk_score}}
- **Mitigation Strategy:** {{mitigation_strategy}}
- **Contingency Plan:** {{contingency_plan}}
{{/each}}

## Change Management Assessment

### Change Approval Status
- **Change Request ID:** {{change_request_id}}
- **Approval Status:** {{approval_status}}
- **Stakeholder Sign-off:** {{stakeholder_signoff}}
- **Technical Approval:** {{technical_approval}}
- **Business Approval:** {{business_approval}}

### Communication Plan
{{#each communication_items}}
- **Audience:** {{audience}}
- **Message:** {{message_content}}
- **Channel:** {{communication_channel}}
- **Timing:** {{communication_timing}}
- **Status:** {{communication_status}}
{{/each}}

## Business Readiness

### Business Validation
- **User Acceptance Testing:** {{uat_status}}
- **Business Process Validation:** {{business_process_status}}
- **Training Completion:** {{training_completion}}%
- **Support Team Readiness:** {{support_team_status}}

### Success Criteria
{{#each success_criteria}}
- **Metric:** {{success_metric}}
- **Target:** {{success_target}}
- **Measurement Method:** {{measurement_method}}
- **Acceptance Threshold:** {{acceptance_threshold}}
{{/each}}

## Go/No-Go Decision

### Go/No-Go Criteria
| Criteria | Weight | Score | Weighted Score | Status |
|----------|--------|-------|---------------|---------|
{{#each go_nogo_criteria}}
| {{criteria_name}} | {{weight}}% | {{score}}/100 | {{weighted_score}} | {{criteria_status}} |
{{/each}}

### Recommendation
**Final Recommendation:** {{final_recommendation}}

**Rationale:**
{{recommendation_rationale}}

### Conditions for Go-Live
{{#each go_live_conditions}}
- {{condition_description}}
{{/each}}

### Conditions for No-Go
{{#each no_go_conditions}}
- {{condition_description}}
{{/each}}

## Action Items

### Critical (Must Fix Before Deployment)
{{#each critical_actions}}
- **Action:** {{action_description}}
- **Owner:** {{action_owner}}
- **ETA:** {{action_eta}}
- **Status:** {{action_status}}
- **Impact if Not Fixed:** {{impact_if_not_fixed}}
{{/each}}

### High Priority (Should Fix Before Deployment)
{{#each high_priority_actions}}
- **Action:** {{action_description}}
- **Owner:** {{action_owner}}
- **ETA:** {{action_eta}}
- **Risk if Deferred:** {{risk_if_deferred}}
{{/each}}

### Medium Priority (Can be Fixed Post-Deployment)
{{#each medium_priority_actions}}
- **Action:** {{action_description}}
- **Owner:** {{action_owner}}
- **Target Date:** {{target_date}}
{{/each}}

## Post-Deployment Monitoring

### Key Metrics to Monitor
{{#each monitoring_metrics}}
- **Metric:** {{metric_name}}
- **Normal Range:** {{normal_range}}
- **Alert Threshold:** {{alert_threshold}}
- **Monitoring Frequency:** {{monitoring_frequency}}
{{/each}}

### Success Validation Plan
{{#each validation_steps}}
#### {{validation_step}}
- **Timeline:** {{validation_timeline}}
- **Success Criteria:** {{validation_criteria}}
- **Validation Method:** {{validation_method}}
- **Owner:** {{validation_owner}}
{{/each}}

## Stakeholder Sign-off

### Required Approvals
| Stakeholder | Role | Status | Date | Comments |
|-------------|------|--------|------|----------|
{{#each stakeholder_approvals}}
| {{stakeholder_name}} | {{stakeholder_role}} | {{approval_status}} | {{approval_date}} | {{approval_comments}} |
{{/each}}

### Final Assessment Summary
- **Assessment Completed:** {{assessment_completion_date}}
- **Overall Readiness Score:** {{final_readiness_score}}/100
- **Deployment Risk Level:** {{final_risk_level}}
- **Recommended Action:** {{recommended_action}}

---
**Assessment Status:** {{assessment_status}}
**Next Review Date:** {{next_review_date}}
**Assessor Signature:** {{assessor_signature}}
**Date:** {{signature_date}}

*Assessment generated by KGEN Deployment Readiness Engine v{{engine_version}} on {{generation_timestamp}}*