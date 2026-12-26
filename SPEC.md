# Specification

> **ulex** — Latin for gorse, which in Scotland is whin: everywhere, beautiful,
> spiky, and flammable. Attribute prefix `ulex`.

A lightweight, opinionated HTML + CSS UI library with three
themes, built so that an agent can write correct markup **without having seen
an example**, and a linter can prove it did.

---

## 1. The problem this exists to solve

Oat is the closest thing to what I want, and the reason agents keep guessing at
it is not thin documentation. It is that oat has **three parallel mechanisms
with no derivable rule for choosing between them**:

| Intent | Oat markup | Mechanism |
|---|---|---|
| danger button | `data-variant="danger"` | attribute |
| outline button | `class="outline"` | bare class |
| small button | `class="small"` | bare class |
| secondary button | `data-variant="secondary"` | attribute |
| success button | *does not exist* | — |
| button group | `<menu class="buttons">` + `<li>` | element + class + required child |

Oat's own docs state the rule — *"use `data-variant` for semantic variants and
classes for visual styles"* — but that is a distinction a human designer feels
and a machine cannot compute. Three specific failure modes follow:

1. **Silent no-ops.** `01-theme.css` maps `data-variant="success|warning"` to
   `--_variant-color`, which only `alert`, `badge` and `toast` read.
   `<button data-variant="success">` parses, validates, renders as primary, and
   reports nothing.
2. **Unguessable combinations.** Nothing in the markup tells you that `danger`
   is an attribute value but `outline` is a class. An agent that has seen both
   examples still cannot derive `<button data-variant="danger" class="outline">`
   as opposed to any of the three wrong spellings.
3. **Collision-prone globals.** `.small`, `.large`, `.icon`, `.outline`,
   `.ghost` are unnamespaced single words in the global class namespace of every
   app that includes the stylesheet.

The evidence that this bites in practice is `nls-lst/paratext`, which uses oat
and carries ~60 lines of workaround CSS whose comments are a defect list:
oat's topnav does not wrap, its height is not exposed so the app **measures it
with JavaScript into `--nav-h`** to position anything else sticky, and oat's
global `[title]` → tooltip transform produces a permanently hidden `::after`
that still counts toward `scrollWidth`, giving a horizontal scrollbar at every
viewport width.

**The design goal is therefore derivability, not documentation.** Given the
vocabulary, an agent must be able to produce a combination it has never seen and
be right; and where it is wrong, the failure must be loud.

---

## 2. Non-goals

- **No build step to consume.** One CSS file, one optional JS file, a `<link>`
  and a `<script>`. No npm install required to use it.
- **No runtime dependency.** Zero, in both CSS and JS.
- **No JS for anything the platform does.** `<details>`, `<dialog>` and the
  popover API are the platform's. JS only where behaviour genuinely cannot be
  expressed declaratively in the browsers ulex supports.
- **No component that only exists to look good in a gallery.** See §8 for
  what earns a place.
- **Not a Tailwind.** The utility set is closed and small, and deliberately does
  not grow to cover arbitrary layout.

### Browser support

ulex relies on features that are **Baseline widely available**: in every major
browser for two and a half years. It uses a newer one only where the page still
works without it, and with no polyfill. Popover is the main example. Without it
a menu's items show in the page, and toasts and tooltips are placed by
`z-index`, so a modal dialog can cover them. `closedby` is another: a small
script closes a dialog on an outside click where the browser does not. Menus and
tooltips are placed by script until CSS anchor positioning is widely available.

The browser tests run in Chrome, Firefox and WebKit on every push.

---

## 3. The grammar

### 3.1 Prefix

Every attribute and custom property carries the prefix: `ulex`.

- attributes: `data-ulex-*`
- CSS custom properties: `--ulex-*` for the public token contract; `--_*` for
  internals, which are not API

Oat prefixes its custom elements (`ot-dropdown`, `ot-taginput`) but leaves its
attributes unprefixed (`data-variant`, `data-topnav`). Prefixing the attributes is
what makes the central linter rule possible:

> Any `data-ulex-*` attribute not in the manifest is an error.

Without a prefix a linter can only validate the values of attributes it already
knows about. With one, it validates the whole namespace, which closes the
invention loophole — the single most common agent failure — completely. This is
the reason to prefix; the collision benefit is secondary.

### 3.2 Semantic element first

