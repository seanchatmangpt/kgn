/**
 * AI Provider Configuration
 *
 * Configures AI providers for the ingestion system
 * Default: Ollama with Qwen3-Coder:30b for local, deterministic processing
 */

import { ollama } from 'ollama-ai-provider-v2';
import { openai } from '@ai-sdk/openai';

/**
 * Default model configuration
 */
export const DEFAULT_MODEL = 'qwen3-coder:30b';
export const DEFAULT_PROVIDER = 'ollama';

/**
 * Model configurations by provider
 */
export const MODEL_CONFIGS = {
  ollama: {
    model: DEFAULT_MODEL,
    temperature: 0,
    maxTokens: 8192,
    topP: 1,
    frequencyPenalty: 0,
    presencePenalty: 0,
    seed: 42, // For reproducibility
    options: {
      num_predict: 8192,
      temperature: 0,
      top_p: 1,
      seed: 42
    }
  },
  openai: {
    model: 'gpt-4-turbo',
    temperature: 0,
    maxTokens: 4096,
    topP: 1,
    frequencyPenalty: 0,
    presencePenalty: 0,
    seed: 42
  }
};

/**
 * Get AI model based on configuration
 * @param {object} config - Model configuration
 * @returns {object} AI model instance
 */
export function getAIModel(config = {}) {
  const {
    provider = DEFAULT_PROVIDER,
    model = DEFAULT_MODEL,
    ...options
  } = config;

  // Merge with default configuration
  const modelConfig = {
    ...MODEL_CONFIGS[provider],
    ...options,
    model
  };

  switch (provider) {
    case 'ollama':
      // ollama-ai-provider-v2 usage
      return ollama(model, modelConfig.options);

    case 'openai':
      return openai(model, modelConfig);

    default:
      // Default to Ollama with Qwen3-Coder
      return ollama(DEFAULT_MODEL, MODEL_CONFIGS.ollama.options);
  }
}

/**
 * Create model for data transpilation
 * Ensures deterministic output for ingestion
 */
export function createTranspilationModel(config = {}) {
  return getAIModel({
    provider: config.provider || DEFAULT_PROVIDER,
    model: config.model || DEFAULT_MODEL,
    temperature: 0, // Always deterministic
    seed: 42,
    ...config
  });
}

/**
 * Test if Ollama is available
 * @returns {Promise<boolean>} True if Ollama is running
 */
export async function isOllamaAvailable() {
  try {
    const response = await fetch('http://localhost:11434/api/tags');
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * List available Ollama models
 * @returns {Promise<Array>} List of available models
 */
export async function listOllamaModels() {
  try {
    const response = await fetch('http://localhost:11434/api/tags');
    if (!response.ok) return [];

    const data = await response.json();
    return data.models || [];
  } catch {
    return [];
  }
}

/**
 * Ensure required model is available
 * @param {string} modelName - Model name to check
 * @returns {Promise<boolean>} True if model is available
 */
export async function ensureModelAvailable(modelName = DEFAULT_MODEL) {
  const models = await listOllamaModels();
  return models.some(m => m.name === modelName);
}

/**
 * Pull model if not available
 * @param {string} modelName - Model to pull
 * @returns {Promise<void>}
 */
export async function pullModelIfNeeded(modelName = DEFAULT_MODEL) {
  const available = await ensureModelAvailable(modelName);

  if (!available) {
    console.log(`Pulling model ${modelName}...`);

    const response = await fetch('http://localhost:11434/api/pull', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: modelName })
    });

    if (!response.ok) {
      throw new Error(`Failed to pull model ${modelName}`);
    }

    // Stream the response to show progress
    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter(Boolean);

      for (const line of lines) {
        try {
          const data = JSON.parse(line);
          if (data.status) {
            console.log(`  ${data.status}`);
          }
        } catch {
          // Ignore parse errors
        }
      }
    }
  }
}

// Export default configuration
export const DEFAULT_AI_CONFIG = {
  provider: DEFAULT_PROVIDER,
  model: DEFAULT_MODEL,
  temperature: 0,
  deterministic: true
};