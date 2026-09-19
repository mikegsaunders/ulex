# Specification

> **ulex** — Latin for gorse, which in Scotland is whin: everywhere, beautiful,
> spiky, and flammable. Attribute prefix `ulex`.

A lightweight, opinionated HTML + CSS UI library with two themes, built so that
an agent can write correct markup **without having seen an example**, and a
linter can prove it did.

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
1. **Unguessable combinations.** Nothing in the markup tells you that `danger`
   is an attribute value but `outline` is a class. An agent that has seen both
   examples still cannot derive `<button data-variant="danger" class="outline">`
   as opposed to any of the three wrong spellings.
2. **Collision-prone globals.** `.small`, `.large`, `.icon`, `.outline`,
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
- **No JS for anything the platform does.** `<details>`, `<dialog>`, the popover
  API and CSS anchor positioning are baseline. JS only where behaviour genuinely
  cannot be expressed declaratively.
- **No component that only exists to look good in a gallery.** Every component
  in v1 must be one paratext or helical actually needed.
- **Not a Tailwind.** The utility set is closed and small, and deliberately does
  not grow to cover arbitrary layout.

---

## 3. The grammar

### 3.1 Prefix

Every attribute and every custom element carries the prefix: `ulex`.

- attributes: `data-ulex-*`
- custom elements: `<ulex-*>`
- CSS custom properties: `--ulex-*` for the public token contract; `--_*` for
  internals, which are not API

Oat prefixes its custom elements (`ot-dropdown`, `ot-taginput`) but leaves its
attributes unprefixed (`data-variant`, `data-topnav`). Prefixing **both** is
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

Attributes only ever **refine** a default. A custom element (`<ulex-toast-region>`)
is used only where no native element carries the semantics.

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

Defaults are always the first sensible value and never need writing.
Consequently:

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

Where a component reads both, `emphasis` wins for text colour: you cannot be
loud-red and quiet at the same time, and quiet is the more specific request.
Each level resolves to one of the three verified text tokens rather than a
mixed or faded colour, so no emphasis level can be quieter than AA allows —
at AAA the dim and subtle tokens converge and `quiet` separates on weight
alone, which is the contract working, not failing.

### 3.4 Structural attributes

Layout and composition hooks are boolean-ish attributes named for the thing they
mark, not for how they look:

`data-ulex-shell` `data-ulex-nav` `data-ulex-sidebar` `data-ulex-main` `data-ulex-card`
`data-ulex-badge` `data-ulex-tag` `data-ulex-alert` `data-ulex-field` `data-ulex-group`
`data-ulex-stat` `data-ulex-bar` `data-ulex-kbd` `data-ulex-prose`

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
is more compact and equally lintable. Rejected because it collapses five
independent slots into one string: the agent must then get an internal
mini-grammar right, per-axis override in CSS needs `~=` gymnastics, and
`dataset.uxTone` stops being readable from JS. Verbosity in generated markup is
not a real cost; ambiguity is.

---

## 4. Accessibility contract

**WCAG 2.2 Level AA is an enforced floor, not an aspiration.** A build that
fails it does not ship. An opt-in AAA profile raises the bar where AAA is
actually achievable.

Being straight about AAA: 1.4.6 (7:1) is comfortably reachable for body text and
UI chrome, and **not** reachable for saturated accent-on-white fills at usable
saturation. WCAG itself notes that AAA conformance is not required for entire
sites. So the honest position is:

- **AA everywhere, enforced, no exceptions.** Verified: 108/108 pairs.
- **AAA for text, prose measure, focus appearance, target size and motion**, via
  a profile — `--level=aaa` in the linter, `data-ulex-level="aaa"` on `<html>`.
- Claims in the README state exactly this rather than "AAA compliant".

### 4.1 Enforced at build time

| SC | Level | Rule |
|---|---|---|
| 1.4.3 Contrast (Minimum) | AA | every text token ≥ 4.5:1 against **every** surface it is allowed on; large-text tokens ≥ 3:1 |
| 1.4.11 Non-text Contrast | AA | every control edge, focus ring and meaningful graphic ≥ 3:1 |
| 1.4.6 Contrast (Enhanced) | AAA | text tokens ≥ 7:1 in the AAA profile |

