import { defineCommand } from 'citty';
import { consola } from 'consola';
import * as core from '@kgen/gitvan-core';
import * as llm from '@kgen/gitvan-llm';

export const llmCommands = defineCommand({
  meta: {
    name: 'llm',
    description: 'LLM integration commands'
  },
  subCommands: {
    call: defineCommand({
      meta: {
        name: 'call',
        description: 'Call LLM with prompt and store result'
      },
      args: {
        prompt: {
          type: 'positional',
          description: 'Prompt to send to LLM',
          required: true
        },
        model: {
          type: 'string',
          description: 'LLM model to use',
          default: 'llama3.2'
        },
        store: {
          type: 'boolean',
          description: 'Store result in Git notes',
          default: true
        },
        format: {
          type: 'string',
          description: 'Output format (text, json)',
          default: 'text'
        },
        temperature: {
          type: 'string',
          description: 'LLM temperature (0.0-1.0)',
          default: '0.7'
        }
      },
      async run({ args }) {
        try {
          consola.start(`Calling ${args.model} with prompt...`);
          
          const options = {
            temperature: parseFloat(args.temperature) || 0.7
          };
          
          const response = await llm.generate({
            model: args.model,
            prompt: args.prompt,
            options
          });
          
          if (args.format === 'json') {
            const result = {
              model: args.model,
              prompt: args.prompt,
              response,
              timestamp: new Date().toISOString(),
              options
            };
            console.log(JSON.stringify(result, null, 2));
          } else {
            console.log(response);
          }
          
          if (args.store) {
            const noteData = {
              kind: 'llm-call',
              model: args.model,
              prompt: args.prompt,
              response,
              timestamp: new Date().toISOString(),
              options
            };
            
            await core.git.note(
              JSON.stringify(noteData),
              core.RESULTS_REF
            );
            
            consola.success('Response stored in Git notes');
          }
          
          consola.success('LLM call completed');
        } catch (error) {
          consola.error('LLM call failed:', error.message);
          
          // Check for common errors and provide helpful messages
          if (error.message.includes('ECONNREFUSED')) {
            consola.info('💡 Is Ollama running? Try: ollama serve');
          } else if (error.message.includes('model not found')) {
            consola.info(`💡 Model '${args.model}' not found. Try: ollama pull ${args.model}`);
          }
          
          process.exit(1);
        }
      }
    }),

    models: defineCommand({
      meta: {
        name: 'models',
        description: 'List available LLM models'
      },
      async run() {
        try {
          const models = await llm.listModels();
          
          if (models.length === 0) {
            consola.warn('No models found');
            consola.info('💡 Pull a model with: ollama pull llama3.2');
            return;
          }
          
          consola.info('Available models:');
          models.forEach(model => {
            consola.info(`  📦 ${model.name}`);
            if (model.size) {
              consola.info(`     Size: ${model.size}`);
            }
            if (model.modified) {
              consola.info(`     Modified: ${model.modified}`);
            }
          });
        } catch (error) {
          consola.error('Failed to list models:', error.message);
          
          if (error.message.includes('ECONNREFUSED')) {
            consola.info('💡 Is Ollama running? Try: ollama serve');
          }
          
          process.exit(1);
        }
      }
    }),

    embed: defineCommand({
      meta: {
        name: 'embed',
        description: 'Generate embeddings for text'
      },
      args: {
        text: {
          type: 'positional',
          description: 'Text to embed',
          required: true
        },
        model: {
          type: 'string',
          description: 'Embedding model to use',
          default: 'nomic-embed-text'
        },
        format: {
          type: 'string',
          description: 'Output format (array, json)',
          default: 'json'
        }
      },
      async run({ args }) {
        try {
          consola.start(`Generating embeddings with ${args.model}...`);
          
          const embedding = await llm.embed({
            model: args.model,
            text: args.text
          });
          
          if (args.format === 'array') {
            console.log(embedding);
          } else {
            const result = {
              model: args.model,
              text: args.text,
              embedding,
              dimensions: embedding.length,
              timestamp: new Date().toISOString()
            };
            console.log(JSON.stringify(result, null, 2));
          }
          
          consola.success(`Generated ${embedding.length}-dimensional embedding`);
        } catch (error) {
          consola.error('Embedding generation failed:', error.message);
          
          if (error.message.includes('ECONNREFUSED')) {
            consola.info('💡 Is Ollama running? Try: ollama serve');
          } else if (error.message.includes('model not found')) {
            consola.info(`💡 Model '${args.model}' not found. Try: ollama pull ${args.model}`);
          }
          
          process.exit(1);
        }
      }
    })
  }
});
