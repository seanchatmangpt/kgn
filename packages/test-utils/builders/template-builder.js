/**
 * Template Builder
 * 
 * Builder for creating template configurations
 */

export class TemplateBuilder {
  constructor() {
    this.reset();
  }

  reset() {
    this.data = {
      name: `test-template-${Math.random().toString(36).substr(2, 8)}`,
      path: "_templates/test/template.njk",
      content: "Hello {{ name }}!",
      frontmatter: {
        output: "generated/output.txt"
      },
      variables: [],
      dependencies: []
    };
    return this;
  }

  withName(name) {
    this.data.name = name;
    return this;
  }

  withPath(path) {
    this.data.path = path;
    return this;
  }

  withContent(content) {
    this.data.content = content;
    this.data.variables = this.extractVariables(content);
    return this;
  }

  withFrontmatter(frontmatter) {
    this.data.frontmatter = { ...this.data.frontmatter, ...frontmatter };
    return this;
  }

  withOutput(outputPath) {
    this.data.frontmatter.output = outputPath;
    return this;
  }

  withVariable(name, type = "string", description = "") {
    this.data.variables = this.data.variables || [];
    this.data.variables.push({ name, type, description });
    return this;
  }

  withDependency(dependency) {
    this.data.dependencies.push(dependency);
    return this;
  }

  // Template types
  asCliCommand() {
    return this
      .withName("cli-command")
      .withPath("_templates/cli/command.njk")
      .withContent(`import { defineCommand } from 'citty';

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
});`)
      .withOutput("src/commands/{{ command.name }}.js")
      .withVariable("command", "object", "Command configuration");
  }

  asPackageJson() {
    return this
      .withName("package-json")
      .withPath("_templates/package/package.njk")
      .withContent(`{
  "name": "{{ package.name }}",
  "version": "{{ package.version }}",
  "description": "{{ package.description }}",
  "main": "{{ package.main || 'index.js' }}",
  "type": "module",
  "scripts": {
{% for script in package.scripts %}
    "{{ script.name }}": "{{ script.command }}"{% if not loop.last %},{% endif %}
{% endfor %}
  },
  "dependencies": {
{% for dep in package.dependencies %}
    "{{ dep.name }}": "{{ dep.version }}"{% if not loop.last %},{% endif %}
{% endfor %}
  }
}`)
      .withOutput("package.json")
      .withVariable("package", "object", "Package configuration");
  }

  asReadme() {
    return this
      .withName("readme")
      .withPath("_templates/docs/readme.njk")
      .withContent(`# {{ project.title }}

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

{% endfor %}

## License

{{ project.license || 'MIT' }}`)
      .withOutput("README.md")
      .withVariable("project", "object", "Project information");
  }

  asTypeScript() {
    return this
      .withName("typescript-interface")
      .withPath("_templates/types/interface.njk")
      .withContent(`export interface {{ interface.name }} {
{% for property in interface.properties %}
  {{ property.name }}{% if not property.required %}?{% endif %}: {{ property.type }};
{% endfor %}
}

{% if interface.hasValidator %}
export function validate{{ interface.name }}(obj: any): obj is {{ interface.name }} {
{% for property in interface.properties %}
{% if property.required %}
  if (!obj.{{ property.name }}) return false;
{% endif %}
  if (obj.{{ property.name }} && typeof obj.{{ property.name }} !== '{{ property.jsType || property.type }}') return false;
{% endfor %}
  return true;
}
{% endif %}`)
      .withOutput("src/types/{{ interface.name | lower }}.ts")
      .withVariable("interface", "object", "Interface definition");
  }

