# code-alignment — kgn v26.11.17

Standing: PASS

## Identity
- Path: `/Users/sac/kgn`
- Branch at generation: feature-test
- HEAD: ac574e0e0fd1e0871610a0f87883c346462fa983
- Tracked files: 1555
- Tracked docs markdown: 201

## Build manifests (tracked at the commit above)
- `package.json`
- `Justfile`
- `.tool-versions`
- `CLAUDE.md`
- `README.md`

## Top-level layout (tracked file counts)
- `.`: 57
- `.claude`: 153
- `.claude-flow`: 4
- `.github`: 16
- `.kgen`: 1
- `.lh`: 51
- `DETERMINISM`: 2
- `benchmarks`: 2
- `docs`: 225
- `examples`: 34
- `features`: 61
- `generated`: 20
- `memory`: 3
- `ontologies`: 7
- `packages`: 674
- `packs`: 5
- `reports`: 4
- `scripts`: 9
- `src`: 1
- `templates`: 6
- `test-templates`: 3
- `tests`: 212
- `tools`: 5

## Prior doc waves
- `docs/jira/v26.9.19`
- `docs/jira/v26.11.16`

## Falsifiers
- Any tracked path above absent at HEAD, or a count differing from `git ls-files`.
- HEAD sha not equal to or an ancestor of the live HEAD.

## Acceptance
```bash
python3 ~/zcode-cli/scripts/docs_v261117.py validate /Users/sac/kgn
```
Expected: exit 0 and `PASS`.

## See Also
- `~/zcode-cli/scripts/docs_v261117.py`
