import { z } from 'zod';

// Step schema for recipe definitions
export const StepSchema = z.object({
  id: z.string().min(1, 'Step ID is required'),
  kind: z.enum([
    // Basic workflow patterns
    'sequence',
    'parallel-split',
    'synchronize',
    'exclusive-choice',
    'simple-merge',
    'multi-choice',
    'synchronizing-merge',
    'multi-merge',
    'discriminator',
    
    // Control patterns
    'arbitrary-cycles',
    'implicit-termination',
    'milestone',
    'cancel-task',
    'cancel-case',
    'compensation',
    
    // Data patterns
    'taskData',
    'blockData',
    'caseData',
    'transfer-by-value',
    'transfer-by-reference',
    'data-based-routing',
    'external-input',
    'data-validation',
    'data-versioning',
    
    // Execution patterns
    'cli-call',
    'llm-call',
    'js-call',
    
    // Resource patterns
    'role-based-allocation',
    'org-allocation',
    'separation-of-duties',
    'retain-familiar',
    'capability-routing',
    'resource-pool',
    'case-ownership',
    'direct-allocation',
    'prioritize',
    
    // Time patterns
    'timeout-policy',
    'repeat-until',
    'retry-with-backoff',
    'compensation-saga',
    'provenance'
  ]),
  args: z.record(z.any()).optional(),
  description: z.string().optional(),
  timeout: z.number().positive().optional(),
  retries: z.number().nonnegative().optional(),
  condition: z.string().optional()
});

// Recipe schema
export const RecipeSchema = z.object({
  kind: z.literal('gitvan-recipe'),
  id: z.string().optional(),
  name: z.string().min(1, 'Recipe name is required'),
  desc: z.string().min(1, 'Recipe description is required'),
  version: z.string().min(1, 'Recipe version is required'),
  tags: z.array(z.string()).default([]),
  author: z.string().optional(),
  license: z.string().optional(),
  created: z.string().datetime().optional(),
  updated: z.string().datetime().optional(),
  steps: z.array(StepSchema).min(1, 'Recipe must have at least one step'),
  variables: z.record(z.any()).optional(),
  dependencies: z.array(z.string()).optional(),
  metadata: z.record(z.any()).optional()
});

// CLI call step args schema
export const CliCallArgsSchema = z.object({
  cmd: z.string().min(1, 'Command is required'),
  args: z.array(z.string()).optional(),
  env: z.record(z.string()).optional(),
  cwd: z.string().optional(),
  timeout: z.number().positive().optional()
});

// LLM call step args schema
export const LlmCallArgsSchema = z.object({
  model: z.string().default('llama3.2'),
  prompt: z.string().min(1, 'Prompt is required'),
  options: z.object({
    temperature: z.number().min(0).max(1).optional(),
    top_p: z.number().min(0).max(1).optional(),
    top_k: z.number().positive().optional(),
    max_tokens: z.number().positive().optional(),
    stop: z.array(z.string()).optional()
  }).optional()
});

// Task data step args schema
export const TaskDataArgsSchema = z.object({
  key: z.string().min(1, 'Key is required'),
  value: z.any()
});

// Milestone step args schema
export const MilestoneArgsSchema = z.object({
  tag: z.string().min(1, 'Tag name is required'),
  message: z.string().optional(),
  sign: z.boolean().optional()
});

// Branch operation args schema
export const BranchArgsSchema = z.object({
  branch: z.string().min(1, 'Branch name is required'),
  message: z.string().optional()
});

// Multi-branch operation args schema
export const MultiBranchArgsSchema = z.object({
  branches: z.array(z.string().min(1)).min(1, 'At least one branch is required'),
  strategy: z.enum(['parallel', 'sequential']).optional()
});

// Recipe collection schema
export const RecipeCollectionSchema = z.object({
  name: z.string().min(1, 'Collection name is required'),
  description: z.string().optional(),
  version: z.string().min(1, 'Version is required'),
  recipes: z.array(RecipeSchema).min(1, 'Collection must have at least one recipe'),
  metadata: z.record(z.any()).optional()
});

// Recipe execution result schema
export const RecipeExecutionResultSchema = z.object({
  recipeId: z.string(),
  recipeName: z.string(),
  startTime: z.string().datetime(),
  endTime: z.string().datetime().optional(),
  status: z.enum(['running', 'completed', 'failed', 'cancelled']),
  steps: z.array(z.object({
    id: z.string(),
    kind: z.string(),
    index: z.number().nonnegative(),
    startTime: z.string().datetime(),
    endTime: z.string().datetime().optional(),
    status: z.enum(['pending', 'running', 'completed', 'failed', 'skipped']),
    error: z.string().optional(),
    output: z.any().optional(),
    retries: z.number().nonnegative().optional()
  })),
  error: z.string().optional(),
  metadata: z.record(z.any()).optional()
});
