---
id: ULX-1
title: Read the design reference pages
status: done
horizon: now
flow: clear
priority: high
labels:
  - docs
  - themes
created: '2026-09-05'
updated: '2026-09-06'
outcome: Unblocked by moving to Mike's dev machine, where the routes are open. Fonts, type scale and palette captured from a rendered page into reference/zensical.md. The code-tab question is answered by absence: zensical.org has no docs section that uses them.
---

zensical's design is the outstanding inspiration and none of it has been seen. Every route is closed from the session container: zensical.org, machinelibrary.pages.dev, oat.ink and the squidfunk announcement are all refused by the egress proxy, and the zensical repo ships only the Rust generator with no theme CSS.

What is actually needed is small: the `font-family` declaration, the type scale, the palette, and how the code-embedding tabs behave. A screenshot and the built stylesheet would settle all four.

Until then anything written about zensical would be recalled rather than verified, which is why nothing has been.

Done, and the blocker was environmental rather than real: the routes are open
from Mike's dev machine, so nothing needed pasting.

Captured into `reference/zensical.md` (gitignored — it is a record of someone
else's design, not ours to commit). The values are *computed*, not read off the
minified CSS: the page was loaded in Chrome via `test/cdp.mjs` and every custom
property any rule declares was resolved against `body`, once per colour scheme.

The first pass was wrong and was redone. zensical.org's homepage forces the
dark scheme and sets its own root size, so "light" came back as slate. The
capture is from `/about/` with the scheme set explicitly.

What the four questions wanted:

- **font-family** — Inter 300/400/500/700 for text, JetBrains Mono 400/700 for
  code, both from Google Fonts. Fallbacks verified in the built stylesheet.
- **type scale** — root `125%`, stepping to `137.5%` and `150%` at wider
  breakpoints, with body copy at `0.75rem` *of that root*. Headings 1.875 /
  1.5 / 1.25 / 1 / 0.8em, all 700, line-height tightening 1.8 → 1.3 as size
  grows.
- **palette** — 38 variables, light and dark. Accent `#ff9100` in both; the
  Material default primary `#4051b5` is essentially unused. Every dark neutral
  is `hsl(225deg …)`, a blue-cast grey — the same call `quiet` already makes,
  which is quietly reassuring.
- **code tabs** — nothing to capture. The sitemap is eighteen pages of
  marketing and policy with no documentation section, so no page on the site
  uses the feature. It is Material for MkDocs' content tabs, and the synced
  variant shipped in ULX-4 already matches the behaviour: keyed by label,
  shared page-wide, persisted. Answered by absence rather than left open.

One thing worth taking, and it is not in any task yet: the **negative
tracking**, `-0.025em` on the two display sizes and `-0.01em` elsewhere,
tightening as type grows. ulex has no tracking token at all. That belongs with
ULX-13, where the type work actually happens.
