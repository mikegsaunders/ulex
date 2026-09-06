---
id: ULX-10
title: Generate the docs site from the manifest
status: done
horizon: next
flow: clear
labels:
  - docs
  - tooling
created: '2026-09-05'
updated: '2026-09-06'
outcome: tools/gen-docs.mjs writes 38 pages from the manifest — overview, axes, accessibility, tokens and one per component. They are ulex markup, so make check lints the documentation alongside the examples.
---

AGENTS.md is generated. The human-facing docs are not, and hand-written component pages are exactly where drift starts.

Every page — components, axes, legal values, the accessibility rules — can come from `spec/vocabulary.json` and the same example templates that build the axis matrix.

Done. `tools/gen-docs.mjs` writes `docs/`: an overview, an axes page, an
accessibility page grouped by success criterion, a token page, and one page per
component &mdash; 38 in all, and every one of them from
`spec/vocabulary.json`.

The pages are themselves ulex markup, which is the part that matters. `make
lint` now runs over `examples docs`, so the documentation is held to the same
vocabulary it documents and cannot describe a component while misusing it. That
caught a real bug on the first run: the generator was emitting
`data-ulex-emphasis` on bare `<span>` and `<td>` elements, which are not
components and so cannot carry an axis. Fixed at the source by moving the quiet
placeholder onto `data-ulex-cell="meta"`, which is a component.

Prose that cannot be derived lives in the manifest's `_note` fields, beside the
thing it describes, so there is still exactly one file to edit. A `description`
was added to the manifest for the same reason &mdash; the index needed one
sentence about what the library is, and inventing it in the generator would
have been a second place for it to live.

Two tests guard it: every component has a page, and the page count is exactly
components plus four. CI's stale-generated-file check does the rest &mdash; a
hand-edited docs page fails the run.

Checked in a browser at 1200px and at 320px, including the accessibility page
with 21 tables on it: no horizontal overflow, and the sidebar marks the current
page on every one.
