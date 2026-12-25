---
name: ulex
description: Write and edit HTML with the ulex UI library — semantic elements refined by a closed set of data-ulex-* attributes, checked by a linter. Use this whenever you build or change UI markup in a project that uses ulex (you will see data-ulex-* attributes, ulex.css, or a ulex.extend.json), whether that is a page, form, table, dashboard, dialog, navigation or documentation page, and whenever the ulex linter reports errors — even if the request does not mention ulex by name.
---

# ulex

ulex is an HTML and CSS UI library built so that markup can be written
correctly without having seen an example of it, and checked by a linter. It
has one way to say each thing, which is what makes it predictable: a semantic
element, refined where needed by a small, closed vocabulary of attributes.

## How to work

1. **Start from semantic HTML.** `<button>`, `<table>`, `<dialog>`,
   `<details>`, `<progress>`, `<meter>`, `<nav>`, `<kbd>`, `<pre>` and form
   controls are styled with no attributes at all, and are usually most of a page.
2. **Refine with the vocabulary below** — axes to vary a component, component
   attributes where no element carries the meaning. Every attribute an agent
   may use is listed here or in the reference files.
3. **Lint, and fix what it reports.** Run `npx @ulex/core lint <files>` (in the
   ulex repository itself, `node tools/lint.mjs <files>`). Its messages name
   the attribute, axis or component to use instead, so a fix is usually one
   edit. Repeat until it reports nothing. Where a framework or template writes
   the HTML, check the rendered page instead: load `@ulex/core/ulex-check.js`
   in a test or in development, and `ulex.check()` returns the same findings.

## The principles, and why they hold

- **Semantic elements first.** The element already tells assistive technology
  what something is, so styling it directly keeps the look and the meaning in
  step.
- **A closed vocabulary.** Every attribute is prefixed `data-ulex-`, so the
  linter can report one it does not know — a misspelling or a guess is caught
  rather than silently ignored.
- **Axes compose.** An axis means the same thing on every component that takes
  it, so a value seen on one component moves to another unchanged, and axes
  combine freely: tone, fill, size and shape together are always valid.
- **State comes from the platform** — `disabled`, `open`, `hidden`, `aria-current`, `aria-expanded`, `aria-selected`, `aria-invalid`, `aria-busy`, `aria-disabled`, `:focus-visible`.
  These are what assistive technology announces, so styling the same hooks
  keeps what a component shows and what it announces in agreement.
- **Style only through the vocabulary.** Markup has no classes and pages have
  no `<style>` blocks, because the build could not check them for contrast or
  consistency. `style` is used only for a component's declared inputs (below).
  When a design needs something the vocabulary lacks, declare an extension —
  see [references/extending.md](references/extending.md).

## Axes

| axis | attribute | values | default |
|---|---|---|---|
| tone | `data-ulex-tone` | `neutral` · `accent` · `danger` · `success` · `warning` · `info` | `neutral` |
| emphasis | `data-ulex-emphasis` | `strong` · `normal` · `quiet` | `normal` |
| fill | `data-ulex-fill` | `solid` · `soft` · `outline` · `ghost` | `solid` |
| size | `data-ulex-size` | `sm` · `md` · `lg` | `md` |
| shape | `data-ulex-shape` | `box` · `pill` · `square` | `box` |
| align | `data-ulex-align` | `start` · `center` · `end` | `start` |

`tone` is what something means (danger, success); `emphasis` is how loudly it
says it. They combine: a quiet danger figure is both. Defaults never need
writing.

```html
<button>Save</button>
<button data-ulex-tone="danger">Delete</button>
<button data-ulex-tone="danger" data-ulex-fill="outline" data-ulex-size="sm">Delete one</button>
<td data-ulex-cell="numeric" data-ulex-emphasis="quiet">0</td>
```

A page's main action is a plain `<button>`, and the ones beside it are
`outline`. Keep a tone for a button that means something, such as `danger`.

## Core components

Each links to its entry in [references/components.md](references/components.md),
which has a worked example and the accessibility requirements the linter
checks.

