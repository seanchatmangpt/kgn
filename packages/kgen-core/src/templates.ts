/**
 * Template management and processing
 */

import Handlebars from 'handlebars';
import { readFileSync } from 'fs';

export interface TemplateContext {
  [key: string]: unknown;
  ontology?: unknown;
  config?: unknown;
}

export interface TemplateMetadata {
  name: string;
  path: string;
  description?: string;
  variables: string[];
  outputPattern?: string;
}

export class TemplateEngine {
  private handlebars: typeof Handlebars;
  
  constructor() {
    this.handlebars = Handlebars.create();
    this.registerDefaultHelpers();
  }
  
  /**
   * Register default Handlebars helpers
   */
  private registerDefaultHelpers(): void {
    // Formatting helpers
    this.handlebars.registerHelper('upperCase', (str: string) => str?.toUpperCase());
    this.handlebars.registerHelper('lowerCase', (str: string) => str?.toLowerCase());
    this.handlebars.registerHelper('camelCase', (str: string) => 
      str?.replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => 
        index === 0 ? word.toLowerCase() : word.toUpperCase()
      ).replace(/\s+/g, '')
    );
    this.handlebars.registerHelper('pascalCase', (str: string) =>
      str?.replace(/(?:^\w|[A-Z]|\b\w)/g, word => word.toUpperCase()).replace(/\s+/g, '')
    );
    
    // Date helpers
    this.handlebars.registerHelper('now', () => new Date().toISOString());
    this.handlebars.registerHelper('year', () => new Date().getFullYear());
    
    // Conditional helpers
    this.handlebars.registerHelper('eq', (a: unknown, b: unknown) => a === b);
    this.handlebars.registerHelper('ne', (a: unknown, b: unknown) => a !== b);
    this.handlebars.registerHelper('lt', (a: number, b: number) => a < b);
    this.handlebars.registerHelper('gt', (a: number, b: number) => a > b);
  }
  
  /**
   * Load and compile template from file
   */
  loadTemplate(templatePath: string): HandlebarsTemplateDelegate {
    const templateContent = readFileSync(templatePath, 'utf-8');
    return this.handlebars.compile(templateContent);
  }
  
  /**
   * Render template with context
   */
  render(template: HandlebarsTemplateDelegate, context: TemplateContext): string {
    return template(context);
  }
  
  /**
   * Get template metadata by analyzing template content
   */
  getMetadata(templatePath: string): TemplateMetadata {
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
   */
  private extractDescription(content: string): string | undefined {
    const descMatch = content.match(/\{\{!--\s*@description\s+(.+?)\s*--\}\}/);
    return descMatch?.[1];
  }
}