# Performance Metrics Report Template

---
title: "Performance Metrics Report"
version: "1.0.0"
report_id: "{{report_id}}"
generated_at: "{{timestamp}}"
project: "{{project_name}}"
environment: "{{environment}}"
measurement_period: "{{start_time}} to {{end_time}}"
baseline_version: "{{baseline_version}}"
current_version: "{{current_version}}"
---

## Performance Overview

**Report ID:** {{report_id}}
**Project:** {{project_name}}
**Environment:** {{environment}}
**Measurement Period:** {{measurement_period}}
**Baseline Version:** {{baseline_version}}
**Current Version:** {{current_version}}
**Data Points:** {{total_measurements}}

### Executive Summary
- **Overall Performance Score:** {{performance_score}}/100
- **Performance Change:** {{performance_change}}% vs baseline
- **Critical Issues:** {{critical_issues}} identified
- **Optimization Opportunities:** {{optimization_count}}
- **SLA Compliance:** {{sla_compliance}}%

## System Performance Metrics

### CPU Performance
| Metric | Current | Baseline | Change | Status |
|--------|---------|----------|--------|--------|
| Average CPU Usage | {{avg_cpu}}% | {{baseline_cpu}}% | {{cpu_change}}% | {{cpu_status}} |
| Peak CPU Usage | {{peak_cpu}}% | {{baseline_peak_cpu}}% | {{peak_cpu_change}}% | {{peak_cpu_status}} |
| CPU Efficiency | {{cpu_efficiency}}% | {{baseline_cpu_efficiency}}% | {{cpu_eff_change}}% | {{cpu_eff_status}} |

### Memory Performance
| Metric | Current | Baseline | Change | Status |
|--------|---------|----------|--------|--------|
| Average Memory Usage | {{avg_memory}} MB | {{baseline_memory}} MB | {{memory_change}}% | {{memory_status}} |
| Peak Memory Usage | {{peak_memory}} MB | {{baseline_peak_memory}} MB | {{peak_memory_change}}% | {{peak_memory_status}} |
| Memory Efficiency | {{memory_efficiency}}% | {{baseline_memory_efficiency}}% | {{memory_eff_change}}% | {{memory_eff_status}} |
| Garbage Collection | {{gc_frequency}} cycles/min | {{baseline_gc}} cycles/min | {{gc_change}}% | {{gc_status}} |

### Disk I/O Performance
| Metric | Current | Baseline | Change | Status |
|--------|---------|----------|--------|--------|
| Read Throughput | {{read_throughput}} MB/s | {{baseline_read}} MB/s | {{read_change}}% | {{read_status}} |
| Write Throughput | {{write_throughput}} MB/s | {{baseline_write}} MB/s | {{write_change}}% | {{write_status}} |
| IOPS | {{iops}} | {{baseline_iops}} | {{iops_change}}% | {{iops_status}} |
| Latency | {{io_latency}} ms | {{baseline_io_latency}} ms | {{latency_change}}% | {{latency_status}} |

## Application Performance

