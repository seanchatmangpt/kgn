/**
 * Lockfile Comparison Utilities
 * Semantic comparison of package lockfiles (package-lock.json, pnpm-lock.yaml, yarn.lock)
 */

import { readFileSync } from 'fs';
import { parse as parseYaml } from 'yaml';
import { hashContent } from './config.js';

/**
 * Compare two package.json files semantically
 */
export function comparePackageJson(oldPath, newPath) {
  const oldContent = JSON.parse(readFileSync(oldPath, 'utf8'));
  const newContent = JSON.parse(readFileSync(newPath, 'utf8'));
  
  const changes = {
    dependencies: compareDependencies(oldContent.dependencies || {}, newContent.dependencies || {}),
    devDependencies: compareDependencies(oldContent.devDependencies || {}, newContent.devDependencies || {}),
    peerDependencies: compareDependencies(oldContent.peerDependencies || {}, newContent.peerDependencies || {}),
    optionalDependencies: compareDependencies(oldContent.optionalDependencies || {}, newContent.optionalDependencies || {}),
    scripts: compareScripts(oldContent.scripts || {}, newContent.scripts || {}),
    version: oldContent.version !== newContent.version ? { old: oldContent.version, new: newContent.version } : null
  };
  
  const hasChanges = Object.values(changes).some(change => 
    change && (Array.isArray(change) ? change.length > 0 : change !== null)
  );
  
  return {
    hasChanges,
    changes,
    riskLevel: calculateRiskLevel(changes)
  };
}

/**
 * Compare pnpm-lock.yaml files
 */
export function comparePnpmLock(oldPath, newPath) {
  const oldContent = parseYaml(readFileSync(oldPath, 'utf8'));
  const newContent = parseYaml(readFileSync(newPath, 'utf8'));
  
  const changes = {
    lockfileVersion: oldContent.lockfileVersion !== newContent.lockfileVersion ? 
      { old: oldContent.lockfileVersion, new: newContent.lockfileVersion } : null,
    dependencies: compareLockfileDependencies(
      oldContent.dependencies || {}, 
      newContent.dependencies || {}
    ),
    packages: compareLockfilePackages(
      oldContent.packages || {}, 
      newContent.packages || {}
    )
  };
  
  const hasChanges = Object.values(changes).some(change => 
    change && (Array.isArray(change) ? change.length > 0 : change !== null)
  );
  
  return {
    hasChanges,
    changes,
    riskLevel: calculateLockfileRiskLevel(changes)
  };
}

/**
 * Compare yarn.lock files
 */
export function compareYarnLock(oldPath, newPath) {
  const oldContent = readFileSync(oldPath, 'utf8');
  const newContent = readFileSync(newPath, 'utf8');
  
  const oldEntries = parseYarnLock(oldContent);
  const newEntries = parseYarnLock(newContent);
  
  const changes = {
    added: [],
    removed: [],
    modified: []
  };
  
  // Find added and modified entries
  for (const [key, newEntry] of Object.entries(newEntries)) {
    if (!oldEntries[key]) {
      changes.added.push({ package: key, ...newEntry });
    } else if (JSON.stringify(oldEntries[key]) !== JSON.stringify(newEntry)) {
      changes.modified.push({
        package: key,
        old: oldEntries[key],
        new: newEntry
      });
    }
  }
  
  // Find removed entries
  for (const key of Object.keys(oldEntries)) {
    if (!newEntries[key]) {
      changes.removed.push({ package: key, ...oldEntries[key] });
    }
  }
  
  const hasChanges = changes.added.length > 0 || changes.removed.length > 0 || changes.modified.length > 0;
  
  return {
    hasChanges,
    changes,
    riskLevel: calculateYarnLockRiskLevel(changes)
  };
}

/**
 * Compare npm package-lock.json files
 */
export function comparePackageLock(oldPath, newPath) {
  const oldContent = JSON.parse(readFileSync(oldPath, 'utf8'));
  const newContent = JSON.parse(readFileSync(newPath, 'utf8'));
  
  const changes = {
    lockfileVersion: oldContent.lockfileVersion !== newContent.lockfileVersion ?
      { old: oldContent.lockfileVersion, new: newContent.lockfileVersion } : null,
    packages: compareLockfilePackages(
      oldContent.packages || {},
      newContent.packages || {}
    ),
    dependencies: oldContent.dependencies && newContent.dependencies ?
      compareLockfileDependencies(oldContent.dependencies, newContent.dependencies) : []
  };
  
  const hasChanges = Object.values(changes).some(change => 
    change && (Array.isArray(change) ? change.length > 0 : change !== null)
  );
  
  return {
    hasChanges,
    changes,
    riskLevel: calculateLockfileRiskLevel(changes)
  };
}

