---
id: ULX-2
title: Decide whether to add an emphasis axis
status: todo
horizon: now
flow: undecided
priority: high
blocker: Needs Mike's call — it changes the axis vocabulary.
labels:
  - components
created: '2026-09-05'
updated: '2026-09-05'
---

Building the table against helical exposed a gap: helical needs `.num.dim`, `.num.nil` and `.figure.dim`, and ulex has no way to say quieter.

`tone` is the wrong home. It selects *meaning* — danger, success — whereas dim selects *loudness*, and conflating them muddies the one property the axes exist to have.

Two options:

- a sixth axis, `data-ulex-emphasis="strong|normal|quiet"`, orthogonal and reusable well beyond tables
- a `quiet` value on `tone`, which is free because `--ulex-text-subtle` is already contrast-verified, but makes the tone enum mean two things

Deliberately not decided by an agent: this changes the grammar.
