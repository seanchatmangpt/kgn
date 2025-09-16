gitvan

Git-native implementation of the 43 workflow patterns (van der Aalst).
Tiny typed JS DSL. No server. No runners. No DB. Git + Node.js only.

Why

State/history → commits

Concurrency → branches

Join/merge → merges

Milestones → tags

Metadata → commit trailers + git notes

AuthN/Z → repo ACLs + signed commits/tags

Compensation → revert / reset / cherry-pick

Gates → hooks + protected branches

Install
npm i gitvan
# Node >= 18, Git >= 2.30

60-second quickstart
import { configure, git, workflow } from 'gitvan';

configure({
  dir: './flow',
  defaultBranch: 'main',
  signing: { require: true },
  notesRef: 'refs/notes/work'
});

await git.init({ dir: './flow' });
await git.configUser('Workflow Bot', 'bot@example.com');

await workflow.sequence('Start');                  // P1
await workflow.parallelSplit('feat-A');            // P2
await workflow.parallelSplit('feat-B');

await git.checkout('feat-A');
await workflow.sequence('A done');

await git.checkout('main');
await workflow.synchronize('feat-A');              // P3

await workflow.exclusiveChoice('fast-track');      // P4
await workflow.milestone('v1.0');                  // P18

await workflow.taskData('owner', 'sean');          // notes
await workflow.taskData('priority', 'P1');

Concept map
Concept	Git
Task	Commit
Parallel	Branch
Join	Merge
Milestone	Tag
Case data	Notes / trailers
Approval	Protected branches + signatures
Rollback	Revert / reset / cherry-pick
Audit	History + signatures + notes
API
// Config
configure({ dir, defaultBranch, signing?: {require:boolean}, notesRef?: string })

// Git helpers
git.init(opts?), git.exec(cmd, opts?), git.checkout(ref), git.branch(name),
git.merge(ref, msg?), git.tag(name, msg?, {sign?}), git.revert(ref),
git.resetHard(ref), git.note(message), git.lastMessage(), git.configUser(name,email)

// Control-flow (subset shown; full 43 supported)
workflow.sequence(msg)
workflow.parallelSplit(branch)
workflow.synchronize(branch)
workflow.exclusiveChoice(branch)
workflow.simpleMerge(branch)
workflow.multiChoice(branches[])
workflow.synchronizingMerge(branches[])
workflow.multiMerge(branches[])
workflow.discriminator(branches[])          // first-finisher wins
workflow.arbitraryCycles(label?)
workflow.implicitTermination()

// Multiple-instance
workflow.multiInstance_noSync(task, n)
workflow.multiInstance_designTime(task, n)
workflow.multiInstance_runtimeKnown(task, countFn)
workflow.multiInstance_runtimeUnknown(task, produceFn)

// Control / milestones
workflow.deferredChoice(branches[])
workflow.interleavedParallel(branches[])
workflow.milestone(tag)

// Cancel / exception
workflow.cancelTask()
workflow.cancelCase(ref)
workflow.compensation(msg)

// Data
workflow.taskData(key, value)
workflow.blockData(key, value)
workflow.caseData(key, value)
workflow.transferByValue(path)
workflow.transferByReference(submoduleUrl, path)
workflow.dataBasedRouting(routes)           // [[regex, fn], ...]
workflow.externalInputNote(json)
workflow.dataValidation(validateFn)
workflow.dataVersioning(label)

// Resource
workflow.roleBasedAllocation(message, gpgKey)
workflow.orgAllocation(groupLabel)
workflow.separationOfDuties(branch)         // enforced by hook + signatures
workflow.retainFamiliar(actor)
workflow.capabilityRouting(capability)
workflow.resourcePool(label)
workflow.caseOwnership(owner)
workflow.directAllocation(actorKey)
workflow.prioritize(label)

// Time / resilience
workflow.timeoutPolicy(deadlineISO)         // asserted; enforce in hooks
workflow.repeatUntil(msg, predicate)
workflow.retryWithBackoff(msg, fn, opts)
workflow.compensationSaga(steps[])
workflow.provenance(note)

Happy-path patterns in practice

Discriminator

await workflow.multiChoice(['A','B','C']);
const winner = await workflow.discriminator(['A','B','C']);
console.log('winner:', winner);


