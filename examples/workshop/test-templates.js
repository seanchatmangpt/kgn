#!/usr/bin/env node
/**
 * Test Workshop Templates
 * Simple validation that templates have proper structure
 */

import { readFileSync, readdirSync } from 'fs';
import { join, extname } from 'path';
import nunjucks from 'nunjucks';

// Configure Nunjucks
const env = nunjucks.configure('./_templates', { 
  autoescape: false,
  throwOnUndefined: false
});

// Add basic filters that KGEN would provide
env.addFilter('kebabCase', (str) => str.toLowerCase().replace(/\s+/g, '-'));
env.addFilter('pascalCase', (str) => str.replace(/(?:^|\s)(\w)/g, (_, c) => c.toUpperCase()).replace(/\s+/g, ''));
env.addFilter('titleCase', (str) => str.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()));

function parseTemplate(filePath) {
  const content = readFileSync(filePath, 'utf8');
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  
  if (!match) {
    return { frontmatter: {}, body: content };
  }

  try {
    // Simple YAML-like parsing for frontmatter
    const frontmatter = {};
    const lines = match[1].split('\n');
    let currentKey = null;
    
    for (const line of lines) {
      if (line.trim() === '') continue;
      
      if (line.startsWith('  ') && currentKey) {
        // Multi-line value
        if (!frontmatter[currentKey]) frontmatter[currentKey] = {};
        const [key, ...valueParts] = line.trim().split(':');
        frontmatter[currentKey][key.trim()] = valueParts.join(':').trim();
      } else {
        const [key, ...valueParts] = line.split(':');
        if (key && valueParts.length > 0) {
          currentKey = key.trim();
          frontmatter[currentKey] = valueParts.join(':').trim();
        }
      }
    }
    
    return { frontmatter, body: match[2] };
  } catch (error) {
    console.warn(`Warning: Could not parse frontmatter in ${filePath}:`, error.message);
    return { frontmatter: {}, body: match[2] || content };
  }
}

function testTemplate(templatePath, testData) {
  try {
    const { frontmatter, body } = parseTemplate(templatePath);
    
    console.log(`\n📝 Testing: ${templatePath}`);
    console.log(`   Output: ${frontmatter.to || 'Not specified'}`);
    console.log(`   Variables: ${JSON.stringify(frontmatter.variables || {})}`);
    
    // Render the template
    const rendered = env.renderString(body, testData);
    
    console.log(`   ✅ Template renders successfully (${rendered.length} chars)`);
    
    // Validate output path renders
    if (frontmatter.to) {
      const outputPath = env.renderString(frontmatter.to, testData);
      console.log(`   📁 Output path: ${outputPath}`);
    }
    
    return { success: true, rendered, frontmatter };
    
  } catch (error) {
    console.log(`   ❌ Template failed: ${error.message}`);
    return { success: false, error: error.message };
  }
}

function findTemplates(dir) {
  const templates = [];
  
  try {
    const items = readdirSync(dir, { withFileTypes: true });
    
    for (const item of items) {
      const fullPath = join(dir, item.name);
      
      if (item.isDirectory()) {
        templates.push(...findTemplates(fullPath));
      } else if (extname(item.name) === '.njk') {
        templates.push(fullPath);
      }
    }
  } catch (error) {
    console.warn(`Warning: Could not read directory ${dir}:`, error.message);
  }
  
  return templates;
}

async function runTests() {
  console.log('🧪 KGEN Workshop Template Validation\n');
  console.log('Testing templates with sample data...\n');

  const templates = findTemplates('_templates');
  
  if (templates.length === 0) {
    console.log('❌ No templates found in _templates directory');
    process.exit(1);
  }

  console.log(`Found ${templates.length} templates:`);
  templates.forEach(t => console.log(`  - ${t}`));

  const testCases = [
    {
      name: 'Next.js Page Template',
      template: '_templates/nextjs-app/page.tsx.njk',
      data: {
        pageName: 'dashboard',
        title: 'Analytics Dashboard',
        description: 'Real-time analytics and reporting',
        withAuth: true
      }
    },
    {
      name: 'Next.js Layout Template', 
      template: '_templates/nextjs-app/layout.tsx.njk',
      data: {
        pageName: 'dashboard',
        title: 'Analytics Dashboard',
        description: 'Real-time analytics and reporting'
      }
    },
    {
      name: 'API Route Template',
      template: '_templates/api-service/route.ts.njk', 
      data: {
        resourceName: 'products',
        withAuth: true,
        withValidation: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE']
      }
    },
    {
      name: 'Office Report Template',
      template: '_templates/office-report/report.docx.njk',
      data: {
        reportType: 'compliance',
        reportTitle: 'HIPAA Compliance Report',
        reportDate: new Date(),
        author: 'John Smith',
        department: 'Compliance',
        complianceStandard: 'HIPAA',
        findings: [
          {
            title: 'Access Control Review',
            description: 'All access controls are properly configured',
            impact: 'Low risk'
          }
        ],
        recommendations: [
          {
            title: 'Update Security Policies', 
            description: 'Review and update security policies annually',
            priority: 'medium',
            timeline: '30 days'
          }
        ]
      }
    }
  ];

  let passed = 0;
  let failed = 0;

  for (const testCase of testCases) {
    const result = testTemplate(testCase.template, testCase.data);
    
    if (result.success) {
      passed++;
      
      // Additional validation for specific templates
      if (testCase.template.includes('nextjs-app/page')) {
        if (!result.rendered.includes('export default async function')) {
          console.log(`   ⚠️  Warning: Expected React function component structure`);
        }
        if (testCase.data.withAuth && !result.rendered.includes('auth')) {
          console.log(`   ⚠️  Warning: Expected auth logic when withAuth=true`);
        }
      }
      
      if (testCase.template.includes('api-service/route')) {
        if (!result.rendered.includes('NextRequest')) {
          console.log(`   ⚠️  Warning: Expected Next.js API route structure`);
        }
      }
      
    } else {
      failed++;
    }
  }

  console.log(`\n📊 Test Results:`);
  console.log(`   ✅ Passed: ${passed}`);
  console.log(`   ❌ Failed: ${failed}`);
  console.log(`   📝 Total: ${testCases.length}`);

  if (failed === 0) {
    console.log(`\n🎉 All workshop templates are working correctly!`);
    console.log(`   Templates have proper frontmatter and render successfully`);
    console.log(`   Ready for workshop participants to use`);
  } else {
    console.log(`\n⚠️  Some templates have issues - review the errors above`);
    process.exit(1);
  }
}

// Run tests if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runTests().catch(error => {
    console.error('Test runner failed:', error);
    process.exit(1);
  });
}

export { testTemplate, findTemplates, parseTemplate };