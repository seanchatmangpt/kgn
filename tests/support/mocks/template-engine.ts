/**
 * Mock Template Engine
 * 
 * Provides mock implementations for template rendering and processing
 * used in KGEN testing.
 */

import { vi } from 'vitest'

export interface MockTemplate {
  path: string
  content: string
  frontmatter?: Record<string, any>
  variables?: Record<string, any>
  compiled?: boolean
}

export interface MockRenderContext {
  data: Record<string, any>
  globals?: Record<string, any>
  filters?: Record<string, Function>
}

export interface MockRenderResult {
  output: string
  frontmatter: Record<string, any>
  variables: Set<string>
  errors: string[]
  warnings: string[]
}

export class MockTemplateEngine {
  private templates: Map<string, MockTemplate> = new Map()
  private renderResults: Map<string, MockRenderResult> = new Map()
  private renderHistory: Array<{
    templatePath: string
    context: MockRenderContext
    result: MockRenderResult
    timestamp: Date
  }> = []
  private mocks: any[] = []

  async initialize(): Promise<void> {
    // Mock template engine modules (e.g., nunjucks, handlebars)
    this.mocks = [
      vi.mock('nunjucks', () => ({
        configure: vi.fn(() => ({
          render: vi.fn(this.mockRender.bind(this)),
          renderString: vi.fn(this.mockRenderString.bind(this)),
          addFilter: vi.fn(),
          addGlobal: vi.fn(),
        })),
        render: vi.fn(this.mockRender.bind(this)),
        renderString: vi.fn(this.mockRenderString.bind(this)),
      })),
    ]
  }

  async reset(): Promise<void> {
    this.templates.clear()
    this.renderResults.clear()
    this.renderHistory = []
  }

  async cleanup(): Promise<void> {
    this.mocks.forEach(mock => mock.mockRestore?.())
    this.mocks = []
  }

  /**
   * Register a mock template
   */
  registerTemplate(path: string, template: Partial<MockTemplate>): void {
    const fullTemplate: MockTemplate = {
      path,
      content: '',
      frontmatter: {},
      variables: {},
      compiled: false,
      ...template,
    }
    
    this.templates.set(path, fullTemplate)
  }

  /**
   * Register multiple templates
   */
  registerTemplates(templates: Record<string, Partial<MockTemplate>>): void {
    Object.entries(templates).forEach(([path, template]) => {
      this.registerTemplate(path, template)
    })
  }

  /**
   * Set expected render result
   */
  setRenderResult(templatePath: string, result: Partial<MockRenderResult>): void {
    const fullResult: MockRenderResult = {
      output: '',
      frontmatter: {},
      variables: new Set(),
      errors: [],
      warnings: [],
      ...result,
    }
    
    this.renderResults.set(templatePath, fullResult)
  }

  /**
   * Get render history
   */
  getRenderHistory(): Array<{
    templatePath: string
    context: MockRenderContext
    result: MockRenderResult
    timestamp: Date
  }> {
    return [...this.renderHistory]
  }

  /**
   * Check if template was rendered
   */
  wasTemplateRendered(templatePath: string): boolean {
    return this.renderHistory.some(entry => entry.templatePath === templatePath)
  }

  /**
   * Get number of times template was rendered
   */
  getTemplateRenderCount(templatePath: string): number {
    return this.renderHistory.filter(entry => entry.templatePath === templatePath).length
  }

  /**
   * Mock render function
   */
  private mockRender(templatePath: string, context: any = {}, callback?: Function): any {
    const template = this.templates.get(templatePath)
    const mockContext: MockRenderContext = {
      data: context,
      globals: {},
      filters: {},
    }

    const result = this.processTemplate(templatePath, template, mockContext)
    
    // Record render history
    this.renderHistory.push({
      templatePath,
      context: mockContext,
      result,
      timestamp: new Date(),
    })

    if (callback) {
      // Async callback style
      setTimeout(() => {
        if (result.errors.length > 0) {
          callback(new Error(result.errors.join('; ')), null)
        } else {
          callback(null, result.output)
        }
      }, 10)
      return
    }

    // Sync return style
    if (result.errors.length > 0) {
      throw new Error(result.errors.join('; '))
    }
    
    return result.output
  }

  /**
   * Mock renderString function
   */
  private mockRenderString(templateString: string, context: any = {}, callback?: Function): any {
    const mockTemplate: MockTemplate = {
      path: '<string>',
      content: templateString,
      frontmatter: {},
      variables: {},
      compiled: false,
    }

    const mockContext: MockRenderContext = {
      data: context,
      globals: {},
      filters: {},
    }

    const result = this.processTemplate('<string>', mockTemplate, mockContext)
    
    // Record render history
    this.renderHistory.push({
      templatePath: '<string>',
      context: mockContext,
      result,
      timestamp: new Date(),
    })

    if (callback) {
      // Async callback style
      setTimeout(() => {
        if (result.errors.length > 0) {
          callback(new Error(result.errors.join('; ')), null)
        } else {
          callback(null, result.output)
        }
      }, 10)
      return
    }

    // Sync return style
    if (result.errors.length > 0) {
      throw new Error(result.errors.join('; '))
    }
    
    return result.output
  }