This is a **token-graph check**, not a spot check: the manifest declares which
surfaces each foreground token may appear on, and the checker verifies the
cartesian product. See §6 for what it found in the existing palettes.

### 4.2 Enforced in CSS

| SC | Level | Rule |
|---|---|---|
| 2.4.7 Focus Visible | AA | `:focus-visible` ring on every interactive element; never `outline: none` without replacement |
| 2.4.13 Focus Appearance | AAA | ring ≥ 2px, ≥ 3:1 against both the component and the adjacent background |
| 2.4.11 Focus Not Obscured | AA | `scroll-margin-block-start: var(--ulex-nav-h)` on focusable content under a sticky nav |
| 2.5.8 Target Size (Minimum) | AA | every interactive target ≥ 24×24px, **including at the densest setting** |
| 2.5.5 Target Size (Enhanced) | AAA | ≥ 44×44px in the AAA profile |
| 1.4.4 Resize Text | AA | all type in `rem`; no `px` font sizes |
| 1.4.12 Text Spacing | AA | no fixed heights on text containers — `min-height` + padding only |
| 1.4.10 Reflow | AA | no horizontal scroll at 320px / 400% zoom; nav wraps |
| 2.3.3 Animation from Interactions | AAA | all transitions behind `prefers-reduced-motion` |
| 1.4.8 Visual Presentation | AAA | `--ulex-measure` ≤ 80ch, line-height ≥ 1.5, paragraph spacing ≥ 2×, never justified |

**Tightness stops at the WCAG floor.** A dense theme or `size="sm"` may shrink
padding and row height, but the computed interactive target never goes below
24×24. If a design wants a 20px row, the row is not the target — a padded
child inside it is.

`--ulex-nav-h` being a real token rather than a JS measurement is not a
convenience. It is what makes 2.4.11 satisfiable, and its absence is why
paratext measures the nav at runtime.

### 4.3 Enforced by the linter, per component

The manifest carries an `a11y` block per component, and these are errors:

- **Accessible name required** — icon-only button, icon-only nav item, `<dialog>`,
  `<nav>` when more than one is present, any control whose only content is an
  icon or glyph
- **Colour is never the sole channel** (1.4.1) — an element carrying
  `data-ulex-tone` with no text content, `aria-label`, or non-colour differentiator
  is an error. This is exactly helical's colour-only status dots.
- **Required structure** — `data-ulex-field` must associate a `<label>` with its
  control; tabs must be `role="tablist"`/`tab`/`tabpanel` with `aria-selected`
  and roving `tabindex`; a `data-ulex-bar` needs `role="img"` plus a text summary
- **Correct live-region semantics by tone** — `data-ulex-alert` with tone
  `danger`/`warning` requires `role="alert"`; with `neutral`/`info`/`success`,
  `role="status"`. Toasts render into a single `aria-live` region.
- **Never restyle a platform attribute globally** — the library must not
  transform `[title]`, `[alt]` or any other native affordance. Tooltips are
  opt-in `data-ulex-tooltip` only, and must satisfy 1.4.13 (dismissible with
  Escape, hoverable, persistent). This rule exists specifically because oat's
  `[title]` transform is both a reflow bug (1.4.10) and a 1.4.13 failure.
- **Keyboard** — dialog focus trap must be Escape-escapable (2.1.2); no
  interaction may require dragging without a single-pointer alternative (2.5.7).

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

1. **Elevation as a zeroable token.** helical's stylesheet says *"no elevation
   theatre"* and uses no shadows at all; oat uses three. A theme must be able to
   set `--ulex-shadow-*: none` without touching a component.
2. **A metadata type role.** helical uses mono for counts, IDs and timestamps as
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

   Neither oat nor helical makes this distinction — both have a single
   `--border`/`--line` used for both duties — and that single fact is why both
   fail 1.4.11 (§6). Splitting the token is what makes the theme both pretty and
   conformant: the hairline stays a hairline where it is decoration, and gets
   real contrast where it is a control boundary.