/**
 * Compare dependencies objects
 */
function compareDependencies(oldDeps, newDeps) {
  const changes = [];
  
  // Check for added and modified dependencies
  for (const [name, newVersion] of Object.entries(newDeps)) {
    if (!oldDeps[name]) {
      changes.push({ type: 'added', name, version: newVersion });
    } else if (oldDeps[name] !== newVersion) {
      changes.push({ 
        type: 'modified', 
        name, 
        oldVersion: oldDeps[name], 
        newVersion,
        versionChange: analyzeVersionChange(oldDeps[name], newVersion)
      });
    }
  }
  
  // Check for removed dependencies
  for (const name of Object.keys(oldDeps)) {
    if (!newDeps[name]) {
      changes.push({ type: 'removed', name, version: oldDeps[name] });
    }
  }
  
  return changes;
}

/**
 * Compare scripts objects
 */
function compareScripts(oldScripts, newScripts) {
  const changes = [];
  
  for (const [name, newScript] of Object.entries(newScripts)) {
    if (!oldScripts[name]) {
      changes.push({ type: 'added', name, script: newScript });
    } else if (oldScripts[name] !== newScript) {
      changes.push({ type: 'modified', name, oldScript: oldScripts[name], newScript });
    }
  }
  
  for (const name of Object.keys(oldScripts)) {
    if (!newScripts[name]) {
      changes.push({ type: 'removed', name, script: oldScripts[name] });
    }
  }
  
  return changes;
}

/**
 * Compare lockfile dependencies
 */
function compareLockfileDependencies(oldDeps, newDeps) {
  const changes = [];
  
  for (const [name, newDep] of Object.entries(newDeps)) {
    if (!oldDeps[name]) {
      changes.push({ type: 'added', name, dependency: newDep });
    } else if (JSON.stringify(oldDeps[name]) !== JSON.stringify(newDep)) {
      changes.push({ 
        type: 'modified', 
        name, 
        oldDependency: oldDeps[name], 
        newDependency: newDep 
      });
    }
  }
  
  for (const name of Object.keys(oldDeps)) {
    if (!newDeps[name]) {
      changes.push({ type: 'removed', name, dependency: oldDeps[name] });
    }
  }
  
  return changes;
}

/**
 * Compare lockfile packages
 */
function compareLockfilePackages(oldPackages, newPackages) {
  const changes = [];
  
  for (const [path, newPkg] of Object.entries(newPackages)) {
    if (!oldPackages[path]) {
      changes.push({ type: 'added', path, package: newPkg });
    } else if (JSON.stringify(oldPackages[path]) !== JSON.stringify(newPkg)) {
      changes.push({ 
        type: 'modified', 
        path, 
        oldPackage: oldPackages[path], 
        newPackage: newPkg 
      });
    }
  }
  
  for (const path of Object.keys(oldPackages)) {
    if (!newPackages[path]) {
      changes.push({ type: 'removed', path, package: oldPackages[path] });
    }
  }
  
  return changes;
}

/**
 * Parse yarn.lock format (simplified)
 */
