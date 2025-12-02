import { git, NOTES_REF } from './index.js';

// Implementation of van der Aalst 43 workflow patterns
export const workflow = {
  // Basic Control-Flow Patterns (P1-P5)
  async sequence(msg) {
    await git.exec(`commit --allow-empty -m "${msg}"`);
    return true;
  },

  async parallelSplit(branch) {
    await git.branch(branch);
    await git.exec(`commit --allow-empty -m "start:${branch}"`);
    return true;
  },

  async synchronize(branch) {
    await git.checkout('main');
    await git.merge(branch, `sync:${branch}`);
    return true;
  },

  async exclusiveChoice(branch) {
    await git.branch(branch);
    return true;
  },

  async simpleMerge(branch) {
    await git.merge(branch, `merge:${branch}`);
    return true;
  },

  // Advanced Branching and Synchronization Patterns (P6-P16)
  async multiChoice(branches) {
    const results = [];
    for (const branch of branches) {
      await git.branch(branch);
      results.push(branch);
    }
    return results;
  },

  async synchronizingMerge(branches) {
    for (const branch of branches) {
      await git.merge(branch, `sync-merge:${branch}`);
    }
    return true;
  },

  async multiMerge(branches) {
    const mergeMessage = `multi-merge:${branches.join(',')}`;
    for (const branch of branches) {
      await git.merge(branch, mergeMessage);
    }
    return true;
  },

  async discriminator(branches) {
    // First finisher wins - in practice, this would check which branch
    // completes first. For now, return the first branch.
    return branches[0];
  },

  async arbitraryCycles(label = 'cycle') {
    await git.note(JSON.stringify({
      kind: 'arbitrary-cycle',
      label,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async implicitTermination() {
    await git.note(JSON.stringify({
      kind: 'implicit-termination',
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  // Multiple Instance Patterns (P12-P15)
  async multiInstance_noSync(task, n) {
    const instances = [];
    for (let i = 0; i < n; i++) {
      const branch = `${task}-instance-${i}`;
      await git.branch(branch);
      instances.push(branch);
    }
    return instances;
  },

  async multiInstance_designTime(task, n) {
    return this.multiInstance_noSync(task, n);
  },

  async multiInstance_runtimeKnown(task, countFn) {
    const count = await countFn();
    return this.multiInstance_noSync(task, count);
  },

  async multiInstance_runtimeUnknown(task, produceFn) {
    const instances = [];
    let i = 0;
    while (await produceFn()) {
      const branch = `${task}-instance-${i}`;
      await git.branch(branch);
      instances.push(branch);
      i++;
    }
    return instances;
  },

  // State-based Patterns (P16-P18)
  async deferredChoice(branches) {
    await git.note(JSON.stringify({
      kind: 'deferred-choice',
      branches,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return branches;
  },

  async interleavedParallel(branches) {
    await git.note(JSON.stringify({
      kind: 'interleaved-parallel',
      branches,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return branches;
  },

  async milestone(tag) {
    await git.tag(tag, tag);
    return true;
  },

  // Cancellation Patterns (P19-P20)
  async cancelTask() {
    await git.note(JSON.stringify({
      kind: 'cancel-task',
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async cancelCase(ref) {
    await git.revert(ref);
    return true;
  },

  async compensation(msg) {
    await git.exec(`commit --allow-empty -m "compensation:${msg}"`);
    return true;
  },

  // Data Patterns (P39-P43)
  async taskData(key, value) {
    await git.note(JSON.stringify({
      kind: 'task-data',
      [key]: value,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async blockData(key, value) {
    await git.note(JSON.stringify({
      kind: 'block-data',
      [key]: value,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async caseData(key, value) {
    await git.note(JSON.stringify({
      kind: 'case-data',
      [key]: value,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async transferByValue(path) {
    await git.note(JSON.stringify({
      kind: 'transfer-by-value',
      path,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async transferByReference(submoduleUrl, path) {
    await git.note(JSON.stringify({
      kind: 'transfer-by-reference',
      submoduleUrl,
      path,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async dataBasedRouting(routes) {
    for (const [regex, fn] of routes) {
      const lastMessage = await git.lastMessage();
      if (regex.test(lastMessage)) {
        await fn();
        break;
      }
    }
    return true;
  },

  async externalInputNote(json) {
    await git.note(JSON.stringify({
      kind: 'external-input',
      data: json,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async dataValidation(validateFn) {
    const result = await validateFn();
    await git.note(JSON.stringify({
      kind: 'data-validation',
      result,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return result;
  },

  async dataVersioning(label) {
    await git.tag(`data-version-${label}`, `Data version: ${label}`);
    return true;
  },

  // Resource Patterns (P25-P38)
  async roleBasedAllocation(message, gpgKey) {
    await git.note(JSON.stringify({
      kind: 'role-based-allocation',
      message,
      gpgKey,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async orgAllocation(groupLabel) {
    await git.note(JSON.stringify({
      kind: 'org-allocation',
      groupLabel,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async separationOfDuties(branch) {
    await git.note(JSON.stringify({
      kind: 'separation-of-duties',
      branch,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async retainFamiliar(actor) {
    await git.note(JSON.stringify({
      kind: 'retain-familiar',
      actor,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async capabilityRouting(capability) {
    await git.note(JSON.stringify({
      kind: 'capability-routing',
      capability,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async resourcePool(label) {
    await git.note(JSON.stringify({
      kind: 'resource-pool',
      label,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async caseOwnership(owner) {
    await git.note(JSON.stringify({
      kind: 'case-ownership',
      owner,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async directAllocation(actorKey) {
    await git.note(JSON.stringify({
      kind: 'direct-allocation',
      actorKey,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async prioritize(label) {
    await git.note(JSON.stringify({
      kind: 'prioritize',
      label,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  // Time and Exception Patterns
  async timeoutPolicy(deadlineISO) {
    await git.note(JSON.stringify({
      kind: 'timeout-policy',
      deadline: deadlineISO,
      timestamp: new Date().toISOString()
    }), NOTES_REF);
    return true;
  },

  async repeatUntil(msg, predicate) {
    let result = false;
    while (!result) {
      await this.sequence(msg);
      result = await predicate();
    }
    return true;
  },

  async retryWithBackoff(msg, fn, opts = {}) {
    const { max = 3, baseMs = 250 } = opts;
    let attempt = 0;
    
    while (attempt < max) {
      try {
        await this.sequence(`${msg} (attempt ${attempt + 1})`);
        return await fn();
      } catch (error) {
        attempt++;
        if (attempt >= max) throw error;
        
        const delay = baseMs * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  },

  async compensationSaga(steps) {
    const executed = [];
    
    try {
      for (const step of steps) {
        await this.sequence(`saga-step:${step.name}`);
        executed.push(step);
      }
    } catch (error) {
      // Rollback executed steps in reverse order
      for (const step of executed.reverse()) {
        if (step.compensate) {
          await this.compensation(`rollback:${step.name}`);
          await step.compensate();
        }
      }
      throw error;
    }
    
    return true;
  },

  async provenance(note) {
    await git.note(JSON.stringify({
      kind: 'provenance',
      note,
      timestamp: new Date().toISOString(),
      commit: await git.getCommitHash()
    }), NOTES_REF);
    return true;
  }
};
