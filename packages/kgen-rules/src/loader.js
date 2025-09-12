import { readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { Parser } from 'n3';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Rule loader utilities for different categories
 */

/**
 * Load all compliance rules
 * @param {Array} standards - Specific standards to load ['sox', 'gdpr', 'hipaa']
 */
export async function loadComplianceRules(standards = ['sox', 'gdpr', 'hipaa']) {
  const complianceDir = join(__dirname, 'compliance');
  const parser = new Parser();
  const rules = new Map();

  const fileMap = {
    sox: 'sox.n3',
    gdpr: 'gdpr.n3', 
    hipaa: 'hipaa.n3'
  };

  for (const standard of standards) {
    if (!fileMap[standard]) {
      console.warn(`Unknown compliance standard: ${standard}`);
      continue;
    }

    try {
      const filePath = join(complianceDir, fileMap[standard]);
      const content = await readFile(filePath, 'utf-8');
      const quads = parser.parse(content);
      
      rules.set(standard.toUpperCase(), {
        standard,
        path: filePath,
        quads,
        ruleCount: quads.filter(q => q.object.value.includes('=>')).length,
        factCount: quads.filter(q => !q.object.value.includes('=>')).length,
        loadedAt: new Date().toISOString()
      });
      
    } catch (error) {
      console.error(`Failed to load ${standard} rules:`, error.message);
    }
  }

  return rules;
}

/**
 * Load all governance rules
 * @param {Array} frameworks - Specific frameworks to load ['ronr', 'scrum-at-scale']
 */
export async function loadGovernanceRules(frameworks = ['ronr', 'scrum-at-scale']) {
  const governanceDir = join(__dirname, 'governance');
  const parser = new Parser();
  const rules = new Map();

  const fileMap = {
    'ronr': 'ronr.n3',
    'scrum-at-scale': 'scrum-at-scale.n3'
  };

  for (const framework of frameworks) {
    if (!fileMap[framework]) {
      console.warn(`Unknown governance framework: ${framework}`);
      continue;
    }

    try {
      const filePath = join(governanceDir, fileMap[framework]);
      const content = await readFile(filePath, 'utf-8');
      const quads = parser.parse(content);
      
      rules.set(framework, {
        framework,
        path: filePath,
        quads,
        ruleCount: quads.filter(q => q.object.value.includes('=>')).length,
        factCount: quads.filter(q => !q.object.value.includes('=>')).length,
        loadedAt: new Date().toISOString()
      });
      
    } catch (error) {
      console.error(`Failed to load ${framework} rules:`, error.message);
    }
  }

  return rules;
}

/**
 * Load custom rules from a directory
 * @param {string} directory - Directory containing N3 rule files
 * @param {string} pattern - File pattern to match (default: '*.n3')
 */
export async function loadCustomRules(directory, pattern = '*.n3') {
  const { glob } = await import('glob');
  const parser = new Parser();
  const rules = new Map();

  try {
    const files = await glob(join(directory, pattern));
    
    for (const file of files) {
      const name = file.split('/').pop().replace('.n3', '');
      const content = await readFile(file, 'utf-8');
      const quads = parser.parse(content);
      
      rules.set(name, {
        name,
        path: file,
        quads,
        ruleCount: quads.filter(q => q.object.value.includes('=>')).length,
        factCount: quads.filter(q => !q.object.value.includes('=>')).length,
        loadedAt: new Date().toISOString()
      });
    }
    
  } catch (error) {
    console.error(`Failed to load custom rules from ${directory}:`, error.message);
  }

  return rules;
}

/**
 * Load rules with caching support
 * @param {string} cacheDir - Directory for rule cache
 * @param {Object} options - Loading options
 */
export async function loadRulesWithCache(cacheDir, options = {}) {
  const {
    compliance = ['sox', 'gdpr', 'hipaa'],
    governance = ['ronr', 'scrum-at-scale'],
    maxCacheAge = 24 * 60 * 60 * 1000 // 24 hours
  } = options;

  // Implementation would check cache first, then load fresh rules if needed
  // For now, just load fresh rules
  
  const complianceRules = await loadComplianceRules(compliance);
  const governanceRules = await loadGovernanceRules(governance);
  
  return new Map([...complianceRules, ...governanceRules]);
}

/**
 * Get rule metadata without loading full content
 * @param {string} filePath - Path to N3 rule file
 */
export async function getRuleMetadata(filePath) {
  try {
    const content = await readFile(filePath, 'utf-8');
    
    // Extract metadata from comments and prefixes
    const lines = content.split('\n');
    const metadata = {
      path: filePath,
      name: filePath.split('/').pop().replace('.n3', ''),
      description: null,
      version: null,
      prefixes: [],
      estimatedRules: 0,
      lastModified: null
    };

    for (const line of lines) {
      const trimmed = line.trim();
      
      // Extract description from comments
      if (trimmed.startsWith('#') && !metadata.description) {
        metadata.description = trimmed.substring(1).trim();
      }
      
      // Count prefix declarations
      if (trimmed.startsWith('@prefix')) {
        const prefixMatch = trimmed.match(/@prefix\s+(\w+):/);
        if (prefixMatch) {
          metadata.prefixes.push(prefixMatch[1]);
        }
      }
      
      // Estimate rule count
      if (trimmed.includes('=>')) {
        metadata.estimatedRules++;
      }
    }

    // Get file stats
    const { stat } = await import('fs/promises');
    const stats = await stat(filePath);
    metadata.lastModified = stats.mtime.toISOString();
    
    return metadata;
    
  } catch (error) {
    console.error(`Failed to get metadata for ${filePath}:`, error.message);
    return null;
  }
}

export default {
  loadComplianceRules,
  loadGovernanceRules,
  loadCustomRules,
  loadRulesWithCache,
  getRuleMetadata
};