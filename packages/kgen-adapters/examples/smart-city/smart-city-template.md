---
apiVersion: kgen.frontmatter/v1
kind: SmartCityDashboard
version: "1.0.0"
description: "Smart City Real-Time Monitoring Dashboard"
csvPath: ./city-sensors.csv
baseIRI: http://smartcity.example.org/
queryName: monitoring
query: |
  PREFIX : <http://smartcity.example.org/>
  PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>

  SELECT
    ?zone
    ?sensor_type
    (COUNT(?reading) AS ?readingCount)
    (AVG(?value) AS ?avgValue)
    (MAX(?value) AS ?maxValue)
    (MIN(?value) AS ?minValue)
    (COUNT(IF(?alert_level = "critical", 1, ?nothing)) AS ?criticalAlerts)
    (COUNT(IF(?alert_level = "warning", 1, ?nothing)) AS ?warningAlerts)
  WHERE {
    ?reading a :SensorReading ;
             :zone ?zone ;
             :sensor_type ?sensor_type ;
             :value ?value ;
             :alert_level ?alert_level .
  }
  GROUP BY ?zone ?sensor_type
  ORDER BY ?zone DESC(?criticalAlerts)
---

# 🏙️ Smart City Monitoring Dashboard

{% set zones = queries.monitoring or [] %}

## 🚨 Alert Summary

{% set critical_total = zones | sum(attribute='criticalAlerts') %}
{% set warning_total = zones | sum(attribute='warningAlerts') %}

<div style="background: {% if critical_total > 0 %}#ffebee{% elif warning_total > 0 %}#fff3e0{% else %}#e8f5e9{% endif %}; padding: 15px; border-radius: 5px; margin: 20px 0;">

### Current Status
- 🔴 **Critical Alerts:** {{ critical_total }}
- 🟡 **Warning Alerts:** {{ warning_total }}
- 🟢 **Normal Readings:** {{ (zones | sum(attribute='readingCount')) - critical_total - warning_total }}

</div>

## 📍 Zone Analysis

{% set zones_grouped = {} %}
{% for reading in zones %}
  {% if reading.zone not in zones_grouped %}
    {% set _ = zones_grouped.update({reading.zone: []}) %}
  {% endif %}
  {% set _ = zones_grouped[reading.zone].append(reading) %}
{% endfor %}

{% for zone_name, zone_data in zones_grouped.items() %}
### {{ zone_name }} Zone

<table style="width: 100%; border-collapse: collapse;">
<tr style="background: #f5f5f5;">
<th>Sensor Type</th>
<th>Readings</th>
<th>Avg Value</th>
<th>Min-Max</th>
<th>Alerts</th>
</tr>
{% for sensor in zone_data %}
<tr>
<td>{{ sensor.sensor_type }}</td>
<td>{{ sensor.readingCount }}</td>
<td>{{ sensor.avgValue | round(1) }}</td>
<td>{{ sensor.minValue | round(1) }} - {{ sensor.maxValue | round(1) }}</td>
<td>
{% if sensor.criticalAlerts > 0 %}
🔴 {{ sensor.criticalAlerts }}
{% endif %}
{% if sensor.warningAlerts > 0 %}
🟡 {{ sensor.warningAlerts }}
{% endif %}
{% if sensor.criticalAlerts == 0 and sensor.warningAlerts == 0 %}
🟢 OK
{% endif %}
</td>
</tr>
{% endfor %}
</table>

{% endfor %}

## 🎯 Priority Actions

{% if critical_total > 0 %}
### 🔴 Critical Issues Requiring Immediate Attention:
{% for reading in zones %}
{% if reading.criticalAlerts > 0 %}
- **{{ reading.zone }}** - {{ reading.sensor_type }}: {{ reading.criticalAlerts }} critical alert(s)
{% endif %}
{% endfor %}
{% endif %}

{% if warning_total > 0 %}
### 🟡 Warning Conditions to Monitor:
{% for reading in zones %}
{% if reading.warningAlerts > 0 %}
- **{{ reading.zone }}** - {{ reading.sensor_type }}: {{ reading.warningAlerts }} warning(s)
{% endif %}
{% endfor %}
{% endif %}

## 📊 System Health Score

{% set health_score = 100 - (critical_total * 10) - (warning_total * 3) %}
{% if health_score < 0 %}{% set health_score = 0 %}{% endif %}

<div style="background: linear-gradient(90deg,
  {% if health_score >= 80 %}#4caf50{% elif health_score >= 60 %}#ff9800{% else %}#f44336{% endif %}
  {{ health_score }}%, #e0e0e0 {{ health_score }}%);
  padding: 10px; border-radius: 5px; color: white; font-weight: bold;">
  System Health: {{ health_score }}%
</div>

---
*Real-time monitoring powered by Mini-Engine IoT Analytics*
*Last Updated: {% if zones | length > 0 %}2024-01-15 09:00:00 UTC{% endif %}*