Separation of duties

await workflow.roleBasedAllocation('Implement', 'GPG_KEYID_A'); // Bot 1
await workflow.separationOfDuties('feature-branch');            // Bot 2 merges


Data-based routing

await workflow.sequence('TASK:billing TYPE:refund');
await workflow.dataBasedRouting([
  [/TYPE:refund/, () => git.checkout('refund-lane')],
  [/TYPE:invoice/, () => git.checkout('invoice-lane')],
]);

Optional daemon (Git-only triggers)

Zero-dep JS loop. Notes → actions. Idempotent via refs/workflow/executions/*.

Attach a note

git notes --ref=refs/notes/workflow add -m '{
  "id":"notify-merge-main",
  "wf":"event",
  "on":{"mergeTo":"main"},
  "run":{"type":"js","module":"./tasks/notify.mjs","export":"default","input":{"channel":"ops"}}
}'


Run

node workflow-daemon.mjs


Supports timer (at RFC3339), cron, predicates (mergeTo, pushTo, tagCreate, pathChanged, signed), any/all, retries, result notes.

Determinism

Non-zero Git exit → throw. No masking.

Idempotent helpers (tags/refs checked).

Fixed notes namespace for data.

Prefer signed merges/tags.

Repo policy (suggested)

Require signatures on merges/tags.

Protect main and milestone tags.

Hooks: deadlines, SoD, allowed trailers, commit templates.

Dedicated GPG keys for bots.

Testing

Each helper returns Git stdout or throws.

Use tmp repos. Recommend vitest.

Name

gitvan = Git + (van der Aalst) 43 patterns.

License

Apache-2.0. Contributions welcome.

You said:
how does it execute functions?
ChatGPT said:
Thought for 8s

Two ways.

1) In-process (DSL)

You pass a function. The DSL calls it directly.

// retryWithBackoff executes your fn inside the Node process
await workflow.retryWithBackoff('resize-images', async () => {
  // your work here
  await sharp('in.jpg').resize(800).toFile('out.jpg')
}, { max: 3, baseMs: 250 });

2) Git-only daemon (out-of-process)

You encode what to run in a Git note. The daemon reads notes, enforces idempotency via refs, then executes:

a) Run a JS function (dynamic import)

tasks/notify.mjs

export default async ({ channel }) => {
  console.log('notify', channel);
};


attach note

git notes --ref=refs/notes/workflow add -m '{
  "id":"notify-on-merge-main",
  "wf":"event",
  "on":{"mergeTo":"main"},
  "run":{"type":"js","module":"./tasks/notify.mjs","export":"default","input":{"channel":"ops"}}
}'


daemon action

import('./tasks/notify.mjs')

call exported function with input

set deterministic env:

WF_COMMIT, WF_ID, WF_KIND, WF_AT|WF_CRON

TZ=UTC, LANG=C

b) Run a CLI
git notes --ref=refs/notes/workflow add -m '{
  "id":"build-src",
  "wf":"cron","cron":"*/5 * * * *",
  "on":{"pathChanged":"src/**"},
  "run":{"type":"cli","cmd":"node","args":["scripts/build.js","--deterministic"]}
}'


Daemon uses spawn(cmd, args, { stdio: 'inherit', env }).

Ledger and receipts

First execution wins by creating refs/workflow/executions/<id>.

Results are appended as JSON to refs/notes/workflow-results on the triggering commit.

That’s it: in-process for simple steps; Git notes + daemon for JS/CLI tasks with proofs and once-only execution.

