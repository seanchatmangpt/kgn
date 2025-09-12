/**
 * CLI Artifact Generation Feature Test Runner
 */

import { resolve } from 'path';
import { beforeAll, afterAll } from 'vitest';
import { loadFeature, defineFeature } from '@amiceli/vitest-cucumber';

import './steps/cli-steps.js';
import './steps/cli-advanced-steps.js';

const featureFile = resolve(process.cwd(), 'features/cli-artifact-generation.feature');
const feature = loadFeature(featureFile);

defineFeature(feature, (test) => {
  beforeAll(() => {
    console.log('🏗️  Starting CLI Artifact Generation Feature Tests');
  });
  
  afterAll(() => {
    console.log('✅ CLI Artifact Generation Feature Tests Completed');
  });
});