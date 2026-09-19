---
id: ULX-17
title: Extend explicitly, and guard classes
status: done
horizon: now
flow: clear
priority: high
labels:
  - tooling
  - components
created: '2026-09-19'
updated: '2026-09-19'
outcome: Extensions are authored components in ulex.extend.json under a project-declared prefix; classes and page <style> are lint errors; tools/check-extensions.mjs holds extension CSS to its layer, its own attributes and token colours.
---

Some interfaces will always need something the vocabulary does not have. Today
the only way to add it is page CSS — `.lanes` in `examples/board.html`, `.row`
in the matrix — which the linter cannot see and nothing constrains. The goal is
that ulex is extensible **only explicitly**.

**Proposal: an extension is an authored component, declared the same way ulex
declares its own.**

- A project-local manifest (say `ulex.extend.json`) in the same shape as
  `spec/vocabulary.json`'s `components`. The linter, docs, gallery and agent
  guide load it alongside the core, so an extension is as legible to an agent
  as a built-in component.
- Its attributes use a separate declared prefix, so extension vocabulary can
  never collide with, or be mistaken for, core vocabulary.
- Its CSS lives in a named layer above components (`@layer ulex.extensions`).
- **Extension CSS may read `--ulex-*` tokens and nothing else for colour.** A
  raw colour value in extension CSS is a build error. That one rule means an
  extension cannot break contrast: every colour it can reach is already
  verified.
- Extensions may declare `inputs`, exactly as components do; the inline-style
  rule already reads them.

**Classes.** ulex never styles a class, and at the moment the linter only warns
on a known list of other libraries' utility classes. With extensions in place:

- any `class` is a lint error unless an extension declares it
- the one platform convention allowed is `language-*` on `<code>`
- page `<style>` blocks are held to the same token-only rule as extension CSS

The board and matrix pages become the first consumers: `.lanes` is a small
extension, and the matrix's page furniture moves out of the vocabulary's way.

Open question: whether extensions may add values to core axes (a new `tone`).
Probably not — that is a theme change, and themes are where colour is verified.

## Done

Mike's calls: a **project-declared prefix**, classes **always an error**, and
extension CSS in **declared files only**.

- `tools/vocabulary.mjs` merges extension manifests; `readExtension` rejects a
  selector without the extension's own attribute, a core component name, an
  axis that is not a core axis, and an input not named `--<prefix>-*`.
- The linter finds the nearest `ulex.extend.json` above each page (the way
  ESLint finds its config) and closes that namespace exactly like the core one.
- `class-attribute` (error) replaces the old foreign-class warning, allowing
  only `language-*` on `<code>`; `style-element` makes page `<style>` an error.
- `tools/check-extensions.mjs`, in `make check`: every rule inside
  `@layer ulex.extensions`, every selector on the extension's own attributes,
  no class selectors, no literal colours (hex, functional or named), and only
  core tokens, axis properties or the extension's own variables read.
- The layer order is now declared once in `01-contract.css`, with
  `ulex.extensions` last.

Migrating the examples exposed one library gap, fixed in the library rather
than wrapped: a bare `<pre>` had no style, which is why `shell.html` styled it
by hand. What remained — the card grid, the board's lanes, the matrix's labels
— is `examples/ulex.extend.json`, the working reference.

Not covered: a `<link rel="stylesheet">` to an undeclared file. Resolving
which stylesheets are ulex's own is path-dependent in a consuming project, so
it is left for when ulex is consumed from npm.

The answer to the open question: an extension may use core axes but cannot add
values to them — `readExtension` rejects an unknown axis, and a new tone would
be a theme change, where colour is verified.
