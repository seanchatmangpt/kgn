/**
 * Template management and processing
 */

import Handlebars from 'handlebars';
import { readFileSync } from 'fs';

/**
 * @typedef {Object} TemplateContext
 * @property {unknown} [ontology] - Ontology data for template rendering
 * @property {unknown} [config] - Configuration data
 * @property {unknown} [key] - Additional dynamic properties
 */

/**
 * @typedef {Object} TemplateMetadata
 * @property {string} name - Template name
 * @property {string} path - Template file path
 * @property {string} [description] - Template description
 * @property {string[]} variables - Template variable names
 * @property {string} [outputPattern] - Output file pattern
 */

/**
 * TemplateEngine handles Handlebars template compilation and rendering
 */
export class TemplateEngine {
  /**
   * @type {typeof Handlebars}
   * @private
   */
  handlebars;

  constructor() {
    this.handlebars = Handlebars.create();
    this.registerDefaultHelpers();
  }

  /**
   * Register default Handlebars helpers
   * @private
   * @returns {void}
   */
  registerDefaultHelpers() {
    // Formatting helpers
    this.handlebars.registerHelper('upperCase', (/** @type {string} */ str) => str?.toUpperCase());
    this.handlebars.registerHelper('lowerCase', (/** @type {string} */ str) => str?.toLowerCase());
    this.handlebars.registerHelper('camelCase', (/** @type {string} */ str) =>
      str?.replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) =>
        index === 0 ? word.toLowerCase() : word.toUpperCase()
      ).replace(/\s+/g, '')
    );
    this.handlebars.registerHelper('pascalCase', (/** @type {string} */ str) =>
      str?.replace(/(?:^\w|[A-Z]|\b\w)/g, word => word.toUpperCase()).replace(/\s+/g, '')
    );

    // Date helpers
    this.handlebars.registerHelper('now', () => new Date().toISOString());
    this.handlebars.registerHelper('year', () => new Date().getFullYear());

    // Conditional helpers
    this.handlebars.registerHelper('eq', (/** @type {unknown} */ a, /** @type {unknown} */ b) => a === b);
    this.handlebars.registerHelper('ne', (/** @type {unknown} */ a, /** @type {unknown} */ b) => a !== b);
    this.handlebars.registerHelper('lt', (/** @type {number} */ a, /** @type {number} */ b) => a < b);
    this.handlebars.registerHelper('gt', (/** @type {number} */ a, /** @type {number} */ b) => a > b);
  }

  /**
   * Load and compile template from file
   * @param {string} templatePath - Path to template file
   * @returns {HandlebarsTemplateDelegate} Compiled template
   */
  loadTemplate(templatePath) {
    const templateContent = readFileSync(templatePath, 'utf-8');
    return this.handlebars.compile(templateContent);
  }

  /**
   * Render template with context
   * @param {HandlebarsTemplateDelegate} template - Compiled template
   * @param {TemplateContext} context - Rendering context
   * @returns {string} Rendered output
   */
  render(template, context) {
    return template(context);
  }

  /**
   * Get template metadata by analyzing template content
   * @param {string} templatePath - Path to template file
   * @returns {TemplateMetadata}
   */
  getMetadata(templatePath) {
    const content = readFileSync(templatePath, 'utf-8');

    // Extract variables from template (simplified regex)
    const variableMatches = content.match(/\{\{\s*([^}#/\s]+)\s*\}\}/g) || [];
    const variables = Array.from(new Set(
      variableMatches.map(match => match.replace(/\{\{\s*|\s*\}\}/g, '').split('.')[0])
    ));

    return {
      name: templatePath.split('/').pop()?.replace('.hbs', '') || 'unknown',
      path: templatePath,
      variables,
      description: this.extractDescription(content)
    };
  }

  /**
   * Extract description from template comments
   * @private
   * @param {string} content - Template content
   * @returns {string | undefined}
   */
  extractDescription(content) {
    const descMatch = content.match(/\{\{!--\s*@description\s+(.+?)\s*--\}\}/);
    return descMatch?.[1];
  }
}
