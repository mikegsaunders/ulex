<!-- ULEX START -->
## ulex

This repository builds **ulex**, an HTML + CSS UI library. Its whole point is
that you can compose markup you have never seen an example of and be right —
and that a linter proves it.

**The one rule:** any `data-ulex-*` attribute not listed below is an error.
Run `node tools/lint.mjs <paths>` and fix what it says. Do not invent
attributes, and do not reach for another library's class names.

### Axes

Each is a closed set. An axis means the same thing on every component that
supports it, so a value you have seen on one moves to another unchanged.
Defaults never need writing.

| attribute | values | default |
|---|---|---|
| `data-ulex-tone` | `neutral` · `accent` · `danger` · `success` · `warning` · `info` | `neutral` |
| `data-ulex-emphasis` | `strong` · `normal` · `quiet` | `normal` |
| `data-ulex-fill` | `solid` · `soft` · `outline` · `ghost` | `solid` |
| `data-ulex-size` | `sm` · `md` · `lg` | `md` |
| `data-ulex-shape` | `box` · `pill` · `square` | `box` |
| `data-ulex-align` | `start` · `center` · `end` | `start` |

```html
<button>Save</button>
<button data-ulex-tone="danger">Delete</button>
<button data-ulex-tone="danger" data-ulex-fill="outline" data-ulex-size="sm">Delete</button>
```

### State is never invented

State comes from the platform. These are the only hooks:

`disabled` · `open` · `hidden` · `aria-current` · `aria-expanded` · `aria-selected` · `aria-invalid` · `aria-busy` · `aria-disabled` · `:focus-visible`

There is no `data-ulex-active`, no `data-ulex-open`, no `.is-selected`.
The thing that makes it look selected must be the thing that announces it.

### No inline style

`style` is not part of the vocabulary. It may set only a component's declared
**inputs** — a per-element value that cannot be an axis — and nothing else:

- **skeleton** `--ulex-skeleton-w` — the placeholder's width, as any CSS length or percentage; defaults to the full width
- **barSegment** `--ulex-bar-part` — this segment's share of the bar, as a plain number; the bar sums them

```html
<span data-ulex-bar-segment data-ulex-tone="info" style="--ulex-bar-part: 148"></span>  <!-- an input: fine -->
<p style="color: red">…</p>                                                           <!-- lint error -->
```

If a design needs something the axes and components cannot say, that is a gap
in the library to raise, not something to patch in the markup.

### Components

Bare semantic markup is always valid: `<button>`, `<table>`, `<dialog>`,
`<details>` are styled with no attributes at all. Attributes only refine.

| component | matches | axes | must have |
|---|---|---|---|
| **button** | `button`, `a[data-ulex-button]`, `input[type=submit]`, `input[type=button]`, `input[type=reset]` | tone, fill, size, shape | icon-only-name, no-fixed-height, anchor-needs-href, accessible-name |
| **buttonGroup** | `[data-ulex-group="button"]` | size | group-name, no-li-wrapper |
| **badge** | `[data-ulex-badge]` | tone, fill, size, shape | tone-second-channel |
| **tag** | `[data-ulex-tag]` | tone, fill, size, shape | tone-second-channel |
| **alert** | `[data-ulex-alert]` | tone, fill | live-role-by-tone, tone-second-channel |
| **admonition** | `[data-ulex-admonition]` | tone | requires-slot, tone-second-channel |
| **toast** | `[data-ulex-toast]` | tone | live-role-by-tone, tone-second-channel, dismissible |
| **field** | `[data-ulex-field]` | size, tone | label-association, error-message-linked, control-edge-contrast, no-placeholder-as-label |
| **switch** | `input[type="checkbox"][role="switch"]` | size | requires-name, target-size |
| **shell** | `[data-ulex-shell]` | — | nav-name-when-multiple, current-page, focus-not-obscured, reflow, skip-link |
| **toc** | `nav[data-ulex-toc]` | — | requires-name |
| **navTree** | `nav[data-ulex-nav-tree]` | — | requires-name, requires-current |
| **breadcrumb** | `nav[data-ulex-breadcrumb]` | — | requires-name, requires-current, requires-element |
| **pagination** | `nav[data-ulex-pagination]` | size | requires-name, requires-current |
| **pager** | `nav[data-ulex-pager]` | — | requires-name |
| **dialog** | `dialog` | size | dialog-name, escape-closes, focus-returns |
| **dropdown** | `[data-ulex-dropdown]` | — | requires-slot, menu-keyboard |
| **dropdownMenu** | `[data-ulex-dropdown-menu]` | — | requires-name |
| **table** | `table` | size | — |
| **stack** | `[data-ulex-stack]` | size, align | — |
| **row** | `[data-ulex-row]` | size, align | — |
| **card** | `[data-ulex-card]`, `a[data-ulex-card]` | tone, fill, size | tone-second-channel |
| **code** | `[data-ulex-code]` | — | requires-element, scrollable-region |
| **kbd** | `kbd` | — | — |
| **avatar** | `[data-ulex-avatar]` | size, shape | requires-name |
| **avatarGroup** | `[data-ulex-group="avatar"]` | size | requires-name |
| **accordion** | `details` | size | requires-element |
| **progress** | `progress` | tone, size | accessible-name |
| **skeleton** | `[data-ulex-skeleton]` | — | requires-attribute |
| **spinner** | `[data-ulex-spinner]` | size, tone | requires-attribute |
| **meter** | `meter` | tone, size | accessible-name |
| **cell** | `[data-ulex-cell]` | tone, emphasis | tone-second-channel |
| **bar** | `[data-ulex-bar]` | size | graphic-alt, requires-slot |
| **barSegment** | `[data-ulex-bar-segment]` | tone | — |
| **stat** | `[data-ulex-stat]` | tone, size, emphasis | requires-slot |
| **tabs** | `[data-ulex-tabs]` | size | aria-pattern, roving-tabindex |
| **prose** | `[data-ulex-prose]` | size, emphasis | measure, never-justified |
| **visuallyHidden** | `[data-ulex-visually-hidden]` | — | — |
| **skipLink** | `[data-ulex-skip-link]` | — | targets-main, visible-on-focus |
| **tooltip** | `[data-ulex-tooltip]` | — | dismissible, hoverable, no-global-title |

### Root attributes

- `data-ulex-theme`: `plain` · `quiet`
- `data-ulex-mode`: `light` · `dark`
- `data-ulex-level`: `aa` · `aaa`

### Accessibility

WCAG WCAG 2.2 level **AA** is an enforced build gate, not an
aspiration; an opt-in AAA profile exists. Colour is never the only channel, a
glyph is not an accessible name, and low contrast is legitimate only on
disabled controls.

### Commands

```bash
make check     # drift, contrast at AA and AAA, lint, tests — run before pushing
make gen       # regenerate the axis matrix and this file from the manifest
make size      # built CSS, raw and gzipped
```

### Where things live

- `SPEC.md` — the reasoning behind all of the above, and the open questions
- `spec/vocabulary.json` — the single source of truth; **edit this first**,
  then the CSS. `make check` fails if they disagree
- `src/css/` — components; `themes/` — token sets
- `.helical/tasks/` — the backlog, as markdown

Adding a component means adding it to the manifest **and** the CSS. The drift
check exists because either one alone is a bug.
<!-- ULEX END -->