The element carries the component identity wherever a suitable element exists.
Bare, attribute-free markup is always valid and always looks right:

```html
<button>Save</button>
<table>…</table>
<dialog>…</dialog>
<details><summary>…</summary>…</details>
```

Attributes only ever **refine** a default. Where no native element carries the
semantics, an attribute names the component. There are no custom elements.

### 3.3 Axes

Six orthogonal axes. Each is a closed enum. The **same axis name means the same
thing on every component that supports it**, and the manifest declares which
component supports which axis.

| Attribute | Values | Meaning |
|---|---|---|
| `data-ulex-tone` | `neutral` `accent` `danger` `success` `warning` `info` | semantic colour role |
| `data-ulex-emphasis` | `strong` `normal` `quiet` | loudness |
| `data-ulex-fill` | `solid` `soft` `outline` `ghost` | visual weight |
| `data-ulex-size` | `sm` `md` `lg` | scale |
| `data-ulex-shape` | `box` `pill` `square` | corner/aspect treatment |
| `data-ulex-align` | `start` `center` `end` | inline alignment, where meaningful |

Every axis has a default, which never needs writing. Consequently:

```html
<button>Save</button>
<button data-ulex-tone="danger">Delete</button>
<button data-ulex-tone="danger" data-ulex-fill="outline" data-ulex-size="sm">Delete</button>
<span data-ulex-badge data-ulex-tone="success" data-ulex-shape="pill">Passed</span>
```

An agent that has seen the first two can derive the third and fourth. That is
the whole point, and it is the property oat lacks.

`tone` and `emphasis` are the pair most easily confused, and keeping them apart
is the reason there are six axes rather than five. `tone` selects *which thing
this is* — danger, success. `emphasis` selects *how loudly it says so*. A zero
in a table is not neutral-coloured, it is quiet; an overdue count is not
quiet, it is danger; and a muttered overdue count is both:

```html
<td data-ulex-cell="numeric" data-ulex-emphasis="quiet">0</td>
<td data-ulex-cell="numeric" data-ulex-tone="danger">6</td>
<td data-ulex-cell="numeric" data-ulex-tone="danger" data-ulex-emphasis="quiet">6</td>
```

Where a component reads both, `quiet` wins for text colour — a muted figure is
muted whatever it means — while `strong` only adds weight, so a loud danger
figure stays danger. Each colour resolves to one of the three verified text
tokens or a verified tone rather than a mixed or faded colour, so no emphasis
level can be quieter than 7:1.

### 3.4 Structural attributes

Layout and composition hooks are boolean-ish attributes named for the thing they
mark, not for how they look:

`data-ulex-shell` `data-ulex-nav` `data-ulex-sidebar` `data-ulex-main` `data-ulex-card`
`data-ulex-badge` `data-ulex-tag` `data-ulex-alert` `data-ulex-field` `data-ulex-group`
`data-ulex-stat` `data-ulex-bar` `data-ulex-prose`

### 3.5 State is never invented

State comes from the platform. The library styles these and defines no
alternatives:

`disabled` · `[open]` · `[hidden]` · `:focus-visible` · `aria-current`
`aria-expanded` · `aria-selected` · `aria-invalid` · `aria-busy` · `aria-disabled`

There is no `data-ulex-active`, no `data-ulex-open`, no `.is-selected`. The linter
rejects state-shaped attributes in the namespace, and this is the rule that
keeps agent output aligned with assistive technology by construction: the thing
that makes it look selected is the same thing that announces it as selected.

### 3.6 Rejected alternative

A single space-separated attribute — `data-ulex="button tone-danger fill-outline"` —
is more compact and equally lintable. Rejected because it collapses six
independent slots into one string: the agent must then get an internal
mini-grammar right, per-axis override in CSS needs `~=` gymnastics, and
`dataset.ulexTone` stops being readable from JS. Verbosity in generated markup is
not a real cost; ambiguity is.

---

## 4. Accessibility contract

**WCAG 2.2 Level AA is an enforced floor, and text contrast is held to AAA.** A
build that fails either does not ship. There is one level and no setting for it,
so there is one set of colours per theme to design, check and explain.

AAA is taken where it costs little and left where it costs the design:

- **Text contrast (1.4.6), focus appearance, motion and prose measure** are AAA.
- **Target size is AA**, 24px. At 44px every button size is the same height, and
  `size` stops meaning anything.
