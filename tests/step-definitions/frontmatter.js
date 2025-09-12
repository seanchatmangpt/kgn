import { Given, When, Then, And } from '@amiceli/vitest-cucumber';
import { testUtils, assertFileExists, assertCommandSucceeded } from './common.js';

/**
 * Step definitions for frontmatter workflow scenarios
 */

Given('the template {string} contains frontmatter with {string} and {string}', (templatePath, frontmatterKey, frontmatterValue) => {
  // Parse the frontmatter configuration
  const keyValue = frontmatterKey.replace(/"/g, '').trim();
  const valueValue = frontmatterValue.replace(/"/g, '').trim();
  
  let templateContent = '';
  
  if (keyValue === 'inject' && valueValue === 'true') {
    // Create injection template
    templateContent = `---
inject: true
after: "// INJECT_POINT"
---
// Injected code from template
const injectedFunction = () => {
  console.log('This code was injected by KGEN');
  return '{{ component.label }}';
};

// Injected component configuration
const config = {
  name: '{{ component.label }}',
  description: '{{ component.description }}',
  generated: '{{ generation.timestamp }}'
};`;
  } else if (keyValue === 'skipIf') {
    // Create conditional template
    templateContent = `---
skipIf: "${valueValue}"
---
// This should only be generated when isProduction is false
const developmentConfig = {
  name: '{{ project.label }}',
  debug: true,
  environment: 'development'
};

export default developmentConfig;`;
  } else {
    // Generic template with custom frontmatter
    templateContent = `---
${keyValue}: ${valueValue}
---
// Template content for {{ project.label }}
// Generated with frontmatter: ${keyValue} = ${valueValue}`;
  }
  
  testUtils.createFile(templatePath, templateContent);
  
  // Store frontmatter info for later steps
  testUtils.testContext.templateFrontmatter = {
    [keyValue]: valueValue
  };
});

Given('a target file {string} exists with the content {string}', (filePath, content) => {
  const actualContent = content.replace(/"/g, '');
  testUtils.createFile(filePath, actualContent);
  
  // Store original content for comparison
  testUtils.testContext.originalFileContent = actualContent;
  testUtils.testContext.targetFile = filePath;
});

When('I run the KGEN command {string}', async (command) => {
  await testUtils.executeKGENCommand(command);
  assertCommandSucceeded(`Frontmatter workflow command should succeed: ${command}`);
});

Then('the file {string} must be modified', (filePath) => {
  assertFileExists(filePath, `Target file should exist: ${filePath}`);
  
  const currentContent = testUtils.readFile(filePath);
  const originalContent = testUtils.testContext.originalFileContent;
  
  if (currentContent === originalContent) {
    throw new Error(`File ${filePath} should have been modified, but content is unchanged`);
  }
  
  testUtils.testContext.modifiedFileContent = currentContent;
});

And('its content must contain the rendered template output after the {string} marker', (marker) => {
  const actualMarker = marker.replace(/"/g, '');
  const modifiedContent = testUtils.testContext.modifiedFileContent;
  
  if (!modifiedContent) {
    throw new Error('No modified file content to check');
  }
  
  // Check that the marker exists
  if (!modifiedContent.includes(actualMarker)) {
    throw new Error(`Modified content should contain marker: ${actualMarker}`);
  }
  
  // Check that content was added after the marker
  const markerIndex = modifiedContent.indexOf(actualMarker);
  const afterMarker = modifiedContent.substring(markerIndex + actualMarker.length);
  
  // Should have injected content after the marker
  if (!afterMarker.trim()) {
    throw new Error('Content should have been injected after the marker');
  }
  
  // Verify it contains expected injected content
  const expectedPatterns = [
    'injectedFunction',
    'This code was injected by KGEN',
    'Injected component configuration'
  ];
  
  const missingPatterns = expectedPatterns.filter(pattern => !afterMarker.includes(pattern));
  
  if (missingPatterns.length > 0) {
    throw new Error(`Injected content should include: ${missingPatterns.join(', ')}`);
  }
});

// Conditional skip scenario steps

Given('the generation context includes the variable {string} set to {string}', (variableName, variableValue) => {
  const actualVarName = variableName.replace(/"/g, '');
  const actualVarValue = variableValue.toLowerCase() === 'true';
  
  // Create context configuration for the generation
  const contextConfig = {
    variables: {
      [actualVarName]: actualVarValue
    }
  };
  
  testUtils.createFile('generation-context.json', JSON.stringify(contextConfig, null, 2));
  testUtils.testContext.generationContext = contextConfig;
});

Then('no new artifact file should be created', () => {
  // Check that no new files were created in the expected output location
  const generatedFiles = testUtils.findGeneratedFiles('generated/**/*');
  
  // Filter out any pre-existing files
  const newFiles = generatedFiles.filter(file => {
    // Check if this file existed before the command
    return !testUtils.testContext.baselineFiles?.includes(file);
  });
  
  if (newFiles.length > 0) {
    throw new Error(`Expected no new files, but found: ${newFiles.join(', ')}`);
  }
  
  // Also check common output locations
  const commonOutputs = [
    'src/conditional.js',
    'generated/conditional.js',
    'conditional.js'
  ];
  
  const unexpectedFiles = commonOutputs.filter(file => testUtils.fileExists(file));
  
  if (unexpectedFiles.length > 0) {
    throw new Error(`Conditional template should not create files when skipIf condition is true: ${unexpectedFiles.join(', ')}`);
  }
});

// Additional frontmatter workflow steps

Given('the template {string} contains frontmatter with multiple conditions', (templatePath) => {
  const templateContent = `---
skipIf: "isProduction == true || skipGeneration == true"
inject: false
outputPath: "custom/output/path"
permissions: "0644"
---
// Multi-condition template
const config = {
  name: '{{ project.label }}',
  environment: process.env.NODE_ENV || 'development',
  features: [
    {% for component in project.components -%}
    '{{ component.label | kebabCase }}'{{ "," if not loop.last }}
    {% endfor -%}
  ]
};

export default config;`;

  testUtils.createFile(templatePath, templateContent);
});

When('the generation context has mixed condition values', () => {
  const contextConfig = {
    variables: {
      isProduction: false,
      skipGeneration: false,
      environment: 'development'
    }
  };
  
  testUtils.createFile('generation-context.json', JSON.stringify(contextConfig, null, 2));
  testUtils.testContext.generationContext = contextConfig;
});

Then('the template should be processed normally', async () => {
  // Run generation with context
  await testUtils.executeKGENCommand('artifact generate --graph knowledge/project-data.ttl --template code/conditional --context generation-context.json');
  assertCommandSucceeded('Template with false skip conditions should generate normally');
  
  // Check that file was created
  const generatedFiles = testUtils.findGeneratedFiles('**/*');
  const configFiles = generatedFiles.filter(f => f.includes('config') || f.includes('conditional'));
  
  if (configFiles.length === 0) {
    throw new Error('Template should generate file when skip conditions are false');
  }
});

Given('a template with custom output path frontmatter', () => {
  const templateContent = `---
outputPath: "custom/generated/{{ project.name | kebabCase }}.config.js"
createDir: true
---
// Custom output path template
export const {{ project.name | camelCase }}Config = {
  name: '{{ project.label }}',
  version: '{{ project.version }}',
  generated: '{{ generation.timestamp }}'
};`;

  testUtils.createFile('_templates/config/custom-output.njk', templateContent);
});

When('I generate with custom output path', async () => {
  await testUtils.executeKGENCommand('artifact generate --graph knowledge/project-data.ttl --template config/custom-output');
  assertCommandSucceeded('Custom output path generation should succeed');
});

Then('the file should be created at the custom path', () => {
  // Look for files in custom path
  const customFiles = testUtils.findGeneratedFiles('custom/**/*');
  
  if (customFiles.length === 0) {
    throw new Error('File should be created at custom output path specified in frontmatter');
  }
  
  // Verify it contains expected content
  const configFile = customFiles[0];
  const content = testUtils.readFile(configFile);
  
  if (!content.includes('Config = {') || !content.includes('generated:')) {
    throw new Error('Custom output file should contain expected template content');
  }
});