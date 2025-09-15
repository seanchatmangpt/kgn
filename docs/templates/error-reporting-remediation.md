# Error Reporting and Remediation Template

---
title: "Error Reporting and Remediation"
version: "1.0.0"
incident_id: "{{incident_id}}"
generated_at: "{{timestamp}}"
project: "{{project_name}}"
environment: "{{environment}}"
severity: "{{severity_level}}"
status: "{{current_status}}"
reporter: "{{reporter_name}}"
assignee: "{{assigned_to}}"
---

## Incident Overview

**Incident ID:** {{incident_id}}
**Project:** {{project_name}}
**Environment:** {{environment}}
**Severity:** {{severity_level}}
**Status:** {{current_status}}
**Reported By:** {{reporter_name}}
**Assigned To:** {{assigned_to}}
**Detected:** {{detection_time}}
**Last Updated:** {{last_update_time}}

### Quick Summary
{{error_summary}}

### Impact Assessment
- **Users Affected:** {{affected_users}}
- **Business Impact:** {{business_impact}}
- **System Components:** {{affected_components}}
- **Data Integrity:** {{data_integrity_status}}
- **SLA Impact:** {{sla_impact}}

## Error Details

### Primary Error
```
{{primary_error_message}}
```

### Error Classification
- **Error Type:** {{error_type}}
- **Error Category:** {{error_category}}
- **Component:** {{error_component}}
- **Subsystem:** {{error_subsystem}}
- **Error Code:** {{error_code}}

### Stack Trace
```
{{stack_trace}}
```

### Error Context
- **User Action:** {{user_action_context}}
- **Request ID:** {{request_id}}
- **Session ID:** {{session_id}}
- **User Agent:** {{user_agent}}
- **IP Address:** {{client_ip}}
- **Timestamp:** {{error_timestamp}}

## Root Cause Analysis

### Investigation Summary
{{investigation_summary}}

### Root Cause
{{root_cause_description}}