- The claim is "AA, with AAA text contrast", not "AAA compliant": AAA covers much
  that belongs to a page's content, and WCAG does not recommend requiring it of
  whole sites.

### 4.1 Enforced at build time

| SC | Level | Rule |
|---|---|---|
| 1.4.3 Contrast (Minimum) | AA | covered by 1.4.6 |
| 1.4.11 Non-text Contrast | AA | every control edge, focus ring and meaningful graphic ≥ 3:1 |
| 1.4.6 Contrast (Enhanced) | AAA | every text token and tone ≥ 7:1 against **every** surface it is allowed on, and every tone on its own soft tint |

This is a **token-graph check**, not a spot check: the manifest declares which
surfaces each foreground token may appear on, and the checker verifies the
cartesian product. See §6 for what it found in the existing palettes.

### 4.2 Enforced in CSS

| SC | Level | Rule |
|---|---|---|
| 2.4.7 Focus Visible | AA | `:focus-visible` ring on every interactive element; never `outline: none` without replacement |
| 2.4.13 Focus Appearance | AAA | ring ≥ 2px, ≥ 3:1 against both the component and the adjacent background |
| 2.4.11 Focus Not Obscured | AA | `scroll-margin-block-start: var(--ulex-nav-h)` on focusable content under a sticky nav |
| 2.5.8 Target Size (Minimum) | AA | every interactive target ≥ 24×24px, **at every `size`** |
| 1.4.4 Resize Text | AA | all type in `rem`; no `px` font sizes |
| 1.4.12 Text Spacing | AA | no fixed heights on text containers — `min-height` + padding only |
| 1.4.10 Reflow | AA | no horizontal scroll at 320px / 400% zoom; nav wraps |
| 2.3.3 Animation from Interactions | AAA | all transitions behind `prefers-reduced-motion` |
| 1.4.8 Visual Presentation | AAA | `--ulex-measure` ≤ 80ch, line-height ≥ 1.5, paragraphs ≥ 1.5× the line spacing apart, never justified |

**Tightness stops at the WCAG floor.** `size="sm"` may shrink
padding and row height, but the computed interactive target never goes below
24×24. If a design wants a 20px row, the row is not the target — a padded
child inside it is.

`--ulex-nav-h` being a real token rather than a JS measurement is not a
convenience. It is what makes 2.4.11 satisfiable, and its absence is why
paratext measures the nav at runtime.

### 4.3 Enforced per component

The manifest carries an `a11y` block per component. The linter checks each rule
there unless it says who else does: `"by": "browser"` for what only a rendered
page shows, `"by": "contrast"` for colour. `test/lint.test.mjs` breaks every
rule the linter owns to see it reported, and fails if a browser rule has no test
naming it, so nothing can be declared and not enforced. Most are errors; a few,
such as a table with no caption, are warnings:

- **Accessible name required** — icon-only button, icon-only nav item, `<dialog>`,
  `<nav>` when more than one is present, any control whose only content is an
  icon or glyph
- **Colour is never the sole channel** (1.4.1) — an element carrying
  `data-ulex-tone` with no text content, `aria-label`, or non-colour differentiator
  is an error. This is exactly helical's colour-only status dots.
- **References resolve** — an `id` is used once, and every `for`,
  `popovertarget`, `commandfor`, `list` and `aria-*` reference points at something
  on the page. In a fragment or template, where the target may be in another file,
  a warning
- **Required structure** — `data-ulex-field` must associate a `<label>` with its
  control; tabs must be `role="tablist"`/`tab`/`tabpanel` with `aria-selected`
  and roving `tabindex`; a `data-ulex-bar` needs `role="img"` plus a text summary
- **Correct live-region semantics by tone** — `data-ulex-alert` with tone
  `danger`/`warning` requires `role="alert"`; with any other tone,
  `role="status"`. Toasts render into a polite live region or an urgent one, by
  the same rule.
- **Never restyle a platform attribute globally** — the library must not
  transform `[title]`, `[alt]` or any other native affordance. Tooltips are
  opt-in `data-ulex-tooltip` only, and must satisfy 1.4.13 (dismissible with
  Escape, hoverable, persistent). This rule exists specifically because oat's
  `[title]` transform is both a reflow bug (1.4.10) and a 1.4.13 failure.
