---
apiVersion: kgen.frontmatter/v1
kind: EducationAnalytics
version: "1.0.0"
description: "Student Learning Analytics Dashboard"
csvPath: ./student-progress.csv
baseIRI: http://education.example.org/
queryName: analytics
query: |
  PREFIX : <http://education.example.org/>
  PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>

  SELECT
    ?course
    (COUNT(DISTINCT ?student_id) AS ?enrolledStudents)
    (COUNT(?module) AS ?modulesCompleted)
    (AVG(?score) AS ?avgScore)
    (AVG(?time_spent_hours) AS ?avgTimeSpent)
    (AVG(?attempts) AS ?avgAttempts)
    (COUNT(IF(?grade = "A", 1, ?nothing)) AS ?gradeA)
    (COUNT(IF(?grade = "B", 1, ?nothing)) AS ?gradeB)
    (COUNT(IF(?grade = "C", 1, ?nothing)) AS ?gradeC)
    (COUNT(IF(?engagement_level = "High", 1, ?nothing)) AS ?highEngagement)
  WHERE {
    ?progress a :Progress ;
              :student_id ?student_id ;
              :course ?course ;
              :module ?module ;
              :score ?score ;
              :time_spent_hours ?time_spent_hours ;
              :attempts ?attempts ;
              :grade ?grade ;
              :engagement_level ?engagement_level .
  }
  GROUP BY ?course
  ORDER BY DESC(?avgScore)
---

# 🎓 Student Learning Analytics Dashboard

{% set courses = queries.analytics or [] %}

## 📚 Academic Performance Overview

**Reporting Period:** January 2024

### 📊 Summary Statistics
- **Active Courses:** {{ courses | length }}
- **Total Module Completions:** {{ courses | sum(attribute='modulesCompleted') }}
- **Overall Average Score:** {{ (courses | sum(attribute='avgScore')) / (courses | length) | round(1) }}%

## 🏆 Course Performance Analysis

{% for course in courses %}
### {{ loop.index }}. {{ course.course }}

<div style="background: #f8f9fa; padding: 15px; border-left: 4px solid {% if course.avgScore >= 90 %}#4caf50{% elif course.avgScore >= 80 %}#2196f3{% elif course.avgScore >= 70 %}#ff9800{% else %}#f44336{% endif %}; margin: 10px 0;">

#### 📈 Key Metrics
- **Enrolled Students:** {{ course.enrolledStudents }}
- **Modules Completed:** {{ course.modulesCompleted }}
- **Average Score:** {{ course.avgScore | round(1) }}%
- **Avg. Time per Module:** {{ course.avgTimeSpent | round(1) }} hours
- **Avg. Attempts:** {{ course.avgAttempts | round(1) }}

#### 🎯 Grade Distribution
<div style="display: flex; gap: 20px;">
  <span>🏆 A: {{ course.gradeA }}</span>
  <span>⭐ B: {{ course.gradeB }}</span>
  <span>✅ C: {{ course.gradeC }}</span>
</div>

#### 💡 Engagement Level
- **High Engagement:** {{ course.highEngagement }} modules ({{ (course.highEngagement / course.modulesCompleted * 100) | round(0) }}%)
- **Performance Rating:** {% if course.avgScore >= 90 %}Outstanding{% elif course.avgScore >= 80 %}Excellent{% elif course.avgScore >= 70 %}Good{% else %}Needs Improvement{% endif %}

</div>
{% endfor %}

## 📊 Learning Insights

{% if courses | length > 0 %}
### Top Performing Courses
1. **Highest Average Score:** {{ courses[0].course }} ({{ courses[0].avgScore | round(1) }}%)
2. **Most Efficient Learning:** {% for c in courses %}{% if c.avgTimeSpent == (courses | min(attribute='avgTimeSpent')).avgTimeSpent %}{{ c.course }} ({{ c.avgTimeSpent | round(1) }} hrs/module){% endif %}{% endfor %}
3. **Best First-Attempt Success:** {% for c in courses %}{% if c.avgAttempts == (courses | min(attribute='avgAttempts')).avgAttempts %}{{ c.course }} ({{ c.avgAttempts | round(1) }} attempts avg){% endif %}{% endfor %}

### Areas for Improvement
{% for course in courses %}
{% if course.avgScore < 80 %}
- **{{ course.course }}**: Focus on improving average score (currently {{ course.avgScore | round(1) }}%)
{% endif %}
{% if course.avgAttempts > 2 %}
- **{{ course.course }}**: High retry rate ({{ course.avgAttempts | round(1) }} attempts) - consider additional support
{% endif %}
{% endfor %}
{% endif %}

## 🎯 Recommendations

Based on the learning analytics:

1. **Celebrate Success:** Courses with >90% average scores demonstrate effective teaching methods
2. **Support Struggling Learners:** Provide additional resources for courses with multiple attempts
3. **Optimize Time:** Analyze courses with high time investment for potential simplification
4. **Boost Engagement:** Focus on increasing engagement in courses with lower participation

---
*Educational Analytics powered by Mini-Engine*
*Personalized learning insights for better outcomes*