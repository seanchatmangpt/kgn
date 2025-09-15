/**
 * OWL to Citty CLI Generator
 *
 * Generates a complete citty CLI application from an OWL ontology
 * that describes the CLI structure.
 */

import { readFile, writeFile } from 'node:fs/promises';
import N3 from 'n3';
import { resolve } from 'node:path';

const { Parser, Store } = N3;

/**
 * Parse OWL ontology and extract CLI definition
 */
export function parseOWLToCLI(owlContent, baseIRI = 'https://kgen.dev/cli#') {
  const store = new Store();
  const parser = new Parser({ baseIRI });

  try {
    const quads = parser.parse(owlContent);
    store.addQuads(quads);
  } catch (err) {
    console.error('Error parsing OWL:', err.message);
    throw err;
  }

  // Find CLI applications
  const apps = [];
  const appQuads = store.getQuads(null, 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', `${baseIRI}CLIApplication`);

  for (const appQuad of appQuads) {
    const app = extractCLIApp(store, appQuad.subject.value, baseIRI);
    apps.push(app);
  }

  return apps;
}

/**
 * Extract CLI application details from store
 */
function extractCLIApp(store, appIRI, baseIRI) {
  const app = {
    iri: appIRI,
    name: getProperty(store, appIRI, `${baseIRI}hasName`),
    version: getProperty(store, appIRI, `${baseIRI}hasVersion`),
    description: getProperty(store, appIRI, `${baseIRI}hasDescription`),
    commands: []
  };

  // Get commands
  const commandQuads = store.getQuads(appIRI, `${baseIRI}hasCommand`, null);
  for (const cmdQuad of commandQuads) {
    const command = extractCommand(store, cmdQuad.object.value, baseIRI);
    app.commands.push(command);
  }

  return app;
}

/**
 * Extract command details
 */
function extractCommand(store, cmdIRI, baseIRI) {
  const command = {
    iri: cmdIRI,
    name: getProperty(store, cmdIRI, `${baseIRI}hasName`),
    description: getProperty(store, cmdIRI, `${baseIRI}hasDescription`),
    arguments: [],
    options: []
  };

  // Get arguments
  const argQuads = store.getQuads(cmdIRI, `${baseIRI}hasArgument`, null);
  for (const argQuad of argQuads) {
    const arg = extractArgument(store, argQuad.object.value, baseIRI);
    command.arguments.push(arg);
  }

  // Sort arguments by position
  command.arguments.sort((a, b) => (a.position || 0) - (b.position || 0));

  // Get options
  const optQuads = store.getQuads(cmdIRI, `${baseIRI}hasOption`, null);
  for (const optQuad of optQuads) {
    const option = extractOption(store, optQuad.object.value, baseIRI);
    command.options.push(option);
  }

  return command;
}

/**
 * Extract argument details
 */
function extractArgument(store, argIRI, baseIRI) {
  return {
    iri: argIRI,
    name: getProperty(store, argIRI, `${baseIRI}hasName`),
    description: getProperty(store, argIRI, `${baseIRI}hasDescription`),
    position: parseInt(getProperty(store, argIRI, `${baseIRI}hasPosition`) || '0'),
    required: getProperty(store, argIRI, `${baseIRI}isRequired`) === 'true',
    type: getPropertyType(store, argIRI, baseIRI)
  };
}

/**
 * Extract option details
 */
function extractOption(store, optIRI, baseIRI) {
  return {
    iri: optIRI,
    name: getProperty(store, optIRI, `${baseIRI}hasName`),
    alias: getProperty(store, optIRI, `${baseIRI}hasAlias`),
    description: getProperty(store, optIRI, `${baseIRI}hasDescription`),
    defaultValue: getProperty(store, optIRI, `${baseIRI}hasDefaultValue`),
    required: getProperty(store, optIRI, `${baseIRI}isRequired`) === 'true',
    type: getPropertyType(store, optIRI, baseIRI)
  };
}

/**
 * Get property value
 */
function getProperty(store, subject, predicate) {
  const quads = store.getQuads(subject, predicate, null);
  if (quads.length > 0) {
    return quads[0].object.value;
  }
  return null;
}

/**
 * Get property type
 */
function getPropertyType(store, subject, baseIRI) {
  const typeQuad = store.getQuads(subject, `${baseIRI}hasType`, null);
  if (typeQuad.length > 0) {
    const typeIRI = typeQuad[0].object.value;
    if (typeIRI.includes('StringType')) return 'string';
    if (typeIRI.includes('NumberType')) return 'number';
    if (typeIRI.includes('BooleanType')) return 'boolean';
    if (typeIRI.includes('ArrayType')) return 'array';
  }
  return 'string';
}

/**
 * Generate Citty CLI code from parsed definition
 */
export function generateCittyCLI(app) {
  let code = `#!/usr/bin/env node

/**
 * Generated CLI: ${app.name}
 * Version: ${app.version || '1.0.0'}
 * Description: ${app.description || 'Generated CLI application'}
 *
 * This CLI was automatically generated from an OWL ontology
 */

import { defineCommand, runMain } from 'citty';

`;

  // Generate main command if no subcommands
  if (app.commands.length === 0) {
    code += generateMainCommand(app);
  } else if (app.commands.length === 1) {
    // Single command - make it the main command
    code += generateMainCommand(app, app.commands[0]);
  } else {
    // Multiple commands - create subcommands
    code += generateSubcommands(app);
  }

  code += `
// Run the CLI
runMain(main);
`;

  return code;
}

/**
 * Generate main command
 */
function generateMainCommand(app, command = null) {
  const cmd = command || {
    name: app.name,
    description: app.description,
    arguments: [],
    options: []
  };

  let code = `const main = defineCommand({
  meta: {
    name: '${app.name}',
    version: '${app.version || '1.0.0'}',
    description: '${app.description || ''}'
  },
`;

  // Add arguments
  if (cmd.arguments.length > 0) {
    code += `  args: {\n`;
    for (const arg of cmd.arguments) {
      code += `    ${arg.name}: {
      type: 'positional',
      description: '${arg.description || ''}',
      required: ${arg.required}
    },\n`;
    }
    code += `  },\n`;
  }

  // Add options
  if (cmd.options.length > 0) {
    code += `  args: {\n`;
    // Include positional args if any
    for (const arg of cmd.arguments) {
      code += `    ${arg.name}: {
      type: 'positional',
      description: '${arg.description || ''}',
      required: ${arg.required}
    },\n`;
    }
    // Add options
    for (const opt of cmd.options) {
      code += `    ${opt.name.replace(/-/g, '_')}: {
      type: '${opt.type}',
      description: '${opt.description || ''}',`;
      if (opt.alias) {
        code += `\n      alias: '${opt.alias}',`;
      }
      if (opt.defaultValue) {
        code += `\n      default: ${opt.type === 'string' ? `'${opt.defaultValue}'` : opt.defaultValue},`;
      }
      code += `\n      required: ${opt.required}
    },\n`;
    }
    code += `  },\n`;
  }

  code += `  async run({ args }) {
    try {
      console.log('Running ${cmd.name}...');
      console.log('Arguments:', args);

      // TODO: Implement command logic here
      // This is where you would add the actual functionality

`;

  // Add example implementation
  if (cmd.name === 'process' || app.name === 'mini-engine') {
    code += `      // Example: Process template
      const { renderReport } = await import('./mini-engine-correct.js');
      const { readFile } = await import('node:fs/promises');

      const templateMd = await readFile(args.template, 'utf8');
      const result = await renderReport({
        templateMd,
        debug: args.debug
      });

      if (args.output) {
        await writeFile(args.output, result, 'utf8');
        console.log(\`Output saved to: \${args.output}\`);
      } else {
        console.log(result);
      }
`;
  } else {
    code += `      // Add your implementation here
      console.log('Command executed successfully');
`;
  }

  code += `    } catch (error) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  }
});
`;

  return code;
}

/**
 * Generate subcommands
 */
function generateSubcommands(app) {
  let code = '';

  // Generate each subcommand
  for (const cmd of app.commands) {
    code += `const ${cmd.name}Command = defineCommand({
  meta: {
    name: '${cmd.name}',
    description: '${cmd.description || ''}'
  },
`;

    // Add arguments and options
    const allArgs = [...cmd.arguments];
    const hasArgs = allArgs.length > 0 || cmd.options.length > 0;

    if (hasArgs) {
      code += `  args: {\n`;

      // Positional arguments
      for (const arg of cmd.arguments) {
        code += `    ${arg.name}: {
      type: 'positional',
      description: '${arg.description || ''}',
      required: ${arg.required}
    },\n`;
      }

      // Options
      for (const opt of cmd.options) {
        code += `    ${opt.name.replace(/-/g, '_')}: {
      type: '${opt.type}',
      description: '${opt.description || ''}',`;
        if (opt.alias) {
          code += `\n      alias: '${opt.alias}',`;
        }
        if (opt.defaultValue) {
          code += `\n      default: ${opt.type === 'string' ? `'${opt.defaultValue}'` : opt.defaultValue},`;
        }
        code += `\n      required: ${opt.required}
    },\n`;
      }

      code += `  },\n`;
    }

    code += `  async run({ args }) {
    console.log('Running ${cmd.name} command...');
    console.log('Arguments:', args);
    // TODO: Implement ${cmd.name} logic
  }
});

`;
  }

  // Generate main command with subcommands
  code += `const main = defineCommand({
  meta: {
    name: '${app.name}',
    version: '${app.version || '1.0.0'}',
    description: '${app.description || ''}'
  },
  subCommands: {
`;

  for (const cmd of app.commands) {
    code += `    ${cmd.name}: ${cmd.name}Command,\n`;
  }

  code += `  }
});
`;

  return code;
}

/**
 * Main function to generate CLI from OWL file
 */
export async function generateCLIFromOWL(owlPath, outputPath, appName = null) {
  // Read OWL file
  const owlContent = await readFile(owlPath, 'utf8');

  // Parse OWL to CLI definition
  const apps = parseOWLToCLI(owlContent);

  if (apps.length === 0) {
    throw new Error('No CLI applications found in OWL ontology');
  }

  // Select app (use first one or find by name)
  let app = apps[0];
  if (appName) {
    const found = apps.find(a => a.name === appName);
    if (found) app = found;
  }

  console.log(`Generating CLI for: ${app.name}`);

  // Generate CLI code
  const cliCode = generateCittyCLI(app);

  // Write to file
  await writeFile(outputPath, cliCode, 'utf8');
  console.log(`CLI generated: ${outputPath}`);

  return { app, code: cliCode };
}