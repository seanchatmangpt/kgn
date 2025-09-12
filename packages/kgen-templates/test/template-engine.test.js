/**
 * Template Engine Tests - Comprehensive validation of the migrated system
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TemplateEngine } from '../src/engine/template-engine.js';
import { TemplateLinter } from '../src/linter/determinism.js';
import { renderTemplate, validateTemplate, extractVariables } from '../src/utils/template-utils.js';
import fs from 'fs/promises';
import path from 'path';

describe('Template Engine Migration Tests', () => {
  let engine;
  let tempDir;

  beforeEach(async () => {
    // Create temporary test directory
    tempDir = await fs.mkdtemp(path.join(process.cwd(), 'test-templates-'));
    
    engine = new TemplateEngine({
      templatesDir: tempDir,
      deterministicMode: true,
      strictMode: true
    });
  });

  afterEach(async () => {
    // Cleanup temp directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch (error) {
      console.warn('Failed to cleanup temp directory:', error.message);
    }
  });

  describe('Basic Template Rendering', () => {
    it('should render simple template with variables', async () => {
      const template = `---
name: Test Template
description: Simple test template
variables:
  greeting: Greeting text
  name: Name to greet
---
{{ greeting }}, {{ name }}!`;

      const templatePath = path.join(tempDir, 'simple.njk');
      await fs.writeFile(templatePath, template);

      const result = await engine.render('simple.njk', {
        greeting: 'Hello',
        name: 'World'
      });

      expect(result.success).toBe(true);
      expect(result.content.trim()).toBe('Hello, World!');
      expect(result.frontmatter.name).toBe('Test Template');
      expect(result.variables).toContain('greeting');
      expect(result.variables).toContain('name');
    });

    it('should render template with custom filters', async () => {
      const template = `---
name: Filters Test
---
{{ "hello world" | pascalCase }}
{{ "HelloWorld" | kebabCase }}
{{ content | hash | shortHash(6) }}`;

      const templatePath = path.join(tempDir, 'filters.njk');
      await fs.writeFile(templatePath, template);

      const result = await engine.render('filters.njk', {
        content: 'test content'
      });

      expect(result.success).toBe(true);
      const lines = result.content.trim().split('\n');
      expect(lines[0]).toBe('HelloWorld');
      expect(lines[1]).toBe('hello-world');
      expect(lines[2]).toHaveLength(6);
      expect(/^[a-f0-9]+$/.test(lines[2])).toBe(true);
    });

    it('should handle loops and conditionals', async () => {
      const template = `---
name: Control Flow Test
---
{% if title %}# {{ title }}{% endif %}

{% for item in items %}
- {{ item.name }}: {{ item.value }}
{% endfor %}

{% if showFooter %}
Footer: {{ footer }}
{% endif %}`;

      const templatePath = path.join(tempDir, 'control.njk');
      await fs.writeFile(templatePath, template);

      const result = await engine.render('control.njk', {
        title: 'Test List',
        items: [
          { name: 'Item 1', value: 'Value 1' },
          { name: 'Item 2', value: 'Value 2' }
        ],
        showFooter: true,
        footer: 'End of list'
      });

      expect(result.success).toBe(true);
      expect(result.content).toContain('# Test List');
      expect(result.content).toContain('- Item 1: Value 1');
      expect(result.content).toContain('- Item 2: Value 2');
      expect(result.content).toContain('Footer: End of list');
    });
  });

  describe('Deterministic Rendering', () => {
    it('should produce identical output across multiple runs', async () => {
      const template = `---
name: Deterministic Test
---
Rendered at: {{ timestamp }}
Hash: {{ "test content" | hash }}
Random-like: {{ "seed123" | hash | shortHash(8) }}
Date: {{ "2024-01-15" | formatDate }}`;

      const templatePath = path.join(tempDir, 'deterministic.njk');
      await fs.writeFile(templatePath, template);

      const context = { someData: 'test' };
      
      const results = [];
      for (let i = 0; i < 3; i++) {
        const result = await engine.render('deterministic.njk', context);
        expect(result.success).toBe(true);
        results.push(result.content);
      }

      // All outputs should be identical
      expect(results[0]).toBe(results[1]);
      expect(results[1]).toBe(results[2]);
      
      // Content should use deterministic values
      expect(results[0]).toContain('2024-01-01T00:00:00.000Z');
      expect(results[0]).toContain('2024-01-01');
    });

    it('should block non-deterministic operations in strict mode', async () => {
      const template = `---
name: Non-deterministic Test
---
Current time: {{ now() }}
Random: {{ random() }}`;

      const templatePath = path.join(tempDir, 'non-deterministic.njk');
      await fs.writeFile(templatePath, template);

      const result = await engine.render('non-deterministic.njk', {});
      
      // Should fail due to non-deterministic functions
      expect(result.success).toBe(false);
      expect(result.error).toContain('not allowed in deterministic mode');
    });
  });

  describe('Variable Extraction', () => {
    it('should extract all template variables correctly', async () => {
      const template = `---
name: Variable Test
variables:
  title: Page title
  items: List of items
---
# {{ title }}

{% for item in items %}
- {{ item.name | default("Unknown") }}
  {% if item.description %}
  Description: {{ item.description }}
  {% endif %}
{% endfor %}

{% if author %}
Author: {{ author.name }}
{% endif %}`;

      const templatePath = path.join(tempDir, 'variables.njk');
      await fs.writeFile(templatePath, template);

      const result = await extractVariables(templatePath, {
        templatesDir: tempDir
      });

      expect(result.success).toBe(true);
      expect(result.variables).toContain('title');
      expect(result.variables).toContain('items');
      expect(result.variables).toContain('author');
      expect(result.filters).toContain('default');
    });
  });

  describe('Template Linting', () => {
    it('should detect non-deterministic operations', async () => {
      const linter = new TemplateLinter({ strict: true });

      const template = `---
name: Bad Template
---
Current time: {{ now }}
Random ID: {{ uuid() }}
Random number: {{ random }}`;

      const result = linter.lint(template, { name: 'Bad Template' });

      expect(result.deterministic).toBe(false);
      expect(result.score).toBeLessThan(100);
      expect(result.issues.length).toBeGreaterThan(0);
      
      const errorIssues = result.issues.filter(i => i.severity === 'error');
      expect(errorIssues.length).toBeGreaterThan(0);
    });

    it('should pass clean deterministic templates', async () => {
      const linter = new TemplateLinter({ strict: true });

      const template = `---
name: Good Template
description: Clean deterministic template
version: 1.0.0
variables:
  title: Page title
  content: Page content
---
# {{ title }}

{{ content }}

Generated at: {{ timestamp }}
Content hash: {{ content | hash }}`;

      const frontmatter = {
        name: 'Good Template',
        description: 'Clean deterministic template',
        version: '1.0.0',
        variables: {
          title: 'Page title',
          content: 'Page content'
        }
      };

      const result = linter.lint(template, frontmatter);

      expect(result.deterministic).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(90);
      expect(result.issues.filter(i => i.severity === 'error').length).toBe(0);
    });
  });

  describe('Template Validation', () => {
    it('should validate template structure and metadata', async () => {
      const template = `---
name: Validation Test
description: Template for validation testing
version: 1.0.0
author: Test Author
category: test
variables:
  title: Template title
  sections: Content sections
---
# {{ title }}

{% for section in sections %}
## {{ section.title }}
{{ section.content }}
{% endfor %}`;

      const templatePath = path.join(tempDir, 'validation.njk');
      await fs.writeFile(templatePath, template);

      const result = await validateTemplate(templatePath, {
        templatesDir: tempDir
      });

      expect(result.success).toBe(true);
      expect(result.deterministic).toBe(true);
      expect(result.score).toBeGreaterThan(80);
      expect(result.issues.filter(i => i.severity === 'error').length).toBe(0);
    });
  });

  describe('Utility Functions', () => {
    it('should work with high-level utility functions', async () => {
      const template = `---
name: Utility Test
description: Test template for utility functions
variables:
  message: Test message
---
{{ message | pascalCase }}`;

      const templatePath = path.join(tempDir, 'utility.njk');
      await fs.writeFile(templatePath, template);

      const result = await renderTemplate(templatePath, {
        message: 'hello world'
      }, {
        templatesDir: tempDir,
        deterministicMode: true
      });

      expect(result.success).toBe(true);
      expect(result.content.trim()).toBe('HelloWorld');
      expect(result.metadata.deterministicMode).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle missing templates gracefully', async () => {
      const result = await engine.render('nonexistent.njk', {});
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('ENOENT');
    });

    it('should handle missing variables in strict mode', async () => {
      const template = `{{ requiredVar }}`;
      
      const templatePath = path.join(tempDir, 'missing-var.njk');
      await fs.writeFile(templatePath, template);

      const result = await engine.render('missing-var.njk', {});
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('requiredVar');
    });

    it('should handle invalid frontmatter gracefully', async () => {
      const template = `---
invalid yaml: [
---
{{ message }}`;

      const templatePath = path.join(tempDir, 'invalid-front.njk');
      await fs.writeFile(templatePath, template);

      // Should still work in non-strict mode
      const nonStrictEngine = new TemplateEngine({
        templatesDir: tempDir,
        strictMode: false
      });

      const result = await nonStrictEngine.render('invalid-front.njk', {
        message: 'Hello'
      });

      expect(result.success).toBe(true);
      expect(result.content.trim()).toBe('Hello');
    });
  });
});