import { Given, When, Then, And } from '@amiceli/vitest-cucumber';
import { testUtils, assertFileExists, assertFileNotEmpty, assertCommandSucceeded, assertHashesMatch } from './common.js';

/**
 * Step definitions for artifact generation scenarios
 */

Given('the template {string} exists', (templatePath) => {
  if (!testUtils.fileExists(templatePath)) {
    // Create a basic template based on the path
    let templateContent = '';
    
    if (templatePath.includes('component')) {
      templateContent = `// Generated Component: {{ component.label }}
export class {{ component.name | pascalCase }} {
  constructor() {
    this.name = '{{ component.label }}';
    this.description = '{{ component.description }}';
    {% if component.methods %}
    this.methods = [
      {% for method in component.methods -%}
      '{{ method.name }}'{{ "," if not loop.last }}
      {% endfor -%}
    ];
    {% endif %}
  }
  
  {% for method in component.methods -%}
  {{ method.name }}() {
    // TODO: Implement {{ method.name }}
    console.log('Executing {{ method.name }}');
  }
  
  {% endfor -%}
}

export default {{ component.name | pascalCase }};`;
    } else if (templatePath.includes('deployment')) {
      templateContent = `# Deployment Configuration for {{ project.label }}
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ project.name | kebabCase }}
  labels:
    app: {{ project.name | kebabCase }}
    version: "{{ project.version }}"
spec:
  replicas: 3
  selector:
    matchLabels:
      app: {{ project.name | kebabCase }}
  template:
    metadata:
      labels:
        app: {{ project.name | kebabCase }}
    spec:
      containers:
      - name: {{ project.name | kebabCase }}
        image: {{ project.name | kebabCase }}:{{ project.version }}
        ports:
        - containerPort: 8080
        env:
        - name: NODE_ENV
          value: "production"`;
    } else {
      templateContent = `Template: {{ project.label }}
Generated at: {{ generation.timestamp }}
Content: Basic template content for testing`;
    }
    
    testUtils.createFile(templatePath, templateContent);
  }
  
  assertFileExists(templatePath, `Template should exist at ${templatePath}`);
});

When('I run the KGEN command {string} and capture the output file path', async (command) => {
  const result = await testUtils.executeKGENCommand(command);
  assertCommandSucceeded('KGEN artifact generation should succeed');
  
  // Parse output to find generated file path
  const output = result.stdout;
  const filePathMatch = output.match(/Generated: (.+)/);
  
  if (filePathMatch) {
    testUtils.testContext.lastGeneratedFile = filePathMatch[1].trim();
  } else {
    // Fallback: find most recently created file
    const files = testUtils.findGeneratedFiles('generated/**/*');
    if (files.length > 0) {
      testUtils.testContext.lastGeneratedFile = files[files.length - 1];
    }
  }
});

When('I run the KGEN command {string}', async (command) => {
  await testUtils.executeKGENCommand(command);
  assertCommandSucceeded(`KGEN command should succeed: ${command}`);
});

And('I record the SHA256 hash of the generated artifact', () => {
  const filePath = testUtils.testContext.lastGeneratedFile;
  if (!filePath) {
    throw new Error('No generated file path captured from previous step');
  }
  
  const hash = testUtils.calculateFileHash(filePath);
  testUtils.testContext.firstHash = hash;
});

And('I run the KGEN command {string} a second time', async (command) => {
  await testUtils.executeKGENCommand(command);
  assertCommandSucceeded(`KGEN command should succeed on second run: ${command}`);
});

And('I record the SHA256 hash of the second generated artifact', () => {
  const filePath = testUtils.testContext.lastGeneratedFile;
  if (!filePath) {
    throw new Error('No generated file path captured from previous step');
  }
  
  const hash = testUtils.calculateFileHash(filePath);
  testUtils.testContext.secondHash = hash;
});

Then('the first hash must be identical to the second hash', () => {
  const firstHash = testUtils.testContext.firstHash;
  const secondHash = testUtils.testContext.secondHash;
  
  if (!firstHash || !secondHash) {
    throw new Error('Both hashes must be recorded before comparison');
  }
  
  assertHashesMatch(firstHash, secondHash, 'Generated artifacts must be deterministic (hashes should match)');
});

Then('an artifact with the extension {string} must be generated', (extension) => {
  const files = testUtils.findGeneratedFiles('**/*');
  const matchingFiles = files.filter(file => file.endsWith(extension));
  
  if (matchingFiles.length === 0) {
    throw new Error(`No artifact with extension ${extension} was generated. Found files: ${files.join(', ')}`);
  }
  
  // Store the first matching file for further assertions
  testUtils.testContext.lastGeneratedFile = matchingFiles[0];
});

And('the generated artifact file must not be empty', () => {
  const filePath = testUtils.testContext.lastGeneratedFile;
  if (!filePath) {
    throw new Error('No generated file to check');
  }
  
  assertFileNotEmpty(filePath, 'Generated artifact file should not be empty');
});

// Multi-format specific steps
Given('the template {string} exists', (templatePath) => {
  if (!testUtils.fileExists(templatePath)) {
    let templateContent = '';
    
    // Generate appropriate template content based on file type
    if (templatePath.includes('.docx.njk')) {
      templateContent = `---
format: docx
---
# {{ project.label }}

**Version:** {{ project.version }}
**Description:** {{ project.description }}

## Components
{% for component in project.components %}
- {{ component.label }}: {{ component.description }}
{% endfor %}`;
    } else if (templatePath.includes('.pptx.njk')) {
      templateContent = `---
format: pptx
---
# Presentation: {{ project.label }}

## Slide 1: Overview
Project: {{ project.label }}
Version: {{ project.version }}

## Slide 2: Components
{% for component in project.components %}
### {{ component.label }}
{{ component.description }}
{% endfor %}`;
    } else if (templatePath.includes('.xlsx.njk')) {
      templateContent = `---
format: xlsx
---
Project,{{ project.label }}
Version,{{ project.version }}
Description,{{ project.description }}

Components:
{% for component in project.components %}
{{ component.label }},{{ component.description }}
{% endfor %}`;
    } else if (templatePath.includes('.tex.njk')) {
      templateContent = `\\documentclass{article}
\\title{{ "{" }}{{ project.label }}{{ "}" }}
\\author{{ "{" }}Generated by KGEN{{ "}" }}
\\date{{ "{" }}\\today{{ "}" }}

\\begin{document}
\\maketitle

\\section{Overview}
{{ project.description }}

\\section{Version}
{{ project.version }}

\\section{Components}
\\begin{itemize}
{% for component in project.components %}
\\item {{ component.label }}: {{ component.description }}
{% endfor %}
\\end{itemize}

\\end{document}`;
    } else {
      templateContent = `Template for {{ project.label }}
Generated content for testing purposes.`;
    }
    
    testUtils.createFile(templatePath, templateContent);
  }
  
  assertFileExists(templatePath, `Template should exist at ${templatePath}`);
});