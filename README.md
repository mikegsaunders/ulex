# ulex

Latin for gorse — *whin*, in Scotland. Everywhere, beautiful, spiky, flammable.

A lightweight, opinionated HTML + CSS UI component library with two themes,
designed so that **an agent can write correct markup without having seen an
example**, and a linter can prove it did.

> Pre-alpha. The grammar, the accessibility contract, both themes, the linter,
> and every component the vocabulary declares now exists. Remaining work is
> oat parity (toast, dropdown, breadcrumb, pagination, avatar, switch) and the
> documentation profile.

## Why

Oat is close to what I want — semantic, tiny, no dependencies — but agents
guess at it, because it mixes three parallel mechanisms (`data-variant`, bare
classes, semantic elements) with no derivable rule for choosing between them.
`<button data-variant="success">` parses, validates, renders as a primary
button and reports nothing.

The fix is a **closed, orthogonal, prefixed vocabulary** plus a linter that
treats any unrecognised `data-ulex-*` attribute as an error.

```html
<button>Save</button>
<button data-ulex-tone="danger">Delete</button>
<button data-ulex-tone="danger" data-ulex-fill="outline" data-ulex-size="sm">Delete</button>
```

Five axes — `tone`, `fill`, `size`, `shape`, `align` — each a closed enum,
meaning the same thing on every component that supports it. State is never
invented: `disabled`, `aria-current`, `aria-expanded`, `[open]`.

## Accessibility

**WCAG 2.2 AA is an enforced floor**, checked in CI, not an aspiration. An
opt-in AAA profile is available where AAA is actually achievable.

Both source palettes fail AA today, in the same two places:

| | Token | Ratio | Needs |
|---|---|---|---|
| helical | `--line` on `--bg` | 1.17:1 | 3:1 (1.4.11) |
| oat light | `--border` on `#fff` | 1.42:1 | 3:1 (1.4.11) |
| helical | `--text-faint` on `--surface` | 3.97:1 | 4.5:1 (1.4.3) |
| oat light | `--faint-foreground` on `#fff` | 2.33:1 | 4.5:1 (1.4.3) |

