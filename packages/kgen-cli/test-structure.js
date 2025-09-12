#!/usr/bin/env node

/**
 * Test CLI structure without external dependencies
 * Validates that all command files are properly structured
 */

import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

const testResults = {
  success: true,
  operation: 'test:structure',
  tests: [],
  summary: {
    total: 0,
    passed: 0,
    failed: 0
  },
  timestamp: new Date().toISOString()
};

function addTest(name, passed, details = null) {
  const test = {
    name,
    passed,
    details
  };
  
  testResults.tests.push(test);
  testResults.summary.total++;
  
  if (passed) {
    testResults.summary.passed++;
  } else {
    testResults.summary.failed++;
    testResults.success = false;
  }
}

// Test 1: Main entry point exists and exports main command
try {
  const mainFile = readFileSync('./src/index.js', 'utf8');
  const hasMainExport = mainFile.includes('export const main');
  const hasDefineCommand = mainFile.includes('defineCommand');
  
  addTest('Main entry point structure', hasMainExport && hasDefineCommand, {
    hasMainExport,
    hasDefineCommand
  });
} catch (error) {
  addTest('Main entry point structure', false, { error: error.message });
}

// Test 2: All command groups exist and are properly structured
const commandGroups = ['artifact', 'graph', 'validate', 'cache'];
for (const group of commandGroups) {
  try {
    const indexFile = readFileSync(`./src/commands/${group}/index.js`, 'utf8');
    const hasExport = indexFile.includes('export default defineCommand');
    const hasSubCommands = indexFile.includes('subCommands');
    
    addTest(`Command group: ${group}`, hasExport && hasSubCommands, {
      hasExport,
      hasSubCommands
    });
  } catch (error) {
    addTest(`Command group: ${group}`, false, { error: error.message });
  }
}

// Test 3: Individual commands have proper structure
const commands = [
  'artifact/generate.js',
  'artifact/drift.js', 
  'artifact/explain.js',
  'graph/hash.js',
  'graph/diff.js',
  'graph/indexCmd.js',
  'validate/graph.js',
  'validate/artifacts.js',
  'cache/gc.js',
  'cache/stats.js',
  'cache/show.js'
];

for (const cmd of commands) {
  try {
    const cmdFile = readFileSync(`./src/commands/${cmd}`, 'utf8');
    const hasExport = cmdFile.includes('export default defineCommand');
    const hasArgs = cmdFile.includes('args:');
    const hasRun = cmdFile.includes('async run');
    const hasJsonOutput = cmdFile.includes('JSON.stringify') || cmdFile.includes('output(');
    
    addTest(`Command: ${cmd}`, hasExport && hasArgs && hasRun && hasJsonOutput, {
      hasExport,
      hasArgs,
      hasRun,
      hasJsonOutput
    });
  } catch (error) {
    addTest(`Command: ${cmd}`, false, { error: error.message });
  }
}

// Test 4: Utilities exist
const utils = ['output.js', 'config.js'];
for (const util of utils) {
  try {
    const utilFile = readFileSync(`./src/utils/${util}`, 'utf8');
    const hasExports = utilFile.includes('export');
    
    addTest(`Utility: ${util}`, hasExports, { hasExports });
  } catch (error) {
    addTest(`Utility: ${util}`, false, { error: error.message });
  }
}

// Test 5: Package.json has correct structure
try {
  const pkg = JSON.parse(readFileSync('./package.json', 'utf8'));
  const hasName = pkg.name === '@kgen/cli';
  const hasMain = pkg.main === './src/index.js';
  const hasBin = pkg.bin && pkg.bin.kgen === './bin/kgen';
  const hasType = pkg.type === 'module';
  
  addTest('Package.json structure', hasName && hasMain && hasBin && hasType, {
    hasName,
    hasMain,
    hasBin,
    hasType
  });
} catch (error) {
  addTest('Package.json structure', false, { error: error.message });
}

// Test 6: Binary executable exists and has proper shebang
try {
  const binFile = readFileSync('./bin/kgen', 'utf8');
  const hasShebang = binFile.startsWith('#!/usr/bin/env node');
  const hasImports = binFile.includes('import');
  const hasErrorHandling = binFile.includes('uncaughtException');
  
  addTest('Binary executable', hasShebang && hasImports && hasErrorHandling, {
    hasShebang,
    hasImports,
    hasErrorHandling
  });
} catch (error) {
  addTest('Binary executable', false, { error: error.message });
}

// Output results
console.log(JSON.stringify(testResults, null, 2));

// Set exit code
process.exit(testResults.success ? 0 : 1);