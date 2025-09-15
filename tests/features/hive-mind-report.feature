Feature: Hive Mind Report Generation
  As a KGEN development team
  I want to generate comprehensive hive mind analysis reports
  So that I can track collective intelligence and system health

  Background:
    Given the KGEN hive mind is initialized
    And multiple agents are active in the swarm
    And system metrics are being collected

  Scenario: Generate comprehensive hive mind report
    Given I have agent insights from all active agents
    And I have system performance metrics
    And I have test execution results
    When I generate a hive mind analysis report
    Then the report should contain executive summary
    And the report should include agent coordination metrics
    And the report should provide test execution results
    And the report should include performance analysis
    And the report should contain recommendations

  Scenario: Report contains proper YAML frontmatter
    Given I generate a hive mind analysis report
    When I examine the report frontmatter
    Then it should contain report_id
    And it should contain report_type "hive_mind_collective_intelligence"
    And it should contain version information
    And it should contain generation timestamp
    And it should contain hive mind configuration

  Scenario: Report aggregates agent insights
    Given the following agents are active:
      | Agent | Role | Contribution Score |
      | system-architect | Architecture Analysis | 0.95 |
      | code-analyzer | Code Quality Assessment | 0.88 |
      | production-validator | Production Readiness | 0.92 |
    When I generate the hive mind report
    Then the report should list all active agents
    And each agent should have their contribution score
    And agent insights should be summarized

  Scenario: Report calculates health scores
    Given system metrics show memory efficiency of 0.6
    And test pass rate is 85%
    And code quality metrics are available
    When I generate the health assessment
    Then overall health score should be calculated
    And it should be between 0 and 1
    And critical issues should be identified
    And recommendations should be provided

  Scenario: Report includes test execution results
    Given BDD cucumber tests have been executed
    And unit tests have been executed
    And integration tests have been executed
    When I generate the test results section
    Then it should show total scenarios
    And it should show pass/fail counts
    And it should show pass rates
    And it should show execution times

  Scenario: Report provides performance analysis
    Given system performance metrics are collected
    And agent coordination metrics are tracked
    When I generate the performance analysis
    Then it should include memory efficiency
    And it should include CPU utilization
    And it should include coordination efficiency
    And it should include swarm intelligence index

  Scenario: Report generates actionable recommendations
    Given the system analysis is complete
    And critical issues are identified
    When I generate recommendations
    Then they should be categorized by priority
    And critical issues should be highlighted
    And high priority items should be listed
    And medium and low priority items should be included
    And future considerations should be provided

  Scenario: Report can be generated programmatically
    Given the report generator is available
    When I run the report generation script
    Then it should execute without errors
    And it should create a timestamped report file
    And the report should be valid markdown
    And the frontmatter should be valid YAML

  Scenario: Report validates against schema
    Given a hive mind report is generated
    When I validate the report structure
    Then it should match the defined schema
    And all required sections should be present
    And the YAML frontmatter should be valid
    And placeholder values should be replaced with actual data