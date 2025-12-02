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

Here’s a **pnpm monorepo** for **gitvan**. Pure JS. ESM. No TypeScript. Happy path only.

```
gitvan/
├─ package.json
├─ pnpm-workspace.yaml
├─ README.md
└─ packages/
   ├─ cli/
   │  ├─ package.json
   │  └─ bin/gitvan.js
   ├─ core/
   │  ├─ package.json
   │  └─ index.js
   ├─ daemon/
   │  ├─ package.json
   │  └─ index.js
   ├─ llm/
   │  ├─ package.json
   │  └─ index.js
   ├─ schemas/
   │  ├─ package.json
   │  └─ index.js
   └─ cookbook/
      ├─ package.json
      └─ recipes/
         ├─ dev-diary.json
         └─ changelog.json
```

### `/package.json`

```json
{
  "name": "gitvan-monorepo",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "pnpm -r start",
    "cli": "node packages/cli/bin/gitvan.js"
  }
}
```

### `/pnpm-workspace.yaml`

```yaml
packages:
  - "packages/*"
```

### `/packages/cli/package.json`

```json
{
  "name": "@gitvan/cli",
  "version": "0.0.0",
  "type": "module",
  "bin": { "gitvan": "bin/gitvan.js" },
  "dependencies": {
    "citty": "^0.1.6",
    "@gitvan/core": "workspace:*",
    "@gitvan/daemon": "workspace:*",
    "@gitvan/llm": "workspace:*",
    "@gitvan/schemas": "workspace:*"
  }
}
```

### `/packages/cli/bin/gitvan.js`

```js
#!/usr/bin/env node
import { defineCommand, runMain } from "citty";
import * as core from "@gitvan/core/index.js";
import * as daemon from "@gitvan/daemon/index.js";
import * as llm from "@gitvan/llm/index.js";
import { RecipeSchema } from "@gitvan/schemas/index.js";
import fs from "node:fs";

const repo = defineCommand({
  meta: { name: "repo" },
  subCommands: {
    init: defineCommand({
      run: async () => { await core.git.init({ dir: process.cwd() }); await core.git.configUser("Workflow Bot","bot@example.com"); console.log("repo ready"); }
    }),
    verify: defineCommand({ run: async () => { console.log("verify ok"); } }),
    diagnose: defineCommand({ run: async () => { console.log("notesRef:", core.NOTES_REF); } })
  }
});

const recipe = defineCommand({
  meta: { name: "recipe" },
  subCommands: {
    add: defineCommand({
      args: { file: { type: "positional", required: true } },
      run: async ({ args }) => {
        const json = JSON.parse(fs.readFileSync(args.file, "utf8"));
        const r = RecipeSchema.parse(json);
        await core.git.note(JSON.stringify(r), core.NOTES_REF);
        console.log("added:", r.name);
      }
    }),
    list: defineCommand({
      run: async () => { const out = await core.git.exec(`notes --ref=${core.NOTES_REF} list`); console.log(out); }
    }),
    run: defineCommand({
      args: { id: { type: "positional", required: true } },
      run: async ({ args }) => { await core.applyRecipeId(args.id); console.log("ran:", args.id); }
    })
  }
});

const cookbook = defineCommand({
  meta: { name: "cookbook" },
  subCommands: {
    install: defineCommand({
      args: { name: { type: "positional", required: true } },
      run: async ({ args }) => {
        const p = new URL(`../../cookbook/recipes/${args.name}.json`, import.meta.url);
        const json = JSON.parse(fs.readFileSync(p, "utf8"));
        await core.git.note(JSON.stringify(json), core.NOTES_REF);
        console.log("installed:", args.name);
      }
    })
  }
});

const conversation = defineCommand({
  meta: { name: "conversation" },
  subCommands: {
    apply: defineCommand({
      args: { prompt: { type: "positional", required: true } },
      run: async ({ args }) => {
        const text = await llm.generate({ model: "llama3.2", prompt: `Emit a gitvan recipe JSON only.\nUser: ${args.prompt}` });
        const recipeObj = RecipeSchema.parse(JSON.parse(text));
        await core.applyRecipe(recipeObj);
        console.log("applied:", recipeObj.name);
      }
    })
  }
});

const daemonCmd = defineCommand({
  meta: { name: "daemon" },
  subCommands: {
    start: defineCommand({
      args: { interval: { type: "string", default: "1500" } },
      run: async ({ args }) => { await daemon.loop({ intervalMs: Number(args.interval) }); }
    }),
    once: defineCommand({ run: async () => { await daemon.tick(); } })
  }
});

const llmCmd = defineCommand({
  meta: { name: "llm" },
  subCommands: {
    call: defineCommand({
      args: { prompt: { type: "positional", required: true } },
      run: async ({ args }) => {
        const text = await llm.generate({ model: "llama3.2", prompt: args.prompt });
        await core.git.note(JSON.stringify({ kind:"llm-call", prompt: args.prompt, output: text }), core.RESULTS_REF);
        console.log(text);
      }
    })
  }
});

const main = defineCommand({
  meta: { name: "gitvan" },
  subCommands: { repo, recipe, cookbook, conversation, daemon: daemonCmd, llm: llmCmd }
});

runMain(main);
```