### Contributing Factors
{{#each contributing_factors}}
- **{{factor_type}}**: {{factor_description}}
  - **Impact Level:** {{impact_level}}
  - **Frequency:** {{frequency}}
{{/each}}

### Timeline of Events
| Time | Event | Component | Description |
|------|-------|-----------|-------------|
{{#each timeline_events}}
| {{timestamp}} | {{event_type}} | {{component}} | {{description}} |
{{/each}}

## Technical Analysis

### System State at Error Time
- **CPU Usage:** {{cpu_usage}}%
- **Memory Usage:** {{memory_usage}}%
- **Disk Usage:** {{disk_usage}}%
- **Network Latency:** {{network_latency}}ms
- **Database Connections:** {{db_connections}}/{{max_db_connections}}

### Related Log Entries
{{#each related_logs}}
#### {{log_level}} - {{log_timestamp}}
```
{{log_message}}
```
**Source:** {{log_source}}
**Component:** {{log_component}}
{{/each}}

### Database Analysis
{{#if database_involved}}
- **Query Involved:** `{{problematic_query}}`
- **Execution Time:** {{query_execution_time}}ms
- **Lock Timeouts:** {{lock_timeouts}}
- **Deadlocks:** {{deadlocks_detected}}
- **Connection Pool:** {{connection_pool_status}}
{{/if}}

### Network Analysis
{{#if network_involved}}
- **Request Size:** {{request_size}} bytes
- **Response Size:** {{response_size}} bytes
- **Network Errors:** {{network_errors}}
- **Timeout Occurred:** {{timeout_status}}
- **DNS Resolution:** {{dns_resolution_time}}ms
{{/if}}

## Error Pattern Analysis

### Error Frequency
- **First Occurrence:** {{first_occurrence}}
- **Last Occurrence:** {{last_occurrence}}
- **Total Occurrences:** {{total_occurrences}}
- **Peak Frequency:** {{peak_frequency}} errors/hour at {{peak_time}}

### Error Distribution
| Time Period | Error Count | Error Rate | Affected Users |
|-------------|-------------|------------|----------------|
{{#each error_distribution}}
| {{time_period}} | {{error_count}} | {{error_rate}} | {{affected_users}} |
{{/each}}

### Similar Errors
{{#each similar_errors}}
- **Error ID:** {{error_id}}
- **Similarity:** {{similarity_score}}%
- **Time:** {{occurrence_time}}
- **Status:** {{resolution_status}}
{{/each}}

## Impact Analysis

### User Impact
- **Total Users Affected:** {{total_affected_users}}
- **Premium Users Affected:** {{premium_users_affected}}
- **User Sessions Disrupted:** {{disrupted_sessions}}
- **User Complaints:** {{user_complaints}}

### Business Impact
- **Revenue Impact:** ${{revenue_impact}}
- **SLA Violations:** {{sla_violations}}
- **Customer Satisfaction Score:** {{customer_satisfaction_impact}}
- **Brand Reputation Risk:** {{reputation_risk_level}}

### System Impact
- **Services Affected:** {{affected_services}}
- **Performance Degradation:** {{performance_impact}}%
- **Cascade Failures:** {{cascade_failures}}
- **Data Loss:** {{data_loss_status}}

## Immediate Response Actions

### Actions Taken
{{#each immediate_actions}}
#### {{action_timestamp}} - {{action_type}}
- **Action:** {{action_description}}
- **Performed By:** {{performed_by}}
- **Result:** {{action_result}}
- **Notes:** {{action_notes}}
{{/each}}

### Rollback Actions
{{#if rollback_performed}}
- **Rollback Time:** {{rollback_time}}
- **Version Rolled Back From:** {{rollback_from_version}}
- **Version Rolled Back To:** {{rollback_to_version}}
- **Rollback Result:** {{rollback_result}}
- **Data Consistency:** {{data_consistency_post_rollback}}
{{/if}}

### Emergency Patches
{{#each emergency_patches}}
#### Patch {{patch_id}}
- **Description:** {{patch_description}}
- **Files Modified:** {{modified_files}}
- **Deployment Time:** {{deployment_time}}
- **Testing:** {{testing_performed}}
- **Verification:** {{verification_result}}
{{/each}}

## Long-term Remediation

### Permanent Fix
{{permanent_fix_description}}

### Implementation Plan
{{#each implementation_steps}}
#### Step {{step_number}}: {{step_title}}
- **Description:** {{step_description}}
- **Owner:** {{step_owner}}
- **Timeline:** {{step_timeline}}
- **Dependencies:** {{step_dependencies}}
- **Risk Level:** {{step_risk_level}}
{{/each}}

### Code Changes
{{#each code_changes}}
#### {{file_path}}
- **Change Type:** {{change_type}}
- **Lines Modified:** {{lines_modified}}
- **Function/Method:** {{function_name}}
- **Review Status:** {{review_status}}
- **Testing Status:** {{testing_status}}

```diff
{{code_diff}}
```
{{/each}}

### Testing Plan
{{#each testing_phases}}
#### {{phase_name}}
- **Test Type:** {{test_type}}
- **Test Cases:** {{test_cases}}
- **Success Criteria:** {{success_criteria}}
- **Owner:** {{test_owner}}
- **Timeline:** {{test_timeline}}
{{/each}}

## Prevention Measures

### Monitoring Improvements
{{#each monitoring_improvements}}
- **Metric:** {{metric_name}}
- **Alert Threshold:** {{alert_threshold}}
- **Implementation:** {{implementation_plan}}
- **Priority:** {{priority_level}}
{{/each}}

### Code Quality Improvements
{{#each code_quality_improvements}}
- **Area:** {{improvement_area}}
- **Current Gap:** {{current_gap}}
- **Proposed Solution:** {{proposed_solution}}
- **Implementation Effort:** {{effort_estimate}}
{{/each}}

### Process Improvements
{{#each process_improvements}}
- **Process:** {{process_name}}
- **Current Issue:** {{current_issue}}
- **Improvement:** {{improvement_description}}
- **Expected Benefit:** {{expected_benefit}}
{{/each}}

## Testing and Validation

### Test Results
{{#each test_results}}
#### {{test_name}}
- **Test Type:** {{test_type}}
- **Status:** {{test_status}}
- **Execution Time:** {{execution_time}}
- **Result:** {{test_result}}
- **Notes:** {{test_notes}}
{{/each}}

### Regression Testing
- **Tests Executed:** {{regression_tests_count}}
- **Tests Passed:** {{regression_tests_passed}}
- **Tests Failed:** {{regression_tests_failed}}
- **Coverage:** {{regression_coverage}}%

### Performance Testing
- **Load Test Result:** {{load_test_result}}
- **Stress Test Result:** {{stress_test_result}}
- **Performance Impact:** {{performance_impact}}
- **Memory Leaks:** {{memory_leak_status}}

## Deployment Plan

### Deployment Strategy
{{deployment_strategy_description}}

### Deployment Phases
{{#each deployment_phases}}
#### Phase {{phase_number}}: {{phase_name}}
- **Environment:** {{target_environment}}
- **Rollout Percentage:** {{rollout_percentage}}%
- **Success Criteria:** {{success_criteria}}
- **Rollback Trigger:** {{rollback_trigger}}
- **Timeline:** {{phase_timeline}}
{{/each}}

### Risk Mitigation
{{#each risk_mitigations}}
- **Risk:** {{risk_description}}
- **Probability:** {{risk_probability}}
- **Impact:** {{risk_impact}}
- **Mitigation:** {{mitigation_strategy}}
{{/each}}

## Communication Plan

### Stakeholder Communication
{{#each stakeholder_communications}}
#### {{stakeholder_group}}
- **Contact Method:** {{contact_method}}
- **Message Template:** {{message_template}}
- **Frequency:** {{communication_frequency}}
- **Escalation Criteria:** {{escalation_criteria}}
{{/each}}

### User Communication
- **Status Page Updated:** {{status_page_updated}}
- **User Notification:** {{user_notification_sent}}
- **Support Team Briefed:** {{support_team_briefed}}
- **Documentation Updated:** {{documentation_updated}}

## Metrics and KPIs

### Recovery Metrics
- **Mean Time to Detection (MTTD):** {{mttd}}
- **Mean Time to Resolution (MTTR):** {{mttr}}
- **Recovery Point Objective (RPO):** {{rpo}}
- **Recovery Time Objective (RTO):** {{rto}}

### Quality Metrics
- **Defect Escape Rate:** {{defect_escape_rate}}%
- **Code Coverage Post-Fix:** {{code_coverage}}%
- **Test Effectiveness:** {{test_effectiveness}}%
- **Customer Satisfaction Recovery:** {{satisfaction_recovery}}

## Lessons Learned

### What Went Well
{{#each what_went_well}}
- {{positive_outcome}}
{{/each}}

### What Could Be Improved
{{#each improvements_needed}}
- **Area:** {{improvement_area}}
- **Current State:** {{current_state}}
- **Desired State:** {{desired_state}}
- **Action Items:** {{action_items}}
{{/each}}

### Knowledge Transfer
{{#each knowledge_items}}
- **Knowledge Area:** {{knowledge_area}}
- **Documentation Created:** {{documentation_link}}
- **Training Required:** {{training_requirements}}
- **Team Members Trained:** {{trained_members}}
{{/each}}

## Follow-up Actions

### Short-term Actions (1-2 weeks)
{{#each short_term_actions}}
- **Action:** {{action_description}}
- **Owner:** {{action_owner}}
- **Due Date:** {{due_date}}
- **Status:** {{action_status}}
{{/each}}

### Medium-term Actions (1-3 months)
{{#each medium_term_actions}}
- **Action:** {{action_description}}
- **Owner:** {{action_owner}}
- **Due Date:** {{due_date}}
- **Priority:** {{action_priority}}
{{/each}}

### Long-term Actions (3+ months)
{{#each long_term_actions}}
- **Action:** {{action_description}}
- **Owner:** {{action_owner}}
- **Quarter:** {{target_quarter}}
- **Investment Required:** {{investment_required}}
{{/each}}

## Appendix

### Related Documentation
- **Runbook:** [Link]({{runbook_url}})
- **Architecture Docs:** [Link]({{architecture_docs_url}})
- **API Documentation:** [Link]({{api_docs_url}})
- **Monitoring Dashboard:** [Link]({{monitoring_dashboard_url}})

### External References
{{#each external_references}}
- **{{reference_type}}:** [{{reference_title}}]({{reference_url}})
{{/each}}

### Change Requests
{{#each change_requests}}
- **CR ID:** {{cr_id}}
- **Status:** {{cr_status}}
- **Link:** [View CR]({{cr_url}})
{{/each}}

---
**Incident Status:** {{final_status}}
**Resolution Time:** {{total_resolution_time}}
**Next Review Date:** {{next_review_date}}

*Report generated by KGEN Error Management System v{{engine_version}} on {{generation_timestamp}}*