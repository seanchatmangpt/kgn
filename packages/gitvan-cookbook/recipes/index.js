// GITVAN Cookbook - Recipe index
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Get all recipe files
export function listRecipes() {
  const recipesDir = __dirname;
  const files = fs.readdirSync(recipesDir)
    .filter(file => file.endsWith('.json') && file !== 'package.json')
    .sort();
  
  return files.map(file => {
    const filePath = path.join(recipesDir, file);
    const content = fs.readFileSync(filePath, 'utf8');
    const recipe = JSON.parse(content);
    return {
      filename: file,
      path: filePath,
      ...recipe
    };
  });
}

// Get a specific recipe
export function getRecipe(name) {
  const recipes = listRecipes();
  return recipes.find(recipe => 
    recipe.name === name || 
    recipe.filename === `${name}.json`
  );
}

// Recipe categories
export const categories = {
  automation: ['ci-on-push', 'security-scan'],
  documentation: ['dev-diary', 'changelog'],
  quality: ['code-review', 'security-scan'],
  productivity: ['dev-diary'],
  release: ['changelog']
};

// Get recipes by category
export function getRecipesByCategory(category) {
  const recipes = listRecipes();
  const recipeNames = categories[category] || [];
  
  return recipes.filter(recipe => 
    recipeNames.includes(recipe.name)
  );
}

// Get recipes by tag
export function getRecipesByTag(tag) {
  const recipes = listRecipes();
  return recipes.filter(recipe => 
    recipe.tags && recipe.tags.includes(tag)
  );
}

// Export default recipes list
const recipes = listRecipes();
export default recipes;
