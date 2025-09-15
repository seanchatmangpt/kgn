#!/usr/bin/env node

import { generateCLIFromOWL } from './owl-to-cli.js';
import { resolve } from 'node:path';

async function test() {
  console.log('Testing OWL to CLI Generation...\n');

  const owlPath = resolve('ontologies/cli-commands.owl');

  // Test 1: Generate mini-engine CLI
  console.log('=== Generating Mini-Engine CLI ===');
  const miniEngineOutput = resolve('generated/mini-engine-cli.js');
  const result1 = await generateCLIFromOWL(owlPath, miniEngineOutput, 'mini-engine');
  console.log('Generated app:', result1.app.name);
  console.log('Commands:', result1.app.commands.map(c => c.name));
  console.log('');

  // Test 2: Generate KGEN CLI
  console.log('=== Generating KGEN CLI ===');
  const kgenOutput = resolve('generated/kgen-cli.js');
  const result2 = await generateCLIFromOWL(owlPath, kgenOutput, 'kgen');
  console.log('Generated app:', result2.app.name);
  console.log('Commands:', result2.app.commands.map(c => c.name));
  console.log('');

  // Show sample of generated code
  console.log('=== Sample Generated Code (KGEN) ===');
  console.log(result2.code.substring(0, 1000));
  console.log('...\n');

  console.log('✅ CLI generation complete!');
  console.log('Generated files:');
  console.log(`  - ${miniEngineOutput}`);
  console.log(`  - ${kgenOutput}`);
}

test().catch(console.error);