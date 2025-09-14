/**
 * KGEN Template Command - Deterministic template rendering
 * Integrates @kgen/templates package into CLI
 */

import { defineCommand } from 'citty';
import { readFile } from 'fs/promises';
import path from 'path';

/**
 * Dynamically import template modules to avoid top-level await issues
 */
async function importTemplateModules() {
  try {
    const templateModule = await import('@kgen/templates');
    return {
      TemplateEngine: templateModule.TemplateEngine || templateModule.EnhancedTemplateEngine,
      DeterministicRenderer: templateModule.DeterministicRenderer,
      TemplateLinter: templateModule.TemplateLinter,
      KGenTemplateBase: templateModule.KGenTemplateBase,
      createEngine: templateModule.createEngine,
      renderTemplate: templateModule.renderTemplate
    };
  } catch (error) {
    throw new Error(`Failed to import @kgen/templates: ${error.message}`);
  }
}

export default defineCommand({
  meta: {
    name: 'template',
    description: 'Render templates with deterministic output and validation'
  },
  args: {
    template: {
      type: 'positional',
      description: 'Template file to render (.njk, .html, .md)',
      required: true
    },
    data: {
      type: 'string',
      description: 'JSON data file for template context',
      alias: 'd'
    },
    context: {
      type: 'string',
      description: 'JSON context string (alternative to --data)',
      alias: 'c'
    },
    output: {
      type: 'string',
      description: 'Output file path (default: stdout)',
      alias: 'o'
    },
    strict: {
      type: 'boolean',
      description: 'Enable strict mode - fail on undefined variables',
      default: false
    },
    deterministic: {
      type: 'boolean',
      description: 'Enable deterministic rendering mode',
      default: true
    },
    analyze: {
      type: 'boolean',
      description: 'Analyze template structure and variables',
      default: false
    },
    verify: {
      type: 'boolean',
      description: 'Verify template produces deterministic output',
      default: false
    },
    lint: {
      type: 'boolean',
      description: 'Lint template for determinism issues',
      default: false
    },
    templatesDir: {
      type: 'string',
      description: 'Templates directory (default: ./templates)',
      default: './templates'
    }
  },
  subCommands: {
    render: defineCommand({
      meta: {
        name: 'render',
        description: 'Render template with context data'
      },
      args: {
        template: {
          type: 'positional',
          description: 'Template file to render (.njk, .html, .md)',
          required: true
        },
        data: {
          type: 'string',
          description: 'JSON data file for template context',
          alias: 'd'
        },
        context: {
          type: 'string',
          description: 'JSON context string (alternative to --data)',
          alias: 'c'
        },
        output: {
          type: 'string',
          description: 'Output file path (default: stdout)',
          alias: 'o'
        },
        strict: {
          type: 'boolean',
          description: 'Enable strict mode - fail on undefined variables',
          default: false
        },
        deterministic: {
          type: 'boolean',
          description: 'Enable deterministic rendering mode',
          default: true
        },
        templatesDir: {
          type: 'string',
          description: 'Templates directory (default: ./templates)',
          default: './templates'
        }
      },
      async run(ctx) {
        const { args } = ctx;
        return await renderTemplate(args);
      }
    }),
    analyze: defineCommand({
      meta: {
        name: 'analyze',
        description: 'Analyze template structure and variables'
      },
      args: {
        template: {
          type: 'positional',
          description: 'Template file to analyze (.njk, .html, .md)',
          required: true
        },
        templatesDir: {
          type: 'string',
          description: 'Templates directory (default: ./templates)',
          default: './templates'
        }
      },
      async run(ctx) {
        const { args } = ctx;
        return await analyzeTemplate({ ...args, analyze: true });
      }
    }),
    verify: defineCommand({
      meta: {
        name: 'verify',
        description: 'Verify template produces deterministic output'
      },
      async run(ctx) {
        const { args, parent } = ctx;
        const parentArgs = parent?.args || {};
        return await verifyTemplate({ ...parentArgs, ...args, verify: true });
      }
    }),
    lint: defineCommand({
      meta: {
        name: 'lint',
        description: 'Lint template for determinism and best practices'
      },
      async run(ctx) {
        const { args, parent } = ctx;
        const parentArgs = parent?.args || {};
        return await lintTemplate({ ...parentArgs, ...args, lint: true });
      }
    })
  },
  async run(ctx) {
    const { args } = ctx;

    // If no subcommand was used and template is specified, default to render
    if (args.template && !['render', 'analyze', 'verify', 'lint'].includes(args.template)) {
      try {
        // Default action is to render
        if (args.analyze) {
          return await analyzeTemplate(args);
        } else if (args.verify) {
          return await verifyTemplate(args);
        } else if (args.lint) {
          return await lintTemplate(args);
        } else {
          return await renderTemplate(args);
        }
      } catch (error) {
        const result = {
          success: false,
          operation: 'template',
          error: {
            code: 'TEMPLATE_ERROR',
            message: error.message,
            stack: process.env.KGEN_DEBUG ? error.stack : undefined
          },
          metadata: {
            templatePath: args.template,
            timestamp: new Date().toISOString()
          }
        };

        console.error(JSON.stringify(result, null, 2));
        process.exit(1);
      }
    } else {
      // No template specified or subcommand used, show help
      return { success: false, error: 'Template argument required or use subcommands' };
    }
  }
});