- **Keyboard** — Escape closes a dialog (2.1.2), and tabs and menus are one tab
  stop each, with arrow keys inside (2.1.1). Nothing in ulex needs dragging, so
  2.5.7 does not arise.

### 4.4 What is exempt

Stated explicitly so the checker does not fight the standard: 1.4.3 and 1.4.11
exempt inactive/disabled controls, pure decoration, and logotypes. Disabled
state is therefore the **only** legitimate home for genuinely low-contrast text.
A `--ulex-text-faint` token that fails 4.5:1 does not get to exist for live
content; if the design wants "quieter", that is a job for weight, size, or
spacing, not for contrast.

---

## 5. Token contract

Themes are token values, not different CSS. The contract must therefore cover
more than colour and spacing, or a theme cannot express itself without patching
components. Three roles that the existing libraries lack, and which fall
directly out of comparing them:

1. **Elevation as a zeroable token.** helical's own stylesheet said *"no elevation
   theatre"* and used no shadows at all. Every raised element has an edge,
   so layers separate without shadows; `--ulex-shadow-*` are `none`
   in `lichen`, and `granite` and `chalk` set them for depth. None touches a
   component to do it.
2. **A metadata type role.** helical used mono for counts, IDs and timestamps as
   a semantic choice, not decoration. `--ulex-font-meta` is a first-class role
   alongside `--ulex-font-sans` and `--ulex-font-mono`.
3. **Edges split by accessibility duty.** This is the important one, and it is
   forced by 1.4.11:

   | Token | Duty | Requirement |
   |---|---|---|
   | `--ulex-edge-subtle` | decorative rule, table zebra separator | none |
   | `--ulex-edge-control` | boundary of an input, outline button, checkbox | **≥ 3:1** |
   | `--ulex-edge-strong` | emphasis border, active container | ≥ 3:1 |
   | `--ulex-ring` | focus indicator | ≥ 3:1 vs component *and* adjacent bg |

   Neither oat nor helical made this distinction — both had a single
   `--border`/`--line` used for both duties — and that single fact is why both
   failed 1.4.11 (§6). Splitting the token is what makes the theme both pretty and
   conformant: the hairline stays a hairline where it is decoration, and gets
   real contrast where it is a control boundary.

Otherwise the contract follows oat's shape, which is good: a `--ulex-space-*`
scale, `--ulex-radius-*`, `--ulex-text-*` with `clamp()`, weights, transitions,
z-index. Plus `--ulex-nav-h`, `--ulex-row-h`, `--ulex-measure`.

Layers follow oat's idea — `@layer ulex.theme, ulex.base, ulex.components,
ulex.extensions` — namespaced, so app CSS beats library CSS without `!important`.
That is why paratext's overrides work at all, and it is worth keeping.

---

## 6. Themes

Three themes, each a complete look, on one scale of text and space.

- **`lichen`** — dark, and the default. Deep teal and cream, adapted from the
  Spacedust terminal colour scheme. Flat, thin-lined, mono for metadata, labels
  in small tracked capitals.
- **`granite`** — dark. Near-black greys and a pale indigo accent. Soft shadows,
  sans throughout, labels in normal case.
- **`chalk`** — light. Warm off-white with an indigo accent, otherwise
  built like granite.

**One light theme serves both dark ones.** Light and dark are not two halves of
every theme: a reader who asks for light mostly wants something plain and
familiar, and one light theme done well serves that better than a light variant
of each. On `<html>`, a page in `lichen` or `granite` follows the browser's
setting and becomes `chalk` in light. `data-ulex-mode` overrides the browser, so
a page's own switch can return to the dark theme it came from. It works only on
`<html>`. Anywhere else a theme is exactly the one named, so a dark band in a
light page names a dark theme.

**A theme is colour and character.** It sets the colour tokens, corners,
shadows, the metadata face and how a label is cased. It does not set text sizes
or spacing: those are the contract's (`src/css/01-contract.css`), so a page keeps its layout when its theme changes
and is checked for reflow once per layout, not once per look.

**Density is the `size` axis, on the part that needs it.** A page is rarely
dense all over; a table in it often is. The default has to look right with no
`size` at all, and there is no page-wide setting, because a second scale is a
second layout to design and test. `sm` tightens spacing more than it shrinks
text: `--ulex-text-min` (12px) is the floor everywhere.

**The themes are core.** All three are blocks in `src/css/01-themes.css`, since
every page needs its dark theme and chalk. Each block states every token, so
nothing leaks from one into another. CSS cannot share a block between a selector
and a media query, so chalk is written twice; `tools/themes.mjs` fails when the
copies differ.

### 6.1 Audit of the source palettes

The palettes ulex started from, before it had one of its own. The audit is
kept because it is the evidence for splitting the edge token (§5).


Both palettes were run through `tools/contrast.mjs`, and both failed AA:

| Theme | Token | Pair | Ratio | Needs | |
|---|---|---|---|---|---|
| helical | `--line` | `#33383f` on `#1b1d22` | **1.17:1** | 3:1 | FAIL 1.4.11 |
| helical | `--line-hi` | `#454b54` on `#212429` | **1.77:1** | 3:1 | FAIL 1.4.11 |
| helical | `--accent-dim` | `#33507c` on `#1b1d22` | **1.70:1** | 3:1 | FAIL 1.4.11 |
| helical | `--text-faint` | `#7b818c` on `#212429` | **3.97:1** | 4.5:1 | FAIL 1.4.3 |
| oat light | `--border` | `#d4d4d8` on `#fff` | **1.42:1** | 3:1 | FAIL 1.4.11 |
| oat light | `--faint-foreground` | `#a1a1aa` on `#fff` | **2.33:1** | 4.5:1 | FAIL 1.4.3 |
| oat dark | `--border` | `#52525b` on `#18181b` | **2.15:1** | 3:1 | FAIL 1.4.11 |
| oat dark | `--faint-foreground` | `#71717a` on `#09090b` | **3.44:1** | 4.5:1 | FAIL 1.4.3 |

