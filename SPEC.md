# Specification

> **Working name only.** `cascade` is a placeholder and so is the `cs` attribute
> prefix. Both are single-point changes — see [Renaming](#renaming).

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

Every attribute and every custom element carries the prefix. Working value:
`cs`.

- attributes: `data-cs-*`
- custom elements: `<cs-*>`
- CSS custom properties: `--cs-*` for the public token contract; `--_*` for
  internals, which are not API

Oat prefixes its custom elements (`ot-dropdown`, `ot-taginput`) but leaves its
attributes unprefixed (`data-variant`, `data-topnav`). Prefixing **both** is
what makes the central linter rule possible:

> Any `data-cs-*` attribute not in the manifest is an error.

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

Attributes only ever **refine** a default. A custom element (`<cs-toast-region>`)
is used only where no native element carries the semantics.

### 3.3 Axes

Five orthogonal axes. Each is a closed enum. The **same axis name means the same
thing on every component that supports it**, and the manifest declares which
component supports which axis.

| Attribute | Values | Meaning |
|---|---|---|
| `data-cs-tone` | `neutral` `accent` `danger` `success` `warning` `info` | semantic colour role |
| `data-cs-fill` | `solid` `soft` `outline` `ghost` | visual weight |
| `data-cs-size` | `sm` `md` `lg` | scale |
| `data-cs-shape` | `box` `pill` `square` | corner/aspect treatment |
| `data-cs-align` | `start` `center` `end` | inline alignment, where meaningful |

Defaults are always the first sensible value and never need writing.
Consequently:

```html
<button>Save</button>
<button data-cs-tone="danger">Delete</button>
<button data-cs-tone="danger" data-cs-fill="outline" data-cs-size="sm">Delete</button>
<span data-cs-badge data-cs-tone="success" data-cs-shape="pill">Passed</span>
```

An agent that has seen the first two can derive the third and fourth. That is
the whole point, and it is the property oat lacks.

### 3.4 Structural attributes

Layout and composition hooks are boolean-ish attributes named for the thing they
mark, not for how they look:

`data-cs-shell` `data-cs-nav` `data-cs-sidebar` `data-cs-main` `data-cs-card`
`data-cs-badge` `data-cs-tag` `data-cs-alert` `data-cs-field` `data-cs-group`
`data-cs-stat` `data-cs-bar` `data-cs-kbd` `data-cs-prose`

### 3.5 State is never invented

State comes from the platform. The library styles these and defines no
alternatives:

`disabled` · `[open]` · `[hidden]` · `:focus-visible` · `aria-current`
`aria-expanded` · `aria-selected` · `aria-invalid` · `aria-busy` · `aria-disabled`

There is no `data-cs-active`, no `data-cs-open`, no `.is-selected`. The linter
rejects state-shaped attributes in the namespace, and this is the rule that
keeps agent output aligned with assistive technology by construction: the thing
that makes it look selected is the same thing that announces it as selected.

### 3.6 Rejected alternative

A single space-separated attribute — `data-cs="button tone-danger fill-outline"` —
is more compact and equally lintable. Rejected because it collapses five
independent slots into one string: the agent must then get an internal
mini-grammar right, per-axis override in CSS needs `~=` gymnastics, and
`dataset.csTone` stops being readable from JS. Verbosity in generated markup is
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
  a profile — `--level=aaa` in the linter, `data-cs-level="aaa"` on `<html>`.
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
| 2.4.11 Focus Not Obscured | AA | `scroll-margin-block-start: var(--cs-nav-h)` on focusable content under a sticky nav |
| 2.5.8 Target Size (Minimum) | AA | every interactive target ≥ 24×24px, **including at the densest setting** |
| 2.5.5 Target Size (Enhanced) | AAA | ≥ 44×44px in the AAA profile |
| 1.4.4 Resize Text | AA | all type in `rem`; no `px` font sizes |
| 1.4.12 Text Spacing | AA | no fixed heights on text containers — `min-height` + padding only |
| 1.4.10 Reflow | AA | no horizontal scroll at 320px / 400% zoom; nav wraps |
| 2.3.3 Animation from Interactions | AAA | all transitions behind `prefers-reduced-motion` |
| 1.4.8 Visual Presentation | AAA | `--cs-measure` ≤ 80ch, line-height ≥ 1.5, paragraph spacing ≥ 2×, never justified |

**Density stops at the WCAG floor.** This is the one place the helical-style
theme is not free to be as tight as it likes: `data-cs-density="compact"` may
shrink padding and row height, but the computed interactive target never goes
below 24×24. If a design wants a 20px row, the row is not the target — a
padded child inside it is.

`--cs-nav-h` being a real token rather than a JS measurement is not a
convenience. It is what makes 2.4.11 satisfiable, and its absence is why
paratext measures the nav at runtime.

### 4.3 Enforced by the linter, per component

The manifest carries an `a11y` block per component, and these are errors:

- **Accessible name required** — icon-only button, icon-only nav item, `<dialog>`,
  `<nav>` when more than one is present, any control whose only content is an
  icon or glyph
- **Colour is never the sole channel** (1.4.1) — an element carrying
  `data-cs-tone` with no text content, `aria-label`, or non-colour differentiator
  is an error. This is exactly helical's colour-only status dots.
- **Required structure** — `data-cs-field` must associate a `<label>` with its
  control; tabs must be `role="tablist"`/`tab`/`tabpanel` with `aria-selected`
  and roving `tabindex`; a `data-cs-bar` needs `role="img"` plus a text summary
- **Correct live-region semantics by tone** — `data-cs-alert` with tone
  `danger`/`warning` requires `role="alert"`; with `neutral`/`info`/`success`,
  `role="status"`. Toasts render into a single `aria-live` region.
- **Never restyle a platform attribute globally** — the library must not
  transform `[title]`, `[alt]` or any other native affordance. Tooltips are
  opt-in `data-cs-tooltip` only, and must satisfy 1.4.13 (dismissible with
  Escape, hoverable, persistent). This rule exists specifically because oat's
  `[title]` transform is both a reflow bug (1.4.10) and a 1.4.13 failure.
- **Keyboard** — dialog focus trap must be Escape-escapable (2.1.2); no
  interaction may require dragging without a single-pointer alternative (2.5.7).

### 4.4 What is exempt

Stated explicitly so the checker does not fight the standard: 1.4.3 and 1.4.11
exempt inactive/disabled controls, pure decoration, and logotypes. Disabled
state is therefore the **only** legitimate home for genuinely low-contrast text.
A `--cs-text-faint` token that fails 4.5:1 does not get to exist for live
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
   set `--cs-shadow-*: none` without touching a component.
2. **A metadata type role.** helical uses mono for counts, IDs and timestamps as
   a semantic choice, not decoration. `--cs-font-meta` is a first-class role
   alongside `--cs-font-sans` and `--cs-font-mono`.
3. **Edges split by accessibility duty.** This is the important one, and it is
   forced by 1.4.11:

   | Token | Duty | Requirement |
   |---|---|---|
   | `--cs-edge-subtle` | decorative rule, table zebra separator | none |
   | `--cs-edge-control` | boundary of an input, outline button, checkbox | **≥ 3:1** |
   | `--cs-edge-strong` | emphasis border, active container | ≥ 3:1 |
   | `--cs-ring` | focus indicator | ≥ 3:1 vs component *and* adjacent bg |

   Neither oat nor helical makes this distinction — both have a single
   `--border`/`--line` used for both duties — and that single fact is why both
   fail 1.4.11 (§6). Splitting the token is what makes the theme both pretty and
   conformant: the hairline stays a hairline where it is decoration, and gets
   real contrast where it is a control boundary.

Otherwise the contract follows oat's shape, which is good: a `--cs-space-*`
scale, `--cs-radius-*`, `--cs-text-*` with `clamp()`, weights, transitions,
z-index. Plus `--cs-nav-h`, `--cs-row-h`, `--cs-measure`, `--cs-density`.

Layers stay as oat has them — `@layer cs.theme, cs.base, cs.components,
cs.utilities` — namespaced, so app CSS beats library CSS without `!important`.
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
| `--cs-edge-control` | `#33383f` (1.17) | `#6c7685` | 3.01 |
| `--cs-edge-strong` | `#454b54` (1.57) | `#6c7684` | 3.00 |
| `--cs-accent-edge` | `#33507c` (1.70) | `#4c76b5` | 3.01 |
| `--cs-text-subtle` | `#7b818c` (3.53) | `#8e949d` | 4.52 |
| `--cs-text-dim` | `#9aa0ab` | unchanged | 5.26 |
| `--cs-accent` | `#7fb0ff` | unchanged | 6.29 |

`--cs-edge-subtle` keeps `#33383f` — as decoration it has no contrast duty, so
the hairline look survives intact where it is only a hairline.

AAA profile: `--cs-text-dim` → `#b4b9c1` (7.01), `--cs-text-subtle` → `#b5b9bf`
(7.01).

**`plain` (light)** — surfaces `#ffffff` `#fafafa` `#f4f4f5`

| Token | Was | Now | Ratio |
|---|---|---|---|
| `--cs-edge-control` | `#d4d4d8` (1.42) | `#8c8c97` | 3.03 |
| `--cs-text-subtle` | `#a1a1aa` (2.33) | `#6f6f7b` | 4.51 |
| `--cs-text-dim` | `#71717a` (4.40) | `#6f6f78` | 4.53 |

AAA profile: `--cs-text-dim` → `#3f3f45`, `--cs-text-subtle` → `#525259`, and
all four semantic tones darken (`danger` `#a02020`, `success` `#006026`,
`warning` `#7e4400`, `info` `#1d5780`).

**`plain` (dark)** — surfaces `#09090b` `#18181b` `#1e1e21`

| Token | Was | Now | Ratio |
|---|---|---|---|
| `--cs-edge-control` | `#52525b` (2.15) | `#686873` | 3.02 |
| `--cs-text-subtle` | `#71717a` (3.44) | `#85858e` | 4.55 |

AAA profile: `--cs-text-dim` → `#c4c4cb`, `--cs-text-subtle` → `#a8a8ae`,
`--cs-tone-danger` → `#f58a85`.

### 6.3 What AAA actually costs

Running the AAA profile produced two findings worth recording, because they
constrain the design rather than the palette:

1. **The three-level text hierarchy collapses.** Solved independently at 7:1,
   `--cs-text-dim` and `--cs-text-subtle` land within a hair of each other in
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

`cs-lint` over `.html`, and template/JSX text. No dependency on a DOM
implementation beyond a parser.

| Rule | Example | Severity |
|---|---|---|
| unknown attribute in namespace | `data-cs-varient="danger"` | error |
| unknown value for known axis | `data-cs-tone="primary"` | error + *did you mean `accent`?* |
| axis unsupported on component | `data-cs-shape` on an alert | error |
| state invented | `data-cs-active` | error → *use `aria-current`* |
| bare class from another library | `class="outline small"` | warn |
| missing accessible name | icon-only button | error |
| tone without a second channel | `<span data-cs-tag data-cs-tone="danger"></span>` | error |
| required structure missing | `data-cs-field` with unassociated label | error |
| contrast regression in a theme | any token pair below floor | error |

`--level=aa` (default) or `--level=aaa`. `--fix` for the mechanical ones.

The contrast check is the same code path as `tools/contrast.mjs`, run over the
theme files in CI, so a palette edit that breaks AA fails the build rather than
shipping.

### 7.3 Agent-facing output

A generated `AGENTS.md` block, injected by `cs init` using the marker-block
pattern helical already uses (`<!-- CS START -->` … `<!-- CS END -->`) so it can
be regenerated in place. It is exhaustive by construction: every component,
every axis, every legal value, the five state rules, and the sentence that
matters most — *any `data-cs-*` attribute not listed here is invalid; run
`cs-lint`.*

---

## 8. Component scope

**v1 — earns its place from paratext or helical:**
shell (nav + sidebar + main, with `--cs-nav-h` published) · button · button group ·
link · field set (input, select, textarea, checkbox, radio, switch) · table
(incl. numeric/mono cells) · card · badge · tag/chip · alert · toast · dialog ·
details/accordion · tabs · breadcrumb · progress · meter · stacked bar · stat
figure · kbd · spinner · skeleton · prose block · visually-hidden

**v2 — only on demand:** dropdown/menu · tooltip (opt-in) · pagination · avatar ·
tag input · upload · combobox

### 8.1 The shell is one primitive

Nav, sidebar, main and their sticky offsets are a single coordinated layout, not
three components that each assume they are alone. This is the direct lesson of
paratext: oat's topnav and sidebar are separately styled, so the app had to
discover the nav's height itself. The shell publishes `--cs-nav-h` and
`--cs-sidebar-w`, wraps at narrow widths without horizontal scroll, and marks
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

Plus, for every documented example: `cs-lint --level=aa` clean, axe-core clean,
and no horizontal scroll at 320px.

---

## 11. Renaming

The name and prefix are placeholders. Changing them touches:

- `prefix` in `spec/vocabulary.json` (everything generated follows)
- the `--cs-*` token names and `data-cs-*` attributes in source CSS
- the `cs.*` layer names
- package name, CLI name, repo name

Prefix constraints: 2–3 characters, reads well in `data-XX-tone`, not an
existing HTML/ARIA prefix, and available on npm.

---

## 12. Open questions

1. **Light `quiet`.** Design work, not derivation. Ship dark-only first?
2. **Density levels.** One `compact` switch, or a `--cs-density` scalar?
   Scalar is elegant and much harder to hold at the 24px target floor.
3. **How far does JS go?** Tabs and toasts genuinely need it. Does the library
   ship a dropdown, or point at the popover API?
4. **Icons.** Out of scope, or a minimal set? Icon-only controls have an
   accessible-name rule either way.
5. **APCA.** WCAG 2.2 ratios are the enforced standard here. Worth reporting
   APCA Lc alongside as advisory, since it models dark-mode thin text better?
