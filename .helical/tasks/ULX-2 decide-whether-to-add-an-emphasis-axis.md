---
id: ULX-2
title: Decide whether to add an emphasis axis
status: done
horizon: now
flow: clear
priority: high
labels:
  - components
created: '2026-09-05'
updated: '2026-09-06'
outcome: A sixth axis, data-ulex-emphasis="strong|normal|quiet". Mike's call. Declared on cell, stat and prose only — the three places a need was demonstrated.
---

Building the table against helical exposed a gap: helical needs `.num.dim`, `.num.nil` and `.figure.dim`, and ulex has no way to say quieter.

`tone` is the wrong home. It selects *meaning* — danger, success — whereas dim selects *loudness*, and conflating them muddies the one property the axes exist to have.

Two options:

- a sixth axis, `data-ulex-emphasis="strong|normal|quiet"`, orthogonal and reusable well beyond tables
- a `quiet` value on `tone`, which is free because `--ulex-text-subtle` is already contrast-verified, but makes the tone enum mean two things

Deliberately not decided by an agent: this changes the grammar.

## Decided: the sixth axis

Mike chose the axis over a `quiet` value on `tone`. The cheaper option would
have made the tone enum mean two things, and each axis meaning exactly one
thing is the property the grammar exists to have.

It sets `--_emph` and `--_emph-weight` rather than `--_ink`, so a component
opts in by reading `var(--_emph, <its own default>)` and the attribute is inert
anywhere else — the same contract `tone` has. The `normal` level sets the
guaranteed-invalid value, which is what lets the default mean "whatever this
component already does" without `02-axes.css` knowing what that is.

Where a component reads both axes, emphasis wins for text colour: you cannot be
loud-red and quiet at once, and quiet is the more specific request. Verified in
a browser — `danger` alone renders `#e88b81`, `danger` + `quiet` renders
`#8e949d`.

Every level resolves to one of the three already-verified text tokens. Nothing
mixes or fades a colour, because a mixed colour is not a measured one and
`tools/contrast.mjs` can only hold the library to pairs it can name. At AAA the
dim and subtle tokens converge, so `quiet` separates on weight alone — the
contract working, not failing.

Declared on `cell`, `stat` and `prose`. Not declared anywhere it is not
consumed, so the axis matrix grew only where it means something: stat 18 → 54
combinations, and the page total 765 → 801.

This unblocks the dim and nil figures in ULX-9.