  /**
   * Process template rendering
   */
  private processTemplate(
    templatePath: string, 
    template: MockTemplate | undefined, 
    context: MockRenderContext
  ): MockRenderResult {
    // Check if we have a pre-configured result
    const preConfiguredResult = this.renderResults.get(templatePath)
    if (preConfiguredResult) {
      return { ...preConfiguredResult }
    }

    // Default processing if template exists
    if (!template) {
      return {
        output: '',
        frontmatter: {},
        variables: new Set(),
        errors: [`Template not found: ${templatePath}`],
        warnings: [],
      }
    }

    // Simple template processing (replace variables)
    let output = template.content
    const variables = new Set<string>()
    const errors: string[] = []
    const warnings: string[] = []

    // Extract variables from template content
    const variableRegex = /\{\{\s*(\w+)\s*\}\}/g
    let match
    while ((match = variableRegex.exec(template.content)) !== null) {
      const variableName = match[1]
      variables.add(variableName)
      
      const value = context.data[variableName]
      if (value !== undefined) {
        output = output.replace(match[0], String(value))
      } else {
        warnings.push(`Undefined variable: ${variableName}`)
        output = output.replace(match[0], `[UNDEFINED: ${variableName}]`)
      }
    }

    // Process conditionals
    const conditionalRegex = /\{\%\s*if\s+(\w+)\s*\%\}(.*?)\{\%\s*endif\s*\%\}/gs
    output = output.replace(conditionalRegex, (match, condition, content) => {
      const value = context.data[condition]
      return value ? content : ''
    })

    // Process loops
    const loopRegex = /\{\%\s*for\s+(\w+)\s+in\s+(\w+)\s*\%\}(.*?)\{\%\s*endfor\s*\%\}/gs
    output = output.replace(loopRegex, (match, item, array, content) => {
      const arrayValue = context.data[array]
      if (Array.isArray(arrayValue)) {
        return arrayValue.map(value => {
          let itemContent = content
          itemContent = itemContent.replace(new RegExp(`\\{\\{\\s*${item}\\s*\\}\\}`, 'g'), String(value))
          return itemContent
        }).join('')
      }
      return ''
    })

    return {
      output: output.trim(),
      frontmatter: template.frontmatter || {},
      variables,
      errors,
      warnings,
    }
  }

  /**
   * Setup common KGEN templates
   */
  setupKgenTemplates(): void {
    this.registerTemplates({
      '_templates/code/component.njk': {
        content: 'export class {{ name }} {\n  // {{ description }}\n}',
        frontmatter: { output: 'src/{{ name }}.js' },
      },
      
      '_templates/config/deployment.njk': {
        content: 'name: {{ projectName }}\nversion: {{ version }}\nenv: {{ environment }}',
        frontmatter: { output: 'deployment.yml' },
      },
      
      '_templates/docs/readme.njk': {
        content: '# {{ title }}\n\n{{ description }}\n\n## Installation\n\n```bash\nnpm install {{ packageName }}\n```',
        frontmatter: { output: 'README.md' },
      },
      
      '_templates/office/report.docx.njk': {
        content: '<w:document><w:body><w:p><w:t>{{ title }}</w:t></w:p></w:body></w:document>',
        frontmatter: { output: 'reports/{{ name }}.docx', format: 'docx' },
      },
      
      '_templates/latex/report.tex.njk': {
        content: '\\documentclass{article}\n\\begin{document}\n\\title{{ "{" }}{{ title }}{{ "}" }}\n\\maketitle\n{{ content }}\n\\end{document}',
        frontmatter: { output: 'reports/{{ name }}.tex', format: 'latex' },
      },
    })
  }

  /**
   * Setup templates with errors for testing
   */
  setupTemplatesWithErrors(): void {
    this.registerTemplates({
      '_templates/broken/syntax-error.njk': {
        content: '{{ unclosed_variable',
      },
      
      '_templates/broken/missing-data.njk': {
        content: '{{ requiredValue }} is required',
      },
    })

    this.setRenderResult('_templates/broken/syntax-error.njk', {
      output: '',
      errors: ['Syntax error: Unclosed variable'],
    })
  }

  /**
   * Create template with conditional rendering
   */
  createConditionalTemplate(path: string, condition: string, content: string): void {
    this.registerTemplate(path, {
      content: `{% if ${condition} %}${content}{% endif %}`,
      frontmatter: { skipIf: `${condition} == false` },
    })
  }

  /**
   * Create template with frontmatter injection
   */
  createInjectionTemplate(path: string, target: string, marker: string, content: string): void {
    this.registerTemplate(path, {
      content,
      frontmatter: {
        inject: true,
        after: marker,
        target,
      },
    })
  }
}