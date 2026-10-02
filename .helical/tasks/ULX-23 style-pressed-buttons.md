---
id: ULX-23
title: Style pressed buttons
status: todo
horizon: next
flow: clear
labels:
  - components
  - a11y
created: '2026-10-02'
updated: '2026-10-02'
---

Nothing styles `button[aria-pressed="true"]`. The button group's own example
in the reference (`skill/ulex/references/components.md`) uses `aria-pressed`
to show the selected view, and it renders identically to the others; only
the tag component styles the pressed state today.

Found building the ULX-22 mock, where a theme/mode switcher and paratext's
verdict buttons both needed it. The mock worked around it by swapping
`data-ulex-fill` between `solid` and `outline` in script, which is state
expressed through an axis rather than the platform. In `quiet` light that
solid fill is a raised surface, barely distinct from the page, so the
selection was hard to see.

The pressed state should come from `aria-pressed`, per the "state comes from
the platform" principle, and must not rely on colour alone (1.4.1): a fill
change plus something non-colour, such as weight or an inset edge. It should
hold for every tone and fill, in a group and alone, and the linter could
check that a button group with one `aria-pressed` has it on every member.
