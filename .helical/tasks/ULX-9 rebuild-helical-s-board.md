---
id: ULX-9
title: Rebuild helical's board in the quiet theme
status: done
horizon: next
flow: clear
labels:
  - components
  - themes
created: '2026-09-05'
updated: '2026-09-06'
outcome: examples/board.html rebuilds the stats and board pages in seven declarations of page CSS, against helical's 629-line stylesheet. A test holds the budget at ten and fails on any colour, font or border.
---

The other acceptance test. The dense primitives should all come from the library rather than the app: numeric mono cells, stacked bars, meters, stat figures, tone-driven tags.

Blocked in part on ULX-2 — the board's dim and nil figures have no vocabulary yet.

Done, in `examples/board.html`. Built against the real thing: helical was
cloned and its `web/helical.css` and `src/server/views.ts` read, so this is a
rebuild rather than an impression of one.

**The result is seven declarations of page CSS against helical's 629-line
stylesheet.** All seven are page-level layout — one grid for the lanes, its
narrow-screen collapse, and one lane height. Not one is a component, a colour,
a font or a border.

Every dense primitive came from the library, which is what the task asked:

| helical | ulex |
| --- | --- |
| `.num` | `data-ulex-cell="numeric"` |
| `.num.dim`, `.num.nil`, `.figure.dim` | `data-ulex-emphasis="quiet"` |
| `.num.warn`, `.num.bad` | `data-ulex-tone="warning"`, `"danger"` |
| `.bar` + `span[data-k]` | `data-ulex-bar` + `data-ulex-bar-segment` |
| `.meter` + inner width span | `<meter>` |
| `.figure` | `data-ulex-stat` |
| `.tag[data-flow]`, `.tag[data-horizon]` | `data-ulex-tag` + `data-ulex-tone` |
| `.cols`, `.lane` | one grid, and `data-ulex-card` |

ULX-2 is what made the `dim` and `nil` figures expressible, and this page is
where that shows: the em-dash placeholders and the done column are
`data-ulex-emphasis="quiet"`, which is exactly what `.num.nil` and `.num.dim`
were doing by hand.

Verified in a browser at 1200px and at 320px: no horizontal overflow at either
(1.4.10), the lanes collapse to one column, and the quiet cells and quiet stat
resolve to `#8e949d` while a warning cell stays on its tone.

`test/lint.test.mjs` now holds the budget. It fails if the page's custom CSS
passes ten declarations, and fails outright on a colour, font or border —
because any of those appearing in the page means the gap is in the library, and
absorbing it into the example quietly is how an acceptance test stops being
one.
