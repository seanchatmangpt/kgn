#!/usr/bin/env node

/**
 * Generate vitest-cucumber test specs from feature files
 * Uses the vitest-cucumber library to scaffold step definitions
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { dirname, basename, join } from 'path';
import { execSync } from 'child_process';

/**
 * Parse a Gherkin feature file and generate JavaScript step definitions
 */
function generateStepDefinitions(featurePath) {
  const featureContent = readFileSync(featurePath, 'utf-8');
  const lines = featureContent.split('\n');

  const featureName = lines.find(l => l.trim().startsWith('Feature:'))?.replace('Feature:', '').trim() || 'Unknown Feature';
  const scenarios = [];

  let currentScenario = null;
  let inBackground = false;
  let backgroundSteps = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('Background:')) {
      inBackground = true;
      continue;
    }

    if (trimmed.startsWith('Scenario:') || trimmed.startsWith('Scenario Outline:')) {
      inBackground = false;
      currentScenario = {
        name: trimmed.replace(/Scenario( Outline)?:/, '').trim(),
        steps: [],
        isOutline: trimmed.startsWith('Scenario Outline:')
      };
      scenarios.push(currentScenario);
      continue;
    }

    if (trimmed.startsWith('Given ') || trimmed.startsWith('When ') || trimmed.startsWith('Then ') || trimmed.startsWith('And ')) {
      const step = trimmed;
      if (inBackground) {
        backgroundSteps.push(step);
      } else if (currentScenario) {
        currentScenario.steps.push(step);
      }
    }
  }

  // Generate the spec file content
  let specContent = `import { loadFeature, describeFeature } from '@amiceli/vitest-cucumber';
import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { execSync } from 'child_process';
import { existsSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

const feature = await loadFeature('${featurePath}');

describeFeature(feature, ({ Scenario, Background }) => {
`;

  // Add Background if exists
  if (backgroundSteps.length > 0) {
    specContent += `
  Background(({ Given, And }) => {
`;
    for (const step of backgroundSteps) {
      const keyword = step.split(' ')[0];
      const stepText = step.substring(keyword.length + 1);
      specContent += `    ${keyword}('${escapeQuotes(stepText)}', async () => {
      // TODO: Implement step: ${stepText}
      throw new Error('Step not implemented');
    });

`;
    }
    specContent += `  });

`;
  }

  // Add Scenarios
  for (const scenario of scenarios) {
    specContent += `  Scenario('${escapeQuotes(scenario.name)}', ({ Given, When, Then, And }) => {
`;

    for (const step of scenario.steps) {
      const keyword = step.split(' ')[0];
      const stepText = step.substring(keyword.length + 1);

      // Extract parameters from step text
      const paramPattern = /"([^"]*)"|'([^']*)'|(\d+)/g;
      const stepPattern = stepText.replace(paramPattern, (match) => {
        if (match.startsWith('"') || match.startsWith("'")) {
          return '{string}';
        }
        if (/^\d+$/.test(match)) {
          return '{int}';
        }
        return match;
      });

      specContent += `    ${keyword}('${escapeQuotes(stepPattern)}', async (context) => {
      // TODO: Implement step: ${stepText}
      throw new Error('Step not implemented');
    });

`;
    }

    specContent += `  });

`;
  }

  specContent += `});

// Helper functions for KGEN testing
function runKgenCommand(command) {
  try {
    const output = execSync(\`\${command}\`, { encoding: 'utf-8' });
    return { success: true, output, exitCode: 0 };
  } catch (error) {
    return {
      success: false,
      output: error.stdout || '',
      error: error.stderr || error.message,
      exitCode: error.status || 1
    };
  }
}

function createTestProject(name) {
  const projectPath = join('test-output', name);
  if (existsSync(projectPath)) {
    rmSync(projectPath, { recursive: true });
  }
  mkdirSync(projectPath, { recursive: true });
  return projectPath;
}

function escapeQuotes(str) {
  return str.replace(/'/g, "\\'");
}
`;

  return specContent;
}

function escapeQuotes(str) {
  return str.replace(/'/g, "\\'");
}

// Main execution
const args = process.argv.slice(2);
if (args.length < 2) {
  console.log('Usage: node generate-tests.js <feature-file> <output-spec-file>');
  console.log('Example: node generate-tests.js tests/features/sample.feature tests/sample.spec.js');
  process.exit(1);
}

const [featurePath, specPath] = args;

if (!existsSync(featurePath)) {
  console.error(`Feature file not found: ${featurePath}`);
  process.exit(1);
}

try {
  const specContent = generateStepDefinitions(featurePath);

  // Ensure output directory exists
  const outputDir = dirname(specPath);
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  writeFileSync(specPath, specContent);
  console.log(`✅ Generated spec file: ${specPath}`);
  console.log(`📝 Feature: ${basename(featurePath)}`);
  console.log(`🎯 Next steps:`);
  console.log(`   1. Review the generated step definitions`);
  console.log(`   2. Implement the TODO placeholders`);
  console.log(`   3. Run: npm test ${specPath}`);
} catch (error) {
  console.error('Error generating spec:', error.message);
  process.exit(1);
}