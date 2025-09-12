/**
 * CLI Graph Operations Feature Test Runner
 */

import { resolve } from 'path';
import { beforeAll, afterAll } from 'vitest';
import { loadFeature, defineFeature } from '@amiceli/vitest-cucumber';

import './steps/cli-steps.js';
import './steps/cli-advanced-steps.js';

const featureFile = resolve(process.cwd(), 'features/cli-graph-operations.feature');
const feature = loadFeature(featureFile);

defineFeature(feature, (test) => {
  beforeAll(() => {
    console.log('🌐 Starting CLI Graph Operations Feature Tests');
  });
  
  afterAll(() => {
    console.log('✅ CLI Graph Operations Feature Tests Completed');
  });
});