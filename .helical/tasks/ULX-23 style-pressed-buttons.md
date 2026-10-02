---
id: ULX-23
title: Style pressed buttons
status: done
horizon: next
flow: clear
labels:
  - components
  - a11y
created: '2026-10-02'
updated: '2026-10-02'
outcome: A pressed button inverts to its tone's ink with the page colour as its label, whatever its fill. Tested in the browser suite.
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

## Done, 2026-10-02

`:is(button, a[data-ulex-button])[aria-pressed="true"]` fills with the
tone's ink (`--_ink`) and labels with `--ulex-on-tone`, the pair already
verified for a solid tone; for neutral that is the text colour and the page
colour. It sits after the fills at their specificity, so it wins on source
order, and a pressed button keeps its state on hover.

On the non-colour requirement: no weight change, which would make a group's
width jump as the selection moved. The state is carried by lightness instead: an
inverted fill is at least 3:1 from the unpressed one against every surface,
which is a luminance cue rather than a hue one (1.4.1).

Found alongside: menu items were centred, because a menu item is a
`<button>` and the button base centres its label. The menu now sets
`justify-content: flex-start`.

Not done: the lint rule that a group with one `aria-pressed` has it on every
member. Worth its own task if it bites.
