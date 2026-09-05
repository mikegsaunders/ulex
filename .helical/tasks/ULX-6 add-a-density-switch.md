---
id: ULX-6
title: Add a density switch
status: todo
horizon: next
flow: clear
labels:
  - components
  - themes
created: '2026-09-05'
updated: '2026-09-05'
---

`data-ulex-density` is declared and unstyled. It may shrink padding and row height, but the computed interactive target must never go below 24x24 (2.5.8) — density stops at the WCAG floor.

Open question from the spec: one `compact` switch, or a scalar? The scalar is elegant and much harder to hold at the target floor.
