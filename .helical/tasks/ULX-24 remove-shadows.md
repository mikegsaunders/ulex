---
id: ULX-24
title: Remove shadows
status: done
horizon: now
flow: clear
labels:
  - themes
created: '2026-10-02'
updated: '2026-10-02'
outcome: No theme sets a shadow. --ulex-shadow-* default to none in the contract and stay there, so a project can add depth without patching a component.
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

Mike's call, 2026-10-02: remove shadows from all themes. The themes now differ
in density, radius and type.

The proposed values, in case depth comes back:

```css
--ulex-shadow-sm: 0 1px 3px light-dark(rgb(10 30 36 / 0.08), rgb(0 0 0 / 0.55));
--ulex-shadow-md: 0 2px 8px light-dark(rgb(10 30 36 / 0.12), rgb(0 0 0 / 0.6));
--ulex-shadow-lg: 0 16px 40px -6px light-dark(rgb(10 30 36 / 0.22), rgb(0 0 0 / 0.85)),
                  0 2px 8px light-dark(rgb(10 30 36 / 0.10), rgb(0 0 0 / 0.6));
```