Otherwise the contract follows oat's shape, which is good: a `--ulex-space-*`
scale, `--ulex-radius-*`, `--ulex-text-*` with `clamp()`, weights, transitions,
z-index. Plus `--ulex-nav-h`, `--ulex-row-h`, `--ulex-measure`.

Layers stay as oat has them — `@layer ulex.theme, ulex.base, ulex.components,
ulex.utilities` — namespaced, so app CSS beats library CSS without `!important`.
That is why paratext's overrides work at all, and it is worth keeping.

---

## 6. Themes

Two, differing only in token values.

- **`plain`** — shadcn-inspired. Light and dark via `light-dark()`. 16px base,
  moderate radius, real elevation, sans throughout.
- **`quiet`** — Zed/delta-inspired, from helical. Dense, hairline borders, one
  accent, no elevation, mono for metadata, uppercase tracked micro-labels.

**Caveat, stated up front:** helical is dark-only and its palette is tuned for
dark. A light `quiet` is real design work, not a mechanical inversion, and is
scoped as such.

### 6.1 Audit of the source palettes

Both palettes were run through `tools/contrast.mjs`. Both fail AA today:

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

### 6.2 Corrected values

Solved for the nearest value that holds hue and saturation and clears the
threshold against **every** surface in the theme simultaneously, verified after
8-bit quantisation:

**`quiet` (dark)** — surfaces `#1b1d22` `#212429` `#292d34`

| Token | Was | Now | Ratio |
|---|---|---|---|
| `--ulex-edge-control` | `#33383f` (1.17) | `#6c7685` | 3.01 |
| `--ulex-edge-strong` | `#454b54` (1.57) | `#6c7684` | 3.00 |
| `--ulex-accent-edge` | `#33507c` (1.70) | `#4c76b5` | 3.01 |
| `--ulex-text-subtle` | `#7b818c` (3.53) | `#8e949d` | 4.52 |
| `--ulex-text-dim` | `#9aa0ab` | unchanged | 5.26 |
| `--ulex-accent` | `#7fb0ff` | unchanged | 6.29 |

`--ulex-edge-subtle` keeps `#33383f` — as decoration it has no contrast duty, so
the hairline look survives intact where it is only a hairline.

AAA profile: `--ulex-text-dim` → `#b4b9c1` (7.01), `--ulex-text-subtle` → `#b5b9bf`
(7.01).

**`plain` (light)** — surfaces `#ffffff` `#fafafa` `#f4f4f5`

| Token | Was | Now | Ratio |
|---|---|---|---|
| `--ulex-edge-control` | `#d4d4d8` (1.42) | `#8c8c97` | 3.03 |
| `--ulex-text-subtle` | `#a1a1aa` (2.33) | `#6f6f7b` | 4.51 |
| `--ulex-text-dim` | `#71717a` (4.40) | `#6f6f78` | 4.53 |

AAA profile: `--ulex-text-dim` → `#3f3f45`, `--ulex-text-subtle` → `#525259`, and
all four semantic tones darken (`danger` `#a02020`, `success` `#006026`,
`warning` `#7e4400`, `info` `#1d5780`).

**`plain` (dark)** — surfaces `#09090b` `#18181b` `#1e1e21`

| Token | Was | Now | Ratio |
|---|---|---|---|
| `--ulex-edge-control` | `#52525b` (2.15) | `#686873` | 3.02 |
| `--ulex-text-subtle` | `#71717a` (3.44) | `#85858e` | 4.55 |

AAA profile: `--ulex-text-dim` → `#c4c4cb`, `--ulex-text-subtle` → `#a8a8ae`,
`--ulex-tone-danger` → `#f58a85`.

### 6.3 What AAA actually costs

Running the AAA profile produced two findings worth recording, because they
constrain the design rather than the palette:

