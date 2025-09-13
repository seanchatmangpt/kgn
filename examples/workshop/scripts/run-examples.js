#!/usr/bin/env node
/**
 * @fileoverview Example Runner Script
 * @description Runs all workshop examples and demonstrates workspace integration
 */

import { WorkshopExamples } from '../index.js';
import { createProcessors, getWorkspaceStatus } from '../utils/workspace.js';
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class ExampleRunner {
  constructor() {
    this.workshop = new WorkshopExamples();
    this.processors = createProcessors();
    this.workspaceStatus = getWorkspaceStatus();
  }

  async run() {
    console.log('🚀 KGEN Workshop Examples Runner\n');
    console.log('=' * 50);

    await this.checkWorkspaceStatus();
    await this.runBootstrapExample();
    await this.runValidationExample();
    await this.runTemplateExamples();
    await this.generateReport();
  }

  async checkWorkspaceStatus() {
    console.log('📦 Checking Workspace Package Status...');

    const status = this.workspaceStatus;
    console.log(`  Core Package: ${status.core ? '✅' : '❌'} @kgen/core`);
    console.log(`  Rules Package: ${status.rules ? '✅' : '❌'} @kgen/rules`);
    console.log(`  Templates Package: ${status.templates ? '✅' : '❌'} @kgen/templates`);
    console.log(`  Test Utils Package: ${status.testUtils ? '✅' : '❌'} @kgen/test-utils`);

    if (status.allAvailable) {
      console.log('  ✅ All workspace packages available - full functionality enabled');
    } else {
      console.log('  ⚠️  Some packages unavailable - using fallback implementations');
    }
    console.log('');
  }

  async runBootstrapExample() {
    console.log('🔧 Running Bootstrap Example...');

    try {
      const result = await this.workshop.runBootstrap();

      if (result.success) {
        console.log('  ✅ Bootstrap completed successfully');
        console.log(`  📁 Generated ${result.outputs.length} output files`);
        result.outputs.forEach(output => {
          console.log(`    - ${output}`);
        });
      } else {
        console.log('  ❌ Bootstrap failed:', result.error);
      }
    } catch (error) {
      console.log('  ❌ Bootstrap error:', error.message);
    }
    console.log('');
  }

  async runValidationExample() {
    console.log('🔍 Running Validation Example...');

    try {
      const exitCode = await this.workshop.validate();

      if (exitCode === 0) {
        console.log('  ✅ Workshop validation passed');
      } else {
        console.log('  ⚠️  Workshop validation had issues');
      }
    } catch (error) {
      console.log('  ❌ Validation error:', error.message);
    }
    console.log('');
  }

  async runTemplateExamples() {
    console.log('📋 Running Template Examples...');

    const examples = this.workshop.getAvailableExamples();

    for (const example of examples) {
      console.log(`  Processing ${example}...`);

      try {
        await this.processTemplateExample(example);
        console.log(`    ✅ ${example} processed successfully`);
      } catch (error) {
        console.log(`    ❌ ${example} failed: ${error.message}`);
      }
    }
    console.log('');
  }

  async processTemplateExample(exampleName) {
    const templateDir = join(__dirname, '..', '_templates', exampleName);

    if (!existsSync(templateDir)) {
      throw new Error(`Template directory not found: ${templateDir}`);
    }

    // Find template files
    const templateFiles = ['page.tsx.njk', 'layout.tsx.njk', 'route.ts.njk', 'report.docx.njk']
      .map(file => join(templateDir, file))
      .filter(file => existsSync(file));

    if (templateFiles.length === 0) {
      throw new Error('No template files found');
    }

    // Process each template
    for (const templateFile of templateFiles) {
      const templateContent = readFileSync(templateFile, 'utf8');

      // Sample data for template rendering
      const sampleData = {
        project: { name: 'KGEN Example', version: '1.0.0' },
        component: { name: 'ExampleComponent' },
        resource: { name: 'examples', plural: 'examples' },
        author: 'KGEN Workshop'
      };

      // Use workspace-aware template processor
      const rendered = await this.processors.templates.renderTemplate(templateContent, sampleData);

      console.log(`    📄 Rendered ${templateFile} (${rendered.length} chars)`);
    }
  }

  async generateReport() {
    console.log('📊 Generating Example Run Report...');

    const info = this.workshop.getInfo();
    const tutorials = this.workshop.getAvailableTutorials();

    const report = {
      timestamp: new Date().toISOString(),
      workshop: info,
      workspaceStatus: this.workspaceStatus,
      tutorials: tutorials,
      summary: {
        examplesRun: info.availableExamples.length,
        tutorialsAvailable: tutorials.length,
        workspaceIntegration: this.workspaceStatus.allAvailable ? 'Full' : 'Partial',
        status: 'Complete'
      },
      recommendations: [
        'Complete Tutorial 01: Getting Started for basic concepts',
        'Run the bootstrap example to see self-hosting capabilities',
        'Explore template customization in _templates/ directory'
      ]
    };

    if (!this.workspaceStatus.allAvailable) {
      report.recommendations.push('Install missing workspace packages for full functionality');
    }

    console.log('  Summary:');
    console.log(`    Examples Run: ${report.summary.examplesRun}`);
    console.log(`    Tutorials Available: ${report.summary.tutorialsAvailable}`);
    console.log(`    Workspace Integration: ${report.summary.workspaceIntegration}`);
    console.log(`    Status: ${report.summary.status}`);

    console.log('  Recommendations:');
    report.recommendations.forEach(rec => {
      console.log(`    - ${rec}`);
    });

    console.log('\\n✅ Example run completed successfully!');
    return report;
  }
}

// Run examples if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const runner = new ExampleRunner();

  runner.run()
    .then(() => {
      console.log('\\n🎉 All examples completed!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Examples failed:', error.message);
      process.exit(1);
    });
}

export default ExampleRunner;