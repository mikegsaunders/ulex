---
id: ULX-19
title: Generate an agent skill
status: todo
horizon: next
flow: clear
labels:
  - docs
  - tooling
created: '2026-09-19'
updated: '2026-09-19'
---

An agent learns ulex today only by reading AGENTS.md: about 1,300 words, every
component in one table. A skill is the better delivery — loaded when an agent
is writing UI, and structured for how an agent actually uses it.

Generate it from the manifest like everything else (`make gen`), so it cannot
drift:

- `SKILL.md` — when to use it, the five rules (semantic elements first; closed
  vocabulary; axes compose; state from the platform; no inline style except
  inputs), and the core components with one example each
- reference files for the full vocabulary, the docs module and extensions, read
  only when needed
- the lint command as the verification step: write markup, run the linter, fix
  what it says

Best done after ULX-18, so the skill is written against the smaller surface.
Worth testing the way the project's premise implies: give an agent the skill
and a UI brief it has no example for, and count lint errors.
