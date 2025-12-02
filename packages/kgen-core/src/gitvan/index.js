/**
 * GITVAN - Git-native implementation of 43 workflow patterns (van der Aalst)
 * Core workflow engine for KGEN
 */

import { git } from './lib/git.js';
import { configure } from './lib/config.js';
import { guards } from './lib/guards.js';

// Import all 43 workflow patterns organized by category
import * as controlFlow from './lib/patterns/control-flow.js';
import * as multipleInstance from './lib/patterns/multiple-instance.js';
import * as state from './lib/patterns/state.js';
import * as cancel from './lib/patterns/cancel.js';
import * as data from './lib/patterns/data.js';
import * as resource from './lib/patterns/resource.js';

// Configuration
export { configure };

// Core Git operations
export { git };

// Idempotency guards
export { guards };

// Workflow patterns (43 total) organized by van der Aalst categories
export const workflow = {
  // Control-Flow Patterns (P1-P20)
  ...controlFlow,

  // Multiple Instance Patterns (P12-P15) - extended from control-flow
  ...multipleInstance,

  // State-based Patterns (P16-P18)
  ...state,

  // Cancellation and Force Completion Patterns (P19-P20)
  ...cancel,

  // Data Patterns (P25-P40)
  ...data,

  // Resource Patterns (P41-P43)
  ...resource
};

// Default configuration constants
export const NOTES_REF = 'refs/notes/gitvan';
export const RESULTS_REF = 'refs/notes/gitvan/results';
export const EXECUTION_REF_PREFIX = 'refs/workflow/executions/';

// Pattern categories for easy reference
export const PATTERN_CATEGORIES = {
  CONTROL_FLOW: [
    'sequence', 'parallelSplit', 'synchronization', 'exclusiveChoice', 'simpleMerge',
    'multiChoice', 'structuredSynchronizingMerge', 'multiMerge', 'structuredDiscriminator',
    'arbitraryCycles', 'implicitTermination', 'multipleInstancesWithoutSynchronization',
    'multipleInstancesWithAPrioriDesignTimeKnowledge', 'multipleInstancesWithAPrioriRuntimeKnowledge',
    'multipleInstancesWithoutAPrioriRuntimeKnowledge', 'deferredChoice', 'interleavedParallelRouting',
    'milestone', 'cancelActivity', 'cancelCase'
  ],
  MULTIPLE_INSTANCE: [
    'multipleInstancesWithoutSynchronization', 'multipleInstancesWithAPrioriDesignTimeKnowledge',
    'multipleInstancesWithAPrioriRuntimeKnowledge', 'multipleInstancesWithoutAPrioriRuntimeKnowledge'
  ],
  STATE: [
    'deferredChoice', 'interleavedParallelRouting', 'milestone'
  ],
  CANCELLATION: [
    'cancelActivity', 'cancelCase', 'compensation'
  ],
  DATA: [
    'taskData', 'blockData', 'caseData', 'environment', 'transferByValue', 'transferByReference',
    'transformation', 'dataBasedRouting', 'taskPrecondition', 'taskPostcondition',
    'eventBasedTaskTrigger', 'dataBasedTaskTrigger', 'transientTrigger', 'persistentTrigger',
    'dataValidation', 'dataVersioning'
  ],
  RESOURCE: [
    'creationPattern', 'pushPattern', 'pullPattern', 'detourPattern', 'autoStartPattern',
    'commencement', 'allocation', 'startupPattern', 'visibility', 'offeringPattern',
    'deallocation', 'suspensionSynchPattern', 'suspensionPattern', 'skipPattern',
    'redoPattern', 'preDoPattern', 'chainedExecution', 'roleBasedAllocation',
    'organizationalAllocation', 'separationOfDuties', 'caseHandling', 'retainFamiliar',
    'capabilityBasedAllocation', 'historyBasedAllocation', 'authorization', 'delegation',
    'escalation', 'deallocationPattern', 'statefulReallocation', 'statelessReallocation',
    'authorizedReallocation', 'distributedExecution', 'chained', 'retryPattern',
    'optionalExecution'
  ]
};

// Quick start helper
export async function quickStart(options = {}) {
  const defaultOptions = {
    dir: process.cwd(),
    defaultBranch: 'main',
    signing: { require: false },
    notesRef: NOTES_REF
  };

  const config = { ...defaultOptions, ...options };

  configure(config);

  // Initialize if not already a git repo
  await git.init({ dir: config.dir });

  // Set up default user if not configured
  try {
    await git.exec('config user.name');
  } catch {
    await git.configUser('GITVAN Workflow Bot', 'gitvan@workflow.local');
  }

  return config;
}

// Pattern validation
export function validatePattern(patternName) {
  const allPatterns = Object.keys(workflow);
  if (!allPatterns.includes(patternName)) {
    throw new Error(`Unknown pattern: ${patternName}. Available patterns: ${allPatterns.join(', ')}`);
  }
  return true;
}

// Export version info
export const VERSION = '1.0.0';
export const PATTERNS_COUNT = 43;