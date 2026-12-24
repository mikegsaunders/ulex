<!-- ULEX START -->
## ulex

This repository builds ulex, an HTML and CSS UI library designed so you can
compose markup you have not seen an example of and be right, with a linter to
confirm it.

Build pages from the vocabulary below: semantic elements first, then the
`data-ulex-*` attributes listed here. The vocabulary is closed, so the linter
reports any `data-ulex-*` attribute it does not list; that is how it catches
a misspelling or a guess before it reaches a page. Classes from other libraries
have no effect here, for the same reason.

After writing markup, run `node tools/lint.mjs <paths>` and fix what it
reports. Its messages name the attribute, axis or component to use instead.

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

### State comes from the platform

Express state with the attributes and pseudo-classes the platform already has:

`disabled` · `open` · `hidden` · `aria-current` · `aria-expanded` · `aria-selected` · `aria-invalid` · `aria-busy` · `aria-disabled` · `:focus-visible`

These are what assistive technology announces, so styling the same hook keeps
what a component looks like and what it announces in step. A state attribute of
the library's own, such as `data-ulex-active`, would show a state nobody hears,
and the linter reports one.

### No inline style

Appearance comes from axes and components, so it stays consistent and
contrast-checked. Use `style` only for a component's declared inputs —
per-element values that cannot be an axis:

- **skeleton** `--ulex-skeleton-w` — the placeholder's width, as any CSS length or percentage; defaults to the full width
- **barSegment** `--ulex-bar-part` — this segment's share of the bar, as a plain number; the bar sums them

```html
<span data-ulex-bar-segment data-ulex-tone="info" style="--ulex-bar-part: 148"></span>  <!-- an input: fine -->
<p style="color: red">…</p>                                                           <!-- lint error -->
```

If a design needs something the axes and components cannot express, raise it as
a gap in the library; a patch in the markup would bypass the contrast checks
that every axis value has passed.

### Extending

When a page needs something the vocabulary does not have, declare it as an
extension component rather than writing page CSS. An extension is declared the
way ulex declares its own components, so the linter and this guide can read it:

```json
// ulex.extend.json, beside or above the pages that use it
{
  "prefix": "app",
  "css": ["ext/app.css"],
  "components": {
    "lanes": { "match": ["[data-app-lanes]"], "axes": ["size"] }
  }
}
```

```css
/* ext/app.css */
@layer ulex.extensions {
  [data-app-lanes] { display: grid; gap: var(--ulex-space-4); color: var(--ulex-text); }
}
```

The build holds extension CSS to four things, each for a reason:

- it sits in `@layer ulex.extensions`, so it layers predictably above the library
- every selector targets the extension's own `data-<prefix>-*` attributes, so it
  cannot restyle core components or bare elements
- every colour is a `--ulex-*` token, so every colour it uses has already passed
  the contrast checks
- it reads only core tokens, the axis properties, and its own `--<prefix>-*` inputs

Markup uses attributes rather than classes throughout — the linter reports a
class anywhere except `language-*` on `<code>` — and page `<style>` blocks
are reported too, since the build cannot check them. The extension's namespace
is closed in the same way as `data-ulex-*`.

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
| **toast** | `[data-ulex-toast]` | tone | live-role-by-tone, tone-second-channel, dismissible |
| **field** | `[data-ulex-field]` | size, tone | label-association, error-message-linked, control-edge-contrast, no-placeholder-as-label |
| **switch** | `input[type="checkbox"][role="switch"]` | size | requires-name, target-size |
| **shell** | `[data-ulex-shell]` | — | nav-name-when-multiple, current-page, focus-not-obscured, reflow, skip-link |
| **breadcrumb** | `nav[data-ulex-breadcrumb]` | — | requires-name, requires-current, requires-element |
| **pagination** | `nav[data-ulex-pagination]` | size | requires-name, requires-current |
| **dialog** | `dialog` | size | dialog-name, escape-closes, focus-returns |
| **dropdown** | `[popover][role="menu"]` | — | menu-keyboard, requires-name |
| **table** | `table` | size | — |
| **stack** | `[data-ulex-stack]` | size, align | — |
| **row** | `[data-ulex-row]` | size, align | — |
| **card** | `[data-ulex-card]`, `a[data-ulex-card]` | tone, fill, size | tone-second-channel |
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
| **tabs** | `[role="tablist"]` | size | aria-pattern, roving-tabindex |
| **prose** | `[data-ulex-prose]` | size, emphasis | measure, never-justified |
| **visuallyHidden** | `[data-ulex-visually-hidden]` | — | — |
| **skipLink** | `[data-ulex-skip-link]` | — | targets-main, visible-on-focus |
| **tooltip** | `[data-ulex-tooltip]` | — | dismissible, hoverable, no-global-title |

### Documentation module

For documentation pages only, and loaded separately — `ulex-docs.css` and
`ulex-docs.js` — so other pages carry none of it. It adds docs navigation,
admonitions and code blocks with copy, line numbers and syntax highlighting.

| component | matches | axes | must have |
|---|---|---|---|
| **admonition** | `[data-ulex-admonition]` | tone | requires-slot, tone-second-channel |
| **toc** | `nav[data-ulex-toc]` | — | requires-name |
| **navTree** | `nav[data-ulex-nav-tree]` | — | requires-name, requires-current |
| **pager** | `nav[data-ulex-pager]` | — | requires-name |
| **code** | `[data-ulex-code]` | — | requires-element, scrollable-region |

### Root attributes

- `data-ulex-theme`: `lichen` · `granite` · `chalk`
- `data-ulex-mode`: `light` · `dark`

Set these on `<html>`. `lichen` and `granite` are dark themes, and follow the
browser: a reader who prefers light gets `chalk`. `data-ulex-mode` overrides the
browser, which is what a page's own light/dark button sets. A region can carry
`data-ulex-theme` too, and is then exactly the theme named.

### Accessibility

WCAG 2.2 level AA is a build gate, with text contrast held to
AAA (7:1). In practice: give every toned element text or a label as well as its
colour, give icon-only controls an `aria-label` (a glyph is not a name), and
keep low contrast for disabled controls, which the standard exempts.

### Commands

```bash
make check     # drift, contrast, lint, tests — run before pushing
make gen       # regenerate the axis matrix and this file from the manifest
make size      # built CSS, raw and gzipped
```

### Where things live

- `SPEC.md` — the reasoning behind all of the above
- `spec/vocabulary.json` — the single source of truth. Change it before the
  CSS; `make check` fails while the two disagree
- `src/css/` — the token contract, the three themes and the components
- `hc ls` — the backlog, kept in the helical workspace rather than here

To add a component, declare it in the manifest and then write its CSS. The
drift check fails on either one alone, because a component the manifest does
not know is one the linter cannot check.
<!-- ULEX END -->
