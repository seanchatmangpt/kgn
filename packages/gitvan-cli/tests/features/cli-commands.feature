Feature: GITVAN CLI Commands
  As a developer using GITVAN
  I want to use CLI commands to manage workflows
  So that I can automate my Git-based processes

  Background:
    Given I have a clean test repository
    And GITVAN is configured

  Scenario: Initialize a GITVAN repository
    When I run "gitvan repo init"
    Then the command should succeed
    And the repository should be initialized
    And Git user should be configured
    And GITVAN notes ref should exist

  Scenario: Verify repository configuration
    Given I have initialized a GITVAN repository
    When I run "gitvan repo verify"
    Then the command should succeed
    And I should see "Repository verification complete"
    And all checks should pass

  Scenario: Diagnose repository issues
    Given I have initialized a GITVAN repository
    When I run "gitvan repo diagnose"
    Then the command should succeed
    And I should see GITVAN configuration details
    And I should see diagnostics results

  Scenario: Add a recipe from file
    Given I have a valid recipe file "test-recipe.json"
    When I run "gitvan recipe add test-recipe.json"
    Then the command should succeed
    And the recipe should be stored in Git notes
    And I should see "Added recipe: test-recipe"

  Scenario: List available recipes
    Given I have added some recipes
    When I run "gitvan recipe list"
    Then the command should succeed
    And I should see a list of recipes
    And each recipe should show name, description, and steps

  Scenario: Run a recipe by name
    Given I have added a recipe named "sample-workflow"
    When I run "gitvan recipe run sample-workflow"
    Then the command should succeed
    And the recipe steps should be executed
    And I should see "Recipe executed: sample-workflow"

  Scenario: Install a recipe from cookbook
    When I run "gitvan cookbook install dev-diary"
    Then the command should succeed
    And the dev-diary recipe should be installed
    And I should see "Installed recipe: dev-diary"

  Scenario: List cookbook recipes
    When I run "gitvan cookbook install --list"
    Then the command should succeed
    And I should see available cookbook recipes
    And each recipe should show description and tags

  Scenario: Start daemon in once mode
    Given I have workflow notes in the repository
    When I run "gitvan daemon once"
    Then the command should succeed
    And workflow notes should be processed
    And I should see execution results

  Scenario: Call LLM with prompt
    Given Ollama is running
    When I run "gitvan llm call 'Hello, world!'"
    Then the command should succeed
    And I should see the LLM response
    And the result should be stored in Git notes

  Scenario: List available LLM models
    Given Ollama is running
    When I run "gitvan llm models"
    Then the command should succeed
    And I should see a list of available models