function parseYarnLock(content) {
  const entries = {};
  const lines = content.split('\n');
  let currentEntry = null;
  let currentKey = null;
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    
    if (!line.startsWith(' ') && !line.startsWith('\t')) {
      // New entry
      currentKey = trimmed.replace(/:$/, '');
      currentEntry = {};
      entries[currentKey] = currentEntry;
    } else if (currentEntry) {
      // Property of current entry
      const match = trimmed.match(/^([^\\s]+)\\s+(.+)$/);\n      if (match) {\n        currentEntry[match[1]] = match[2].replace(/^[\"']|[\"']$/g, '');\n      }\n    }\n  }\n  \n  return entries;\n}\n\n/**\n * Analyze version change type\n */\nfunction analyzeVersionChange(oldVersion, newVersion) {\n  // Remove semver prefixes for comparison\n  const cleanOld = oldVersion.replace(/^[\\^~]/, '');\n  const cleanNew = newVersion.replace(/^[\\^~]/, '');\n  \n  const oldParts = cleanOld.split('.').map(Number);\n  const newParts = cleanNew.split('.').map(Number);\n  \n  if (oldParts[0] !== newParts[0]) return 'major';\n  if (oldParts[1] !== newParts[1]) return 'minor';\n  if (oldParts[2] !== newParts[2]) return 'patch';\n  \n  return 'other'; // Pre-release, build metadata, etc.\n}\n\n/**\n * Calculate risk level for package.json changes\n */\nfunction calculateRiskLevel(changes) {\n  let riskScore = 0;\n  \n  // Version changes are high risk\n  if (changes.version) riskScore += 30;\n  \n  // Dependency changes\n  const allDepChanges = [\n    ...(changes.dependencies || []),\n    ...(changes.devDependencies || []),\n    ...(changes.peerDependencies || []),\n    ...(changes.optionalDependencies || [])\n  ];\n  \n  for (const change of allDepChanges) {\n    switch (change.type) {\n      case 'added':\n        riskScore += change.name.includes('dev') ? 5 : 10;\n        break;\n      case 'removed':\n        riskScore += 20;\n        break;\n      case 'modified':\n        if (change.versionChange === 'major') riskScore += 25;\n        else if (change.versionChange === 'minor') riskScore += 10;\n        else riskScore += 5;\n        break;\n    }\n  }\n  \n  // Script changes\n  for (const change of changes.scripts || []) {\n    if (change.type === 'modified' && ['build', 'start', 'test'].includes(change.name)) {\n      riskScore += 15;\n    } else {\n      riskScore += 5;\n    }\n  }\n  \n  if (riskScore >= 50) return 'high';\n  if (riskScore >= 20) return 'medium';\n  return 'low';\n}\n\n/**\n * Calculate risk level for lockfile changes\n */\nfunction calculateLockfileRiskLevel(changes) {\n  let riskScore = 0;\n  \n  if (changes.lockfileVersion) riskScore += 40;\n  \n  const packageChanges = changes.packages || [];\n  const depChanges = changes.dependencies || [];\n  \n  riskScore += packageChanges.filter(c => c.type === 'added').length * 2;\n  riskScore += packageChanges.filter(c => c.type === 'removed').length * 8;\n  riskScore += packageChanges.filter(c => c.type === 'modified').length * 5;\n  \n  riskScore += depChanges.filter(c => c.type === 'added').length * 3;\n  riskScore += depChanges.filter(c => c.type === 'removed').length * 10;\n  riskScore += depChanges.filter(c => c.type === 'modified').length * 7;\n  \n  if (riskScore >= 60) return 'high';\n  if (riskScore >= 25) return 'medium';\n  return 'low';\n}\n\n/**\n * Calculate risk level for yarn.lock changes\n */\nfunction calculateYarnLockRiskLevel(changes) {\n  let riskScore = 0;\n  \n  riskScore += changes.added.length * 3;\n  riskScore += changes.removed.length * 10;\n  riskScore += changes.modified.length * 6;\n  \n  if (riskScore >= 50) return 'high';\n  if (riskScore >= 20) return 'medium';\n  return 'low';\n}\n\n/**\n * Get lockfile type from filename\n */\nexport function getLockfileType(filename) {\n  if (filename.includes('package-lock.json')) return 'npm';\n  if (filename.includes('pnpm-lock.yaml')) return 'pnpm';\n  if (filename.includes('yarn.lock')) return 'yarn';\n  if (filename.includes('package.json')) return 'package';\n  return null;\n}\n\n/**\n * Main lockfile comparison function\n */\nexport function compareLockfiles(oldPath, newPath) {\n  const lockfileType = getLockfileType(oldPath);\n  \n  switch (lockfileType) {\n    case 'npm':\n      return comparePackageLock(oldPath, newPath);\n    case 'pnpm':\n      return comparePnpmLock(oldPath, newPath);\n    case 'yarn':\n      return compareYarnLock(oldPath, newPath);\n    case 'package':\n      return comparePackageJson(oldPath, newPath);\n    default:\n      throw new Error(`Unsupported lockfile type: ${lockfileType}`);\n  }\n}\n