  asApiDocs() {
    return this
      .withName("api-docs")
      .withPath("_templates/docs/api.njk")
      .withContent(`# {{ api.title }} API

{{ api.description }}

## Base URL

\`{{ api.baseUrl }}\`

## Endpoints

{% for endpoint in api.endpoints %}
### {{ endpoint.method | upper }} {{ endpoint.path }}

{{ endpoint.description }}

{% if endpoint.parameters %}
**Parameters:**

{% for param in endpoint.parameters %}
- \`{{ param.name }}\` ({{ param.type }}){% if param.required %} *required*{% endif %} - {{ param.description }}
{% endfor %}
{% endif %}

**Example:**

\`\`\`bash
curl -X {{ endpoint.method | upper }} {{ api.baseUrl }}{{ endpoint.path }}
\`\`\`

{% endfor %}`)
      .withOutput("docs/api.md")
      .withVariable("api", "object", "API specification");
  }

  asTest() {
    return this
      .withName("test-file")
      .withPath("_templates/test/test.njk")
      .withContent(`import { describe, it, expect } from 'vitest';
import { {{ module.name }} } from '../src/{{ module.path }}';

describe('{{ module.name }}', () => {
{% for test in module.tests %}
  it('{{ test.description }}', async () => {
    // {{ test.comment || 'Add test implementation' }}
{% if test.setup %}
    {{ test.setup }}
{% endif %}
    
{% if test.expectation %}
    expect({{ test.expectation.actual }}).{{ test.expectation.matcher }}({{ test.expectation.expected }});
{% else %}
    // Add expectations here
{% endif %}
  });
{% endfor %}
});`)
      .withOutput("tests/{{ module.name | lower }}.test.js")
      .withVariable("module", "object", "Module test configuration");
  }

  // Conditional templates
  withConditional(condition, content) {
    this.data.content += `\n{% if ${condition} %}\n${content}\n{% endif %}`;
    return this;
  }

  withLoop(variable, collection, content) {
    this.data.content += `\n{% for ${variable} in ${collection} %}\n${content}\n{% endfor %}`;
    return this;
  }

  // Helper methods
  extractVariables(content) {
    const variables = new Set();
    const patterns = [
      /\{\{\s*([^}|\s]+)(?:\s*\|[^}]*)?\s*\}\}/g,  // {{ variable | filter }}
      /\{%\s*for\s+\w+\s+in\s+([^\s%]+)\s*%\}/g,      // {% for item in collection %}
      /\{%\s*if\s+([^\s%]+)\s*%\}/g                   // {% if condition %}
    ];
    
    patterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const variable = match[1].split('.')[0]; // Get root variable
        variables.add(variable);
      }
    });
    
    return Array.from(variables).map(name => ({ name, type: "unknown" }));
  }

  // Build methods
  build() {
    return JSON.parse(JSON.stringify(this.data));
  }

  buildWithContext(context = {}) {
    const template = this.build();
    template.context = context;
    template.renderedContent = this.renderContent(template.content, context);
    return template;
  }

  buildMany(count) {
    const templates = [];
    for (let i = 0; i < count; i++) {
      const template = this.build();
      template.name = `${template.name}-${i}`;
      template.path = template.path.replace(/\.njk$/, `-${i}.njk`);
      templates.push(template);
    }
    return templates;
  }

  // Simple template rendering for testing
  renderContent(content, context) {
    let rendered = content;
    
    // Replace {{ variable }}
    rendered = rendered.replace(/\{\{\s*([^}]+)\s*\}\}/g, (match, variable) => {
      const value = this.getNestedValue(context, variable.trim());
      return value !== undefined ? String(value) : match;
    });
    
    return rendered;
  }

  getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
      return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
  }

  // Validation
  validate() {
    const errors = [];
    
    if (!this.data.name) {
      errors.push('Template name is required');
    }
    
    if (!this.data.path) {
      errors.push('Template path is required');
    }
    
    if (!this.data.content) {
      errors.push('Template content is required');
    }
    
    if (!this.data.frontmatter || !this.data.frontmatter.output) {
      errors.push('Template output path is required in frontmatter');
    }
    
    return {
      valid: errors.length === 0,
      errors
    };
  }

  buildValid() {
    const validation = this.validate();
    if (!validation.valid) {
      throw new Error(`Invalid template: ${validation.errors.join(', ')}`);
    }
    return this.build();
  }
}

// Convenience factory function
export function createTemplate() {
  return new TemplateBuilder();
}