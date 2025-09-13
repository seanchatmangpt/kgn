/**
 * Template Test Fixtures
 * 
 * Standardized template fixtures for testing template engine functionality
 */

export const SAMPLE_TEMPLATES = {
  basicTemplate: {
    name: "basic-test",
    path: "_templates/test/basic.njk",
    content: "Hello {{ name }}!",
    frontmatter: {
      output: "generated/hello.txt"
    }
  },

  conditionalTemplate: {
    name: "conditional-test",
    path: "_templates/test/conditional.njk",
    content: `{% if condition %}
Condition is true: {{ value }}
{% else %}
Condition is false
{% endif %}`,
    frontmatter: {
      output: "generated/conditional.txt"
    }
  },

  loopTemplate: {
    name: "loop-test",
    path: "_templates/test/loop.njk",
    content: `{% for item in items %}
- {{ item.name }}: {{ item.description }}
{% endfor %}`,
    frontmatter: {
      output: "generated/list.md"
    }
  },

  cliTemplate: {
    name: "cli-command",
    path: "_templates/cli/command.njk",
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
      description: '{{ arg.description }}'
{% if arg.required %}      required: true{% endif %}
    }{% if not loop.last %},{% endif %}
{% endfor %}
  },
  run: async (ctx) => {
    // Implementation for {{ command.name }} command
    console.log('Executing {{ command.name }} command');
  }
});`,
    frontmatter: {
      output: "src/commands/{{ command.name }}.js"
    }
  },

  documentationTemplate: {
    name: "api-docs",
    path: "_templates/docs/api.njk",
    content: `# {{ project.title }} API Documentation

{{ project.description }}

## Commands

{% for command in project.commands %}
### {{ command.name }}

{{ command.description }}

**Usage:** \`kgen {{ command.name }}{% for arg in command.arguments %} <{{ arg.name }}>{% endfor %}\`

{% if command.arguments.length > 0 %}
**Arguments:**
{% for arg in command.arguments %}
- \`{{ arg.name }}\` ({{ arg.type }}) - {{ arg.description }}{% if arg.required %} *Required*{% endif %}
{% endfor %}
{% endif %}

{% if command.options.length > 0 %}
**Options:**
{% for option in command.options %}
- \`--{{ option.name }}\`{% if option.short %}, \`-{{ option.short }}\`{% endif %} ({{ option.type }}) - {{ option.description }}{% if option.default %} (default: {{ option.default }}){% endif %}
{% endfor %}
{% endif %}

{% endfor %}`,
    frontmatter: {
      output: "docs/api.md"
    }
  },

  packageJsonTemplate: {
    name: "package-json",
    path: "_templates/package/package.njk",
    content: `{
  "name": "{{ package.name }}",
  "version": "{{ package.version }}",
  "description": "{{ package.description }}",
  "type": "module",
  "main": "{{ package.main || 'index.js' }}",
  "scripts": {
{% for script in package.scripts %}
    "{{ script.name }}": "{{ script.command }}"{% if not loop.last %},{% endif %}
{% endfor %}
  },
  "dependencies": {
{% for dep in package.dependencies %}
    "{{ dep.name }}": "{{ dep.version }}"{% if not loop.last %},{% endif %}
{% endfor %}
  },
  "devDependencies": {
{% for dep in package.devDependencies %}
    "{{ dep.name }}": "{{ dep.version }}"{% if not loop.last %},{% endif %}
{% endfor %}
  }
}`,
    frontmatter: {
      output: "package.json"
    }
  }
};

export const TEMPLATE_CONTEXTS = {
  basic: {
    name: "World"
  },

  conditional: {
    condition: true,
    value: "Test Value"
  },

  loop: {
    items: [
      { name: "Item 1", description: "First test item" },
      { name: "Item 2", description: "Second test item" },
      { name: "Item 3", description: "Third test item" }
    ]
  },

  cliCommand: {
    command: {
      name: "test",
      description: "Run test scenarios",
      arguments: [
        {
          name: "scenario",
          type: "string",
          description: "Test scenario to run",
          required: true
        },
        {
          name: "config",
          type: "string",
          description: "Configuration file path",
          required: false
        }
      ]
    }
  },

  apiDocs: {
    project: {
      title: "KGEN",
      description: "Knowledge Graph Enhanced Generator for ontology-driven development",
      commands: [
        {
          name: "generate",
          description: "Generate artifacts from knowledge graphs",
          arguments: [
            {
              name: "graph",
              type: "string",
              description: "Path to knowledge graph file",
              required: true
            }
          ],
          options: [
            {
              name: "output",
              short: "o",
              type: "string",
              description: "Output directory",
              default: "generated/"
            }
          ]
        }
      ]
    }
  },

  packageJson: {
    package: {
      name: "@kgen/test-package",
      version: "1.0.0",
      description: "Test package generated by KGEN",
      main: "index.js",
      scripts: [
        { name: "test", command: "vitest" },
        { name: "build", command: "tsc" },
        { name: "start", command: "node index.js" }
      ],
      dependencies: [
        { name: "lodash", version: "^4.17.21" },
        { name: "uuid", version: "^9.0.0" }
      ],
      devDependencies: [
        { name: "vitest", version: "^0.34.6" },
        { name: "typescript", version: "^5.0.0" }
      ]
    }
  }
};

/**
 * Generate template variations for testing
 */
export function generateTemplateVariations(baseTemplate, variations) {
  return variations.map(variation => ({
    ...baseTemplate,
    ...variation,
    name: `${baseTemplate.name}-${variation.suffix || Math.random().toString(36).substr(2, 5)}`
  }));
}

/**
 * Validate template structure
 */
export function validateTemplateStructure(template) {
  const required = ['name', 'path', 'content'];
  const missing = required.filter(field => !template[field]);
  
  if (missing.length > 0) {
    return { valid: false, error: `Missing required fields: ${missing.join(', ')}` };
  }
  
  if (template.frontmatter && !template.frontmatter.output) {
    return { valid: false, error: 'Frontmatter must include output path' };
  }
  
  return { valid: true };
}

/**
 * Extract template variables from content
 */
export function extractTemplateVariables(content) {
  const variables = new Set();
  const variablePattern = /\{\{\s*([^}]+)\s*\}\}/g;
  const loopPattern = /\{%\s*for\s+([^\s]+)\s+in\s+([^\s]+)\s*%\}/g;
  const conditionalPattern = /\{%\s*if\s+([^\s%]+)\s*%\}/g;
  
  let match;
  
  // Extract {{ variable }} patterns
  while ((match = variablePattern.exec(content)) !== null) {
    variables.add(match[1].trim());
  }
  
  // Extract loop variables
  while ((match = loopPattern.exec(content)) !== null) {
    variables.add(match[2].trim()); // The collection being looped over
  }
  
  // Extract conditional variables
  while ((match = conditionalPattern.exec(content)) !== null) {
    variables.add(match[1].trim());
  }
  
  return Array.from(variables);
}