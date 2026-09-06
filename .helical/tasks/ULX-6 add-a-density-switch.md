---
id: ULX-6
title: Add a density switch
status: done
horizon: next
flow: clear
labels:
  - components
  - themes
created: '2026-09-05'
updated: '2026-09-06'
outcome: One compact switch rather than a scalar. It tightens spacing and row height and deliberately leaves --ulex-target-min alone, so density stops at the 24px floor.
---

`data-ulex-density` is declared and unstyled. It may shrink padding and row height, but the computed interactive target must never go below 24x24 (2.5.8) — density stops at the WCAG floor.

Open question from the spec: one `compact` switch, or a scalar? The scalar is elegant and much harder to hold at the target floor.
