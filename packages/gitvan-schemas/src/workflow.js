import { z } from 'zod';

// Predicate schemas for workflow triggers
export const PredicateSchema = z.object({
  // Git event predicates
  mergeTo: z.string().optional(),
  pushTo: z.string().optional(),
  tagCreate: z.union([z.string(), z.boolean()]).optional(),
  pathChanged: z.string().optional(),
  
  // Commit predicates
  signed: z.boolean().optional(),
  branch: z.string().optional(),
  author: z.string().optional(),
  message: z.string().optional(),
  
  // File predicates
  fileCount: z.union([
    z.number(),
    z.object({
      min: z.number().optional(),
      max: z.number().optional()
    })
  ]).optional(),
  
  // Time predicates
  since: z.string().datetime().optional(),
  
  // Logical operators
  any: z.array(z.lazy(() => PredicateSchema)).optional(),
  all: z.array(z.lazy(() => PredicateSchema)).optional()
});

// Run configuration schemas
const JsRunSchema = z.object({
  type: z.literal('js'),
  module: z.string().min(1, 'Module path is required'),
  export: z.string().default('default'),
  input: z.record(z.any()).optional(),
  timeout: z.number().positive().optional()
});

const CliRunSchema = z.object({
  type: z.literal('cli'),
  cmd: z.string().min(1, 'Command is required'),
  args: z.array(z.string()).optional(),
  env: z.record(z.string()).optional(),
  cwd: z.string().optional(),
  timeout: z.number().positive().optional()
});

const LlmRunSchema = z.object({
  type: z.literal('llm'),
  model: z.string().default('llama3.2'),
  prompt: z.string().min(1, 'Prompt is required'),
  options: z.record(z.any()).optional()
});

const RunConfigSchema = z.union([JsRunSchema, CliRunSchema, LlmRunSchema]);

// Workflow note schema
export const WorkflowNoteSchema = z.object({
  id: z.string().min(1, 'Workflow ID is required'),
  
  // Workflow type
  wf: z.enum(['event', 'cron', 'timer']).optional(),
  kind: z.enum(['llm-call', 'cli-call', 'js-call']).optional(),
  
  // Trigger conditions
  on: PredicateSchema.optional(),
  
  // Scheduling
  cron: z.string().optional(), // Cron expression
  at: z.string().datetime().optional(), // ISO 8601 timestamp
  
  // Execution configuration
  run: RunConfigSchema.optional(),
  
  // Execution options
  retries: z.number().nonnegative().optional(),
  timeout: z.number().positive().optional(),
  priority: z.enum(['low', 'normal', 'high', 'critical']).default('normal'),
  
  // Metadata
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  created: z.string().datetime().optional(),
  metadata: z.record(z.any()).optional(),
  
  // Legacy fields for backward compatibility
  model: z.string().optional(),
  prompt: z.string().optional(),
  cmd: z.string().optional(),
  args: z.array(z.string()).optional()
});

// Workflow execution result schema
export const WorkflowExecutionResultSchema = z.object({
  id: z.string(),
  commit: z.string(),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'skipped']),
  startTime: z.string().datetime(),
  endTime: z.string().datetime().optional(),
  output: z.any().optional(),
  error: z.string().optional(),
  retries: z.number().nonnegative().optional(),
  metadata: z.record(z.any()).optional()
});

// Workflow receipt schema (stored in Git notes)
export const WorkflowReceiptSchema = z.object({
  kind: z.literal('workflow-receipt'),
  id: z.string(),
  commit: z.string(),
  status: z.enum(['OK', 'FAILED']),
  timestamp: z.string().datetime(),
  action: z.string(),
  output: z.any().optional(),
  error: z.string().optional(),
  duration: z.number().nonnegative().optional(),
  metadata: z.record(z.any()).optional()
});

// Daemon configuration schema
export const DaemonConfigSchema = z.object({
  intervalMs: z.number().positive().default(1500),
  maxCommits: z.number().positive().default(300),
  verbose: z.boolean().default(false),
  dryRun: z.boolean().default(false),
  retryAttempts: z.number().nonnegative().default(3),
  retryDelay: z.number().positive().default(1000),
  executionTimeout: z.number().positive().default(300000), // 5 minutes
  cleanupOlderThan: z.number().positive().default(30) // days
});

// Predicate evaluation result schema
export const PredicateResultSchema = z.object({
  predicate: PredicateSchema,
  result: z.boolean(),
  reason: z.string().optional(),
  evaluatedAt: z.string().datetime(),
  commit: z.string()
});
