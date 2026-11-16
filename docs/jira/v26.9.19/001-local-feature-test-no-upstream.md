# kgn: push or delete local-only branch `feature-test`

- Standing: OPEN
- Created: 2026-09-19 (v26.9.19 gh survey wave)
- Source: local branch `feature-test` has 106 commit(s) not on `origin/master`, no upstream
- Evidence: `git rev-list --count origin/master..feature-test` = 106

## Work to complete
- Push (`git push -u origin feature-test`) if the work matters; otherwise delete the branch after confirming the commits are obsolete.

## Acceptance
- Branch pushed and visible on GitHub, or deleted locally with commits confirmed recoverable-or-unwanted.

## History
- 2026-09-19 | OPEN | survey found local-only branch | feature-test (106 commits) | decision pending
