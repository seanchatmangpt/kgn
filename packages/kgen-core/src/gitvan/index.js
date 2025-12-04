/**
 * GITVAN - Git-native implementation of 43 workflow patterns (van der Aalst)
 * Core workflow engine for KGEN
 * Re-exports from gitvan-core package
 */

// Re-export all GITVAN functionality from gitvan-core
export { git, configure, workflow, NOTES_REF, RESULTS_REF } from 'kgn-gitvan-core';
export { applyRecipe, applyRecipeId, findRecipe, listRecipes } from 'kgn-gitvan-core';
export { verifyRepository, diagnoseRepository } from 'kgn-gitvan-core';

// Additional configuration constants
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