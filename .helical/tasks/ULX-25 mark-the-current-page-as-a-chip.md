---
id: ULX-25
title: Mark the current page as a chip
status: done
horizon: now
flow: clear
labels:
  - components
  - a11y
created: '2026-10-02'
updated: '2026-10-02'
outcome: The nav, sidebar and docs nav tree mark the current page with a filled chip (--ulex-current-fill) and semibold, replacing the accent underline and side rule. Text on the chip is verified by the contrast checker.
---

Mike disliked the accent underline under the current nav item. Five options
were compared in the demo pages, in both themes and modes: chip, inverted,
text only, accent text, and a dot marker.

The choice came down to chip or inverted. Chip, because:

- **It keeps two meanings apart.** Inverted is now what a pressed button
  looks like (ULX-23): "this is what you chose". The current page is "this is
  where you are", which is always on screen and should not read as a control
  just switched on.
- **It is the right loudness for wayfinding.** Inverted was the loudest thing
  in the header, and a bright block in compact dark; in a sidebar list it
  would be heavier still.
- Inverted's one advantage was a 3:1 fill change. The chip's step from the bar
  is smaller, so semibold carries the non-colour channel (1.4.1).

The demo's chip borrowed `--ulex-edge-subtle`, a token with no contrast duty,
so the chip gets its own token, `--ulex-current-fill`, declared in the
manifest. `tools/contrast.mjs` now checks `--ulex-text` on it in every theme
and mode, and a browser test checks the nav uses it with no rule beneath.

The contents list (`data-ulex-toc`) keeps its accent rule: it marks the
section being read, set by scroll-spy, not the page you are on.
