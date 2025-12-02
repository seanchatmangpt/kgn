import { defineCommand } from 'citty';
import { consola } from 'consola';
import fs from 'node:fs';
import * as core from '@kgen/gitvan-core';
import { RecipeSchema } from '@kgen/gitvan-schemas';

export const recipeCommands = defineCommand({
  meta: {
    name: 'recipe',
    description: 'Recipe management commands'
  },
  subCommands: {
    add: defineCommand({
      meta: {
        name: 'add',
        description: 'Add a recipe from file'
      },
      args: {
        file: {
          type: 'positional',
          description: 'Recipe file path',
          required: true
        },
        validate: {
          type: 'boolean',
          description: 'Validate recipe before adding',
          default: true
        }
      },
      async run({ args }) {
        try {
          if (!fs.existsSync(args.file)) {
            consola.error(`Recipe file not found: ${args.file}`);
            process.exit(1);
          }
          
          const json = JSON.parse(fs.readFileSync(args.file, 'utf8'));
          
          if (args.validate) {
            const recipe = RecipeSchema.parse(json);
            consola.info(`Recipe validated: ${recipe.name}`);
          }
          
          await core.git.note(JSON.stringify(json), core.NOTES_REF);
          consola.success(`Added recipe: ${json.name}`);
          consola.info(`Steps: ${json.steps?.length || 0}`);
          consola.info(`Tags: ${json.tags?.join(', ') || 'none'}`);
        } catch (error) {
          consola.error('Failed to add recipe:', error.message);
          process.exit(1);
        }
      }
    }),

    list: defineCommand({
      meta: {
        name: 'list',
        description: 'List available recipes'
      },
      args: {
        format: {
          type: 'string',
          description: 'Output format (table, json, simple)',
          default: 'table'
        },
        tag: {
          type: 'string',
          description: 'Filter by tag'
        }
      },
      async run({ args }) {
        try {
          const recipes = await core.listRecipes();
          
          let filtered = recipes;
          if (args.tag) {
            filtered = recipes.filter(r => r.tags?.includes(args.tag));
          }
          
          if (filtered.length === 0) {
            consola.warn('No recipes found');
            return;
          }
          
          if (args.format === 'json') {
            console.log(JSON.stringify(filtered, null, 2));
          } else if (args.format === 'simple') {
            filtered.forEach(recipe => {
              console.log(`${recipe.name} - ${recipe.desc}`);
            });
          } else {
            consola.info('Available recipes:');
            filtered.forEach(recipe => {
              consola.info(`\n📋 ${recipe.name} (${recipe.version})`);
              consola.info(`   ${recipe.desc}`);
              if (recipe.tags?.length > 0) {
                consola.info(`   Tags: ${recipe.tags.join(', ')}`);
              }
              consola.info(`   Steps: ${recipe.steps?.length || 0}`);
            });
          }
        } catch (error) {
          consola.error('Failed to list recipes:', error.message);
          process.exit(1);
        }
      }
    }),

    run: defineCommand({
      meta: {
        name: 'run',
        description: 'Run a recipe by name or ID'
      },
      args: {
        id: {
          type: 'positional',
          description: 'Recipe name or ID',
          required: true
        },
        dryRun: {
          type: 'boolean',
          description: 'Show what would be executed without running',
          default: false
        },
        confirm: {
          type: 'boolean',
          description: 'Require confirmation before execution',
          default: false
        }
      },
      async run({ args }) {
        try {
          const recipe = await core.findRecipe(args.id);
          
          if (!recipe) {
            consola.error(`Recipe not found: ${args.id}`);
            process.exit(1);
          }
          
          consola.info(`Found recipe: ${recipe.name}`);
          consola.info(`Description: ${recipe.desc}`);
          consola.info(`Steps: ${recipe.steps?.length || 0}`);
          
          if (args.dryRun) {
            consola.info('\nDry run - would execute:');
            recipe.steps?.forEach((step, i) => {
              consola.info(`  ${i + 1}. ${step.kind}: ${step.id}`);
              if (step.args) {
                consola.info(`     Args: ${JSON.stringify(step.args)}`);
              }
            });
            return;
          }
          
          if (args.confirm) {
            // In a real implementation, you'd use a prompt library
            consola.warn('Confirmation required - would prompt user');
          }
          
          consola.start('Executing recipe...');
          await core.applyRecipe(recipe);
          consola.success(`Recipe executed: ${recipe.name}`);
        } catch (error) {
          consola.error('Failed to run recipe:', error.message);
          process.exit(1);
        }
      }
    })
  }
});
