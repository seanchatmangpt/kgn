/**
 * @kgen/templates - Deterministic Nunjucks Template System
 * 
 * Migrated from ~/unjucks with full functionality:
 * - Nunjucks integration with custom filters
 * - Frontmatter parsing (YAML)  
 * - Variable extraction and validation
 * - Deterministic rendering
 * - Template linting for determinism
 */

export { TemplateEngine } from './engine/template-engine.js';
export { createCustomFilters } from './filters/index.js';
export { FrontmatterParser } from './parser/frontmatter.js';
export { VariableExtractor } from './parser/variables.js';
export { TemplateLinter } from './linter/determinism.js';
export { DeterministicRenderer } from './renderer/deterministic.js';

// Template packs
export * as NextJSTemplates from './templates/nextjs/index.js';
export * as OfficeTemplates from './templates/office/index.js';
export * as LaTeXTemplates from './templates/latex/index.js';

// Re-export commonly used types and utilities
export {
  renderTemplate,
  validateTemplate,
  extractVariables,
  lintTemplate
} from './utils/template-utils.js';