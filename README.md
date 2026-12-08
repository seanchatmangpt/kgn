# kgn

`kgn` is a JavaScript (Node.js, ESM) monorepo for deterministic artifact generation from RDF knowledge graphs.
The root `package.json` (name `kgn`, version 1.1.0) describes it as "Knowledge Graph Enhanced Code Generation - A formal
system for domain-specific language generation with semantic validation". The CLI package
(`packages/kgen-cli/package.json`, npm name `kgn-cli`, bin `kgn`) calls itself the "KGN Command Line Interface for
deterministic knowledge graph compilation". In practice the tool ingests enterprise data (CSV, JSON, Markdown, Word,
PDF) into Turtle RDF, validates it with SHACL shapes, renders Nunjucks templates deterministically, and records
content hashes, determinism proofs and git-notes anchors for the generated artifacts.

The project was renamed from KGEN to KGN in December 2025 (commits `86ddd75` and `dc4688c`). The rename is partial:
the npm names are `kgn`, `kgn-cli`, `kgn-adapters`, `kgn-core`, `kgn-rules`, `kgn-schemas`, `kgn-templates` and
`kgn-test-utils`, but the package directories kept the old spelling (`packages/kgen-cli/`, `packages/kgen-core/`, ...),
the CLI help text still says `kgen` (`packages/kgen-cli/src/index.js`, `name: 'kgen'`), and the project config file
(`kgen.config.js`) and most documents under `docs/` still say KGEN or `@kgen/*`. Both spellings appear below where
the tree uses them.

## What is in the tree

| Path | Contents |
|------|----------|
| `packages/kgen-cli/` | citty-based CLI (`bin/kgn`, `src/index.js`, `src/commands/`) |
| `packages/kgen-core/` | RDF engine (`src/rdf-engine/`), SHACL validation (`src/shacl/`), CAS (`src/cas/`), DI ports (`src/di/`, `src/ports/`) |
| `packages/kgen-templates/` | deterministic Nunjucks template engine with frontmatter and injection operations |
| `packages/kgen-rules/` | "Rules-based governance and compliance engine" (package description) |
| `packages/kgen-adapters/` | CSV-to-RDF, CAS, git, hashing, signing and RDF adapter modules (`src/*.mjs`, `src/*.js`) |
| `packages/kgen-schemas/`, `packages/test-utils/`, `packages/assets/` | JSON schemas, London-school TDD helpers, sample RDF/SPARQL assets |
| `ontologies/`, `packs/`, `templates/` | OWL ontologies, SHACL shapes, a finance GAAP/SOX KPack, starter `.njk` templates |
| `features/`, `tests/` | Gherkin feature files, cucumber steps, e2e pipeline and financial-reporting fixtures |
| `examples/` | `examples/workshop/`, `examples/ingest-manifests/sales-data.ingest.json`, sample ontologies and shapes |
| `docs/` | specifications, guides, ADRs (`docs/adr/`), architecture diagrams (`docs/architecture/*.puml`) |
| `.github/workflows/` | 16 workflow files: `git ls-tree -r --name-only 87efadee8fbf0d3702fbd0d1bf131c1b3fe323df .github/workflows/ \| wc -l` |

`pnpm-workspace.yaml` declares `packages/*`, `examples/*`, `tests/features` and `vendors/*`; the `vendors/` directory
does not exist at the tip.

## Getting started

Prerequisites from the root `package.json`: Node.js >= 18 and pnpm >= 8 (`packageManager` is `pnpm@9.15.0`).
AI-assisted ingestion additionally expects a local Ollama server; `docs/QUICKSTART.md` and the e2e workflow pull
`qwen3-coder:30b` (`ollama pull qwen3-coder:30b`), and `examples/ingest-manifests/sales-data.ingest.json` names
`claude-3-5-sonnet-20241022` as its mapping model.

```bash
$ git clone https://github.com/seanchatmangpt/kgn.git
$ cd kgn
$ pnpm install --frozen-lockfile
$ pnpm build   # unbuild via build.config.js; runs the unit suite afterwards unless SKIP_TESTS=true
```

Run the CLI from the checkout without installing anything globally. `packages/kgen-cli/package.json` maps the `kgn`
binary to `./bin/kgn`, an executable with a `#!/usr/bin/env node` shebang:

```bash
$ node packages/kgen-cli/bin/kgn --help
$ node packages/kgen-cli/bin/kgn init my-project   # --template defaults to basic (src/commands/init.js)
```