/**
 * Render template with context data
 */
async function renderTemplate(args) {
  const { TemplateEngine } = await importTemplateModules();
  const engine = new TemplateEngine({
    templatesDir: args.templatesDir,
    strictMode: args.strict,
    deterministicMode: args.deterministic
  });

  // Load context data
  const context = await loadContextData(args);

  // Resolve template path
  const templatePath = path.resolve(args.templatesDir, args.template);

  // Render template
  const result = await engine.render(templatePath, context, {
    validateVars: args.strict
  });

  if (!result.success) {
    throw new Error(result.error);
  }

  // Handle output
  if (args.output) {
    const fs = await import('fs/promises');
    await fs.writeFile(args.output, result.content, 'utf8');
  } else {
    console.log(result.content);
    return;
  }

  // Return JSON result for autonomous agents
  const response = {
    success: true,
    operation: 'template:render',
    data: {
      templatePath,
      outputPath: args.output ? path.resolve(args.output) : null,
      contentHash: result.contentHash,
      variableCount: result.variables.length,
      deterministicMode: args.deterministic
    },
    metadata: {
      ...result.metadata,
      outputSize: result.content.length,
      timestamp: new Date().toISOString()
    }
  };

  console.error(JSON.stringify(response, null, 2));
  return response;
}

/**
 * Analyze template structure and variables
 */
async function analyzeTemplate(args) {
  const { TemplateEngine } = await importTemplateModules();
  const engine = new TemplateEngine({
    templatesDir: args.templatesDir
  });

  // Resolve template path
  const templatePath = path.resolve(args.templatesDir, args.template);

  const analysis = await engine.analyzeTemplate(templatePath);

  if (!analysis.success) {
    throw new Error(analysis.error);
  }

  const result = {
    success: true,
    operation: 'template:analyze',
    data: {
      templatePath: analysis.templatePath,
      variables: analysis.variables,
      structure: analysis.structure,
      frontmatter: analysis.frontmatter,
      complexity: analysis.structure.complexity,
      recommendations: generateRecommendations(analysis)
    },
    metadata: {
      ...analysis.metadata,
      timestamp: new Date().toISOString()
    }
  };

  console.log(JSON.stringify(result, null, 2));
  return result;
}

/**
 * Verify template produces deterministic output
 */
async function verifyTemplate(args) {
  const { TemplateEngine, DeterministicRenderer } = await importTemplateModules();
  const engine = new TemplateEngine({
    templatesDir: args.templatesDir,
    deterministicMode: true
  });

  const context = await loadContextData(args);

  // Read template content
  const templateContent = await engine.readTemplate(args.template);
  const renderer = new DeterministicRenderer();

  const report = await renderer.createReproducibilityReport(
    engine.env,
    templateContent,
    context
  );

  const result = {
    success: true,
    operation: 'template:verify',
    data: {
      templatePath: path.resolve(args.template),
      reproducible: report.reproducible,
      confidence: report.confidence,
      verification: report.verification,
      settings: report.deterministicSettings
    },
    metadata: {
      templateHash: report.templateHash,
      contextHash: report.contextHash,
      timestamp: report.timestamp
    }
  };

  console.log(JSON.stringify(result, null, 2));
  return result;
}

/**
 * Lint template for determinism and best practices
 */
async function lintTemplate(args) {
  const { TemplateLinter } = await importTemplateModules();
  const linter = new TemplateLinter({
    strictMode: args.strict
  });

  // Read template content
  const fs = await import('fs/promises');
  const templatePath = path.resolve(args.templatesDir, args.template);
  const templateContent = await fs.readFile(templatePath, 'utf8');

  const lintResult = await linter.lintTemplate(templateContent, {
    templatePath: args.template
  });

  const result = {
    success: lintResult.success,
    operation: 'template:lint',
    data: {
      templatePath: path.resolve(args.template),
      passed: lintResult.passed,
      issues: lintResult.issues,
      score: lintResult.score,
      recommendations: lintResult.recommendations
    },
    metadata: {
      issueCount: lintResult.issues.length,
      timestamp: new Date().toISOString()
    }
  };

  console.log(JSON.stringify(result, null, 2));
  return result;
}

/**
 * Load context data from file or string
 */
async function loadContextData(args) {
  let context = {};

  if (args.data) {
    // Load from JSON file
    const contextContent = await readFile(args.data, 'utf8');
    context = JSON.parse(contextContent);
  } else if (args.context) {
    // Parse from string
    context = JSON.parse(args.context);
  }

  return context;
}

/**
 * Generate recommendations based on template analysis
 */
function generateRecommendations(analysis) {
  const recommendations = [];

  if (analysis.structure.complexity > 10) {
    recommendations.push({
      type: 'complexity',
      level: 'warning',
      message: 'Template complexity is high. Consider breaking into smaller templates.'
    });
  }

  if (analysis.variables.variables.length > 20) {
    recommendations.push({
      type: 'variables',
      level: 'info',
      message: 'Template has many variables. Consider grouping related variables.'
    });
  }

  if (analysis.structure.includes > 5) {
    recommendations.push({
      type: 'includes',
      level: 'warning',
      message: 'Template has many includes. Verify all paths are correct.'
    });
  }

  return recommendations;
}