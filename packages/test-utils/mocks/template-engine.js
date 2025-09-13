/**
 * Mock Template Engine
 * 
 * Provides mock implementation for template rendering and processing
 */

import { vi } from 'vitest';

export class MockTemplateEngine {
  constructor() {
    this.templates = new Map();
    this.renderHistory = [];
    this.mocks = {};
  }

  async initialize() {
    this.mocks.render = vi.fn(async (template, context = {}) => {
      this.renderHistory.push({ template, context, timestamp: new Date() });
      
      if (this.templates.has(template)) {
        const templateConfig = this.templates.get(template);
        if (typeof templateConfig.render === 'function') {
          return await templateConfig.render(context);
        }
        return this.simpleRender(templateConfig.content || template, context);
      }
      
      // Simple template rendering simulation
      return this.simpleRender(template, context);
    });

    this.mocks.compile = vi.fn(async (templateContent) => {
      return {
        render: async (context) => this.simpleRender(templateContent, context)
      };
    });

    this.mocks.loadTemplate = vi.fn(async (templatePath) => {
      if (this.templates.has(templatePath)) {
        return this.templates.get(templatePath);
      }
      throw new Error(`Template not found: ${templatePath}`);
    });

    this.mocks.registerHelper = vi.fn((name, helperFn) => {
      // Mock helper registration
      this.helpers = this.helpers || {};
      this.helpers[name] = helperFn;
    });
  }

  // Simple template rendering (supports {{ variable }} syntax)
  simpleRender(template, context) {
    let rendered = template;
    
    // Replace {{ variable }} patterns
    rendered = rendered.replace(/\{\{\s*([^}]+)\s*\}\}/g, (match, variable) => {
      const value = this.getNestedValue(context, variable.trim());
      return value !== undefined ? String(value) : match;
    });
    
    // Simple conditionals {% if condition %}
    rendered = rendered.replace(/\{%\s*if\s+([^%]+)\s*%\}([\s\S]*?)\{%\s*endif\s*%\}/g, (match, condition, content) => {
      const value = this.getNestedValue(context, condition.trim());
      return value ? content : '';
    });
    
    // Simple loops {% for item in items %}
    rendered = rendered.replace(/\{%\s*for\s+(\w+)\s+in\s+(\w+)\s*%\}([\s\S]*?)\{%\s*endfor\s*%\}/g, (match, itemVar, arrayVar, content) => {
      const array = this.getNestedValue(context, arrayVar);
      if (!Array.isArray(array)) return '';
      
      return array.map(item => {
        const itemContext = { ...context, [itemVar]: item, loop: { index: array.indexOf(item) } };
        return this.simpleRender(content, itemContext);
      }).join('');
    });
    
    return rendered;
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  // Template management
  addTemplate(path, config) {
    if (typeof config === 'string') {
      config = { content: config };
    }
    this.templates.set(path, config);
  }

  addTemplateWithRender(path, renderFunction) {
    this.templates.set(path, { render: renderFunction });
  }

  // Mock common KGEN templates
  mockKgenTemplates() {
    // CLI command template
    this.addTemplate('_templates/cli/command.njk', {
      content: `import { defineCommand } from 'citty';

export default defineCommand({
  meta: {
    name: '{{ command.name }}',
    description: '{{ command.description }}'
  },
  args: {
{% for arg in command.arguments %}
    {{ arg.name }}: {
      type: '{{ arg.type }}',
      description: '{{ arg.description }}'{% if arg.required %},
      required: true{% endif %}
    }{% if not loop.last %},{% endif %}
{% endfor %}
  },
  run: async (ctx) => {
    console.log('Executing {{ command.name }} command');
  }
});`
    });

    // Package.json template
    this.addTemplate('_templates/package/package.njk', {
      content: `{
  "name": "{{ package.name }}",
  "version": "{{ package.version }}",
  "description": "{{ package.description }}",
  "main": "{{ package.main || 'index.js' }}",
  "type": "module",
  "scripts": {
{% for script in package.scripts %}
    "{{ script.name }}": "{{ script.command }}"{% if not loop.last %},{% endif %}
{% endfor %}
  }
}`
    });

    // Documentation template
    this.addTemplate('_templates/docs/readme.njk', {
      content: `# {{ project.title }}

{{ project.description }}

## Installation

\`\`\`bash
npm install {{ project.name }}
\`\`\`

## Usage

{% for command in project.commands %}
### {{ command.name }}

{{ command.description }}

\`\`\`bash
{{ project.name }} {{ command.name }}
\`\`\`

{% endfor %}`
    });

    // TypeScript interface template
    this.addTemplate('_templates/types/interface.njk', {
      content: `export interface {{ interface.name }} {
{% for property in interface.properties %}
  {{ property.name }}{% if not property.required %}?{% endif %}: {{ property.type }};
{% endfor %}
}`
    });
  }

  // Error simulation
  simulateRenderError(template, error) {
    this.templates.set(template, {
      render: () => {
        throw new Error(error);
      }
    });
  }

  simulateSlowRender(template, delay = 1000) {
    this.templates.set(template, {
      render: async (context) => {
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.simpleRender(template, context);
      }
    });
  }

  // Utility methods
  getRenderHistory() {
    return this.renderHistory;
  }

  getLastRender() {
    return this.renderHistory[this.renderHistory.length - 1];
  }

  wasTemplateRendered(template) {
    return this.renderHistory.some(entry => entry.template === template);
  }

  getRenderCount(template) {
    return this.renderHistory.filter(entry => entry.template === template).length;
  }

  clearHistory() {
    this.renderHistory = [];
  }

  getTemplate(path) {
    return this.templates.get(path);
  }

  hasTemplate(path) {
    return this.templates.has(path);
  }

  listTemplates() {
    return Array.from(this.templates.keys());
  }

  async reset() {
    this.templates.clear();
    this.renderHistory = [];
    this.helpers = {};
    
    // Reset mock implementations
    Object.values(this.mocks).forEach(mock => {
      if (mock.mockClear) {
        mock.mockClear();
      }
    });
    
    // Re-add common templates
    this.mockKgenTemplates();
  }

  async cleanup() {
    this.templates.clear();
    this.renderHistory = [];
    this.helpers = {};
    
    Object.values(this.mocks).forEach(mock => {
      if (mock.mockRestore) {
        mock.mockRestore();
      }
    });
  }
}