---
id: ULX-11
title: Finish oat parity
status: done
horizon: now
flow: clear
labels:
  - components
created: '2026-09-05'
updated: '2026-09-06'
outcome: All eight built. Six need no script; dropdown is the popover API plus arrow keys, and toast is one live region per placement with a 2.2.1-shaped timer. 34 components, 26 tests, 9 of them in a browser.
---

Remaining components oat has and ulex does not: toast, dropdown, breadcrumb, pagination, avatar, switch, skeleton, spinner.

Deliberately excluded: taginput and upload, which are the heaviest JavaScript in oat, and the twelve-column grid, which the two layout primitives replace. The utility surface is closed at stack and row.

Done, all eight: switch, avatar (with its group), breadcrumb, pagination,
skeleton, spinner, dropdown, toast.

The full oat surface was captured first, from a rendered page, into
`reference/oat-components.md` — 47 sections and every example block. It
confirmed this task's gap list exactly, and turned up three sections the task
did not mention: typography, sidebar and utils, all of which ulex already
covers through the shell and the closed `stack`/`row` surface. The deliberate
exclusions stand: taginput, upload and the twelve-column grid.

Where oat reaches past the platform, these take it instead:

- **switch** is `<input type="checkbox" role="switch">`, not a div. Keyboard
  operation, the checked state, form participation and the announced role all
  come free.
- **pagination** is links, because a page is a location with a URL, and the
  current page is a `<span>` rather than a link to where you already are.
- **breadcrumb** separators are a pseudo-element, not oat's aria-hidden `<li>`.
- **dropdown** is the popover API — top layer, light dismiss, Escape and focus
  return, none of it scripted. The script adds only arrow keys, `aria-expanded`
  and viewport-safe placement. oat wraps the same idea in a custom element that
  buys nothing the platform was not already giving.

Two a11y corrections to what oat does:

- **skeleton and spinner are decorative by contract**, enforced by the linter.
  oat marks every skeleton `role="status"`, which announces nothing — the
  element is empty — and registers one live region per placeholder, so a
  loading card can create five. Here they are `aria-hidden` and the region that
  is loading carries `aria-busy` and says it once.
- **toast is shaped by 2.2.1.** Every toast has a close button, the timer
  pauses on hover *and* on focus, and `duration: 0` persists. Content that
  vanishes on a timer with no way to hold it is a failure, and a toast is the
  most common place to commit it. The tone picks the politeness from the same
  manifest map `alert` uses, so danger gets its own assertive region rather
  than queueing politely behind whatever was already being read.

Four new linter rules carry the contracts — `requires-name` (with per-component
`nameFrom`, because initials name an avatar but the links inside a `<nav>` do
not name the nav), `requires-current`, `requires-attribute` — and two existing
rules were widened after the new markup showed they were too narrow:
`nav-current` counted the marker only on `<a href>`, and `tone-second-channel`
fired on an aria-hidden spinner.

Verified in a browser rather than by inspection: the dropdown opens below its
trigger and inside the viewport, focus enters the menu, arrows and End wrap,
Escape returns focus to the trigger; a success toast lands in a polite region
and a danger toast in an assertive one; hovering a toast past its duration
keeps it.

26 tests, nine of them in a browser.
