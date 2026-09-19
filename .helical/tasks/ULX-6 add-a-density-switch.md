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
updated: '2026-09-19'
outcome: One compact switch rather than a scalar. It tightens spacing and row height and deliberately leaves --ulex-target-min alone, so density stops at the 24px floor.
---

`data-ulex-density` is declared and unstyled. It may shrink padding and row height, but the computed interactive target must never go below 24x24 (2.5.8) — density stops at the WCAG floor.

Open question from the spec: one `compact` switch, or a scalar? The scalar is elegant and much harder to hold at the target floor.

## Removed, 2026-09-19

The switch was taken out again. `quiet` is already dense by its own type
scale, so compact-quiet barely differed from quiet, and the only real use — a
denser table — was already said by `size="sm"`. The one example that used it
set both on the same table: two ways to say one thing. Regional density is
`size` on table, stack and row.