Both causes are structural rather than cosmetic: a single border token doing
two jobs with different contrast duties, and a "faint" text token used for live
content it is not contrast-legal for. See [SPEC.md §5](SPEC.md#5-token-contract).

```
$ node tools/contrast.mjs --level=aa
OK  108/108 pairs pass at level AA

$ node tools/contrast.mjs --level=aaa
OK  108/108 pairs pass at level AAA
```

## The linter

`ulex-lint` derives every rule from the manifest, so the two cannot drift. The
central rule is only possible because the namespace is prefixed:

> any `data-ulex-*` attribute the manifest does not declare is an error.

Without a prefix a linter can validate the values of attributes it knows, but
can never detect an *invented* attribute — which is the failure mode that
started this project.

```
$ node tools/lint.mjs test/fixtures/bad.html

    16:5   error  unknown-attribute
         `data-ulex-varient` is not in the vocabulary. Oat's `variant` maps to `data-ulex-tone`.
    19:5   error  unknown-value
         `primary` is not a valid data-ulex-tone. Allowed: neutral, accent, danger, success, warning, info.
    22:5   error  axis-unsupported
         alert does not support `shape`. Supported here: tone, fill.
    27:5   error  invented-state
         `data-ulex-active` invents a state. Use the platform: disabled, open, hidden, aria-current, …
    30:5   error  tone-second-channel [1.4.1]
         carries a tone but no text, aria-label or other non-colour channel.
    33:5   error  missing-accessible-name [4.1.2]
         <button> has no accessible name -- "&#9881;" is a glyph, not a label.
```

Accessibility rules are part of the same pass, not a separate axe run: tone
without a second channel, missing accessible names, unassociated labels,
unnamed sibling `<nav>`s, `[title]` pressed into service as a tooltip.

Some rules are pairings the manifest declares and the linter reads generically.
An alert's tone chooses its live-region role — `danger` and `warning` announce
as `role="alert"`, everything else as `role="status"` — because a tone that
looks urgent while announcing politely is a lie to one set of users.

## Axes compose

Five axes, each a closed enum, meaning the same thing on every component that
supports them. `examples/matrix.html` is generated from the manifest and
contains **every legal combination of every component** — 672 of them across
button, badge, tag and alert — and is linted in CI, so "any composition of the
vocabulary is valid" is checked rather than asserted. Add a tone, or an axis to
a component, and the matrix grows to cover it.

The tone mapping lives in `src/css/02-axes.css`, not inside any component,
because an axis is cross-cutting: all four components read the same four
internal properties, so `tone` means exactly the same thing on each. That is
what lets an agent move a value it has seen on one component onto another and
be right.

The `fill` axis turned out to constrain the palette rather than the reverse.
`soft` tints a surface with the tone it also uses for the label, so the tint
erodes the contrast it depends on. The ceiling is a measured property of each
palette, not a design preference:

| theme | max soft tint | bound by |
|---|---|---|
| plain / light | 8% | danger |
| quiet / dark | 12% | danger |
| plain / dark | 21% | danger |

At AAA the tones sit on the 7:1 threshold, so any tint at all drops them below
it — `--ulex-fill-soft-mix` is `0%` there and `soft` reads as `outline`. The
checker reconstructs `color-mix()` exactly and verifies all 180 pairs.

## The shell

Nav, sidebar and main are one primitive, because three components that each
assume they are alone is how paratext ended up measuring oat's nav in
JavaScript. The shell publishes `--ulex-nav-h`, which 2.4.11 Focus Not
Obscured needs to be known in CSS.

Keeping that honest is the design problem: a nav that *wraps* is taller than
its token says. Rather than measure, the shell removes the case — above the
breakpoint the nav is one row and sticky, below it the nav wraps and is not
sticky, so the offset is only consulted when it is known to be true.

## Dense data

Table, stacked bar and stat are built against what helical's board actually
needs. Numeric columns are why `--ulex-font-meta` is a semantic role rather
than decoration: figures want tabular numerals and a monospaced face so digits
line up down the column, and a theme that maps meta to mono gets that
everywhere at once.

A bar is a graphic, so 1.1.1 applies — `role="img"` and a name stating the
values as text, both required by the linter. Its segments are exempt from the
colour-alone rule, because children of `role="img"` are presentational: the
graphic's name replaces its subtree, so text on a segment would never be
announced.

Sticky table headers offset themselves by `--ulex-nav-h`, which is the payoff
for the shell publishing it.

## Layout primitives, and why there are only two

`data-ulex-stack` and `data-ulex-row` are the entire utility surface, and it is
not going to grow. They are here because both example pages independently
hand-rolled the same two things in page CSS — that duplication is evidence.
oat's `.mt-2` / `.mb-6` / `.p-4` sprawl is not, so it is not here.

Neither invents an axis: gap comes from `size` and horizontal placement from
`align`, both meaning what they already mean elsewhere. That gave `align` its
first consumer.

## The only two scripts

Tabs and tooltip are the sole components that need JavaScript, and both earn
it. Tabs manage a roving tabindex and can sync across groups — choose Python
in one code block and every block on the page follows, remembered next visit.
Tooltip exists because 1.4.13 asks for three behaviours CSS cannot provide:
dismissible with Escape *without moving focus*, hoverable, and persistent.

Neither invents state. Tabs are `aria-selected` and `[hidden]`; the scripts set
no class of their own. With no script at all, every tab panel stays visible
under its tab — nothing is hidden behind a control that no longer works, which
is the failure mode of hiding panels in the markup.

`test/browser.test.mjs` drives both in Chrome, including the no-script case.
It needs no packages installed: `test/cdp.mjs` is a small DevTools Protocol
driver over Node's own WebSocket, and it uses a browser the machine already
has. It skips, saying so, when there is none — set `ULEX_CHROME` if yours is
somewhere unusual.

```
make browser
# pass 6  # fail 0
```

## Checks

```
make check      # manifest drift, contrast at AA and AAA, lint, tests
make size       # built CSS, raw and gzipped
```

## Layout

```
SPEC.md                    the specification
spec/vocabulary.json       single source of truth — CSS, docs, lint rules and
                           AGENTS.md are all generated from this
src/css/01-contract.css    structural tokens
src/css/00-base.css        base: focus, targets, motion, prose
src/css/10-shell.css       the shell primitive
themes/plain.css           shadcn / oat lineage, light + dark
themes/quiet.css           zed / delta / helical lineage, dark
tools/lint.mjs             ulex-lint
tools/vocabulary.mjs       manifest derivation, shared by the tools
tools/html.mjs             tolerant HTML parser
tools/contrast.mjs         token contrast checker
tools/check-manifest.mjs   fails the build if CSS and manifest disagree
examples/shell.html        a correct page, linted in CI
```

## Acceptance tests

Not a component gallery. Two real rebuilds: paratext's review UI (whose ~60
lines of workaround CSS are the actual test) and helical's board.

## Backlog

Tasks are markdown in `.helical/tasks/`, managed with
[helical](https://github.com/mikegsaunders/helical) — `helical ls` in a clone,
or `make tasks` without it. Open decisions live there rather than in a
conversation, so a session that ends does not take them with it.

## Working on this

`AGENTS.md` is generated from the manifest by `make gen` and is exhaustive by
construction: every component, every axis, every legal value. Read it before
writing markup; read `SPEC.md` for why any of it is the way it is.

## Name

**ulex**, prefix `ulex`. See [SPEC.md §11](SPEC.md#11-name).
