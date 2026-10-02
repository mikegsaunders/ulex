---
id: ULX-16
title: Rename the themes
status: done
horizon: next
flow: clear
outcome: quiet is compact and plain is relaxed. The linter names the new value for either old one, from a values table in the manifest's migrations.
labels:
  - themes
created: '2026-09-19'
updated: '2026-10-02'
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

## Update, 2026-10-02

ULX-22 gives both themes one palette, so the difference is no longer colour.
Mike's view: what is left is really density, so name them for it —
**compact / relaxed**, or similar.

Two earlier constraints change with that:

- "Nothing that sounds like a density" was written while `data-ulex-density`
  existed. ULX-6 removed it, so a density word no longer collides with an
  axis. `size` is the nearest thing, and it is regional, not page-wide.
- The worry about `slate` + `light` goes away with colour-free names.

One thing to weigh: the themes still differ in more than density. `quiet` has
hairlines and no elevation, smaller radii, mono metadata and uppercase micro
labels; `plain` has soft shadows and sans metadata. A density name describes
the first of these and is silent on the rest, which is fine if density is the
character people choose by, and misleading if someone picks `relaxed`
expecting only more space. Other pairs in the same spirit: **dense / open**,
**tight / airy**.

## Done, 2026-10-02

Mike chose **compact / relaxed**. Renamed across the manifest, both theme files
and their selectors, `package.json` exports, the dist names, every example,
the generators, the tests, SPEC.md and README.md. The old names go into a new
`migrations.values` table, so `data-ulex-theme="quiet"` is reported as
renamed with the replacement named, and the gallery drops a stored theme the
manifest no longer lists rather than applying it.

lentil.party stays on its own copy of ulex for now.
