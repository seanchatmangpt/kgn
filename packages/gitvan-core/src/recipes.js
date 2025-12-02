import { git, workflow, NOTES_REF, RESULTS_REF } from './index.js';
import { RecipeSchema } from '@kgen/gitvan-schemas';

// Recipe management and execution
export async function listRecipes() {
  const notes = await git.listNotes(NOTES_REF);
  const recipes = [];
  
  for (const noteRef of notes) {
    const sha = noteRef.split(' ')[0];
    const raw = await git.showNote(sha, NOTES_REF);
    
    if (!raw) continue;
    
    try {
      const data = JSON.parse(raw);
      if (data.kind === 'gitvan-recipe') {
        recipes.push(data);
      }
    } catch {
      // Ignore malformed notes
    }
  }
  
  return recipes;
}

export async function findRecipe(idOrName) {
  const recipes = await listRecipes();
  return recipes.find(r => 
    r.name === idOrName || 
    r.id === idOrName
  );
}

export async function applyRecipeId(idOrName) {
  const recipe = await findRecipe(idOrName);
  if (!recipe) {
    throw new Error(`Recipe not found: ${idOrName}`);
  }
  return applyRecipe(recipe);
}

export async function applyRecipe(recipe) {
  // Validate recipe structure
  const validatedRecipe = RecipeSchema.parse(recipe);
  
  const results = {
    name: validatedRecipe.name,
    steps: [],
    startTime: new Date().toISOString(),
    endTime: null,
    success: false
  };
  
  try {
    for (const [index, step] of validatedRecipe.steps.entries()) {
      const stepResult = {
        id: step.id,
        kind: step.kind,
        index,
        startTime: new Date().toISOString(),
        endTime: null,
        success: false,
        error: null
      };
      
      try {
        await executeStep(step);
        stepResult.success = true;
      } catch (error) {
        stepResult.error = error.message;
        throw error;
      } finally {
        stepResult.endTime = new Date().toISOString();
        results.steps.push(stepResult);
      }
    }
    
    results.success = true;
  } catch (error) {
    results.error = error.message;
    throw error;
  } finally {
    results.endTime = new Date().toISOString();
    
    // Store execution results
    await git.note(JSON.stringify({
      kind: 'recipe-execution',
      ...results
    }), RESULTS_REF);
  }
  
  return results;
}

async function executeStep(step) {
  switch (step.kind) {
    case 'sequence':
      await workflow.sequence(step.args?.msg || step.id);
      break;
      
    case 'milestone':
      await workflow.milestone(step.args?.tag || step.id);
      break;
      
    case 'taskData':
      await workflow.taskData(step.args.key, step.args.value);
      break;
      
    case 'cli-call':
      await executeCliCall(step);
      break;
      
    case 'llm-call':
      await executeLlmCall(step);
      break;
      
    case 'parallel-split':
      await workflow.parallelSplit(step.args?.branch || step.id);
      break;
      
    case 'synchronize':
      await workflow.synchronize(step.args?.branch || step.id);
      break;
      
    case 'exclusive-choice':
      await workflow.exclusiveChoice(step.args?.branch || step.id);
      break;
      
    case 'simple-merge':
      await workflow.simpleMerge(step.args?.branch || step.id);
      break;
      
    case 'multi-choice':
      await workflow.multiChoice(step.args?.branches || [step.id]);
      break;
      
    case 'compensation':
      await workflow.compensation(step.args?.msg || step.id);
      break;
      
    case 'provenance':
      await workflow.provenance(step.args?.note || step.id);
      break;
      
    default:
      throw new Error(`Unknown step kind: ${step.kind}`);
  }
}

async function executeCliCall(step) {
  if (!step.args?.cmd) {
    throw new Error('CLI call step requires cmd argument');
  }
  
  const { cmd, args = [], env = {} } = step.args;
  
  // Store the CLI call in notes for daemon to pick up
  await git.note(JSON.stringify({
    kind: 'cli-call',
    id: step.id,
    cmd,
    args,
    env,
    timestamp: new Date().toISOString()
  }), NOTES_REF);
}

async function executeLlmCall(step) {
  if (!step.args?.prompt) {
    throw new Error('LLM call step requires prompt argument');
  }
  
  const { model = 'llama3.2', prompt, options = {} } = step.args;
  
  // Store the LLM call in notes for daemon to pick up
  await git.note(JSON.stringify({
    kind: 'llm-call',
    id: step.id,
    model,
    prompt,
    options,
    timestamp: new Date().toISOString()
  }), NOTES_REF);
}

// Template variable substitution
export function substituteVariables(template, variables = {}) {
  if (typeof template !== 'string') {
    return template;
  }
  
  return template.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
    const value = variables[key.trim()];
    return value !== undefined ? String(value) : match;
  });
}

// Recipe validation helpers
export function validateRecipeSteps(steps) {
  const errors = [];
  
  steps.forEach((step, index) => {
    if (!step.id) {
      errors.push(`Step ${index}: missing id`);
    }
    
    if (!step.kind) {
      errors.push(`Step ${index}: missing kind`);
    }
    
    if (step.kind === 'cli-call' && !step.args?.cmd) {
      errors.push(`Step ${index}: CLI call missing cmd`);
    }
    
    if (step.kind === 'llm-call' && !step.args?.prompt) {
      errors.push(`Step ${index}: LLM call missing prompt`);
    }
    
    if (step.kind === 'taskData' && (!step.args?.key || step.args?.value === undefined)) {
      errors.push(`Step ${index}: taskData missing key or value`);
    }
  });
  
  return errors;
}
