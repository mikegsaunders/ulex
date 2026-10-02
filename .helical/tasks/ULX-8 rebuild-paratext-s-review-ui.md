---
id: ULX-8
title: Rebuild paratext's review UI
status: todo
horizon: next
flow: clear
priority: high
labels:
  - components
created: '2026-09-05'
updated: '2026-10-02'
---

The real acceptance test, not a component gallery. paratext's review UI carries roughly sixty lines of workaround CSS whose comments are a defect list for oat.

Targets: near-zero custom CSS, and specifically zero JavaScript measuring layout — the `--nav-h` it computes at runtime is what `--ulex-nav-h` exists to replace.

**Blocked on the source, and deliberately left open.** Mike's call, on
2026-09-06, was to skip it this pass rather than guess at it.

What was looked for and not found:

- `~/para-demo` holds only *output* &mdash; `demo.jsonl`, an annotations
  SQLite database and three `review/demo-r*/` directories of JSON. No markup,
  no stylesheet.
- No `paratext` repository under `mikegsaunders` on GitHub; the 23 repos
  listed do not include it.
- Nothing in the home directory greps for `nav-h`, the runtime-measured custom
  property this task exists to replace.

What it needs is small: the review UI's HTML and its stylesheet, or a path to
the repository. Nothing else about the task has changed.

Two things it should now be measured against, since both landed after it was
written:

- `examples/board.html` closed ULX-9 in **seven declarations** of page CSS
  against helical's 629-line stylesheet, and `test/lint.test.mjs` holds that
  budget. This one should be held the same way.
- `--ulex-nav-h` is published by the shell and now carries a third column
  (ULX-13) without changing, so the sticky-offset story the task is really
  about has more evidence behind it than it did.

## Unblocked, 2026-10-02

The source is `nls-lst/paratext` on GitHub, not under Mike's account: the
review UI is `src/paratext/review/static/` (`index.html`, `app.js`, on oat).
Mike's direction: build it in ulex without touching the paratext repo yet.
A first review screen was mocked during ULX-22; the results view, the eval
editor and the export dialog are the parts not yet tried.