| component | write it as | axes |
|---|---|---|
| [button](references/components.md#button) | `button`, `a[data-ulex-button]`, `input[type=submit]`, `input[type=button]`, `input[type=reset]` | tone, fill, size, shape |
| [button group](references/components.md#button-group) | `[data-ulex-group="button"]` | size |
| [badge](references/components.md#badge) | `[data-ulex-badge]` | tone, fill, size, shape |
| [tag](references/components.md#tag) | `[data-ulex-tag]` | tone, fill, size, shape |
| [alert](references/components.md#alert) | `[data-ulex-alert]` | tone, fill |
| [toast](references/components.md#toast) | `[data-ulex-toast]` | tone |
| [field](references/components.md#field) | `[data-ulex-field]` | size, tone |
| [switch](references/components.md#switch) | `input[type="checkbox"][role="switch"]` | size |
| [shell](references/components.md#shell) | `[data-ulex-shell]` | — |
| [breadcrumb](references/components.md#breadcrumb) | `nav[data-ulex-breadcrumb]` | — |
| [pagination](references/components.md#pagination) | `nav[data-ulex-pagination]` | size |
| [dialog](references/components.md#dialog) | `dialog` | size |
| [dropdown](references/components.md#dropdown) | `[popover][role="menu"]` | — |
| [table](references/components.md#table) | `table` | size |
| [stack](references/components.md#stack) | `[data-ulex-stack]` | size, align |
| [row](references/components.md#row) | `[data-ulex-row]` | size, align |
| [card](references/components.md#card) | `[data-ulex-card]`, `a[data-ulex-card]` | tone, fill, size |
| [kbd](references/components.md#kbd) | `kbd` | — |
| [avatar](references/components.md#avatar) | `[data-ulex-avatar]` | size, shape |
| [avatar group](references/components.md#avatar-group) | `[data-ulex-group="avatar"]` | size |
| [accordion](references/components.md#accordion) | `details` | size |
| [progress](references/components.md#progress) | `progress` | tone, size |
| [skeleton](references/components.md#skeleton) | `[data-ulex-skeleton=line]`, `[data-ulex-skeleton=block]` | — |
| [spinner](references/components.md#spinner) | `[data-ulex-spinner]` | size, tone |
| [meter](references/components.md#meter) | `meter` | tone, size |
| [cell](references/components.md#cell) | `[data-ulex-cell]` | tone, emphasis |
| [bar](references/components.md#bar) | `[data-ulex-bar]` | size |
| [bar segment](references/components.md#bar-segment) | `[data-ulex-bar-segment]` | tone |
| [stat](references/components.md#stat) | `[data-ulex-stat]` | tone, size, emphasis |
| [tabs](references/components.md#tabs) | `[role="tablist"]` | size |
| [prose](references/components.md#prose) | `[data-ulex-prose]` | size, emphasis, align |
| [visually hidden](references/components.md#visually-hidden) | `[data-ulex-visually-hidden]` | — |
| [skip link](references/components.md#skip-link) | `[data-ulex-skip-link]` | — |
| [tooltip](references/components.md#tooltip) | `[data-ulex-tooltip]` | — |

**Inputs** — the only properties `style` may set, each on its own component:

- skeleton: `--ulex-skeleton-w` — the placeholder's width, as any CSS length or percentage; defaults to the full width
- bar segment: `--ulex-bar-part` — this segment's share of the bar, as a plain number; the bar sums them

## Accessibility the linter checks

The themes give text AAA contrast (7:1), and the linter holds markup to
WCAG 2.2 AA. In practice:

- give a toned element text or a label as well as its colour
- give an icon-only control an `aria-label`, since a glyph is not a name
- label every form control, with `<label for>` or by wrapping it
- name every `<nav>` when a page has more than one, and mark the current item
  with `aria-current="page"`
- give a graphic such as a stacked bar `role="img"` and a name stating its values
- choose an alert's role by its tone: `role="alert"` for danger and warning,
  `role="status"` otherwise

## Setting up a page

Load `ulex.css` and, if the page uses tabs, tooltips, menus or toasts, `ulex.js`. Page-wide
choices go on `<html>`: `data-ulex-theme` (`lichen` · `granite` · `chalk`), `data-ulex-mode` (`light` · `dark`).

`lichen` and `granite` are dark themes that follow the browser: a reader who
prefers light gets `chalk`. `data-ulex-mode` overrides that, and is what a
page's own light/dark button sets. Name `chalk` for a page that is always light.
A region can name a theme too, and gets exactly that one.

The themes differ in colour and character and share one scale of text and
spacing, so a page needs no changes to move between them. When one part of a
page is too loose, such as a long table, put `data-ulex-size="sm"` on that
part; the rest needs no size at all.

For documentation pages there is an opt-in module with admonitions, code
blocks, a table of contents, a nav tree and a pager — see
[references/docs-module.md](references/docs-module.md).