You said:
c4 diagrams just for gitvan
ChatGPT said:
Thought for 28s
// C4 — Structurizr DSL
workspace "gitvan — C4 Model" "Git-native 43 workflow patterns" {

!identifiers hierarchical

model {
  /************ PEOPLE ************/
  person "Developer" as dev "Writes workflows using JS DSL"
  person "Auditor" as auditor "Reads signed history and notes"

  /************ EXTERNAL SYSTEMS ************/
  softwareSystem "Git" as git "Content-addressed VCS; notes, refs, hooks"
  softwareSystem "GPG/PKI" as pki "Commit/tag signing keys"
  softwareSystem "OS/CLI Tasks" as oscli "Local shell commands or JS modules"

  /************ SYSTEM ************/
  softwareSystem "gitvan" as gv "Git-native implementation of 43 workflow patterns" {
    container "JS DSL Library" as dsl "Typed API mapping patterns→git primitives (Node module)" {
      component "Workflow API" as api "sequence, parallelSplit, synchronize, … (43)"
      component "Control-Flow Engine" as cflow "Implements control/MI/time/resource/data groups"
      component "Git Port" as gitport "Executes git commands (init, branch, merge, tag, notes…) via child_process"
      component "Notes Manager" as notes "Reads/writes structured git notes (case/task/block data)"
      component "Signing Guard" as sign "Asserts require-signed policy; passes -S; config user"
      component "Idempotence Guards" as idem "Avoid double-apply (e.g., tag exists, ref exists)"
    }

    container "Workflow Daemon" as daemon "Git-only triggers; executes CLI/JS; zero deps" {
      component "Note Reader" as nread "Scans commits; parses workflow notes JSON"
      component "Predicate Engine" as pred "timer/cron/events (mergeTo, pushTo, pathChanged, signed, any/all)"
      component "Lock Ledger" as lock "Once-only via update-ref create refs/workflow/executions/<id>"
      component "JS Runner" as jsrun "Dynamic import + function invoke with deterministic env"
      component "CLI Runner" as clirun "spawn(cmd,args) with TZ=UTC, LANG=C"
      component "Result Noter" as rnote "Appends JSON receipts to refs/notes/workflow-results"
    }
  }

  /************ RELATIONSHIPS ************/
  dev -> dsl "Uses API to encode patterns"
  auditor -> git "Verifies signed history, notes, tags" "Read-only"

  dsl -> gitport "Calls" ""
  gitport -> git "git branch/merge/tag/notes/revert/reset"
  notes -> git "git notes --ref=…"
  sign -> pki "Uses keys to sign commits/tags"
  idem -> git "Reads refs/tags to avoid duplicates"

  daemon -> git "Reads log, notes, refs; writes execution refs"
  nread -> git "git notes show; git log"
  pred -> git "Reads metadata (parents, branches, tags, diffs)"
  lock -> git "update-ref create refs/workflow/executions/<id>"
  jsrun -> oscli "Runs JS modules (import)"
  clirun -> oscli "Runs CLI processes"
  rnote -> git "notes append under refs/notes/workflow-results"
}

views {
  /************ CONTEXT ************/
  systemContext gv "gitvan — System Context" {
    include *
    autoLayout
  }

  /************ CONTAINERS ************/
  container gv "gitvan — Containers" {
    include gv/*
    include git pki oscli
    autoLayout
    animation {
      dsl
      daemon
      git pki oscli
    }
  }

  /************ COMPONENTS: JS DSL ************/
  component dsl "JS DSL Library — Components" {
    include dsl/*
    include git
    autoLayout
    animation {
      api cflow
      gitport notes sign idem
      git
    }
  }

  /************ COMPONENTS: Daemon ************/
  component daemon "Workflow Daemon — Components" {
    include daemon/*
    include git oscli
    autoLayout
    animation {
      nread pred
      lock jsrun clirun
      rnote
      git oscli
    }
  }

  /************ DYNAMIC: Happy path (discriminator) ************/
  dynamic "Flow — Discriminator (first finisher wins)" {
    title "Developer encodes paths; daemon merges winner; receipts recorded"
    dev -> api "multiChoice(['A','B','C'])"
    api -> cflow "spawn branches"
    cflow -> gitport "branch/commit"
    gitport -> git "create A,B,C"
    daemon -> nread "poll notes"
    nread -> pred "evaluate any/all predicates"
    pred -> lock "acquire once-only execution"
    lock -> git "create refs/workflow/executions/<id>"
    pred -> clirun "optional build/test on winning branch"
    clirun -> rnote "status OK"
    rnote -> git "append receipt note"
  }

  /************ STYLES ************/
  styles {
    element "Person" { background #0B3D91 color #ffffff }
    element "Software System" { background #1F7A8C color #ffffff }
    element "Container" { background #145C69 color #ffffff }
    element "Component" { background #247BA0 color #ffffff }
    element "External" { background #999999 color #ffffff }
  }
}
}
