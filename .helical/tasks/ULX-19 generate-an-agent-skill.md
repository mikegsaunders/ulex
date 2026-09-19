---
id: ULX-19
title: Generate an agent skill
status: done
horizon: next
flow: clear
labels:
  - docs
  - tooling
created: '2026-09-19'
updated: '2026-09-19'
outcome: skill/ulex generated from the manifest and installed for Mike; `ulex skill install` covers Claude Code and the shared Agent Skills directory. Evaluated with and without the skill on three briefs; it found a real library bug.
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

## Done

`tools/gen-skill.mjs` writes `skill/ulex/` in `make gen`: SKILL.md (workflow,
principles with reasons, axes, core components, inputs, what the linter checks,
page setup) and three references — every core component with a worked example
taken from `spec/demos.html`, the docs module, and extending. Page-level
components (shell, skip link, toc) get skill-only examples, since their gallery
demo is the page itself.

**Installing.** Mike's user-level copy is a symlink,
`~/.claude/skills/ulex → skill/ulex`. For everyone else, `npx ulex skill install`
writes to `~/.agents/skills` — read by Codex (confirmed in its docs, which also
say it follows symlinks) and pi (confirmed in its docs), the shared Agent Skills
location — and to `~/.claude/skills`; `--project` targets the repo instead. A
command rather than an install script, because writing into a home directory
during `npm install` is surprising and often disabled. The package now ships a
single `ulex` bin: `lint`, `check-extensions`, `skill install`, `skill path`.

**Evaluation**, three briefs with and without the skill (workspace in
`skill/ulex-workspace/`, gitignored; `iteration-1/review.html` is the viewer):

| | with skill | without |
|---|---|---|
| checks passed | 95% | 100% |
| time | 45.7 s | 67.6 s |
| tokens | 41.7 k | 53.6 k |

- Every page linted clean either way: the baseline agents could read AGENTS.md
  and the examples, so lint count does not separate them. The skill's effect is
  speed and cost — about 32% faster and 22% fewer tokens.
- The one failure was a **library bug**, not a skill one: `emphasis="strong"`
  replaced a tone's colour with plain text, so danger + strong rendered as an
  ordinary figure. Found because a baseline agent screenshotted its page.
  `strong` is now weight only; `quiet` still mutes. Tested in the browser suite.
- One skill gap, fixed: no worked example of the page shell.

Worth doing next: harder briefs where the baseline cannot just copy an example
page, which is where a skill should show more than speed.
