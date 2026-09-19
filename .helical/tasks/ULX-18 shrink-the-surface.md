---
id: ULX-18
title: Shrink the surface
status: todo
horizon: next
flow: clear
labels:
  - components
created: '2026-09-19'
updated: '2026-09-19'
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
