import { defineCommand } from 'citty';
import { consola } from 'consola';
import fs from 'node:fs';
import path from 'node:path';
import * as core from '@kgen/gitvan-core';
import { RecipeSchema } from '@kgen/gitvan-schemas';

export const cookbookCommands = defineCommand({
  meta: {
    name: 'cookbook',
    description: 'Cookbook management commands'
  },
  subCommands: {
    install: defineCommand({
      meta: {
        name: 'install',
        description: 'Install a recipe from the cookbook'
      },
      args: {
        name: {
          type: 'positional',
          description: 'Recipe name to install',
          required: true
        },
        list: {
          type: 'boolean',
          description: 'List available cookbook recipes',
          default: false
        },
        force: {
          type: 'boolean',
          description: 'Force install even if recipe exists',
          default: false
        }
      },
      async run({ args }) {
        try {
          if (args.list) {
            await listCookbookRecipes();
            return;
          }
          
          const recipePath = await findCookbookRecipe(args.name);
          
          if (!recipePath) {
            consola.error(`Recipe not found in cookbook: ${args.name}`);
            consola.info('Use --list to see available recipes');
            process.exit(1);
          }
          
          const json = JSON.parse(fs.readFileSync(recipePath, 'utf8'));
          const recipe = RecipeSchema.parse(json);
          
          // Check if recipe already exists
          if (!args.force) {
            const existing = await core.findRecipe(recipe.name);
            if (existing) {
              consola.warn(`Recipe '${recipe.name}' already exists`);
              consola.info('Use --force to overwrite');
              return;
            }
          }
          
          await core.git.note(JSON.stringify(recipe), core.NOTES_REF);
          
          consola.success(`Installed recipe: ${recipe.name}`);
          consola.info(`Description: ${recipe.desc}`);
          consola.info(`Version: ${recipe.version}`);
          consola.info(`Steps: ${recipe.steps?.length || 0}`);
          
          if (recipe.tags?.length > 0) {
            consola.info(`Tags: ${recipe.tags.join(', ')}`);
          }
        } catch (error) {
          consola.error('Failed to install recipe:', error.message);
          process.exit(1);
        }
      }
    })
  }
});

async function listCookbookRecipes() {
  const cookbookPath = getCookbookPath();
  
  if (!fs.existsSync(cookbookPath)) {
    consola.warn('Cookbook directory not found');
    return;
  }
  
  const files = fs.readdirSync(cookbookPath)
    .filter(file => file.endsWith('.json'))
    .sort();
  
  if (files.length === 0) {
    consola.warn('No recipes found in cookbook');
    return;
  }
  
  consola.info('Available cookbook recipes:');
  
  for (const file of files) {
    try {
      const filePath = path.join(cookbookPath, file);
      const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const name = path.basename(file, '.json');
      
      consola.info(`\n📚 ${name}`);
      if (json.desc) {
        consola.info(`   ${json.desc}`);
      }
      if (json.version) {
        consola.info(`   Version: ${json.version}`);
      }
      if (json.tags?.length > 0) {
        consola.info(`   Tags: ${json.tags.join(', ')}`);
      }
    } catch (error) {
      consola.warn(`Failed to read recipe ${file}: ${error.message}`);
    }
  }
}

async function findCookbookRecipe(name) {
  const cookbookPath = getCookbookPath();
  
  if (!fs.existsSync(cookbookPath)) {
    return null;
  }
  
  // Try exact match first
  const exactPath = path.join(cookbookPath, `${name}.json`);
  if (fs.existsSync(exactPath)) {
    return exactPath;
  }
  
  // Try case-insensitive search
  const files = fs.readdirSync(cookbookPath);
  const match = files.find(file => 
    file.toLowerCase() === `${name.toLowerCase()}.json`
  );
  
  if (match) {
    return path.join(cookbookPath, match);
  }
  
  return null;
}

function getCookbookPath() {
  // In a real implementation, this would be configurable
  // For now, look for cookbook in the package or a standard location
  const possibilities = [
    path.join(process.cwd(), 'cookbook', 'recipes'),
    path.join(process.cwd(), 'recipes'),
    path.resolve(new URL('../../cookbook/recipes', import.meta.url).pathname)
  ];
  
  for (const dir of possibilities) {
    if (fs.existsSync(dir)) {
      return dir;
    }
  }
  
  return possibilities[0]; // Default fallback
}