Everything else in both palettes passes, several at AAA — helical's accent
(6.29:1), status tones (5.56–7.79:1) and body text (12.63:1) are all fine, as
are oat's semantic colours. The failures are concentrated in exactly the two
places §5 predicts: the undifferentiated border token, and a "faint" text token
doing live-content work it is not contrast-legal for.

### 6.2 What 7:1 costs

1. **The text levels crowd together.** There is little range between 7:1 and the
   ink, so the middle level has to move towards the ink to keep a visible step
   above the quietest. Hierarchy should not rest on colour alone: weight and
   size carry it too.
2. **Tones converge in lightness.** In lichen, danger's orange lifts to a pale
   apricot close to warning's yellow, so danger is coral instead. It is also why
   1.4.1, never colour alone, is enforced.
3. **Soft tints are faint.** A tint moves the background towards its own label.
   Chalk has room for 3%, granite 4% and lichen 5%.

---

## 7. The manifest and the toolchain

### 7.1 One source of truth

`spec/vocabulary.json` is the single machine-readable definition: prefix,
components, axes, per-component supported axes, required structure, a11y rules,
and the token contract.

Everything else is **generated from it**:

```
spec/vocabulary.json
   ├─→ dist/*.css          (component ↔ axis coverage checked against source)
   ├─→ docs/               (every component page, exhaustive)
   ├─→ lint rules          (no hand-written rule list)
   ├─→ AGENTS.md, skill/     (the agent guide and skill)
   └─→ dist/*.d.ts, ulex.html-data.json   (types and editor hints)
```

Hand-maintained manifests drift within a month, and a drifted manifest is worse
than none — it makes the linter confidently wrong. So the build **fails** if the
CSS defines a selector the manifest does not declare, or vice versa. Docs and
agent guide are never written by hand.

### 7.2 The linter

`npx @ulex/core lint` reads `.html` files, and leaves values filled in by a
template alone. It has its own small parser and no dependencies. `ulex.check()`,
in `ulex-check.js`, runs the same rules over a live page, so markup a framework
writes is held to them too. It is a separate file because only tests and
development need it.

| Rule | Example | Severity |
|---|---|---|
| unknown attribute in namespace | `data-ulex-varient="danger"` | error |
| unknown value for known axis | `data-ulex-tone="primary"` | error + *did you mean `accent`?* |
| axis unsupported on component | `data-ulex-shape` on an alert | error |
| state invented | `data-ulex-active` | error → *use `aria-current`* |
| input given the wrong kind of value | `--ulex-bar-part: banana` | error |
| any class | `class="outline small"` | error |
| missing accessible name | icon-only button | error |
| tone without a second channel | `<span data-ulex-tag data-ulex-tone="danger"></span>` | error |
| required structure missing | `data-ulex-field` with unassociated label | error |
| contrast regression in a theme | any token pair below floor | error |

