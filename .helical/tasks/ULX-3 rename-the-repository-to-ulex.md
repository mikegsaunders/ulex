---
id: ULX-3
title: Rename the repository to ulex
status: done
horizon: now
flow: clear
priority: high
outcome: Mike renamed it in GitHub settings; the session's remote was repointed at the new URL and verified.
labels:
  - infra
created: '2026-09-05'
updated: '2026-09-05'
---

The repo is still called cascade. GitHub redirects the old URL indefinitely and the existing remote keeps working, so this is cosmetic but worth doing before anyone else clones it.

Settings > General > Repository name > `ulex`.

Done. The remote in this session was repointed from the old URL to
`https://github.com/mikegsaunders/ulex` and verified with `git ls-remote`.
GitHub redirects the old path indefinitely, so any existing clone keeps
working without changes; `git remote set-url origin` tidies it up.

The working branch is still named `claude/cascade-ui-library-n215wx`, after
the old repo. Left alone deliberately — renaming a branch mid-flight breaks
every existing checkout of it for no gain.