`packages/kgen-cli/package.json` declares the npm name `kgn-cli` with the `kgn` binary, so `npm install -g kgn-cli` is
the intended global install. The workflows invoke `npx kgen ...` in `e2e-ingest-generate.yml` (9 lines),
`unified-cicd.yml` (2) and `deterministic-build.yml` (1): `git grep -c 'npx kgen' <sha> -- .github/workflows/`.
The tip `README.md` carries an npm badge for `kgn-cli` (`https://www.npmjs.com/package/kgn-cli`, line 3); whether the
package is actually published is external to the tree and is not asserted here.

## CLI commands at the tip

Command groups registered in `packages/kgen-cli/src/index.js` (`subCommands`): `artifact` (`generate`, `drift`,
`explain`), `graph` (`hash`, `diff`, `index`), `project` (`lock`), `validate` (`graph`, `artifacts`), `cache`
(`gc`, `stats`, `show`), `init`, `template`, `determinism`, `git-anchor`, `ingest` (`run`, `map`, `validate`) and
`completion install`. The option lists below come from the `args` blocks of the command files.

```bash
# Ingest a source file into RDF through a KPack manifest (src/commands/ingest.js)
$ kgn ingest run manifest.json --source data.csv --output ./INGESTED --deterministic --anchor

# Generate an artifact from a Turtle graph (src/commands/artifact/generate.js)
$ kgn artifact generate --graph knowledge.ttl --template api-service --output ./GENERATED

# Validate a graph against SHACL shapes (src/commands/validate/graph.js)
$ kgn validate graph knowledge.ttl --shacl shapes.ttl

# Determinism proofs: positional action create|verify|compare (src/commands/determinism.js)
# named args: packDir (default .), output, proof
$ kgn determinism create --pack-dir ./INGESTED --proof ./DETERMINISM/proof.json
$ kgn determinism verify --proof ./DETERMINISM/proof.json

# Git anchoring: positional action anchor|verify|list (src/commands/git-anchor.js)
$ kgn git-anchor anchor proof.json
$ kgn git-anchor verify proof.json
$ git notes --ref=refs/notes/kpack/receipts list

# Template rendering and drift detection
$ kgn template templates/simple.njk --data data.json --output out.md --verify
$ kgn artifact drift ./generated --baseline baseline.json
```

Older documents under the `kgen` name show stale command forms: `kgen git-anchor create` (`README.md`,
`docs/CLI_CLEANUP_SUMMARY.md`), `kgen project attest` (`CLAUDE.md`, `docs/git-attestation-solutions.md`) and
`kgen determinism create ./output --inputs ./source --outputs ./generated --proof proof.json` (`README.md`,
`docs/QUICKSTART.md`). The e2e workflow passes the same `--inputs`/`--outputs` flags and also runs
`npx kgen project attest`. At the tip `git-anchor` only accepts `anchor|verify|list`, `project` only registers `lock`
(`src/commands/project/index.js` imports `lockCommand` alone), and `determinism` defines `action`, `packDir`, `output`,
`proof`, `strict` and `json` but no `inputs` or `outputs` args.

## Testing and CI

Root `package.json` scripts that exist at the tip: `test` (runs the unit suite), `test:bdd` and `test:cucumber` (the
same command with `TEST_MODE=bdd`), `test:integration`, `test:smoke`, `test:examples`, `test:cross-package`,
`test:all` (unit, BDD and integration), `test:verify`, `test:coverage`, `lint`, `build`, `dev`, `clean`,
`changeset`, `release`, `validate`. The `test:e2e`, `test:e2e:pipeline` and `test:e2e:ci` scripts live in
`packages/kgen-cli/package.json`, not at the root.

```bash
$ pnpm test                                         # unit suite, root package.json
$ pnpm run test:cucumber                            # BDD scenarios via @amiceli/vitest-cucumber
$ pnpm run test:all                                 # unit + BDD + integration
$ node tests/e2e/run-pipeline.js                    # ingestion -> generation pipeline; always re-runs the CSV
                                                    # ingestion (csv-run1 vs csv-run2) and compares the two;
                                                    # DEBUG=true only raises the logger level
$ node tests/e2e/financial-reporting/run-test.js    # CSV ledger -> RDF -> board-report fixture
$ act -W .github/workflows/e2e-ingest-generate.yml  # run the e2e workflow locally (needs act)
```

Gherkin features live in `features/` (31 files), `tests/` (39) and `packages/` (33), 103 `.feature` files in total
(`git ls-tree -r --name-only <sha> | grep -c '\.feature$'`; per-directory split via `awk -F/ '{print $1}' | uniq -c`).
Step definitions are under `tests/cucumber/steps/` and `tests/e2e/*/`.

