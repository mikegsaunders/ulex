---
id: ULX-16
title: Rename the themes
status: todo
horizon: next
flow: undecided
blocker: Mike's call. Leaning towards paper / slate, still thinking.
labels:
  - themes
created: '2026-09-19'
updated: '2026-09-19'
---

`plain` and `quiet` describe too little. What the two actually are:

- **plain** — open, soft elevation, light-first, neutral greys, sans metadata
- **quiet** — dense, hairline, no elevation, blue-cast greys, mono metadata,
  dark-first

A name should carry that character without colliding with the other switches:
nothing that sounds like a density (`dense`, `compact`) or a mode (`dark`,
`night`), since both are their own axes.

Candidates so far:

- **paper / slate** — Mike's current favourite. One thing to weigh: `slate`
  is Material's and zensical's name for their *dark* scheme, and `quiet` now
  has a light mode, so `slate` + `light` may read as a contradiction.
- **canvas / ledger** — canvas an open ground, ledger ruled hairlines and
  columns of figures. Neither implies a mode.
- **folio / register** — archival vocabulary matching the example content;
  the most distinctive, the least self-explanatory.

Once chosen the rename is mechanical but wide: the manifest's `themes` and
`rootAttributes`, both theme files and their selectors, `package.json`
exports, every example, the docs and gallery generators, the tests, SPEC.md,
and AGENTS.md via `make gen`. Nothing is published yet, so it is not a
breaking change for anyone; add the old names to the manifest's migration
table so the linter suggests the new one.