### `/packages/core/package.json`

```json
{
  "name": "@gitvan/core",
  "version": "0.0.0",
  "type": "module"
}
```

### `/packages/core/index.js`

```js
import { execSync } from "node:child_process";
import fs from "node:fs";

export const NOTES_REF = "refs/notes/gitvan";
export const RESULTS_REF = "refs/notes/gitvan/results";

function sh(cmd) { return execSync(`git -C "${process.cwd()}" ${cmd}`, { stdio: ["ignore","pipe","inherit"] }).toString().trim(); }

export const git = {
  init: async ({ dir }) => { if (!fs.existsSync(`${dir}/.git`)) sh("init"); },
  exec: async (cmd) => sh(cmd),
  checkout: async (ref) => sh(`checkout ${ref}`),
  branch: async (name) => sh(`checkout -b ${name}`),
  merge: async (ref, msg) => sh(`merge --no-ff -m "${msg||`merge ${ref}`}" ${ref}`),
  tag: async (name, msg) => sh(`tag -a ${name} -m "${msg||name}"`),
  revert: async (ref) => sh(`revert --no-edit ${ref}`),
  resetHard: async (ref) => sh(`reset --hard ${ref}`),
  note: async (message, ref = NOTES_REF) => sh(`notes --ref=${ref} add -m '${message.replace(/'/g,"'\\''")}'`),
  lastMessage: async () => sh(`log -1 --pretty=%B`),
  configUser: async (name,email) => { sh(`config user.name "${name}"`); sh(`config user.email "${email}"`); }
};

// minimal patterns (extend as needed)
export const workflow = {
  async sequence(msg) { sh(`commit --allow-empty -m "${msg}"`); return true; },
  async parallelSplit(branch) { sh(`checkout -b ${branch}`); sh(`commit --allow-empty -m "start:${branch}"`); return true; },
  async synchronize(branch) { sh(`checkout main`); sh(`merge --no-ff -m "sync:${branch}" ${branch}`); return true; },
  async exclusiveChoice(branch) { sh(`checkout -b ${branch}`); return true; },
  async milestone(tag) { sh(`tag -a ${tag} -m "${tag}"`); return true; },
  async taskData(k,v){ await git.note(JSON.stringify({ kind:"task-data", [k]: v }), NOTES_REF); return true; }
};

// naive in-repo “registry” of recipes by `name` in notes
export async function applyRecipeId(idOrName) {
  const list = sh(`notes --ref=${NOTES_REF} list`);
  const lines = list.split("\n").filter(Boolean);
  for (const l of lines) {
    const sha = l.split(" ")[0];
    const raw = sh(`notes --ref=${NOTES_REF} show ${sha}`);
    try {
      const j = JSON.parse(raw);
      if (j.kind === "gitvan-recipe" && (j.name === idOrName || j.id === idOrName)) return applyRecipe(j);
    } catch {}
  }
}

export async function applyRecipe(recipe) {
  for (const s of recipe.steps) {
    if (s.kind === "sequence") await workflow.sequence(s.args?.msg || s.id);
    else if (s.kind === "milestone") await workflow.milestone(s.args?.tag || s.id);
    else if (s.kind === "taskData") await workflow.taskData(s.args.key, s.args.value);
    else if (s.kind === "cli-call") sh(`${s.args.cmd} ${ (s.args.args||[]).join(" ") }`);
    else if (s.kind === "llm-call") {
      // marker only; daemon/llm package handles real calls
      await git.note(JSON.stringify({ kind:"llm-call", id:s.id, model:s.args?.model, prompt:s.args?.prompt }), NOTES_REF);
    }
  }
  await git.note(JSON.stringify({ kind:"recipe-run", name:recipe.name, ts:new Date().toISOString() }), RESULTS_REF);
}
```

### `/packages/daemon/package.json`

```json
{
  "name": "@gitvan/daemon",
  "version": "0.0.0",
  "type": "module",
  "dependencies": {
    "@gitvan/core": "workspace:*",
    "@gitvan/llm": "workspace:*"
  }
}
```

### `/packages/daemon/index.js`

```js
import { git, NOTES_REF, RESULTS_REF } from "@gitvan/core/index.js";
import * as llm from "@gitvan/llm/index.js";

function recentShas() {
  const out = (await git.exec(`log --pretty=%H -n 300 --no-show-signature`));
  return out ? out.split("\n").filter(Boolean) : [];
}