`.github/workflows/e2e-ingest-generate.yml` has three jobs: `ingest-generate` installs with a frozen pnpm lockfile,
builds, then runs `npx kgen ingest run ...` for CSV, Markdown and JSON sources (`data.csv`, `api-spec.md`,
`data.json`), `npx kgen artifact generate ...`, `npx kgen determinism create ...` (once) and `npx kgen project attest`;
`verify-determinism` re-runs the CSV ingestion into `./REGENERATED/csv` and compares it with
`./artifacts/INGESTED/csv` through an inline `compare.js` (`compareDirectories`); `document-act-usage` documents the
local `act` flow. It is the CSV ingestion that is re-run and compared byte-for-byte, not `determinism create`.
This README does not claim a pass rate; `VALIDATION_REPORT.md`, `docs/PRODUCTION_VALIDATION_REPORT.md` and
`CHANGELOG.md` record what earlier runs reported.

## Documentation

All of these paths exist at the tip:

- Guides: `docs/QUICKSTART.md`, `docs/ingestion-guide.md`, `docs/e2e-testing-guide.md`, `docs/API.md`,
  `docs/KPACK-INTEGRATION.md`, `docs/CONTRIBUTING.md`, `docs/VITEST_CUCUMBER_GUIDE.md`, `docs/architecture/README.md`.
- Design: `docs/KGEN-V1-FINAL.md`, `docs/KGEN-v1-Charter.md`, `docs/KGEN-ARCHITECTURE-BLUEPRINT.md`,
  `docs/adr/0001-architecture-decisions.md`, `docs/adr/001-use-git-first.md`, `docs/adr/003-deterministic-rendering.md`,
  `docs/adr/004-cas-design.md`.
- v2 direction (added 2025-12-03): `KGN_V2_OVERVIEW.md`, `KGN_V2_SPECIFICATION.md`, `KGN_V2_STRATEGY_2026.md`,
  `docs/v2/` (including the `docs/v2/dflss/` charter and DMEDI workflow).
- Releases and reports: `CHANGELOG.md` (1.1.0, 2025-12-03), `RELEASE-NOTES-V1.md`, `VALIDATION_REPORT.md`,
  `CLAUDE.md` (development canon for agent-driven work), `DETERMINISM/README.md`.
- Hands-on: `examples/workshop/README.md` and `examples/workshop/tutorials/`.

Most guides still use the `kgen` command name and the old `@kgen/*` package scope; substitute `kgn` and `kgn-*`
where the package manifests do.

## License

MIT, per `LICENSE` ("Copyright (c) 2024 DfLLSS Project"). The root `package.json` still points `repository.url` at
`https://github.com/dfllss/kgen.git`; the remote this README was written against is
`https://github.com/seanchatmangpt/kgn.git`.

## Repository status

| Item | Value |
|------|-------|
| As-of commit | `87efadee8f` (full `87efadee8fbf0d3702fbd0d1bf131c1b3fe323df`, verified with `git rev-parse --verify '87efadee8fbf0d3702fbd0d1bf131c1b3fe323df^{commit}'`) |
| Branch | `master` (default branch; the local checkout sits on `feature-test` and was not used) |
| Primary language | JavaScript: 193,216 lines in 613 `.js`/`.mjs`/`.ts` files, versus 109,878 lines in 300 `.md` files (commands below) |
| Active source lines | 193,216 (`.js`, `.mjs`, `.ts`; excludes `.claude/`, `.claude-flow/`, `.lh/`, `.kgen/`, `memory/`, `reports/`, `generated/`, `test-templates/`) |
| Files in tree | 1,571: `git -C /Users/sac/kgn ls-tree -r --name-only 87efadee8fbf0d3702fbd0d1bf131c1b3fe323df \| wc -l` |
| Last commit date | 2025-12-04T11:39:10-08:00: `git -C /Users/sac/kgn log -1 --format=%cI 87efadee8fbf0d3702fbd0d1bf131c1b3fe323df` (merge of PR #2, "claude/validate-project-...") |
| Status | archived |
| Status evidence | Last commit is 2025-12-04, more than 365 days before 2026-12-08; the last README change is 2025-12-03 (`git log -1 --format=%cI <sha> -- README.md`). |

Source-line command run against the tip (JS/MJS/TS; substitute `md` for the Markdown figure):

```bash
$ git -C /Users/sac/kgn ls-tree -r --name-only 87efadee8fbf0d3702fbd0d1bf131c1b3fe323df \
    | grep -E '\.(js|mjs|ts)$' \
    | grep -vE '^(\.claude|\.claude-flow|\.lh|\.kgen|memory|reports|generated|test-templates)/' \
    | while read f; do git -C /Users/sac/kgn show "87efadee8fbf0d3702fbd0d1bf131c1b3fe323df:$f"; done | wc -l
```
