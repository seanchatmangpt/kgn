#!/usr/bin/env node

/**
 * Rule validation script for KGEN Rules package
 * Validates all N3 rule files for syntax and logical consistency
 */

import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { RuleValidator } from '../src/engine/validator.js';
import { ConflictDetector } from '../src/engine/conflict-detector.js';
import { loadComplianceRules, loadGovernanceRules } from '../src/loader.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function validateAllRules() {
  console.log('🔍 KGEN Rules Validation Starting...\n');

  const validator = new RuleValidator();
  const conflictDetector = new ConflictDetector();

  // Validate compliance rules
  console.log('📋 Validating Compliance Rules...');
  const complianceDir = join(__dirname, '../src/compliance');
  const complianceResults = await validator.validateDirectory(complianceDir);
  
  console.log(`✓ Compliance: ${complianceResults.validFiles}/${complianceResults.files} files valid`);
  console.log(`  Errors: ${complianceResults.totalErrors}, Warnings: ${complianceResults.totalWarnings}\n`);

  // Validate governance rules
  console.log('🏛️ Validating Governance Rules...');
  const governanceDir = join(__dirname, '../src/governance');
  const governanceResults = await validator.validateDirectory(governanceDir);
  
  console.log(`✓ Governance: ${governanceResults.validFiles}/${governanceResults.files} files valid`);
  console.log(`  Errors: ${governanceResults.totalErrors}, Warnings: ${governanceResults.totalWarnings}\n`);

  // Check for rule conflicts
  console.log('⚔️ Checking Rule Conflicts...');
  try {
    const complianceRules = await loadComplianceRules();
    const governanceRules = await loadGovernanceRules();

    // Add rules to conflict detector
    for (const [name, ruleSet] of complianceRules) {
      conflictDetector.addRules(ruleSet.quads, name);
    }

    for (const [name, ruleSet] of governanceRules) {
      conflictDetector.addRules(ruleSet.quads, name);
    }

    const conflictResults = conflictDetector.detectConflicts();
    console.log(`✓ Conflicts: ${conflictResults.conflictCount} found (${conflictResults.severity} severity)`);
    
    if (conflictResults.conflictCount > 0) {
      console.log('\n🚨 Conflict Details:');
      for (const conflict of conflictResults.conflicts) {
        console.log(`  - ${conflict.type}: ${conflict.description} (${conflict.severity})`);
      }
      
      console.log('\n💡 Recommendations:');
      for (const rec of conflictResults.recommendations) {
        console.log(`  • ${rec}`);
      }
    }
    
  } catch (error) {
    console.error('❌ Conflict detection failed:', error.message);
  }

  // Generate detailed report
  console.log('\n📊 Generating Detailed Report...');
  
  const allResults = {
    compliance: complianceResults,
    governance: governanceResults,
    totalFiles: complianceResults.files + governanceResults.files,
    totalValidFiles: complianceResults.validFiles + governanceResults.validFiles,
    totalErrors: complianceResults.totalErrors + governanceResults.totalErrors,
    totalWarnings: complianceResults.totalWarnings + governanceResults.totalWarnings
  };

  const report = validator.generateReport(allResults);
  
  console.log('\n📈 Summary:');
  console.log(`  Total Files: ${report.summary.totalFiles}`);
  console.log(`  Valid Files: ${report.summary.validFiles}`);
  console.log(`  Files with Errors: ${report.summary.filesWithErrors}`);
  console.log(`  Files with Warnings: ${report.summary.filesWithWarnings}`);
  console.log(`  Total Errors: ${report.summary.totalErrors}`);
  console.log(`  Total Warnings: ${report.summary.totalWarnings}`);

  if (report.recommendations.length > 0) {
    console.log('\n💡 Recommendations:');
    for (const rec of report.recommendations) {
      console.log(`  • ${rec}`);
    }
  }

  // Print detailed errors if any
  if (allResults.totalErrors > 0) {
    console.log('\n❌ Detailed Errors:');
    
    for (const [file, result] of Object.entries(complianceResults.results)) {
      if (result.errors.length > 0) {
        console.log(`\n  ${file}:`);
        for (const error of result.errors) {
          console.log(`    • ${error}`);
        }
      }
    }
    
    for (const [file, result] of Object.entries(governanceResults.results)) {
      if (result.errors.length > 0) {
        console.log(`\n  ${file}:`);
        for (const error of result.errors) {
          console.log(`    • ${error}`);
        }
      }
    }
  }

  // Exit with appropriate code
  const success = allResults.totalErrors === 0;
  console.log(`\n${success ? '✅' : '❌'} Validation ${success ? 'Completed Successfully' : 'Failed'}`);
  
  process.exit(success ? 0 : 1);
}

// Performance testing
async function performanceTest() {
  console.log('\n⚡ Performance Testing...');
  
  const startTime = Date.now();
  
  try {
    const complianceRules = await loadComplianceRules();
    const governanceRules = await loadGovernanceRules();
    
    const totalRules = Array.from(complianceRules.values())
      .concat(Array.from(governanceRules.values()))
      .reduce((sum, ruleSet) => sum + ruleSet.ruleCount, 0);
    
    const loadTime = Date.now() - startTime;
    
    console.log(`✓ Loaded ${totalRules} rules in ${loadTime}ms`);
    console.log(`  Performance: ${(totalRules / loadTime * 1000).toFixed(2)} rules/second`);
    
  } catch (error) {
    console.error('❌ Performance test failed:', error.message);
  }
}

// Rule statistics
async function generateStatistics() {
  console.log('\n📊 Rule Statistics...');
  
  try {
    const complianceRules = await loadComplianceRules();
    const governanceRules = await loadGovernanceRules();
    
    console.log('\n📋 Compliance Rules:');
    for (const [name, ruleSet] of complianceRules) {
      console.log(`  ${name}: ${ruleSet.ruleCount} rules, ${ruleSet.factCount} facts`);
    }
    
    console.log('\n🏛️ Governance Rules:');
    for (const [name, ruleSet] of governanceRules) {
      console.log(`  ${name}: ${ruleSet.ruleCount} rules, ${ruleSet.factCount} facts`);
    }
    
    const totalCompliance = Array.from(complianceRules.values())
      .reduce((sum, rs) => sum + rs.ruleCount, 0);
    const totalGovernance = Array.from(governanceRules.values())
      .reduce((sum, rs) => sum + rs.ruleCount, 0);
    
    console.log(`\n📈 Totals:`);
    console.log(`  Compliance Rules: ${totalCompliance}`);
    console.log(`  Governance Rules: ${totalGovernance}`);
    console.log(`  Grand Total: ${totalCompliance + totalGovernance}`);
    
  } catch (error) {
    console.error('❌ Statistics generation failed:', error.message);
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
KGEN Rules Validation Script

Usage: node validate-rules.js [options]

Options:
  --help, -h          Show this help message
  --performance, -p   Run performance tests
  --stats, -s         Generate rule statistics
  --quiet, -q         Suppress detailed output

Examples:
  node validate-rules.js                # Full validation
  node validate-rules.js --performance  # With performance tests
  node validate-rules.js --stats        # With statistics
`);
    return;
  }

  await validateAllRules();
  
  if (args.includes('--performance') || args.includes('-p')) {
    await performanceTest();
  }
  
  if (args.includes('--stats') || args.includes('-s')) {
    await generateStatistics();
  }
}

// Handle errors gracefully
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled rejection:', reason);
  process.exit(1);
});

main().catch(error => {
  console.error('❌ Validation failed:', error.message);
  process.exit(1);
});