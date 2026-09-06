---
id: ULX-7
title: Run make check in CI
status: done
horizon: next
flow: clear
priority: high
labels:
  - infra
created: '2026-09-05'
updated: '2026-09-06'
outcome: A GitHub Actions workflow on Node 22 with no install step, because the library has no dependencies and the runner already ships Chrome. It also fails on a stale generated file and on a missing browser.
---

Everything the project claims is already checked by `make check` — manifest and CSS agreement, contrast at AA and AAA, both example pages linted, the tests — but nothing runs it on push.

A GitHub Actions workflow on Node with no other dependencies is enough.

Done. `.github/workflows/check.yml`, on every branch push, every pull request,
and on demand.

There is no install step, and that is the point: ulex has no dependencies after
the CDP driver replaced playwright-core, and the browser tests use the Chrome
the `ubuntu-latest` image already ships. No `npm install`, no browser download.
If this file ever grows one, that is the signal that something regressed.

Two guards beyond `make check` itself:

- **A missing browser fails the run.** The browser tests skip when they cannot
  find Chrome, which is right on a contributor's laptop and wrong in CI: a
  green run that quietly tested six fewer things is worse than a red one.
- **A stale generated file fails the run.** `make check` regenerates
  `examples/matrix.html` and `AGENTS.md` first, so a dirty tree afterwards
  means someone hand-edited a derived file. That is precisely the drift the
  manifest exists to prevent, and it should not be possible to merge it.

Rehearsed locally end to end: check green at 20 tests, generated files clean,
`make size` reporting 13,956 bytes of gzipped CSS and 2,790 of JS.
