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
updated: '2026-09-05'
---

The real acceptance test, not a component gallery. paratext's review UI carries roughly sixty lines of workaround CSS whose comments are a defect list for oat.

Targets: near-zero custom CSS, and specifically zero JavaScript measuring layout — the `--nav-h` it computes at runtime is what `--ulex-nav-h` exists to replace.