### Response Time Analysis
| Operation | P50 | P95 | P99 | P99.9 | SLA | Status |
|-----------|-----|-----|-----|--------|-----|--------|
{{#each operations}}
| {{operation_name}} | {{p50}}ms | {{p95}}ms | {{p99}}ms | {{p999}}ms | {{sla}}ms | {{status}} |
{{/each}}

### Throughput Metrics
| Service | Current RPS | Baseline RPS | Change | Peak RPS | Capacity |
|---------|-------------|--------------|--------|----------|----------|
{{#each services}}
| {{service_name}} | {{current_rps}} | {{baseline_rps}} | {{rps_change}}% | {{peak_rps}} | {{capacity_utilization}}% |
{{/each}}

### Error Rate Analysis
| Component | Error Rate | Baseline | Change | Error Types | Impact |
|-----------|------------|----------|--------|-------------|--------|
{{#each components}}
| {{component_name}} | {{error_rate}}% | {{baseline_error_rate}}% | {{error_change}}% | {{error_types}} | {{impact_level}} |
{{/each}}

## Database Performance

### Query Performance
| Query Type | Avg Duration | P95 Duration | Executions/min | Baseline | Change |
|------------|--------------|--------------|----------------|----------|--------|
{{#each queries}}
| {{query_type}} | {{avg_duration}}ms | {{p95_duration}}ms | {{executions_per_min}} | {{baseline_duration}}ms | {{duration_change}}% |
{{/each}}

### Database Health
- **Connection Pool Usage:** {{connection_pool_usage}}%
- **Active Connections:** {{active_connections}}/{{max_connections}}
- **Lock Wait Time:** {{lock_wait_time}}ms (avg)
- **Deadlock Rate:** {{deadlock_rate}} per hour
- **Buffer Hit Ratio:** {{buffer_hit_ratio}}%

### Slow Queries
{{#each slow_queries}}
#### Query {{loop.index}}
- **Duration:** {{duration}}ms
- **Executions:** {{execution_count}}
- **Query:** `{{query_text}}`
- **Impact:** {{performance_impact}}
- **Optimization:** {{optimization_suggestion}}
{{/each}}

## Network Performance

### Network Latency
| Endpoint | Average | P95 | P99 | Baseline | Change |
|----------|---------|-----|-----|----------|--------|
{{#each endpoints}}
| {{endpoint_name}} | {{avg_latency}}ms | {{p95_latency}}ms | {{p99_latency}}ms | {{baseline_latency}}ms | {{latency_change}}% |
{{/each}}

### Bandwidth Utilization
- **Inbound Bandwidth:** {{inbound_bandwidth}} Mbps ({{inbound_utilization}}% of capacity)
- **Outbound Bandwidth:** {{outbound_bandwidth}} Mbps ({{outbound_utilization}}% of capacity)
- **Peak Usage:** {{peak_bandwidth}} Mbps at {{peak_time}}
- **Network Efficiency:** {{network_efficiency}}%

## Frontend Performance

### User Experience Metrics
| Metric | Current | Target | Baseline | Status |
|--------|---------|--------|----------|--------|
| First Contentful Paint | {{fcp}}ms | {{fcp_target}}ms | {{baseline_fcp}}ms | {{fcp_status}} |
| Largest Contentful Paint | {{lcp}}ms | {{lcp_target}}ms | {{baseline_lcp}}ms | {{lcp_status}} |
| First Input Delay | {{fid}}ms | {{fid_target}}ms | {{baseline_fid}}ms | {{fid_status}} |
| Cumulative Layout Shift | {{cls}} | {{cls_target}} | {{baseline_cls}} | {{cls_status}} |
| Total Blocking Time | {{tbt}}ms | {{tbt_target}}ms | {{baseline_tbt}}ms | {{tbt_status}} |

### Resource Loading
| Resource Type | Count | Size | Load Time | Cache Hit Rate |
|---------------|-------|------|-----------|----------------|
{{#each resources}}
| {{resource_type}} | {{count}} | {{total_size}} KB | {{load_time}}ms | {{cache_hit_rate}}% |
{{/each}}

### Bundle Analysis
- **Main Bundle Size:** {{main_bundle_size}} KB
- **Vendor Bundle Size:** {{vendor_bundle_size}} KB
- **Code Splitting Efficiency:** {{code_splitting_efficiency}}%
- **Tree Shaking Effectiveness:** {{tree_shaking_effectiveness}}%

## Load Testing Results

### Load Test Summary
- **Test Duration:** {{load_test_duration}}
- **Virtual Users:** {{virtual_users}}
- **RPS Target:** {{target_rps}}
- **RPS Achieved:** {{achieved_rps}}
- **Success Rate:** {{load_test_success_rate}}%

### Stress Test Results
| Metric | Light Load | Normal Load | Heavy Load | Stress Load |
|--------|------------|-------------|------------|-------------|
| Response Time | {{light_response}}ms | {{normal_response}}ms | {{heavy_response}}ms | {{stress_response}}ms |
| Throughput | {{light_throughput}} RPS | {{normal_throughput}} RPS | {{heavy_throughput}} RPS | {{stress_throughput}} RPS |
| Error Rate | {{light_errors}}% | {{normal_errors}}% | {{heavy_errors}}% | {{stress_errors}}% |
| CPU Usage | {{light_cpu}}% | {{normal_cpu}}% | {{heavy_cpu}}% | {{stress_cpu}}% |

### Breaking Point Analysis
- **Breaking Point:** {{breaking_point}} concurrent users
- **Degradation Start:** {{degradation_start}} concurrent users
- **Recovery Time:** {{recovery_time}} seconds
- **Failure Mode:** {{failure_mode}}

## Performance Hotspots

### CPU Hotspots
{{#each cpu_hotspots}}
#### {{function_name}}
- **CPU Usage:** {{cpu_percentage}}% of total
- **Execution Time:** {{execution_time}}ms average
- **Call Frequency:** {{call_frequency}} calls/sec
- **Optimization Potential:** {{optimization_potential}}
- **Recommended Action:** {{recommended_action}}
{{/each}}

### Memory Hotspots
{{#each memory_hotspots}}
#### {{component_name}}
- **Memory Usage:** {{memory_usage}} MB
- **Growth Rate:** {{growth_rate}} MB/hour
- **Leak Risk:** {{leak_risk}}
- **Optimization:** {{optimization_suggestion}}
{{/each}}

## Performance Trends

### 30-Day Performance Trend
| Date | Performance Score | Response Time | Throughput | Error Rate |
|------|-------------------|---------------|------------|------------|
{{#each trend_data}}
| {{date}} | {{performance_score}} | {{response_time}}ms | {{throughput}} RPS | {{error_rate}}% |
{{/each}}

### Trend Analysis
- **Performance Score Trend:** {{performance_trend}} ({{trend_direction}})
- **Response Time Trend:** {{response_time_trend}} ({{rt_trend_direction}})
- **Throughput Trend:** {{throughput_trend}} ({{tp_trend_direction}})
- **Stability Trend:** {{stability_trend}} ({{stability_direction}})

## Capacity Planning

### Current Capacity
- **CPU Capacity:** {{cpu_capacity_utilization}}% utilized
- **Memory Capacity:** {{memory_capacity_utilization}}% utilized
- **Storage Capacity:** {{storage_capacity_utilization}}% utilized
- **Network Capacity:** {{network_capacity_utilization}}% utilized

### Growth Projections
| Resource | Current Usage | 30-Day Projection | 90-Day Projection | Capacity Limit |
|----------|---------------|-------------------|-------------------|----------------|
| CPU | {{current_cpu}}% | {{projected_cpu_30}}% | {{projected_cpu_90}}% | {{cpu_limit}}% |
| Memory | {{current_memory}}% | {{projected_memory_30}}% | {{projected_memory_90}}% | {{memory_limit}}% |
| Storage | {{current_storage}}% | {{projected_storage_30}}% | {{projected_storage_90}}% | {{storage_limit}}% |

### Scaling Recommendations
{{#each scaling_recommendations}}
- **Resource:** {{resource_type}}
- **Recommended Action:** {{action}}
- **Timeline:** {{timeline}}
- **Estimated Cost:** {{cost_estimate}}
- **Risk of Inaction:** {{risk_level}}
{{/each}}

## SLA Compliance

### SLA Metrics
| SLA | Target | Current | Compliance | Status |
|-----|--------|---------|------------|--------|
{{#each sla_metrics}}
| {{sla_name}} | {{target}} | {{current}} | {{compliance}}% | {{status}} |
{{/each}}

### SLA Violations
{{#each sla_violations}}
#### {{violation_type}}
- **Time:** {{violation_time}}
- **Duration:** {{violation_duration}}
- **Impact:** {{impact_description}}
- **Root Cause:** {{root_cause}}
- **Resolution:** {{resolution_action}}
{{/each}}

## Optimization Recommendations

### High Priority
{{#each high_priority_optimizations}}
#### {{optimization_title}}
- **Current Impact:** {{current_impact}}
- **Expected Improvement:** {{expected_improvement}}
- **Implementation Effort:** {{effort_level}}
- **ROI:** {{roi_estimate}}
- **Implementation Plan:** {{implementation_plan}}
{{/each}}

### Medium Priority
{{#each medium_priority_optimizations}}
#### {{optimization_title}}
- **Potential Benefit:** {{potential_benefit}}
- **Effort Required:** {{effort_required}}
- **Risk Level:** {{risk_level}}
{{/each}}

## Infrastructure Recommendations

### Immediate Actions
{{#each immediate_actions}}
- **Priority {{priority}}**: {{action_description}}
  - **Impact:** {{impact_estimate}}
  - **Cost:** {{cost_estimate}}
  - **Timeline:** {{implementation_timeline}}
{{/each}}

### Long-term Improvements
{{#each long_term_improvements}}
- **Area:** {{improvement_area}}
- **Recommendation:** {{recommendation}}
- **Expected ROI:** {{expected_roi}}
- **Implementation Phases:** {{implementation_phases}}
{{/each}}

## Monitoring and Alerting

### Current Alert Status
| Alert | Threshold | Current Value | Status | Last Triggered |
|-------|-----------|---------------|--------|----------------|
{{#each alerts}}
| {{alert_name}} | {{threshold}} | {{current_value}} | {{status}} | {{last_triggered}} |
{{/each}}

### Recommended Monitoring Improvements
{{#each monitoring_improvements}}
- **Metric:** {{metric_name}}
- **Current Coverage:** {{current_coverage}}
- **Recommended Enhancement:** {{enhancement}}
- **Business Impact:** {{business_impact}}
{{/each}}

## Technical Debt Impact

### Performance-Related Technical Debt
{{#each tech_debt_items}}
#### {{debt_item}}
- **Performance Impact:** {{performance_impact}}
- **Maintenance Cost:** {{maintenance_cost}}
- **Recommended Resolution:** {{resolution_plan}}
- **Priority:** {{priority_level}}
{{/each}}

## Appendix

### Methodology
- **Measurement Tools:** {{measurement_tools}}
- **Data Collection Period:** {{collection_period}}
- **Sampling Rate:** {{sampling_rate}}
- **Statistical Methods:** {{statistical_methods}}

### Raw Data Sources
- **Performance Logs:** [Download]({{logs_url}})
- **Metrics Export:** [CSV Export]({{metrics_export_url}})
- **Benchmark Results:** [Detailed Results]({{benchmark_url}})
- **Profiling Data:** [Profiler Output]({{profiler_url}})

### Environment Details
- **Operating System:** {{os_version}}
- **Runtime Version:** {{runtime_version}}
- **Hardware Configuration:** {{hardware_config}}
- **Network Configuration:** {{network_config}}

---
*Report generated by KGEN Performance Engine v{{engine_version}} on {{generation_timestamp}}*
*Next performance assessment scheduled: {{next_assessment_time}}*