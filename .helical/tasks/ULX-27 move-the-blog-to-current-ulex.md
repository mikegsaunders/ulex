---
id: ULX-27
title: Move lentil.party to the current ulex
status: todo
horizon: future
flow: clear
labels:
  - adoption
created: '2026-10-02'
updated: '2026-10-02'
---

lentil.party runs its own copy of ulex (`public/ulex`) from before ULX-16 and
ULX-22: it loads `quiet.css` and maps Spacedust onto the tokens itself in
`site.css`. Mike chose to keep it separate for now.

When it moves:

- `data-ulex-theme="quiet"` becomes `compact`; the linter reports the old name.
- Most of the `data-blog-palette="spacedust"` block can go, since the palette
  is now ulex's own. What stays is the blog's reading-column choices, such as
  body text at the foreground's 82% inside the column.
- Its dark-only palette gains the light mode for free.
- Two upstream reports from the blog's stylesheet are worth checking against
  the current library first: the `pre > code` font fix (mikegsaunders/ulex#9)
  and the chevron summary marker (#10).
