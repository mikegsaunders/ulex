---
id: ULX-28
title: Lint pressed button groups
status: todo
horizon: future
flow: clear
labels:
  - tooling
  - a11y
created: '2026-10-02'
updated: '2026-10-02'
---

Left over from ULX-23. A button group used as a set of toggles needs
`aria-pressed` on every member, `"false"` included: a member without it is
announced as a plain button, so a screen reader user cannot tell it belongs
to the set or that it is off. The linter could warn when some members of a
`[data-ulex-group="button"]` carry `aria-pressed` and others do not.

Not needed yet; worth doing when a real page gets it wrong.
