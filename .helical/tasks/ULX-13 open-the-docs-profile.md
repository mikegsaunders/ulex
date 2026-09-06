---
id: ULX-13
title: Open the docs profile
status: done
horizon: now
flow: clear
labels:
  - components
  - docs
created: '2026-09-05'
updated: '2026-09-06'
outcome: Six components and a third shell column, in both themes and both modes. A profile, not a third theme — nothing here introduces a colour of its own.
---

Taking a documentation system as inspiration implies components ulex has almost none of: admonitions (a titled, collapsible callout, richer than `alert`), code blocks with copy, line numbers and highlighting, a table of contents with scroll-spy, a navigation tree with an active trail, prev/next pager, keyboard keys.

Structurally it also implies a three-column shell — top nav, left nav tree, right table of contents — where ours has one sidebar. That is a real extension to the shell primitive, and the highest-leverage thing to take whatever the palette turns out to be.

These belong in both existing themes; a docs profile, not a third theme.

Done. Six components &mdash; `admonition`, `code`, `kbd`, `toc`, `navTree`,
`pager` &mdash; plus the shell extension, and `examples/docs-profile.html`
exercising all of them.

**A profile, not a third theme.** Nothing added here introduces a colour, a
font or a shadow of its own: every one of these components reads the same
tokens every other component reads, so all six work in `plain` and `quiet` and
in both modes without a line of theme-specific CSS. That was the test of
whether "profile" was the right word, and it held.

**The shell stayed one primitive.** The three-column documentation layout is a
third column on `[data-ulex-shell]`, not a second component, so `--ulex-nav-h`
and the sticky rules that make 2.4.11 work go on holding for all three. The
columns collapse in order as the viewport narrows &mdash; contents first, then
the tree &mdash; and `--ulex-toc-w` joins `--ulex-sidebar-w` as a published
structural token.

Where the design took a position:

- **An admonition is not an alert.** The difference is temporal, not visual: an
  alert announces something that just happened and is a live region; an
  admonition was always on the page, and announcing it would interrupt the
  reader with prose they were going to reach anyway. So it carries no role and
  no `aria-live`, and the linter never offers it the live-region rule.
- **Line numbers are a CSS counter, never markup.** A number in the DOM is a
  number in the clipboard, which is the most common defect in a documentation
  code block. There is a test for it.
- **The copy button is created by the script, not authored.** A copy button in
  the HTML that cannot copy is a control that lies.
- **`kbd` has no attribute.** The element already means this.

Two bugs the browser caught that inspection would not have:

- `IntersectionObserver`'s `rootMargin` rejects `rem`. It takes pixels or
  percent only, so the nav offset is written in pixels.
- The band-intersection approach to scroll-spy leaves *nothing* current
  wherever no heading is inside the band &mdash; near the foot of a short page
  especially, where the last section can never reach the top because there is
  no scroll left to give it. The spy is now geometric: the last heading past
  the top of the reading area, with the first entry above the first heading and
  the last entry at the bottom of the page. IntersectionObserver still wakes it
  up, because it is far cheaper than a scroll listener.

One linter change fell out of it. `nav-current` is a heuristic that warns when
a `<nav>` has links but marks none current; a pager has no current item to mark
and a toc's is set at runtime, so both warned wrongly. It now applies only to
plain `<nav>` elements &mdash; a nav that is a declared component states its
own contract in the manifest, and the manifest decides.

Checked at 1400px, 900px and 600px: three columns, three columns, one column;
no horizontal overflow at any width and no page errors. 31 tests, twelve of
them in a browser.
