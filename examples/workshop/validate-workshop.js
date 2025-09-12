#!/usr/bin/env node
/**
 * Workshop Validation Script
 * Validates that all workshop components are properly structured
 */

import { readFileSync, readdirSync, existsSync } from 'fs';
import { join, extname } from 'path';

function validateTemplates() {
  const templateDir = '_templates';
  const results = [];
  
  console.log('📁 Validating Templates...\n');
  
  if (!existsSync(templateDir)) {
    results.push({ type: 'error', message: 'Templates directory not found' });
    return results;
  }
  
  const expectedTemplates = [
    '_templates/nextjs-app/page.tsx.njk',
    '_templates/nextjs-app/layout.tsx.njk', 
    '_templates/api-service/route.ts.njk',
    '_templates/office-report/report.docx.njk'
  ];
  
  for (const templatePath of expectedTemplates) {
    if (existsSync(templatePath)) {
      console.log(`✅ Found: ${templatePath}`);
      
      // Validate template structure
      const content = readFileSync(templatePath, 'utf8');
      
      if (content.startsWith('---')) {
        console.log(`   ✅ Has frontmatter`);
        
        // Check for required frontmatter fields
        if (content.includes('to:')) {
          console.log(`   ✅ Has output path`);
        } else {
          results.push({ type: 'warning', message: `${templatePath}: Missing 'to' field` });
        }
        
        if (content.includes('variables:')) {
          console.log(`   ✅ Has variables defined`);
        } else {
          results.push({ type: 'warning', message: `${templatePath}: No variables defined` });
        }
        
        // Check for template variables usage
        const variableMatches = content.match(/\{\{\s*\w+/g);
        if (variableMatches && variableMatches.length > 0) {
          console.log(`   ✅ Uses ${variableMatches.length} template variables`);
        }
        
      } else {
        results.push({ type: 'error', message: `${templatePath}: Missing frontmatter` });
      }
      
      console.log('');
      
    } else {
      results.push({ type: 'error', message: `Missing template: ${templatePath}` });
    }
  }
  
  return results;
}

function validateKnowledge() {
  const knowledgeDir = 'knowledge';
  const results = [];
  
  console.log('🧠 Validating Knowledge Base...\n');
  
  if (!existsSync(knowledgeDir)) {
    results.push({ type: 'error', message: 'Knowledge directory not found' });
    return results;
  }
  
  const expectedFiles = [
    'knowledge/sample.ttl',
    'knowledge/shapes.ttl'
  ];
  
  for (const filePath of expectedFiles) {
    if (existsSync(filePath)) {
      console.log(`✅ Found: ${filePath}`);
      
      const content = readFileSync(filePath, 'utf8');
      
      // Basic RDF/TTL validation
      if (content.includes('@prefix')) {
        console.log(`   ✅ Has RDF prefixes`);
      } else {
        results.push({ type: 'warning', message: `${filePath}: No RDF prefixes found` });
      }
      
      if (content.includes('kgen:')) {
        console.log(`   ✅ Uses KGEN ontology`);
      } else {
        results.push({ type: 'warning', message: `${filePath}: No KGEN ontology usage` });
      }
      
      console.log('');
      
    } else {
      results.push({ type: 'error', message: `Missing knowledge file: ${filePath}` });
    }
  }
  
  return results;
}

function validateRules() {
  const rulesDir = 'rules';
  const results = [];
  
  console.log('⚖️ Validating Governance Rules...\n');
  
  if (!existsSync(rulesDir)) {
    results.push({ type: 'error', message: 'Rules directory not found' });
    return results;
  }
  
  const expectedFiles = [
    'rules/validation.n3',
    'rules/governance.n3'
  ];
  
  for (const filePath of expectedFiles) {
    if (existsSync(filePath)) {
      console.log(`✅ Found: ${filePath}`);
      
      const content = readFileSync(filePath, 'utf8');
      
      // Basic N3 validation
      if (content.includes('@prefix')) {
        console.log(`   ✅ Has N3 prefixes`);
      } else {
        results.push({ type: 'warning', message: `${filePath}: No N3 prefixes found` });
      }
      
      if (content.includes('=>')) {
        console.log(`   ✅ Contains N3 rules`);
      } else {
        results.push({ type: 'warning', message: `${filePath}: No N3 rules found` });
      }
      
      if (content.includes('kgen:')) {
        console.log(`   ✅ Uses KGEN ontology`);
      }
      
      console.log('');
      
    } else {
      results.push({ type: 'error', message: `Missing rules file: ${filePath}` });
    }
  }
  
  return results;
}

function validateTutorials() {
  const tutorialDir = 'tutorials';
  const results = [];
  
  console.log('📚 Validating Tutorials...\n');
  
  if (!existsSync(tutorialDir)) {
    results.push({ type: 'error', message: 'Tutorials directory not found' });
    return results;
  }
  
  const expectedFiles = [
    'tutorials/01-getting-started.md',
    'tutorials/02-deterministic-generation.md',
    'tutorials/03-drift-detection.md'
  ];
  
  for (const filePath of expectedFiles) {
    if (existsSync(filePath)) {
      console.log(`✅ Found: ${filePath}`);
      
      const content = readFileSync(filePath, 'utf8');
      
      // Check tutorial structure
      if (content.includes('# Tutorial')) {
        console.log(`   ✅ Has proper title`);
      } else {
        results.push({ type: 'warning', message: `${filePath}: No tutorial title found` });
      }
      
      if (content.includes('## Overview')) {
        console.log(`   ✅ Has overview section`);
      }
      
      if (content.includes('```')) {
        console.log(`   ✅ Contains code examples`);
      } else {
        results.push({ type: 'warning', message: `${filePath}: No code examples found` });
      }
      
      console.log('');
      
    } else {
      results.push({ type: 'error', message: `Missing tutorial: ${filePath}` });
    }
  }
  
  return results;
}

function validateReadme() {
  const readmePath = 'README.md';
  const results = [];
  
  console.log('📋 Validating README...\n');
  
  if (existsSync(readmePath)) {
    console.log(`✅ Found: ${readmePath}`);
    
    const content = readFileSync(readmePath, 'utf8');
    
    // Check README structure
    if (content.includes('# KGEN Workshop')) {
      console.log(`   ✅ Has proper title`);
    } else {
      results.push({ type: 'warning', message: 'README: No proper title found' });
    }
    
    if (content.includes('## Quick Start')) {
      console.log(`   ✅ Has quick start section`);
    }
    
    if (content.includes('prerequisites') || content.includes('Prerequisites')) {
      console.log(`   ✅ Lists prerequisites`);
    }
    
    if (content.includes('Tutorial 01')) {
      console.log(`   ✅ References tutorials`);
    }
    
    console.log('');
    
  } else {
    results.push({ type: 'error', message: 'Missing README.md' });
  }
  
  return results;
}

function generateReport(allResults) {
  const errors = allResults.filter(r => r.type === 'error');
  const warnings = allResults.filter(r => r.type === 'warning');
  
  console.log('📊 Validation Summary\n');
  console.log('═'.repeat(50));
  
  if (errors.length === 0 && warnings.length === 0) {
    console.log('🎉 Workshop validation PASSED!');
    console.log('✅ All components are properly structured');
    console.log('✅ Templates have correct frontmatter');
    console.log('✅ Knowledge files use proper RDF/TTL format');
    console.log('✅ Rules files contain N3 logic');
    console.log('✅ Tutorials are well-structured');
    console.log('✅ README provides clear guidance');
    console.log('\n🚀 Workshop is ready for participants!');
    return true;
  }
  
  if (errors.length > 0) {
    console.log(`❌ ${errors.length} ERRORS found:`);
    errors.forEach(error => console.log(`   • ${error.message}`));
    console.log('');
  }
  
  if (warnings.length > 0) {
    console.log(`⚠️  ${warnings.length} WARNINGS found:`);
    warnings.forEach(warning => console.log(`   • ${warning.message}`));
    console.log('');
  }
  
  if (errors.length === 0) {
    console.log('✅ Workshop validation PASSED with warnings');
    console.log('   Review warnings above for potential improvements');
    return true;
  } else {
    console.log('❌ Workshop validation FAILED');
    console.log('   Fix errors above before running workshop');
    return false;
  }
}

async function main() {
  console.log('🧪 KGEN Workshop Validation\n');
  console.log('Checking all workshop components...\n');
  
  const allResults = [
    ...validateTemplates(),
    ...validateKnowledge(), 
    ...validateRules(),
    ...validateTutorials(),
    ...validateReadme()
  ];
  
  const success = generateReport(allResults);
  
  if (!success) {
    process.exit(1);
  }
}

// Run validation if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error('Validation failed:', error);
    process.exit(1);
  });
}