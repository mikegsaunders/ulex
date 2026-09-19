---
id: ULX-17
title: Extend explicitly, and guard classes
status: todo
horizon: now
flow: clear
priority: high
labels:
  - tooling
  - components
created: '2026-09-19'
updated: '2026-09-19'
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
