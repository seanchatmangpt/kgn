# kgn migration plan v26.11.16

Standing: UNVERIFIED

## Identity
- Path: /Users/sac/kgn
- Remote: https://github.com/seanchatmangpt/kgn.git
- Branch@sha: feature-test @ df475d9 (NO upstream); `master` tracks origin/master @ 87efade
- Last commit: 2025-12-03; commits: 153; size: 4619 MB
- Languages/build: Node.js monorepo (package.json, packages/), Justfile, claude-flow config
- Nested repos: none

## Observed state
- Dirty: 100 -- `.claude-flow/metrics/*.json` modified; ~95 `D` deletions of
  `.claude/agents/**` (the claude-flow agent library removed from the index)
- Untracked: 20, grouped: `tests/` (3), `packages/` (3), Justfile, test-task.js,
  test-recipe.json, invalid-recipe.json, manual-performance-benchmark.js,
  PRODUCTION_READINESS_VALIDATION_REPORT.md
- Ahead/behind: n/a (feature-test has no upstream); stash: 43; unpushed branches: 1
- Build/data dirs: `cas-storage/` 4.2 GB (content-addressed store), `cas-logs/` 99 MB,
  `packages/` 165 MB; no node_modules
- Local-only data: `.swarm/memory.db`, `.hive-mind/hive.db`, `.hive-mind/memory.db`
- Last 5 commits are all "Add recipe commit" (automated test commits)

## What it is
KGN (formerly KGEN): deterministic artifact generation from RDF knowledge graphs with AI-driven
ingestion and cryptographic provenance. README claims "production ready"; CLAUDE.md is a
swarm-authored development canon.

## Classification
DORMANT (census agrees; untouched for 11 months, last commits are bot test commits).

## Migration risk
MEDIUM. Would lose: `feature-test` branch (no upstream), 43 stashes, 3 untracked packages/tests
and the 4.2 GB `cas-storage/` (regenerable test CAS output, but unverified). The agent-library
deletions are uncommitted and may be intentional.

## Recommended action
COMMIT-PUSH
1. DECISION: are the `.claude/agents/**` deletions intended? If yes commit them; if no,
   `git -C /Users/sac/kgn checkout -- .claude/agents` is the undo (not run here).
2. `git -C /Users/sac/kgn add -A && git commit -m "preserve(v26.11.16): feature-test snapshot"`
3. `git -C /Users/sac/kgn push -u origin feature-test`
4. DECISION: `cas-storage/` 4.2 GB -- almost certainly regenerable; confirm, then
   `rm -rf /Users/sac/kgn/cas-storage /Users/sac/kgn/cas-logs`. Do NOT rsync it.
5. `git -C /Users/sac/kgn bundle create /Volumes/ARCHIVE/kgn.bundle --all` (captures stashes
   tip + all branches) then the repo can be dropped and re-cloned.
6. Cleanup: `rm -rf node_modules .swarm .hive-mind` (DECISION on hive-mind dbs as with gitvan).

## First commands on the new machine
`pnpm install && pnpm test` (or `npm ci && npm test`; check package.json) -- stated, not run.

## See Also
- ../v26.9.19/ (previous jira dir)
- /Users/sac/docs/jira/v26.11.16/README.md (master index)
