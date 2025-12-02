import { git } from '@kgen/gitvan-core';

// Predicate evaluation for workflow triggers
export async function evaluatePredicates(predicates, sha) {
  if (!predicates) return true;
  
  // Handle array of predicates (AND logic)
  if (Array.isArray(predicates)) {
    for (const predicate of predicates) {
      if (!(await evaluateSinglePredicate(predicate, sha))) {
        return false;
      }
    }
    return true;
  }
  
  // Handle object with any/all logic
  if (predicates.any) {
    for (const predicate of predicates.any) {
      if (await evaluateSinglePredicate(predicate, sha)) {
        return true;
      }
    }
    return false;
  }
  
  if (predicates.all) {
    for (const predicate of predicates.all) {
      if (!(await evaluateSinglePredicate(predicate, sha))) {
        return false;
      }
    }
    return true;
  }
  
  // Handle single predicate
  return evaluateSinglePredicate(predicates, sha);
}

// Evaluate a single predicate
export async function evaluateSinglePredicate(predicate, sha) {
  try {
    // mergeTo predicate
    if (predicate.mergeTo) {
      return await checkMergeTo(predicate.mergeTo, sha);
    }
    
    // pushTo predicate
    if (predicate.pushTo) {
      return await checkPushTo(predicate.pushTo, sha);
    }
    
    // tagCreate predicate
    if (predicate.tagCreate) {
      return await checkTagCreate(predicate.tagCreate, sha);
    }
    
    // pathChanged predicate
    if (predicate.pathChanged) {
      return await checkPathChanged(predicate.pathChanged, sha);
    }
    
    // signed predicate
    if (predicate.signed !== undefined) {
      return await checkSigned(predicate.signed, sha);
    }
    
    // branch predicate
    if (predicate.branch) {
      return await checkBranch(predicate.branch, sha);
    }
    
    // author predicate
    if (predicate.author) {
      return await checkAuthor(predicate.author, sha);
    }
    
    // message predicate (regex match on commit message)
    if (predicate.message) {
      return await checkMessage(predicate.message, sha);
    }
    
    // fileCount predicate
    if (predicate.fileCount) {
      return await checkFileCount(predicate.fileCount, sha);
    }
    
    // since predicate (time-based)
    if (predicate.since) {
      return await checkSince(predicate.since, sha);
    }
    
    console.warn(`Unknown predicate type:`, predicate);
    return false;
  } catch (error) {
    console.error('Predicate evaluation error:', error.message);
    return false;
  }
}

// Check if commit is a merge to specified branch
async function checkMergeTo(targetBranch, sha) {
  try {
    // Check if commit has multiple parents (merge commit)
    const parents = await git.exec(`log -1 --pretty=%P ${sha}`);
    const parentCount = parents.trim().split(' ').filter(Boolean).length;
    
    if (parentCount < 2) {
      return false; // Not a merge commit
    }
    
    // Check if the merge target is the specified branch
    const branches = await git.exec(`branch --contains ${sha}`);
    return branches.includes(targetBranch);
  } catch {
    return false;
  }
}

// Check if commit was pushed to specified branch
async function checkPushTo(targetBranch, sha) {
  try {
    const branches = await git.exec(`branch --contains ${sha}`);
    return branches.includes(targetBranch);
  } catch {
    return false;
  }
}

// Check if a tag was created at this commit
async function checkTagCreate(tagPattern, sha) {
  try {
    const tags = await git.exec(`tag --points-at ${sha}`);
    
    if (!tags.trim()) {
      return false;
    }
    
    // If tagPattern is a string, check for exact match or wildcard
    if (typeof tagPattern === 'string') {
      if (tagPattern === '*') {
        return tags.trim().length > 0;
      }
      
      // Convert simple wildcards to regex
      const regex = new RegExp(tagPattern.replace(/\*/g, '.*'));
      return tags.split('\n').some(tag => regex.test(tag.trim()));
    }
    
    return false;
  } catch {
    return false;
  }
}

// Check if specified paths changed in this commit
async function checkPathChanged(pathPattern, sha) {
  try {
    // Get files changed in this commit
    const changedFiles = await git.exec(`diff-tree --no-commit-id --name-only -r ${sha}`);
    
    if (!changedFiles.trim()) {
      return false;
    }
    
    const files = changedFiles.split('\n').filter(Boolean);
    
    // Convert glob pattern to regex
    const regex = globToRegex(pathPattern);
    
    return files.some(file => regex.test(file));
  } catch {
    return false;
  }
}

// Check if commit is signed
async function checkSigned(shouldBeSigned, sha) {
  try {
    const signature = await git.exec(`verify-commit ${sha}`);
    const isSigned = !signature.includes('error') && !signature.includes('bad signature');
    return shouldBeSigned ? isSigned : !isSigned;
  } catch {
    // If verification fails, assume not signed
    return !shouldBeSigned;
  }
}

// Check if commit is on specified branch
async function checkBranch(branchPattern, sha) {
  try {
    const branches = await git.exec(`branch --contains ${sha}`);
    const regex = globToRegex(branchPattern);
    
    return branches.split('\n').some(branch => {
      const cleanBranch = branch.replace(/^[\s*]+/, '').trim();
      return regex.test(cleanBranch);
    });
  } catch {
    return false;
  }
}

// Check commit author
async function checkAuthor(authorPattern, sha) {
  try {
    const author = await git.exec(`log -1 --pretty=%an ${sha}`);
    const regex = globToRegex(authorPattern);
    return regex.test(author.trim());
  } catch {
    return false;
  }
}

// Check commit message
async function checkMessage(messagePattern, sha) {
  try {
    const message = await git.exec(`log -1 --pretty=%B ${sha}`);
    const regex = new RegExp(messagePattern, 'i');
    return regex.test(message.trim());
  } catch {
    return false;
  }
}

// Check number of files changed
async function checkFileCount(condition, sha) {
  try {
    const changedFiles = await git.exec(`diff-tree --no-commit-id --name-only -r ${sha}`);
    const fileCount = changedFiles.trim() ? changedFiles.split('\n').length : 0;
    
    if (typeof condition === 'number') {
      return fileCount === condition;
    }
    
    if (condition.min !== undefined && fileCount < condition.min) {
      return false;
    }
    
    if (condition.max !== undefined && fileCount > condition.max) {
      return false;
    }
    
    return true;
  } catch {
    return false;
  }
}

// Check if commit is since specified time
async function checkSince(sinceTime, sha) {
  try {
    const commitTime = await git.exec(`log -1 --pretty=%ct ${sha}`);
    const commitTimestamp = parseInt(commitTime.trim()) * 1000;
    
    const sinceTimestamp = new Date(sinceTime).getTime();
    
    return commitTimestamp >= sinceTimestamp;
  } catch {
    return false;
  }
}

// Convert glob pattern to regex
function globToRegex(pattern) {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&') // Escape regex chars except * and ?
    .replace(/\*/g, '.*') // Convert * to .*
    .replace(/\?/g, '.'); // Convert ? to .
  
  return new RegExp(`^${escaped}$`);
}

// Export helper for testing
export { globToRegex };