1. **The three-level text hierarchy collapses.** Solved independently at 7:1,
   `--ulex-text-dim` and `--ulex-text-subtle` land within a hair of each other in
   both themes (`quiet`: `#b4b9c1` vs `#b5b9be`; `plain` dark: `#a8a8b0` vs
   `#a8a8ae`). There is simply not enough range left between the surface and
   pure white/black for three distinguishable greys. **At AAA, hierarchy below
   the primary text colour has to come from weight and size, not colour** — the
   shipped profiles pull `dim` further toward the text colour to keep two
   levels legible and accept that the third is gone.
2. **Saturated tones desaturate hard.** `plain` light's danger red goes
   `#c62828` → `#a02020` and success green `#00702c` → `#006026`; at 7:1 the
   tones converge in lightness and read as "dark" before they read as
   "red/green". This is the concrete reason AAA is a profile and not the
   default, and the reason 1.4.1 (never colour alone) is enforced at AA too.

Both profiles pass: `tools/contrast.mjs --level=aa` and `--level=aaa` each
verify 108/108 token/surface pairs.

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
   ├─→ AGENTS.md / llms.txt (generated, injected by `init`)
   └─→ editor completions   (JSON schema for html attribute completion)
```

Hand-maintained manifests drift within a month, and a drifted manifest is worse
than none — it makes the linter confidently wrong. So the build **fails** if the
CSS defines a selector the manifest does not declare, or vice versa. Docs and
agent guide are never written by hand.

### 7.2 The linter

`ulex-lint` over `.html`, and template/JSX text. No dependency on a DOM
implementation beyond a parser.

| Rule | Example | Severity |
|---|---|---|
| unknown attribute in namespace | `data-ulex-varient="danger"` | error |
| unknown value for known axis | `data-ulex-tone="primary"` | error + *did you mean `accent`?* |
| axis unsupported on component | `data-ulex-shape` on an alert | error |
| state invented | `data-ulex-active` | error → *use `aria-current`* |
| bare class from another library | `class="outline small"` | warn |
| missing accessible name | icon-only button | error |
| tone without a second channel | `<span data-ulex-tag data-ulex-tone="danger"></span>` | error |
| required structure missing | `data-ulex-field` with unassociated label | error |
| contrast regression in a theme | any token pair below floor | error |

`--level=aa` (default) or `--level=aaa`. `--fix` for the mechanical ones.

The contrast check is the same code path as `tools/contrast.mjs`, run over the
theme files in CI, so a palette edit that breaks AA fails the build rather than
shipping.

### 7.3 Agent-facing output

A generated `AGENTS.md` block, injected by `ulex init` using the marker-block
pattern helical already uses (`<!-- ULEX START -->` … `<!-- ULEX END -->`) so it can
be regenerated in place. It is exhaustive by construction: every component,
every axis, every legal value, the five state rules, and the sentence that
matters most — *any `data-ulex-*` attribute not listed here is invalid; run
`ulex-lint`.*

---

## 8. Component scope

**The built set is not listed here.** It is `spec/vocabulary.json`, rendered
into `AGENTS.md` by `make gen`, and `make check` fails if the CSS and the
manifest disagree. A prose list in this file would be a fourth place for the
same facts to drift, which is the thing the manifest exists to prevent.

What belongs here is the scoping *decisions*:

- **Deliberately excluded.** oat's tag input and upload, which are its heaviest
  JavaScript; oat's twelve-column grid, which the two layout primitives
  replace. The utility surface is closed at `stack` and `row` and will not grow
  — see §12.
- **Earns its place only from paratext or helical.** No component exists because
  a gallery would look thin without it. Every one so far is traceable to markup
  one of those two apps actually needed.
- **Still to come:** oat parity (toast, dropdown, breadcrumb, pagination,
  avatar, switch, skeleton, spinner) and the documentation profile. Both are
  tracked as tasks rather than described here.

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

Steal oat's build, which is genuinely good: `cat` the source CSS in a declared
order, `esbuild --minify`, report gzip size, no dependencies. Add:

- `vocabulary.json` validation against the built CSS
- contrast check over both themes, both profiles
- docs + `AGENTS.md` generation
- a size budget that fails the build if exceeded

Ship `dist/*.css`, `dist/*.js`, source, manifest, and the CLI. Usable by
`<link>` from a CDN with no toolchain.

---

## 10. Acceptance tests

Not a component gallery. Two real rebuilds:

1. **paratext's review UI**, whose ~60 lines of workaround CSS are the actual
   test. Target: near-zero custom CSS, and specifically zero JS measuring
   layout.
2. **helical's board**, in the `quiet` theme. Target: the dense data primitives
   (numeric mono cells, stacked bars, meters, stat figures, tone-driven tags)
   come from the library, not the app.

Plus, for every documented example: `ulex-lint --level=aa` clean, axe-core clean,
and no horizontal scroll at 320px.

---

## 11. Name

**ulex** — the genus of gorse, which is whin in Scotland: ubiquitous, spiky,
handsome, and famously flammable. Free on npm, on a two-letter prefix that
collides with nothing in the vocabulary (`sm`/`md`/`lg` are size *values*, not
prefixes).

`data-ulex-tone` reads as though it were about user experience, which is a
harmless accident and a memorable one. The namespace is reserved by this spec;
the linter treats every unrecognised `data-ulex-*` as an error, so an app using
`data-ulex-*` for its own purposes must either rename or configure an ignore
list.

Should the name ever change, the change is confined to:

- `prefix` and `name` in `spec/vocabulary.json` (everything generated follows)
- the `--ulex-*` token names and `data-ulex-*` attributes in source CSS
- the `ulex.*` layer names
- package name, CLI name, repo name

---

## 12. Open questions

Each is a task in `.helical/tasks/`, so a decision taken there closes it here
rather than leaving two records to disagree.

1. **Icons.** Out of scope, or a minimal set? Icon-only controls carry an
   accessible-name rule either way, and the linter already enforces it.
2. **APCA.** WCAG 2.2 ratios are the enforced standard here. Worth reporting
   APCA Lc alongside as advisory, since it models dark-mode thin text better?
3. **How much further does JS go?** — *partly settled.* Tabs and tooltip ship
   scripts, each because the platform genuinely cannot express the behaviour:
   a roving tabindex, and the three things 1.4.13 asks of a tooltip. Dropdown is
   the next candidate, and the popover API may make it unnecessary.

### Settled since first draft

- **Light `quiet`.** — *ULX-12, closed.* Designed against the contract rather
  than derived from the dark values: three text levels, edges split by duty,
  tones clearing 4.5:1 on every surface. What carries over is the character —
  blue-cast neutrals rather than pure grey, elevation as a step in lightness
  rather than a shadow, and "raised" still meaning closer to white, the same
  direction dark moves, so no component's surface logic changes. Passes at AA
  and at AAA; the tightest margin is `--ulex-text-subtle` at 4.82:1 against a
  4.5 floor. §6.
- **An emphasis axis.** — *ULX-2, closed.* A sixth axis,
  `data-ulex-emphasis="strong|normal|quiet"`, rather than a `quiet` value on
  `tone`. The cheaper option was rejected because it would have made the tone
  enum mean two things — meaning *and* loudness — and each axis meaning exactly
  one thing is the property the grammar exists to have. Declared on `cell`,
  `stat` and `prose`, which are the three places a need was actually
  demonstrated; it is not declared anywhere it is not consumed. See §3.3.
- **Density.** Removed. It was one `compact` switch, and it never earned its
  place: `quiet` is already dense by its own type scale, so compact-quiet
  barely differed from quiet, and the only real use — a denser table — was
  already said by `size="sm"`. The one example that used it set both on the
  same table, which is two ways to say one thing, the drift the grammar
  exists to prevent. Regional density is `size` on table, stack and row.
- **Soft fills.** The tint ceiling is a measured property of each palette, not a
  design preference, so it is a token the contrast checker verifies. At AAA it
  is `0%` and `soft` reads as `outline`.
- **The utility surface.** Closed at `stack` and `row`, both justified by two
  example pages independently hand-rolling them. Neither invents an axis.
