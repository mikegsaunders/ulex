---
id: ULX-15
title: Switch theme and mode from the pages
status: todo
horizon: next
flow: clear
labels:
  - docs
  - themes
created: '2026-09-06'
updated: '2026-09-06'
---

Four of the library's own switches have no visible demo: the `plain` theme, the
`light` mode added in ULX-12, `compact` density, and the `aaa` level. Every
example page is hard-coded to `quiet` / dark / comfortable / AA, so the only
way to see the other half of the library is to edit the markup.

The docs site is the natural home — it is generated, so a control in the shell
costs one change in `tools/gen-docs.mjs` and appears on all 38 pages. All four
are root attributes the manifest already declares, so the control can be
generated from `rootAttributes` rather than hand-listed, and cannot drift.

Whether the choice persists across pages is the real decision. `localStorage`
would match what the tabs script already does for its synced groups.
