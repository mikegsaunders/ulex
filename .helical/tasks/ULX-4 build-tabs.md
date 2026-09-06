---
id: ULX-4
title: Build tabs
status: done
horizon: now
flow: clear
priority: high
labels:
  - components
  - a11y
created: '2026-09-05'
updated: '2026-09-06'
outcome: Built, with the synced variant. State is aria-selected on the tab and [hidden] on the panel; six browser tests cover roving tabindex, arrow keys, sync across groups and the no-script case.
---

Declared in the manifest, unstyled. Needs `role="tablist"`/`tab`/`tabpanel`, `aria-selected`, and a roving tabindex so the group is one tab stop (2.1.1).

Then the variant zensical is actually liked for: content tabs that sync across a page, so choosing one language in a code block switches every block. That part needs JS and a persistence decision.
