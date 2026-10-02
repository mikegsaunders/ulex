---
id: ULX-24
title: Decide on shadows
status: done
horizon: now
flow: clear
labels:
  - themes
created: '2026-10-02'
updated: '2026-10-02'
outcome: relaxed keeps shadows, redone with light-dark() so they show in dark; compact has none. --ulex-shadow-* default to none in the contract.
---

With colour shared (ULX-22), elevation was one of the few things still
separating `relaxed` from `compact`, so it was worth asking whether it earned
its place.

Compared in both modes, shadows off / as they were / a proposed set:

- **As they were**, relaxed's shadows were barely visible in light and
  invisible in dark: 5–10% black does nothing on `#0a1e24`.
- **The proposed set** used `light-dark()` shadows, tinted with the palette's
  ink in light (8–22%) and much heavier black in dark (55–85%). It worked: the
  dialog lifted visibly in both modes.
- **Off** loses nothing structural. Every component that had a shadow (nav,
  card, dialog, menu, toast, tooltip) already draws a border, so every layer
  keeps its edge.

Mike first chose to remove shadows from all themes, then reversed it the same
day after opening the Actions menu in the comparison: on a floating menu the
proposed shadow is what separates it from the content beneath. So `relaxed`
takes the proposed set and `compact` stays flat, with the contract defaulting
to none.

The values `relaxed` now sets:

```css
--ulex-shadow-sm: 0 1px 3px light-dark(rgb(10 30 36 / 0.08), rgb(0 0 0 / 0.55));
--ulex-shadow-md: 0 2px 8px light-dark(rgb(10 30 36 / 0.12), rgb(0 0 0 / 0.6));
--ulex-shadow-lg: 0 16px 40px -6px light-dark(rgb(10 30 36 / 0.22), rgb(0 0 0 / 0.85)),
                  0 2px 8px light-dark(rgb(10 30 36 / 0.10), rgb(0 0 0 / 0.6));
```
