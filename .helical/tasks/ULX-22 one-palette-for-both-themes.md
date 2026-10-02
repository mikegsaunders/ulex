---
id: ULX-22
title: One palette for both themes, from Spacedust
status: done
horizon: next
flow: clear
labels:
  - themes
  - a11y
created: '2026-10-02'
updated: '2026-10-02'
outcome: One palette in src/css/01-palette.css, every token light-dark(light, dark); themes are structure only and set the scheme they start in. AA and AAA both pass 240/240 across both themes and modes.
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

## Done, 2026-10-02

Decisions made along the way:

- **Mode is `color-scheme`.** Every colour token is `light-dark()`, resolved
  where it is used. A theme sets the scheme it starts in (`quiet` dark,
  `plain` light) only where `data-ulex-mode` is absent; the attribute sets it
  otherwise. Because `color-scheme` inherits, a container can now carry a mode
  of its own inside a page in the other, which the per-mode blocks could not
  do. The alternative, selectors per mode, cannot know a theme's default
  without the theme writing colour again.
- **The palette is core**, the colour half of the contract beside
  `01-contract.css`, so `ulex.css` alone is coloured and there is no third
  file to load.
- **Soft fill is one value, 5%,** in both modes; light had room for 6%, but a
  percentage cannot be `light-dark()` and 5% passes in both.
- **AAA**: each value keeps its hue and moves in lightness only. Light's dim
  and subtle converge (`#30474e`, `#3e545a`), as SPEC §6.2 predicts; dark
  keeps them apart by hue.
- **Neutral bar segments** now take `--ulex-edge-strong`, not the ink. The
  ink read as the loudest segment in light; the strong edge already carries
  the 3:1 a graphic needs.
- `tools/themes.mjs` resolves palette plus theme overrides; the contrast
  checker and the browser cascade test both read it. The cascade test
  resolves each `light-dark()` through a probe element, and a new test checks
  the theme default, the attribute override and a nested container.

## Warmer light, 2026-10-02

Mike asked for a light mode less light and warmer. The surfaces moved from the
scheme's greenish white (OKLCH hue ~103, L 0.95-0.99) to a deeper, warmer
cream (hue 85, L 0.925 / 0.945 / 0.962): `#f2e5ca`, `#f7ecd5`, `#fbf2df`.
Most light values still passed against them; success, edge-control and the
AAA tones moved a step darker, each keeping its hue. Both levels still verify
240/240.

## Warmer again, 2026-10-02

Mike asked for warmer still. Surfaces moved to hue 78 with more chroma
(OKLCH L 0.915 / 0.937 / 0.956, C 0.048 / 0.041 / 0.033): `#f5e0c0`,
`#fae7cc`, `#fdeed8`. Hue 72 was tried and read as peach rather than cream.
Danger, success, edge-control and the AAA tones each moved a step darker,
holding their hue.
