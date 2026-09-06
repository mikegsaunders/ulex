---
id: ULX-5
title: Build tooltip
status: done
horizon: next
flow: clear
labels:
  - components
  - a11y
created: '2026-09-05'
updated: '2026-09-06'
outcome: Built as script, because 1.4.13 asks for three behaviours CSS cannot provide. Opt-in only, never derived from [title], and clamped inside the viewport.
---

Declared, unstyled, and opt-in only. Must satisfy 1.4.13: dismissible with Escape without moving focus, hoverable, and persistent.

The library must never derive a tooltip from `[title]`. oat does, and it is both a 1.4.10 reflow bug and a 1.4.13 failure — paratext carries a nine-line comment about the permanent horizontal scrollbar it caused.
