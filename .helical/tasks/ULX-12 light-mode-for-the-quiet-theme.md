---
id: ULX-12
title: Light mode for the quiet theme
status: done
horizon: next
flow: clear
labels:
  - themes
  - a11y
created: '2026-09-05'
updated: '2026-09-06'
outcome: Designed against the contract, not inverted. 240/240 pairs pass at AA and at AAA, tightest margin 4.82:1 against a 4.5 floor.
---

helical is dark-only and its palette is tuned for dark. A light quiet theme is real design work, not a mechanical inversion.

Whatever it becomes, `tools/contrast.mjs` will hold it to the same 180 pairs at AA and AAA.

Done. A `light` mode for `quiet`, in `themes/quiet.css`.

Designed against the contract rather than derived from the dark values, which
is what the task asked for: three text levels, edges split by duty, tones that
clear 4.5:1 on every surface. Inverting the dark palette would have given muddy
tones and hairlines that disappear.

What carries over is the character, not the numbers:

- neutrals stay **blue-cast** rather than pure grey &mdash; the same call
  zensical makes, which ULX-1 confirmed independently
- elevation stays a **step in lightness**, never a shadow, since `quiet` has no
  shadow tokens
- **"raised" still means closer to white**, the same direction dark moves, so
  no component's surface logic changes between modes

The hierarchy holds its shape. Dark is 12.6 / 7.0 / 4.5 across the three text
levels; light lands at 14.6 / 7.6 / 4.8 on the same three tokens.

`tools/contrast.mjs` now checks **240 pairs** rather than 180 &mdash; a fourth
mode is another sixty &mdash; and all 240 pass at AA and at AAA. The tightest
margins are `--ulex-text-subtle` at 4.82:1 against a 4.5 floor and
`--ulex-edge-control` at 3.29:1 against a 3 floor, so neither is sitting on the
threshold.

The manifest now records `quiet` as having both modes, and its `openQuestion`
is gone.

One thing this does *not* do, and it is worth a task of its own: no example
page offers a way to switch mode. `data-ulex-mode="light"` on the root is how
it is set, and that is how it was verified here, but a reader opening
`examples/board.html` sees only dark. The same is true of the `plain` theme and
of compact density. That belongs with the docs site rather than with a theme.