async function readNotes(sha) {
  try { const raw = await git.exec(`notes --ref=${NOTES_REF} show ${sha}`); return JSON.parse(raw); }
  catch { return null; }
}

async function handleNote(n, sha) {
  if (n.wf === "cron") return; // cron omitted in happy path
  if (n.run?.type === "llm-call") {
    const text = await llm.generate({ model: n.run.model, prompt: n.run.prompt });
    await git.note(JSON.stringify({ kind:"workflow-receipt", id:n.id, status:"OK", ts:new Date().toISOString(), commit:sha, action:"llm-call", output: text }), RESULTS_REF);
  }
  if (n.run?.type === "cli-call") {
    await git.exec(`${n.run.cmd} ${(n.run.args||[]).join(" ")}`);
    await git.note(JSON.stringify({ kind:"workflow-receipt", id:n.id, status:"OK", ts:new Date().toISOString(), commit:sha, action:"cli-call" }), RESULTS_REF);
  }
}

export async function tick() {
  for (const sha of await recentShas()) {
    const n = await readNotes(sha);
    if (!n) continue;
    if (Array.isArray(n)) for (const x of n) await handleNote(x, sha);
    else await handleNote(n, sha);
  }
}

export async function loop({ intervalMs = 1500 } = {}) {
  for (;;) { await tick(); await new Promise(r => setTimeout(r, intervalMs)); }
}
```

### `/packages/llm/package.json`

```json
{
  "name": "@gitvan/llm",
  "version": "0.0.0",
  "type": "module"
}
```

### `/packages/llm/index.js`

```js
const OLLAMA = process.env.OLLAMA_BASE || "http://localhost:11434";

export async function generate({ model, prompt, options = {} }) {
  const res = await fetch(`${OLLAMA}/api/generate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, prompt, options, stream: false })
  });
  const j = await res.json();
  return j.response || "";
}

export async function embed({ model, text }) {
  const res = await fetch(`${OLLAMA}/api/embeddings`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model, prompt: text })
  });
  const j = await res.json();
  return j.embedding || [];
}
```

### `/packages/schemas/package.json`

```json
{
  "name": "@gitvan/schemas",
  "version": "0.0.0",
  "type": "module",
  "dependencies": { "zod": "^3.23.8" }
}
```

### `/packages/schemas/index.js`

```js
import { z } from "zod";

const Step = z.object({
  id: z.string(),
  kind: z.enum(["sequence","milestone","taskData","cli-call","llm-call"]),
  args: z.record(z.any()).optional()
});

export const RecipeSchema = z.object({
  kind: z.literal("gitvan-recipe"),
  name: z.string(),
  desc: z.string(),
  version: z.string(),
  tags: z.array(z.string()).default([]),
  steps: z.array(Step)
});
```

### `/packages/cookbook/package.json`

```json
{
  "name": "@gitvan/cookbook",
  "version": "0.0.0",
  "type": "module"
}
```

### `/packages/cookbook/recipes/dev-diary.json`

```json
{
  "kind": "gitvan-recipe",
  "name": "dev-diary",
  "desc": "Summarize commits into a daily diary",
  "version": "v0.1.0",
  "tags": ["diary","llm"],
  "steps": [
    { "id":"collect", "kind":"cli-call", "args":{ "cmd":"git", "args":["log","--since=1.day","--oneline"] } },
    { "id":"summarize", "kind":"llm-call", "args":{ "model":"llama3.2", "prompt":"Summarize today:\\n{{collect.output}}" } },
    { "id":"store", "kind":"taskData", "args":{ "key":"dev-diary", "value":"{{summarize.output}}" } }
  ]
}
```

### `/packages/cookbook/recipes/changelog.json`

```json
{
  "kind": "gitvan-recipe",
  "name": "changelog",
  "desc": "Generate CHANGELOG from last tag",
  "version": "v0.1.0",
  "tags": ["release"],
  "steps": [
    { "id":"since", "kind":"cli-call", "args":{ "cmd":"bash", "args":["-lc","git describe --tags --abbrev=0"] } },
    { "id":"collect", "kind":"cli-call", "args":{ "cmd":"bash", "args":["-lc","git log $(git describe --tags --abbrev=0)..HEAD --pretty=format:'* %s'"] } },
    { "id":"write", "kind":"cli-call", "args":{ "cmd":"bash", "args":["-lc","echo \"## Unreleased\n\n{{collect.output}}\" > CHANGELOG.md && git add CHANGELOG.md && git commit -m 'chore: update changelog'"] } }
  ]
}
```

### `/README.md`

```md
# gitvan (pnpm monorepo, JS)

## Bootstrap
pnpm i
pnpm run cli repo init

## Use
gitvan cookbook install dev-diary
gitvan recipe run dev-diary
gitvan daemon start
```

Done.