It reports and does not rewrite: there is no `--fix`.

The contrast check is the same code path as `tools/contrast.mjs`, run over the
themes in CI, so a palette edit that breaks 7:1 fails the build rather than
shipping.

### 7.3 Agent-facing output

`make gen` writes two guides from the manifest. `AGENTS.md` is for work on ulex
itself. `skill/ulex` is for projects that use it, and ships in the package:
`npx @ulex/core skill install` copies it to where agents look. Both are exhaustive by
construction: every component, every axis, every legal value, and the sentence
that matters most — *any `data-ulex-*` attribute not listed is invalid; run the
linter.*

---

## 8. Component scope

**The built set is not listed here.** It is `spec/vocabulary.json`, rendered
into `AGENTS.md` by `make gen`, and `make check` fails if the CSS and the
manifest disagree. A prose list in this file would be a fourth place for the
same facts to drift, which is the thing the manifest exists to prevent.

What belongs here is the scoping *decisions*:

- **Deliberately excluded.** oat's tag input and upload, which are its heaviest
  JavaScript; oat's twelve-column grid, which the two layout primitives
  replace. The utility surface is closed at `stack` and `row` and will not grow.
- **A component earns its place from an app.** No component exists because a
  gallery would look thin without it. Most come from markup paratext, helical or
  lentil.party needed. A few basics, such as the avatar and spinner, are there
  because oat has them.
- **Documentation is a separate module**, `ulex-docs.css` and `ulex-docs.js`, so
  that pages without docs navigation or code blocks do not load it.

### 8.1 The shell is one primitive

Nav, sidebar, main and their sticky offsets are a single coordinated layout, not
three components that each assume they are alone. This is the direct lesson of
paratext: oat's topnav and sidebar are separately styled, so the app had to
discover the nav's height itself. The shell publishes `--ulex-nav-h` and
`--ulex-sidebar-w`, wraps at narrow widths without horizontal scroll, and marks
the current item with `aria-current="page"` — the convention helical already
uses and oat has none for.

---

## 9. Build and distribution

The build is oat's idea with less in it: `cat` the source CSS and JavaScript in a
declared order. It does not minify, and needs only `make` and Node.

`make check` is the gate, and CI runs it on every push:

- the manifest and the CSS declare the same things
- extension CSS stays in its own layer and uses token colours
- contrast holds in every theme
- the examples and docs lint clean
- the tests pass, including those in a real browser

`make size` reports the size; there is no budget that fails the build.

The package is `@ulex/core`: `dist/`, the manifest, the linter and its CLI, types,
and the agent skill. It works from a `<link>` with no toolchain. Pushing a version
tag publishes it.

---

## 10. Acceptance tests

Not a component gallery, but real apps, rebuilt before 0.1.0 was published:

1. **paratext's review UI**, whose workaround CSS was the reason to start. The
   trial took the page's own CSS from 213 lines to 42, with no JavaScript measuring
   layout.
2. **helical's board**, in the `lichen` theme. The dense data primitives (numeric
   mono cells, stacked bars, meters, stat figures, tone-driven tags) come from the
   library, and its own CSS went from 890 lines to 34.
3. **lentil.party**, for long reading and the documentation module.

Each fault found that way was fixed in ulex with a test, not patched in the app.
The example pages also lint clean, and the tests check the main ones for horizontal
scroll at 320px.

---

## 11. Name

**ulex** — the genus of gorse, which is whin in Scotland: ubiquitous, spiky,
handsome, and famously flammable. npm refuses the bare name as too close to
existing packages, so the package is `@ulex/core`, in an organisation of its own.
The command is still `ulex` once it is installed.

The namespace is reserved by this spec: the linter treats every unrecognised
`data-ulex-*` as an error. An app that needs attributes of its own declares them in
a `ulex.extend.json`, under a prefix of its own, and the linter checks those too.

Should the name ever change, the change is confined to:

- `prefix` and `name` in `spec/vocabulary.json` (everything generated follows)
- the `--ulex-*` token names and `data-ulex-*` attributes in source CSS
- the `ulex.*` layer names
- package name, CLI name, repo name

---

## 12. Open questions and decisions

These are kept in helical, the task tracker, not here. This document describes the design
as it stands; the record of how it got there, and what is still undecided,
belongs to the backlog.
