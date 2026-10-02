---
id: ULX-22
title: One palette for both themes, from Spacedust
status: todo
horizon: next
flow: clear
labels:
  - themes
  - a11y
created: '2026-10-02'
updated: '2026-10-02'
---

The two themes should share their colours and differ only in structure.
Today `plain` has neutral greys and `quiet` blue-cast ones, and neither is a
palette anyone chose. The source is the WezTerm Spacedust scheme as
lentil.party already maps it onto ulex tokens.

Mocked on 2026-10-02 (a helical board and a paratext review screen, both
themes, both modes) and Mike liked the result. The values from that mock,
which pass `tools/contrast.mjs` at AA, 120/120 pairs:

| Token | Dark | Light |
|---|---|---|
| `--ulex-bg` | `#0a1e24` | `#f3f1dc` |
| `--ulex-surface` | `#0e2a33` | `#f8f7e8` |
| `--ulex-surface-hi` | `#133540` | `#fefff1` |
| `--ulex-text` | `#ecf0c1` | `#0a1e24` |
| `--ulex-text-dim` | `#c3caa5` | `#30474e` |
| `--ulex-text-subtle` | `#83a7b4` | `#4f666c` |
| `--ulex-accent`, `--ulex-ring`, `--ulex-tone-accent` | `#06afc7` | `#00697a` |
| `--ulex-edge-subtle` | `#1b4250` | `#dcdac0` |
| `--ulex-edge-control` | `#708284` | `#7b8a86` |
| `--ulex-edge-strong` | `#83a7b4` | `#5c6e6e` |
| `--ulex-tone-danger` | `#ff8a3a` | `#a83e08` |
| `--ulex-tone-success` | `#66b6a0` | `#2c6e5d` |
| `--ulex-tone-warning` | `#e3cd7b` | `#7a5a12` |
| `--ulex-tone-info` | `#74aad6` | `#0f548b` |
| `--ulex-tone-neutral` | `#ecf0c1` | `#0a1e24` |
| `--ulex-on-tone` | `#0a1e24` | `#fefff1` |
| `--ulex-fill-soft-mix` | 5% | 6% |

How they were reached:

- Dark is the blog's mapping, with the full foreground for body text (an app
  screen, not a reading column), and success and info lifted a step from
  Spacedust's `#5cab96` and `#67a0ce` so the soft fill holds 4.5:1.
- Light is designed, not inverted: the scheme's bright white is the page and
  its background is the ink. Tones are its hues darkened onto the threshold;
  info is its ANSI blue unchanged.
- Solid neutral stays the theme's choice, because it is structure: `plain`
  inverts (fill `#ecf0c1` on `#0a1e24` dark, `#0a1e24` on `#fefff1` light),
  `quiet` raises a surface (`#133540` dark, `#e6e4cb` light).

To do:

- Move colour out of the theme files into one shared token set per mode, so
  the contrast audit covers one palette rather than two. The theme files keep
  type, spacing, radius, elevation and the meta face.
- Solve the AAA profile for both modes; the mock did AA only.
- Neutral bar segments in light mode take the ink colour and read as a heavy
  dark band beside the tones. Decide whether a segment wants its own neutral.
- Update SPEC §6, the gallery and the browser tests that assert per-theme
  values.

Naming the themes once colour is shared is ULX-16.
