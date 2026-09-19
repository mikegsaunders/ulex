---
id: ULX-18
title: Shrink the surface
status: done
horizon: next
flow: clear
labels:
  - components
created: '2026-09-19'
updated: '2026-09-19'
outcome: Core is 34 components and 50 attributes (from 40 and 60), 19.5 KB CSS and 5.0 KB JS gzipped (from 21.2 and 8.7). Tabs and dropdown style from their ARIA roles; the docs set is an opt-in module.
---

The vocabulary has grown to 40 components and 62 `data-ulex-*` attributes, with
21 KB of gzipped CSS and 8.8 KB of JS. Only 8 components style a bare element.
The goal was small and legible; two corrections.

**1. Style the semantics that already exist.** Where a native element or an
ARIA role already says what something is, style that rather than adding an
attribute. Candidates, to be checked one by one against whether the
role or element is genuinely unambiguous:

- tabs → `[role="tablist"]`, `[role="tab"]`, `[role="tabpanel"]`
- dropdown menu → `[role="menu"]` inside a popover
- toast → `<output>` in a region
- alert → `[role="alert"]`, `[role="status"]`
- breadcrumb, pagination, pager → a named `<nav>` with a list and `aria-current`
- stat → `<dl>`-based label/value

Estimated 8–12 attributes fewer. Each removal keeps its lint rules, which move
to matching the semantic selector.

**2. Make the documentation set a module.** The docs profile — admonition,
code, kbd, toc, navTree, pager — plus syntax highlighting, copy and scroll-spy
is only wanted on documentation pages. Split it into `ulex-docs.css` and
`ulex-docs.js`, and tag those components in the manifest (`module: "docs"`) so
the agent guide presents the ~30 core components first and the module after.

Measure before and after: attribute count, gzipped size, AGENTS.md length.

## Done

| | before | after |
|---|---|---|
| components an agent learns first | 40 | 34 core, plus a 5-component docs module |
| `data-ulex-*` attributes in core | 60 | 50 (the docs module adds 7) |
| styled from native elements or ARIA roles | 8 | 10 |
| core CSS / JS, gzipped | 21.2 KB / 8.7 KB | 19.5 KB / 5.0 KB |

**Moved onto semantics**

- **tabs** — styled from `role="tablist"`, `role="tab"`, `role="tabpanel"`. The
  tablist carries size and sync; tabs reach their panels through
  `aria-controls`, which is also how the script and the linter find them.
- **dropdown** — a popover with `role="menu"`, no wrapper; `dropdown` and
  `dropdownMenu` became one component.
- **kbd** — into base styles, since it is a bare element.

**Kept as attributes, and why**

- **alert** — `role="alert"`/`"status"` are also the toast regions and loading
  containers; styling the role would paint those as alert boxes.
- **breadcrumb, pagination, pager** — all a named `<nav>` with a list; only the
  attribute tells them apart.
- **toast** — its attributes are created by the script; nobody authors them.
- **stat as `<dl>`** — better semantics, but it still needs an attribute to
  differ from a plain `<dl>`; real churn for little gain.

**The docs module** — admonition, code, toc, navTree, pager, plus copy,
scroll-spy and highlighting — lives in `src/css/docs/` and `src/js/docs/`,
builds to `dist/ulex-docs.css` and `dist/ulex-docs.js`, is tagged
`module: "docs"` in the manifest, and has its own section in the agent guide.

Found along the way: `gen-docs` left pages behind for removed components; it now
deletes anything it did not write.
